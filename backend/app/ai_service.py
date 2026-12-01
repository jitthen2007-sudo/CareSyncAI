import json
import os
import re
from typing import Any, Dict, List, Optional
import httpx

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

SPECIALTY_KEYWORDS = {
    "Cardiologist": [
        "chest pain", "palpitation", "blood pressure", "bp", "hypertension",
        "heart", "angina", "dizziness", "shortness of breath on exertion", "ecg",
    ],
    "Pulmonologist": [
        "cough", "asthma", "wheezing", "breath", "breathing", "lung",
        "phlegm", "bronchitis", "spo2", "respiratory", "sinus",
    ],
    "Endocrinologist": [
        "diabetes", "sugar", "glucose", "hba1c", "thyroid", "tsh",
        "insulin", "hormone", "fatigue weight", "pcos",
    ],
    "Dermatologist": [
        "rash", "skin", "itch", "acne", "eczema", "allergy skin",
        "hives", "hair fall", "fungal", "pigmentation",
    ],
    "Pediatrician": [
        "child", "kid", "baby", "infant", "toddler", "pediatric",
        "vaccination", "son", "daughter",
    ],
    "General Physician": [
        "fever", "body ache", "headache", "cold", "flu", "viral",
        "weakness", "throat", "stomach", "nausea", "vomiting", "fatigue",
    ],
}

BIOMARKER_CATALOG = [
    {
        "patterns": [r"hemoglobin\s*\(?hb\)?", r"\bhb\b"],
        "name": "Hemoglobin (Hb)",
        "unit": "g/dL",
        "low": 13.0,
        "high": 17.0,
        "ref": "13.0 – 17.0 g/dL",
        "explain_high": "Slightly elevated hemoglobin can occur with dehydration or living at high altitude.",
        "explain_low": "Low hemoglobin indicates anemia, which can cause tiredness, pale skin, or shortness of breath.",
        "explain_normal": "Your oxygen-carrying red blood cell protein is in a healthy range.",
    },
    {
        "patterns": [r"total\s+leukocyte\s+count", r"\bwbc\b", r"white\s+blood"],
        "name": "Total Leukocyte Count (WBC)",
        "unit": "/uL",
        "low": 4000,
        "high": 11000,
        "ref": "4,000 – 11,000 /uL",
        "explain_high": "Elevated white blood cells typically mean your immune system is fighting a mild infection or inflammation.",
        "explain_low": "Lower WBC counts can happen during certain viral infections or medication effects.",
        "explain_normal": "Your infection-fighting white blood cell count is balanced.",
    },
    {
        "patterns": [r"platelet\s+count", r"platelets"],
        "name": "Platelet Count",
        "unit": "/uL",
        "low": 150000,
        "high": 450000,
        "ref": "1,50,000 – 4,50,000 /uL",
        "explain_high": "High platelets can be reactive to inflammation or iron deficiency.",
        "explain_low": "Low platelets need monitoring (especially during viral fevers like dengue in Bengaluru).",
        "explain_normal": "Healthy platelet count for normal blood clotting.",
    },
    {
        "patterns": [r"hba1c", r"glycated\s+hemoglobin"],
        "name": "HbA1c (3-Month Avg Sugar)",
        "unit": "%",
        "low": 0.0,
        "high": 5.6,
        "ref": "< 5.7% (5.7–6.4% Prediabetes)",
        "explain_high": "Above 5.7% means high average blood sugar over the last 3 months (prediabetes range). Simple diet changes and a doctor checkup will help.",
        "explain_low": "Very low 3-month blood sugar is uncommon; let your doctor know if you feel dizzy.",
        "explain_normal": "Your 3-month average blood sugar is healthy and normal.",
    },
    {
        "patterns": [r"fasting\s+blood\s+glucose", r"fasting\s+glucose", r"\bfbs\b"],
        "name": "Fasting Blood Glucose",
        "unit": "mg/dL",
        "low": 70,
        "high": 100,
        "ref": "70 – 100 mg/dL",
        "explain_high": "High blood sugar before eating (above 100 mg/dL). Cut back on sweets and white rice, and show your doctor.",
        "explain_low": "Low blood sugar before eating can make you feel shaky or weak.",
        "explain_normal": "Healthy morning blood sugar level.",
    },
    {
        "patterns": [r"ldl\s+cholesterol", r"\bldl\b"],
        "name": "LDL Cholesterol ('Bad' Cholesterol)",
        "unit": "mg/dL",
        "low": 0,
        "high": 100,
        "ref": "< 100 mg/dL",
        "explain_high": "Elevated LDL cholesterol can gradually deposit in arteries. Increasing soluble fiber, reducing fried/ghee-heavy foods, and regular cardio helps.",
        "explain_low": "Optimal low LDL level.",
        "explain_normal": "LDL cholesterol is within optimal heart-healthy range.",
    },
    {
        "patterns": [r"hdl\s+cholesterol", r"\bhdl\b"],
        "name": "HDL Cholesterol ('Good' Cholesterol)",
        "unit": "mg/dL",
        "low": 40,
        "high": 999,
        "ref": "> 40 mg/dL",
        "explain_high": "Great protective HDL cholesterol level.",
        "explain_low": "Low HDL reduces protective heart cholesterol; aerobic exercise and healthy fats (nuts, seeds) help boost it.",
        "explain_normal": "Healthy protective HDL cholesterol level.",
    },
    {
        "patterns": [r"vitamin\s*d", r"25-oh"],
        "name": "Vitamin D (25-OH)",
        "unit": "ng/mL",
        "low": 30,
        "high": 100,
        "ref": "30 – 100 ng/mL",
        "explain_high": "High Vitamin D usually results from excess supplementation.",
        "explain_low": "Vitamin D deficiency is very common in urban India and can cause fatigue, bone ache, or low immunity. Morning sunlight and D3 supplements help.",
        "explain_normal": "Sufficient Vitamin D for bone and immune health.",
    },
    {
        "patterns": [r"serum\s+creatinine", r"creatinine"],
        "name": "Serum Creatinine",
        "unit": "mg/dL",
        "low": 0.7,
        "high": 1.3,
        "ref": "0.7 – 1.3 mg/dL",
        "explain_high": "Elevated creatinine can indicate kidney strain or dehydration and should be evaluated by a doctor.",
        "explain_low": "Mildly low creatinine is usually harmless and linked to lower muscle mass.",
        "explain_normal": "Normal kidney filtration marker.",
    },
    {
        "patterns": [r"\btsh\b", r"thyroid\s+stimulating"],
        "name": "TSH (Thyroid)",
        "unit": "mIU/L",
        "low": 0.4,
        "high": 4.5,
        "ref": "0.4 – 4.5 mIU/L",
        "explain_high": "High TSH can indicate an underactive thyroid (hypothyroidism).",
        "explain_low": "Low TSH can suggest an overactive thyroid (hyperthyroidism).",
        "explain_normal": "Healthy thyroid gland regulation.",
    },
    {
        "patterns": [r"sgot", r"\bast\b"],
        "name": "SGOT (AST)",
        "unit": "U/L",
        "low": 10,
        "high": 40,
        "ref": "10 – 40 U/L",
        "explain_high": "Elevated SGOT can reflect liver stress or recent intense exercise.",
        "explain_low": "Within expected baseline.",
        "explain_normal": "Normal liver enzyme level.",
    },
    {
        "patterns": [r"sgpt", r"\balt\b"],
        "name": "SGPT (ALT)",
        "unit": "U/L",
        "low": 10,
        "high": 45,
        "ref": "10 – 45 U/L",
        "explain_high": "Elevated SGPT often points to fatty liver or medication-related liver irritation.",
        "explain_low": "Within expected baseline.",
        "explain_normal": "Normal liver health marker.",
    },
]


async def _call_gemini_json(prompt: str) -> Optional[Dict[str, Any]]:
    """Call Gemini REST API requesting JSON output if GEMINI_API_KEY is configured."""
    if not GEMINI_API_KEY:
        return None
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={GEMINI_API_KEY}"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"responseMimeType": "application/json", "temperature": 0.2},
    }
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(url, json=payload)
            if resp.status_code != 200:
                return None
            data = resp.json()
            text = data["candidates"][0]["content"]["parts"][0]["text"]
            return json.loads(text)
    except Exception:
        return None


def _fallback_analyze_symptoms(text: str, patient_context: Dict[str, Any]) -> Dict[str, Any]:
    lower = text.lower()
    matched_specialty = "General Physician"
    best_score = 0
    for specialty, kws in SPECIALTY_KEYWORDS.items():
        score = sum(1 for kw in kws if kw in lower)
        if score > best_score:
            best_score = score
            matched_specialty = specialty

    red_flags = ["chest pain", "unable to breathe", "unconscious", "severe bleeding", "stroke", "seizure"]
    is_urgent = any(flag in lower for flag in red_flags)
    urgency = "Urgent — Consider Emergency SOS if severe" if is_urgent else (
        "Priority — Book Same-Day Slot" if any(w in lower for w in ["high fever", "2 days", "3 days", "worsening", "breath"]) else "Routine Consultation"
    )

    duration_match = re.search(r"(\d+\s*(?:day|days|week|weeks|hour|hours|month|months))", lower)
    duration = duration_match.group(1) if duration_match else "Recent onset"

    symptom_tokens = []
    for kws in SPECIALTY_KEYWORDS.values():
        for kw in kws:
            if kw in lower and kw.title() not in symptom_tokens:
                symptom_tokens.append(kw.title())
    if not symptom_tokens:
        symptom_tokens = ["General discomfort"]

    allergies = patient_context.get("allergies", [])
    allergy_note = (
        f" Note documented allergies ({', '.join(allergies)}) will be highlighted to the doctor."
        if allergies
        else ""
    )

    structured_summary = (
        f"Patient reports {', '.join(symptom_tokens[:4])} (Duration: {duration}). "
        f"Recommended Specialty: {matched_specialty}.{allergy_note}"
    )

    return {
        "ai_provider": "CareSync Clinical Triage Engine",
        "structured_summary": structured_summary,
        "extracted_symptoms": symptom_tokens[:5],
        "duration": duration,
        "urgency_level": urgency,
        "recommended_specialty": matched_specialty,
        "care_advice": (
            "If experiencing chest pain, severe breathlessness, or fainting, trigger Emergency SOS immediately."
            if is_urgent
            else "Stay hydrated, track your temperature/vitals, and share this pre-visit summary when booking your slot."
        ),
        "disclaimer": "AI triage assists with specialist routing and is not a substitute for an in-person or video medical diagnosis.",
    }


async def analyze_symptoms(text: str, patient_context: Dict[str, Any]) -> Dict[str, Any]:
    prompt = f"""You are CareSync Clinical AI Assistant localized for Bengaluru, India.
Analyze the patient symptom description and return strict JSON with keys:
- structured_summary (string, concise clinical intake summary)
- extracted_symptoms (array of strings)
- duration (string)
- urgency_level (string: "Routine Consultation", "Priority — Book Same-Day Slot", or "Urgent — Consider Emergency SOS if severe")
- recommended_specialty (one of: "General Physician", "Cardiologist", "Endocrinologist", "Pulmonologist", "Dermatologist", "Pediatrician")
- care_advice (string, practical patient-safe next step)

Patient Context: {json.dumps(patient_context)}
Patient Input: {text}
"""
    gemini_result = await _call_gemini_json(prompt)
    if gemini_result and "recommended_specialty" in gemini_result:
        gemini_result["ai_provider"] = f"Gemini API ({GEMINI_MODEL})"
        gemini_result["disclaimer"] = (
            "AI triage assists with specialist routing and is not a substitute for a qualified doctor's diagnosis."
        )
        return gemini_result
    return _fallback_analyze_symptoms(text, patient_context)


def _fallback_explain_report(report_text: str) -> Dict[str, Any]:
    biomarkers: List[Dict[str, Any]] = []
    lines = [ln.strip() for ln in report_text.splitlines() if ln.strip()]

    for spec in BIOMARKER_CATALOG:
        for ln in lines:
            lower_ln = ln.lower()
            if any(re.search(pat, lower_ln) for pat in spec["patterns"]):
                after_colon = ln.split(":", 1)[1] if ":" in ln else ln
                num_match = re.search(r"(\d[\d,]*\.?\d*)", after_colon)
                if num_match:
                    val_str = num_match.group(1).replace(",", "")
                    try:
                        val = float(val_str)
                    except ValueError:
                        continue
                    if val > spec["high"]:
                        status = "High"
                        explanation = spec["explain_high"]
                    elif val < spec["low"]:
                        status = "Low"
                        explanation = spec["explain_low"]
                    else:
                        status = "Normal"
                        explanation = spec["explain_normal"]

                    biomarkers.append(
                        {
                            "name": spec["name"],
                            "value": f"{num_match.group(1)} {spec['unit']}",
                            "reference_range": spec["ref"],
                            "status": status,
                            "status_label": "Normal" if status == "Normal" else "Attention Needed",
                            "explanation": explanation,
                        }
                    )
                    break

    abnormal = [b for b in biomarkers if b["status"] != "Normal"]
    if not biomarkers:
        summary = (
            "We parsed your report text, though no standard numeric lab rows were detected automatically. "
            "Ensure values appear like 'Hemoglobin: 13.8 g/dL' or paste a full lab panel."
        )
        next_steps = ["Book a General Physician consultation to review the document directly."]
    elif abnormal:
        names = ", ".join(f"{b['name']} ({b['status']})" for b in abnormal)
        summary = (
            f"Found {len(biomarkers)} biomarkers: {len(abnormal)} flagged outside normal range ({names}), "
            f"and {len(biomarkers) - len(abnormal)} within normal limits."
        )
        next_steps = [
            "Discuss the flagged markers with a General Physician or relevant specialist.",
            "Compare with your previous baseline reports in your CareSync Digital Health Vault.",
            "Do not start or stop prescription medications without medical supervision.",
        ]
    else:
        summary = f"All {len(biomarkers)} extracted biomarkers appear within standard reference limits."
        next_steps = ["Continue routine preventive checkups and healthy lifestyle habits."]

    return {
        "ai_provider": "CareSync Lab Simplifier Engine",
        "overall_summary": summary,
        "biomarkers": biomarkers,
        "abnormal_count": len(abnormal),
        "recommended_next_steps": next_steps,
        "disclaimer": (
            "Medical Disclaimer: This AI explanation is for patient education only and is not a clinical diagnosis. "
            "Always confirm lab interpretations with a registered medical practitioner (NMC/KMC)."
        ),
    }


async def explain_medical_report(report_text: str) -> Dict[str, Any]:
    prompt = f"""You are CareSync Medical Report Simplifier.
Extract biomarkers from this lab report and return strict JSON with keys:
- overall_summary (string, plain-English 2-sentence summary)
- biomarkers (array of objects with: name, value, reference_range, status ("High"|"Low"|"Normal"), explanation)
- abnormal_count (integer)
- recommended_next_steps (array of strings)

Lab Report Text:
{report_text[:6000]}
"""
    gemini_result = await _call_gemini_json(prompt)
    if gemini_result and isinstance(gemini_result.get("biomarkers"), list):
        gemini_result["ai_provider"] = f"Gemini API ({GEMINI_MODEL})"
        gemini_result["disclaimer"] = (
            "Medical Disclaimer: This AI explanation is for patient education only and is not a clinical diagnosis. "
            "Always confirm lab interpretations with a registered medical practitioner."
        )
        return gemini_result
    return _fallback_explain_report(report_text)
