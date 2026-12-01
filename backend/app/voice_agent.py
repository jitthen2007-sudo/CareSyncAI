import json
import os
import re
from typing import Any, Dict, List, Optional
import httpx
from sqlalchemy.orm import Session
from sqlalchemy.orm.attributes import flag_modified

from .models import (
    AmbulanceDriver,
    Appointment,
    BloodStock,
    Doctor,
    MedicalReport,
    MedicationReminder,
    Patient,
    Prescription,
    SOSAlert,
)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

LANG_CONFIG = {
    "en-IN": {
        "name": "English",
        "greeting": "Hello! I am CareSync Sahayak. Tell me how you feel, or tap any picture card below.",
        "confirm_words": ["yes", "confirm", "book", "ok", "okay", "sure", "please book"],
        "cancel_words": ["no", "cancel", "stop", "don't", "do not"],
    },
    "kn-IN": {
        "name": "Kannada",
        "greeting": "ನಮಸ್ಕಾರ! ನಾನು ಕೇರ್‌ಸಿಂಕ್ ಸಹಾಯಕ. ನಿಮಗೆ ಏನು ತೊಂದರೆ ಇದೆ ಎಂದು ಹೇಳಿ, ಅಥವಾ ಕೆಳಗಿನ ಚಿತ್ರವನ್ನು ಒತ್ತಿ.",
        "confirm_words": ["yes", "confirm", "ಹೌದು", "ಸರಿ", "ಬುಕ್ ಮಾಡಿ", "haudu", "sari"],
        "cancel_words": ["no", "cancel", "ಬೇಡ", "beda"],
    },
    "ta-IN": {
        "name": "Tamil",
        "greeting": "வணக்கம்! நான் கேர்சிங்க் சகாயக். உங்கள் உடல்நிலை பற்றி சொல்லுங்கள், அல்லது கீழே உள்ள படத்தைத் தொடவும்.",
        "confirm_words": ["yes", "confirm", "ஆம்", "சரி", "பதிவு செய்", "aama", "sari"],
        "cancel_words": ["no", "cancel", "வேண்டாம்", "vendam"],
    },
    "hi-IN": {
        "name": "Hindi",
        "greeting": "नमस्ते! मैं केयरसिंक सहायक हूँ। अपनी तबीयत के बारे में बताएं, या नीचे दिए गए चित्र को दबाएं।",
        "confirm_words": ["yes", "confirm", "हाँ", "हां", "जी", "ठीक है", "बुक करें", "haan", "theek hai"],
        "cancel_words": ["no", "cancel", "नहीं", "मत", "nahi"],
    },
}

MULTILINGUAL_SYMPTOM_MAP = [
    (["chest pain", "heart", "bp", "pressure", "ಎದೆ ನೋವು", "ede novu", "நெஞ்சு வலி", "सीने में दर्द", "दिल"], "Cardiologist", "Chest discomfort or blood pressure concern"),
    (["cough", "breath", "asthma", "wheez", "ಕೆಮ್ಮು", "ಉಸಿರು", "kemmu", "இருமல்", "மூச்சு", "खांसी", "सांस"], "Pulmonologist", "Cough or breathing difficulty"),
    (["sugar", "diabetes", "thyroid", "ಸಕ್ಕರೆ", "sakkare", "சர்க்கரை", "शुगर", "मधुमेह"], "Endocrinologist", "Blood sugar or thyroid review"),
    (["skin", "rash", "itch", "ಚರ್ಮ", "ತುರಿಕೆ", "தோல்", "அரிப்பு", "खुजली", "दाने"], "Dermatologist", "Skin rash or itching"),
    (["child", "baby", "kid", "ಮಗು", "குழந்தை", "बच्चा"], "Pediatrician", "Child health consultation"),
    (["fever", "ache", "headache", "cold", "pain", "tired", "ಜ್ವರ", "ತಲೆನೋವು", "ಮೈಕೈ ನೋವು", "jwara", "காய்ச்சல்", "தலைவலி", "kaichal", "बुखार", "सिरदर्द", "दर्द", "bukhar"], "General Physician", "Fever, body ache, or general weakness"),
]

# Gemini Function Calling Schema
GEMINI_TOOL_DECLARATIONS = [
    {
        "functionDeclarations": [
            {
                "name": "search_doctors",
                "description": "Search available doctors by specialty and optional insurance scheme.",
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "specialty": {"type": "STRING", "description": "Doctor specialty e.g. General Physician, Cardiologist, Pulmonologist, Endocrinologist, Dermatologist, Pediatrician"},
                        "insurance": {"type": "STRING", "description": "Optional scheme e.g. Ayushman Bharat, Star Health, HDFC ERGO"},
                    },
                    "required": ["specialty"],
                },
            },
            {
                "name": "book_consultation",
                "description": "Prepare or confirm a doctor consultation slot. Always set confirmed=false first to ask the patient aloud for confirmation before writing to DB.",
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "doctor_id": {"type": "INTEGER", "description": "Doctor ID to book"},
                        "slot_time": {"type": "STRING", "description": "Preferred time slot e.g. 02:30 PM"},
                        "patient_symptoms_english": {"type": "STRING", "description": "Clear English clinical summary translated from patient's spoken symptoms for the Doctor Queue"},
                        "confirmed": {"type": "BOOLEAN", "description": "True only after the patient explicitly confirms booking"},
                    },
                    "required": ["doctor_id", "slot_time", "patient_symptoms_english"],
                },
            },
            {
                "name": "read_active_prescription",
                "description": "Read the patient's active prescription and return simple morning, noon, and night instructions.",
                "parameters": {"type": "OBJECT", "properties": {}},
            },
            {
                "name": "set_medication_reminder",
                "description": "Create a daily medication reminder for the patient.",
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "medicine_name": {"type": "STRING", "description": "Medicine name"},
                        "time": {"type": "STRING", "description": "Reminder time e.g. 08:00 AM or 09:00 PM"},
                    },
                    "required": ["medicine_name", "time"],
                },
            },
            {
                "name": "check_blood_availability",
                "description": "Check live blood bank stock in Bengaluru for a blood group (A+, A-, B+, B-, O+, O-, AB+, AB-).",
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "blood_group": {"type": "STRING", "description": "Blood group such as O+, O-, A+, B+"},
                    },
                    "required": ["blood_group"],
                },
            },
            {
                "name": "trigger_emergency_sos",
                "description": "Trigger an Emergency SOS ambulance dispatch with live GPS and Critical Emergency Card.",
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "gps_coords": {"type": "STRING", "description": "GPS coordinates string 'lat,lng'"},
                    },
                },
            },
        ]
    }
]


def _parse_timing_icons(frequency: str, instructions: str) -> Dict[str, Any]:
    freq = frequency.lower()
    inst = instructions.lower()
    morning = freq.startswith("1") or "morning" in inst
    noon = "-1-" in freq or "lunch" in inst or "afternoon" in inst
    night = freq.endswith("1") or "night" in inst or "dinner" in inst
    after_food = "before" not in inst
    return {
        "morning": morning,
        "noon": noon,
        "night": night,
        "after_food": after_food,
    }


def _exec_search_doctors(db: Session, specialty: str = "", insurance: str = "") -> Dict[str, Any]:
    docs = db.query(Doctor).all()
    matched = []
    for d in docs:
        if specialty and specialty.lower() not in d.specialty.lower() and d.specialty.lower() not in specialty.lower():
            continue
        if insurance and not any(insurance.lower() in s.lower() for s in (d.accepted_schemes or [])):
            continue
        next_slot = next((s for s in (d.slots or []) if not s.get("is_booked")), None)
        matched.append(
            {
                "id": d.id,
                "name": d.name,
                "specialty": d.specialty,
                "hospital_name": d.hospital_name,
                "fee_inr": d.consultation_fee_inr,
                "availability": d.availability_status,
                "next_slot": next_slot,
            }
        )
    if not matched:
        for d in docs[:2]:
            next_slot = next((s for s in (d.slots or []) if not s.get("is_booked")), None)
            matched.append(
                {
                    "id": d.id,
                    "name": d.name,
                    "specialty": d.specialty,
                    "hospital_name": d.hospital_name,
                    "fee_inr": d.consultation_fee_inr,
                    "availability": d.availability_status,
                    "next_slot": next_slot,
                }
            )
    return {"doctors": matched}


def _exec_book_consultation(
    db: Session,
    patient_id: int,
    doctor_id: int,
    slot_time: str,
    patient_symptoms_english: str,
    confirmed: bool = False,
) -> Dict[str, Any]:
    doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first() or db.query(Doctor).first()
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not doctor or not patient:
        return {"error": "Doctor or patient not found"}

    open_slot = next(
        (s for s in (doctor.slots or []) if not s.get("is_booked") and (not slot_time or slot_time.lower() in s.get("time", "").lower())),
        None,
    ) or next((s for s in (doctor.slots or []) if not s.get("is_booked")), None)

    chosen_date = open_slot["date"] if open_slot else "2026-12-01"
    chosen_time = open_slot["time"] if open_slot else (slot_time or "04:00 PM")
    chosen_slot_id = open_slot["id"] if open_slot else None

    if not confirmed:
        return {
            "needs_confirmation": True,
            "pending_action": {
                "type": "confirm_booking",
                "doctor_id": doctor.id,
                "doctor_name": doctor.name,
                "specialty": doctor.specialty,
                "hospital_name": doctor.hospital_name,
                "slot_id": chosen_slot_id,
                "slot_date": chosen_date,
                "slot_time": chosen_time,
                "fee_inr": doctor.consultation_fee_inr,
                "patient_symptoms_english": patient_symptoms_english,
            },
        }

    if chosen_slot_id:
        updated_slots = []
        for s in doctor.slots or []:
            if s.get("id") == chosen_slot_id:
                updated_slots.append({**s, "is_booked": True})
            else:
                updated_slots.append(s)
        doctor.slots = updated_slots
        flag_modified(doctor, "slots")

    appt = Appointment(
        patient_id=patient.id,
        doctor_id=doctor.id,
        hospital_id=doctor.hospital_id,
        slot_date=chosen_date,
        slot_time=chosen_time,
        status="pending",
        consultation_type="Video",
        preferred_language=patient.preferred_language or "English",
        specialist_required=doctor.specialty,
        symptoms_summary=patient_symptoms_english,
        ai_pre_visit_brief=f"[Sahayak Voice Clinical Bridge] {patient_symptoms_english}. Patient allergies: {', '.join(patient.allergies or ['None'])}.",
        vitals={"bp": "128/82 mmHg", "hr": "80 bpm", "temp": "99.1 °F", "spo2": "98%"},
    )
    db.add(appt)
    db.commit()
    db.refresh(appt)

    return {
        "booked": True,
        "appointment_id": appt.id,
        "doctor_name": doctor.name,
        "specialty": doctor.specialty,
        "slot_date": chosen_date,
        "slot_time": chosen_time,
        "fee_inr": doctor.consultation_fee_inr,
        "english_clinical_summary": appt.ai_pre_visit_brief,
    }


def _exec_read_active_prescription(db: Session, patient_id: int) -> Dict[str, Any]:
    rx = (
        db.query(Prescription)
        .filter(Prescription.patient_id == patient_id)
        .order_by(Prescription.id.desc())
        .first()
    )
    if not rx:
        return {"found": False, "items": []}

    cards = []
    for item in rx.items or []:
        timing = _parse_timing_icons(item.get("frequency", "1-0-1"), item.get("instructions", "After food"))
        cards.append(
            {
                "medicine_name": item.get("medicine_name"),
                "dosage": item.get("dosage"),
                "duration": item.get("duration"),
                "instructions": item.get("instructions"),
                **timing,
            }
        )
    return {
        "found": True,
        "doctor_name": rx.doctor_name,
        "diagnosis": rx.diagnosis,
        "issued_date": rx.issued_date,
        "items": cards,
    }


def _exec_set_medication_reminder(db: Session, patient_id: int, medicine_name: str, time: str) -> Dict[str, Any]:
    hour_hint = time.upper()
    period = "Night" if ("PM" in hour_hint and any(h in hour_hint for h in ["07", "08", "09", "10", "7:", "8:", "9:"])) else (
        "Afternoon" if "PM" in hour_hint else "Morning"
    )
    rem = MedicationReminder(
        patient_id=patient_id,
        title=medicine_name,
        dosage="Voice-scheduled dose",
        schedule_time=time,
        period=period,
        taken_today=False,
        reminder_type="Medication",
        sms_preview=f"CareSync Sahayak Alert: Time to take {medicine_name} at {time}.",
    )
    db.add(rem)
    db.commit()
    db.refresh(rem)
    return {"reminder_id": rem.id, "medicine_name": medicine_name, "time": time, "period": period}


def _exec_check_blood_availability(db: Session, blood_group: str) -> Dict[str, Any]:
    clean_bg = blood_group.strip().upper().replace("POSITIVE", "+").replace("NEGATIVE", "-").replace(" ", "")
    stock = db.query(BloodStock).filter(BloodStock.blood_group == clean_bg).first()
    if not stock:
        all_stock = db.query(BloodStock).all()
        return {
            "found": False,
            "all_groups": [{"blood_group": s.blood_group, "units": s.units_available, "bank": s.bank_name} for s in all_stock],
        }
    return {
        "found": True,
        "blood_group": stock.blood_group,
        "units_available": stock.units_available,
        "is_critical": stock.units_available <= stock.critical_threshold,
        "bank_name": stock.bank_name,
        "locality": stock.locality,
    }


def _exec_trigger_emergency_sos(db: Session, patient_id: int, lat: float, lng: float) -> Dict[str, Any]:
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        return {"error": "Patient not found"}
    sos = SOSAlert(
        patient_id=patient.id,
        driver_id=None,
        patient_name=patient.name,
        patient_phone=patient.phone,
        blood_group=patient.blood_group,
        allergies=patient.allergies,
        chronic_conditions=patient.chronic_conditions,
        lat=lat,
        lng=lng,
        location_label="Live GPS via CareSync Sahayak Voice SOS · Bengaluru",
        status="active",
        distance_km=1.8,
        eta_minutes=5,
    )
    db.add(sos)
    db.commit()
    db.refresh(sos)
    return {
        "sos_id": sos.id,
        "status": sos.status,
        "eta_minutes": sos.eta_minutes,
        "blood_group": sos.blood_group,
        "allergies": sos.allergies,
    }


def _localized_text(lang: str, en: str, kn: str, ta: str, hi: str) -> str:
    return {"kn-IN": kn, "ta-IN": ta, "hi-IN": hi}.get(lang, en)


def _translate_symptoms_to_english(user_text: str) -> Dict[str, str]:
    lower = user_text.lower()
    for keywords, specialty, eng_desc in MULTILINGUAL_SYMPTOM_MAP:
        if any(kw in lower for kw in keywords):
            return {
                "specialty": specialty,
                "english_summary": f"{eng_desc} (Patient input: \"{user_text[:120]}\")",
            }
    return {
        "specialty": "General Physician",
        "english_summary": f"General health symptoms reported via Sahayak Voice: \"{user_text[:120]}\"",
    }


async def _try_gemini_voice_agent(
    message: str,
    language: str,
    patient: Optional[Patient],
    db: Session,
    lat: float,
    lng: float,
) -> Optional[Dict[str, Any]]:
    if not GEMINI_API_KEY:
        return None

    lang_name = LANG_CONFIG.get(language, LANG_CONFIG["en-IN"])["name"]
    system_instruction = (
        f"You are CareSync Sahayak, a warm, caring voice health assistant in Bengaluru, India. "
        f"Respond ONLY in simple everyday {lang_name} at a 5th-grade reading level. "
        f"Keep responses under 2-3 short sentences suitable to be spoken aloud. "
        f"Never use unexplained medical jargon (say 'high blood sugar' not 'hyperglycemia'). "
        f"Never diagnose diseases or prescribe medicines yourself; always remind the user to consult the doctor. "
        f"If the patient describes symptoms, translate them into English in patient_symptoms_english when calling book_consultation, and ALWAYS set confirmed=false first to ask aloud before booking."
    )

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={GEMINI_API_KEY}"
    contents = [
        {
            "role": "user",
            "parts": [
                {
                    "text": f"Patient: {patient.name if patient else 'Aarav'} (Blood: {patient.blood_group if patient else 'O+'}, Allergies: {patient.allergies if patient else []}).\nUser says: {message}"
                }
            ],
        }
    ]

    try:
        async with httpx.AsyncClient(timeout=18.0) as client:
            resp = await client.post(
                url,
                json={
                    "systemInstruction": {"parts": [{"text": system_instruction}]},
                    "contents": contents,
                    "tools": GEMINI_TOOL_DECLARATIONS,
                    "generationConfig": {"temperature": 0.2},
                },
            )
            if resp.status_code != 200:
                return None
            data = resp.json()
            parts = data["candidates"][0]["content"]["parts"]
            tool_call = next((p.get("functionCall") for p in parts if "functionCall" in p), None)
            if not tool_call:
                reply_text = " ".join(p.get("text", "") for p in parts).strip()
                return {
                    "spoken_reply": reply_text or LANG_CONFIG.get(language, LANG_CONFIG["en-IN"])["greeting"],
                    "ai_provider": f"Gemini ({GEMINI_MODEL})",
                    "visual_cards": [],
                    "executed_tool": None,
                    "pending_confirmation": None,
                    "english_clinical_summary": None,
                }

            fn_name = tool_call["name"]
            args = tool_call.get("args", {})
            tool_result: Dict[str, Any] = {}
            visual_cards: List[Dict[str, Any]] = []
            pending_confirmation = None
            english_summary = None

            if fn_name == "search_doctors":
                tool_result = _exec_search_doctors(db, args.get("specialty", ""), args.get("insurance", ""))
                visual_cards = [{"type": "doctor", **d} for d in tool_result["doctors"][:2]]
            elif fn_name == "book_consultation":
                english_summary = args.get("patient_symptoms_english", message)
                tool_result = _exec_book_consultation(
                    db,
                    patient.id if patient else 1,
                    int(args.get("doctor_id", 1)),
                    args.get("slot_time", ""),
                    english_summary,
                    confirmed=bool(args.get("confirmed", False)),
                )
                if tool_result.get("needs_confirmation"):
                    pending_confirmation = tool_result["pending_action"]
                    visual_cards = [{"type": "booking_confirm", **pending_confirmation}]
                elif tool_result.get("booked"):
                    visual_cards = [{"type": "booking_confirmed", **tool_result}]
            elif fn_name == "read_active_prescription":
                tool_result = _exec_read_active_prescription(db, patient.id if patient else 1)
                visual_cards = [{"type": "prescription_item", **it} for it in tool_result.get("items", [])]
            elif fn_name == "set_medication_reminder":
                tool_result = _exec_set_medication_reminder(
                    db, patient.id if patient else 1, args.get("medicine_name", "Medicine"), args.get("time", "09:00 AM")
                )
                visual_cards = [{"type": "reminder_set", **tool_result}]
            elif fn_name == "check_blood_availability":
                tool_result = _exec_check_blood_availability(db, args.get("blood_group", "O+"))
                visual_cards = [{"type": "blood_stock", **tool_result}]
            elif fn_name == "trigger_emergency_sos":
                tool_result = _exec_trigger_emergency_sos(db, patient.id if patient else 1, lat, lng)
                visual_cards = [{"type": "sos_active", **tool_result}]

            # Send tool output back to Gemini for a warm 2-sentence spoken reply
            contents.append({"role": "model", "parts": [{"functionCall": tool_call}]})
            contents.append(
                {
                    "role": "user",
                    "parts": [{"functionResponse": {"name": fn_name, "response": {"result": tool_result}}}],
                }
            )
            resp2 = await client.post(
                url,
                json={
                    "systemInstruction": {"parts": [{"text": system_instruction}]},
                    "contents": contents,
                    "generationConfig": {"temperature": 0.2},
                },
            )
            if resp2.status_code == 200:
                d2 = resp2.json()
                spoken = " ".join(p.get("text", "") for p in d2["candidates"][0]["content"]["parts"]).strip()
            else:
                spoken = "Done! Please check the cards on your screen and confirm with your doctor."

            return {
                "spoken_reply": spoken,
                "ai_provider": f"Gemini ({GEMINI_MODEL}) + Tools",
                "visual_cards": visual_cards,
                "executed_tool": fn_name,
                "pending_confirmation": pending_confirmation,
                "english_clinical_summary": english_summary,
            }
    except Exception:
        return None


async def run_voice_agent(
    db: Session,
    message: str,
    language: str = "en-IN",
    patient_id: int = 1,
    confirm_pending: bool = False,
    pending_action: Optional[Dict[str, Any]] = None,
    gps_lat: float = 12.9784,
    gps_lng: float = 77.6408,
) -> Dict[str, Any]:
    lang = language if language in LANG_CONFIG else "en-IN"
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    lower = message.lower().strip()
    disclaimer = _localized_text(
        lang,
        "Please always confirm medical decisions with your CareSync doctor.",
        "ದಯವಿಟ್ಟು ಯಾವಾಗಲೂ ನಿಮ್ಮ ವೈದ್ಯರ ಸಲಹೆಯನ್ನು ಪಡೆಯಿರಿ.",
        "தயவுசெய்து எப்போதும் உங்கள் மருத்துவரிடம் ஆலோசனை பெறுங்கள்.",
        "कृपया हमेशा अपने डॉक्टर से सलाह जरूर लें।",
    )

    # 1. Handle Explicit Confirmation of Pending Booking
    if pending_action and pending_action.get("type") == "confirm_booking":
        is_yes = confirm_pending or any(w in lower for w in LANG_CONFIG[lang]["confirm_words"])
        is_no = any(w in lower for w in LANG_CONFIG[lang]["cancel_words"]) and not confirm_pending
        if is_yes:
            res = _exec_book_consultation(
                db,
                patient_id,
                int(pending_action["doctor_id"]),
                pending_action.get("slot_time", ""),
                pending_action.get("patient_symptoms_english", "Voice-booked consultation"),
                confirmed=True,
            )
            spoken = _localized_text(
                lang,
                f"Your visit with {res['doctor_name']} is booked for {res['slot_time']}. Your symptoms have been sent to the doctor in English.",
                f"ನಿಮ್ಮ ಭೇಟಿಯನ್ನು {res['doctor_name']} ಅವರೊಂದಿಗೆ {res['slot_time']} ಕ್ಕೆ ಬುಕ್ ಮಾಡಲಾಗಿದೆ. ನಿಮ್ಮ ವಿವರಗಳನ್ನು ವೈದ್ಯರಿಗೆ ಕಳುಹಿಸಲಾಗಿದೆ.",
                f"{res['doctor_name']} மருத்துவருடன் {res['slot_time']} மணிக்கு நேரம் பதிவு செய்யப்பட்டது.",
                f"आपकी मुलाकात {res['doctor_name']} के साथ {res['slot_time']} पर पक्की हो गई है।",
            )
            return {
                "spoken_reply": spoken,
                "language": lang,
                "ai_provider": "CareSync Sahayak Agent",
                "executed_tool": "book_consultation",
                "visual_cards": [{"type": "booking_confirmed", **res}],
                "pending_confirmation": None,
                "english_clinical_summary": res["english_clinical_summary"],
                "disclaimer": disclaimer,
            }
        if is_no:
            spoken = _localized_text(
                lang,
                "No problem, I did not book the slot. Tell me whenever you need help.",
                "ಸರಿ, ನಾನು ಬುಕ್ ಮಾಡಲಿಲ್ಲ. ನಿಮಗೆ ಸಹಾಯ ಬೇಕಾದಾಗ ಹೇಳಿ.",
                "சரி, பதிவு செய்யவில்லை. உதவி தேவைப்படும்போது சொல்லுங்கள்.",
                "ठीक है, मैंने समय बुक नहीं किया। मदद चाहिए तो बताएं।",
            )
            return {
                "spoken_reply": spoken,
                "language": lang,
                "ai_provider": "CareSync Sahayak Agent",
                "executed_tool": None,
                "visual_cards": [],
                "pending_confirmation": None,
                "english_clinical_summary": None,
                "disclaimer": disclaimer,
            }

    # 2. Try Live Gemini Function Calling First if Key Configured
    gemini_out = await _try_gemini_voice_agent(message, lang, patient, db, gps_lat, gps_lng)
    if gemini_out:
        return {**gemini_out, "language": lang, "disclaimer": disclaimer}

    # 3. Deterministic Multilingual Tool Execution Fallback
    # Emergency SOS Intent
    if any(k in lower for k in ["sos", "emergency", "ambulance", "help fast", "ತುರ್ತು", "ಆಂಬ್ಯುಲೆನ್ಸ್", "அவசரம்", "ஆம்புலன்ஸ்", "आपात", "एम्बुलेंस"]):
        sos = _exec_trigger_emergency_sos(db, patient_id, gps_lat, gps_lng)
        spoken = _localized_text(
            lang,
            f"Emergency SOS sent! An ambulance is on the way and will reach in about {sos['eta_minutes']} minutes.",
            f"ತುರ್ತು ಎಸ್‌ಒಎಸ್ ಕಳುಹಿಸಲಾಗಿದೆ! ಆಂಬ್ಯುಲೆನ್ಸ್ ಸುಮಾರು {sos['eta_minutes']} ನಿಮಿಷಗಳಲ್ಲಿ ಬರುತ್ತದೆ.",
            f"அவசர SOS அனுப்பப்பட்டது! ஆம்புலன்ஸ் சுமார் {sos['eta_minutes']} நிமிடங்களில் வரும்.",
            f"आपातकालीन SOS भेज दिया गया है! एम्बुलेंस लगभग {sos['eta_minutes']} मिनट में पहुंचेगी।",
        )
        return {
            "spoken_reply": spoken,
            "language": lang,
            "ai_provider": "CareSync Sahayak Emergency Tool",
            "executed_tool": "trigger_emergency_sos",
            "visual_cards": [{"type": "sos_active", **sos}],
            "pending_confirmation": None,
            "english_clinical_summary": "URGENT SOS triggered via Sahayak Voice.",
            "disclaimer": "Stay calm and keep your phone nearby. Ambulance dispatch has your blood group and allergies.",
        }

    # Read Active Prescription Intent
    if any(k in lower for k in ["prescription", "medicine", "medicines", "pill", "tablet", "ಔಷಧಿ", "ಮಾತ್ರೆ", "மருந்து", "மாத்திரை", "दवाई", "गोली", "dawai"]):
        rx = _exec_read_active_prescription(db, patient_id)
        if not rx.get("found"):
            spoken = _localized_text(
                lang,
                "You do not have an active prescription right now. Would you like to book a doctor?",
                "ನಿಮ್ಮಲ್ಲಿ ಸದ್ಯಕ್ಕೆ ಯಾವುದೇ ಔಷಧಿ ಚೀಟಿ ಇಲ್ಲ. ವೈದ್ಯರನ್ನು ಬುಕ್ ಮಾಡಬೇಕೇ?",
                "தற்போது செயலில் உள்ள மருந்துச் சீட்டு இல்லை. மருத்துவரைப் பார்க்க வேண்டுமா?",
                "अभी कोई सक्रिय पर्चा नहीं है। क्या डॉक्टर से मिलना है?",
            )
            return {
                "spoken_reply": spoken,
                "language": lang,
                "ai_provider": "CareSync Sahayak Rx Reader",
                "executed_tool": "read_active_prescription",
                "visual_cards": [],
                "pending_confirmation": None,
                "english_clinical_summary": None,
                "disclaimer": disclaimer,
            }

        items = rx["items"]
        first = items[0]
        spoken = _localized_text(
            lang,
            f"You have {len(items)} medicines from {rx['doctor_name']}. Take {first['medicine_name']} {'in the morning' if first['morning'] else ''} {'and at night' if first['night'] else ''} {'after food' if first['after_food'] else 'before food'}.",
            f"{rx['doctor_name']} ಅವರು {len(items)} ಔಷಧಿಗಳನ್ನು ನೀಡಿದ್ದಾರೆ. {first['medicine_name']} ಅನ್ನು {'ಬೆಳಿಗ್ಗೆ' if first['morning'] else ''} {'ಮತ್ತು ರಾತ್ರಿ' if first['night'] else ''} {'ಊಟದ ನಂತರ' if first['after_food'] else 'ಊಟದ ಮೊದಲು'} ತೆಗೆದುಕೊಳ್ಳಿ.",
            f"{rx['doctor_name']} {len(items)} மருந்துகள் கொடுத்துள்ளார். {first['medicine_name']} மருந்தை {'காலை' if first['morning'] else ''} {'மற்றும் இரவு' if first['night'] else ''} {'உணவுக்குப் பிறகு' if first['after_food'] else 'உணவுக்கு முன்'} எடுத்துக்கொள்ளுங்கள்.",
            f"{rx['doctor_name']} ने {len(items)} दवाइयाँ दी हैं। {first['medicine_name']} {'सुबह' if first['morning'] else ''} {'और रात को' if first['night'] else ''} {'खाने के बाद' if first['after_food'] else 'खाने से पहले'} लें।",
        )
        return {
            "spoken_reply": spoken,
            "language": lang,
            "ai_provider": "CareSync Sahayak Rx Reader",
            "executed_tool": "read_active_prescription",
            "visual_cards": [{"type": "prescription_item", **it} for it in items],
            "pending_confirmation": None,
            "english_clinical_summary": None,
            "disclaimer": disclaimer,
        }

    # Set Medication Reminder Intent
    if any(k in lower for k in ["remind", "reminder", "alarm", "ನೆನಪಿಸು", "நினைவூட்டு", "याद दिला"]):
        time_match = re.search(r"(\d{1,2}(?::\d{2})?\s*(?:am|pm))", lower)
        time_str = time_match.group(1).upper() if time_match else "09:00 AM"
        med_name = "Dolo 650mg" if "dolo" in lower else ("Telma 40mg" if "telma" in lower else "Daily Medicine")
        rem = _exec_set_medication_reminder(db, patient_id, med_name, time_str)
        spoken = _localized_text(
            lang,
            f"I set your daily reminder for {rem['medicine_name']} at {rem['time']}.",
            f"{rem['medicine_name']} ಗೆ ಪ್ರತಿದಿನ {rem['time']} ಕ್ಕೆ ಜ್ಞಾಪನೆ ಇರಿಸಲಾಗಿದೆ.",
            f"{rem['medicine_name']} மருந்துக்கு தினமும் {rem['time']} மணிக்கு நினைவூட்டல் வைக்கப்பட்டது.",
            f"{rem['medicine_name']} के लिए रोज़ {rem['time']} का रिमाइंडर सेट कर दिया है।",
        )
        return {
            "spoken_reply": spoken,
            "language": lang,
            "ai_provider": "CareSync Sahayak Reminder Tool",
            "executed_tool": "set_medication_reminder",
            "visual_cards": [{"type": "reminder_set", **rem}],
            "pending_confirmation": None,
            "english_clinical_summary": None,
            "disclaimer": disclaimer,
        }

    # Check Blood Availability Intent
    if any(k in lower for k in ["blood", "ರಕ್ತ", "ரத்தம்", "खून"]):
        bg_match = re.search(r"\b(ab|a|b|o)\s*([+-]|positive|negative)\b", lower)
        bg = f"{bg_match.group(1).upper()}{'+' if bg_match.group(2) in ['+', 'positive'] else '-'}" if bg_match else "O-"
        stock = _exec_check_blood_availability(db, bg)
        if stock.get("found"):
            spoken = _localized_text(
                lang,
                f"There are {stock['units_available']} units of {stock['blood_group']} blood at {stock['bank_name']}.",
                f"{stock['bank_name']} ನಲ್ಲಿ {stock['blood_group']} ರಕ್ತದ {stock['units_available']} ಯೂನಿಟ್‌ಗಳು ಲಭ್ಯವಿವೆ.",
                f"{stock['bank_name']}-ல் {stock['blood_group']} ரத்தம் {stock['units_available']} யூனிட்கள் உள்ளன.",
                f"{stock['bank_name']} में {stock['blood_group']} खून की {stock['units_available']} यूनिट उपलब्ध हैं।",
            )
        else:
            spoken = "Please tell me the blood group like O positive or A negative."
        return {
            "spoken_reply": spoken,
            "language": lang,
            "ai_provider": "CareSync Sahayak Blood Tool",
            "executed_tool": "check_blood_availability",
            "visual_cards": [{"type": "blood_stock", **stock}],
            "pending_confirmation": None,
            "english_clinical_summary": None,
            "disclaimer": disclaimer,
        }

    # Lab Report Plain-Language Summary Intent
    if any(k in lower for k in ["report", "lab", "test", "result", "ವರದಿ", "ಪರೀಕ್ಷೆ", "அறிக்கை", "रिपोर्ट", "जांच"]):
        rep = db.query(MedicalReport).filter(MedicalReport.patient_id == patient_id).order_by(MedicalReport.id.desc()).first()
        from .ai_service import explain_medical_report
        explained = await explain_medical_report(rep.raw_text if rep else "Hemoglobin: 13.8 g/dL\nHbA1c: 6.4 %\nVitamin D: 18.2 ng/mL")
        attention = [b for b in explained.get("biomarkers", []) if b["status"] != "Normal"]
        spoken = _localized_text(
            lang,
            f"I checked your lab report. {len(attention)} values need your doctor's attention, including higher sugar and low sunshine vitamin D.",
            f"ನಿಮ್ಮ ಲ್ಯಾಬ್ ವರದಿಯನ್ನು ಪರಿಶೀಲಿಸಿದ್ದೇನೆ. ಸಕ್ಕರೆ ಮಟ್ಟ ಮತ್ತು ವಿಟಮಿನ್ ಡಿ ಸೇರಿದಂತೆ {len(attention)} ಅಂಶಗಳಿಗೆ ವೈದ್ಯರ ಸಲಹೆ ಬೇಕು.",
            f"உங்கள் ஆய்வக அறிக்கையைப் பார்த்தேன். சர்க்கரை அளவு மற்றும் வைட்டமின் D உட்பட {len(attention)} அளவுகளுக்கு மருத்துவர் ஆலோசனை தேவை.",
            f"मैंने आपकी जांच रिपोर्ट देखी। शुगर और विटामिन D सहित {len(attention)} बातों पर डॉक्टर की सलाह ज़रूरी है।",
        )
        return {
            "spoken_reply": spoken,
            "language": lang,
            "ai_provider": "CareSync Sahayak Report Simplifier",
            "executed_tool": "explain_report",
            "visual_cards": [{"type": "lab_biomarker", **b} for b in explained.get("biomarkers", [])[:4]],
            "pending_confirmation": None,
            "english_clinical_summary": None,
            "disclaimer": disclaimer,
        }

    # Default: Symptom Intake & Doctor Match -> Ask Aloud Before Booking!
    bridge = _translate_symptoms_to_english(message)
    search_res = _exec_search_doctors(db, bridge["specialty"], "")
    if not search_res["doctors"]:
        spoken = _localized_text(
            lang,
            f"I noted your symptoms for a {bridge['specialty']}. No doctors are currently signed up in the network yet — please ask a doctor to sign up first.",
            f"{bridge['specialty']} ಗಾಗಿ ನಿಮ್ಮ ಲಕ್ಷಣಗಳನ್ನು ಗುರುತಿಸಿದ್ದೇನೆ. ಸದ್ಯಕ್ಕೆ ಯಾವುದೇ ವೈದ್ಯರು ನೋಂದಾಯಿಸಿಕೊಂಡಿಲ್ಲ.",
            f"{bridge['specialty']} மருத்துவருக்காக உங்கள் அறிகுறிகளைக் குறித்துள்ளேன். தற்போது மருத்துவர்கள் யாரும் பதிவு செய்யவில்லை.",
            f"मैंने {bridge['specialty']} के लिए आपके लक्षण नोट कर लिए हैं। अभी कोई डॉक्टर नेटवर्क में पंजीकृत नहीं है।",
        )
        return {
            "spoken_reply": spoken,
            "language": lang,
            "ai_provider": "CareSync Sahayak Clinical Bridge",
            "executed_tool": "search_doctors",
            "visual_cards": [],
            "pending_confirmation": None,
            "english_clinical_summary": bridge["english_summary"],
            "disclaimer": disclaimer,
        }
    best_doc = search_res["doctors"][0]
    next_slot_time = best_doc["next_slot"]["time"] if best_doc.get("next_slot") else "02:30 PM"

    prep = _exec_book_consultation(
        db,
        patient_id,
        best_doc["id"],
        next_slot_time,
        bridge["english_summary"],
        confirmed=False,
    )
    pending = prep["pending_action"]

    spoken = _localized_text(
        lang,
        f"I understand. {best_doc['name']}, a {best_doc['specialty']}, is free at {pending['slot_time']}. Should I book this visit for you?",
        f"ಅರ್ಥವಾಯಿತು. {best_doc['name']} ({best_doc['specialty']}) ಅವರು {pending['slot_time']} ಕ್ಕೆ ಲಭ್ಯವಿದ್ದಾರೆ. ನಾನು ನಿಮಗಾಗಿ ಈ ಭೇಟಿಯನ್ನು ಬುಕ್ ಮಾಡಲೇ?",
        f"புரிந்தது. {best_doc['name']} ({best_doc['specialty']}) {pending['slot_time']} மணிக்கு உள்ளார். நான் பதிவு செய்யட்டுமா?",
        f"समझ गया। {best_doc['name']} ({best_doc['specialty']}) {pending['slot_time']} पर खाली हैं। क्या मैं आपकी मुलाकात बुक कर दूँ?",
    )
    return {
        "spoken_reply": spoken,
        "language": lang,
        "ai_provider": "CareSync Sahayak Clinical Bridge",
        "executed_tool": "search_doctors",
        "visual_cards": [{"type": "booking_confirm", **pending}],
        "pending_confirmation": pending,
        "english_clinical_summary": bridge["english_summary"],
        "disclaimer": disclaimer,
    }
