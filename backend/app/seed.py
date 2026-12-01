from datetime import date, timedelta
from sqlalchemy.orm import Session
from .models import (
    AmbulanceDriver,
    Appointment,
    BloodRequest,
    BloodStock,
    Doctor,
    DonationCamp,
    Hospital,
    InsuranceScheme,
    MedicalReport,
    MedicationReminder,
    Medicine,
    Patient,
    PharmacyOrder,
    Prescription,
    SOSAlert,
    SystemFlag,
)


def seed_database(db: Session, force: bool = False) -> None:
    """Seed ONLY real Bengaluru Hospitals and reference catalogs (zero fake user accounts)."""
    if not force:
        seeded_flag = db.query(SystemFlag).filter(SystemFlag.key == "hospitals_seeded_v2").first()
        if seeded_flag:
            return

    # Ensure Hospitals exist
    if not db.query(Hospital).first():
        hospitals = [
            Hospital(
                id=1,
                name="Victoria Hospital (BMCRI)",
                hospital_type="Government",
                area="K.R. Road, Fort, Bengaluru",
                address="Fort Rd, New Tharagupet, Bengaluru 560002",
                status="Available",
                unavailable_reason="",
                specialties=["General Medicine", "Cardiology", "Neurology", "Orthopedics"],
                accepted_schemes=["Ayushman Bharat (PM-JAY)", "Karnataka Yashasvini", "ABHA Cashless"],
                recommended_hospital_id=None,
            ),
            Hospital(
                id=2,
                name="Bowring and Lady Curzon Hospital",
                hospital_type="Government",
                area="Shivajinagar, Bengaluru",
                address="Lady Curzon Rd, Tasker Town, Shivajinagar, Bengaluru 560001",
                status="Available",
                unavailable_reason="",
                specialties=["General Medicine", "Pediatrics", "ENT", "Surgery"],
                accepted_schemes=["Ayushman Bharat (PM-JAY)", "Karnataka Yashasvini", "ABHA Cashless"],
                recommended_hospital_id=None,
            ),
            Hospital(
                id=3,
                name="Jayadeva Institute of Cardiovascular Sciences",
                hospital_type="Government",
                area="Bannerghatta Road, Jayanagar",
                address="Bannerghatta Main Rd, Phase 3, Jayanagar, Bengaluru 560069",
                status="Unavailable",
                unavailable_reason="OPD Slots Full Today",
                specialties=["Cardiology", "Cardiac Surgery"],
                accepted_schemes=["Ayushman Bharat (PM-JAY)", "Karnataka Yashasvini"],
                recommended_hospital_id=8,  # Refers Apollo Hospitals, Jayanagar (same area)
            ),
            Hospital(
                id=4,
                name="K.C. General Hospital",
                hospital_type="Government",
                area="Malleshwaram, Bengaluru",
                address="5th Cross Rd, Malleshwaram, Bengaluru 560003",
                status="Available",
                unavailable_reason="",
                specialties=["General Medicine", "Maternity", "Pediatrics"],
                accepted_schemes=["Ayushman Bharat (PM-JAY)", "Karnataka Yashasvini", "ABHA Cashless"],
                recommended_hospital_id=None,
            ),
            Hospital(
                id=5,
                name="SPARSH Hospital, RR Nagar",
                hospital_type="Private",
                area="Rajarajeshwari Nagar, Bengaluru",
                address="Ideal Homes Township, RR Nagar, Bengaluru 560098",
                status="Available",
                unavailable_reason="",
                specialties=["Orthopedics", "Emergency", "General Medicine", "Cardiology"],
                accepted_schemes=["Ayushman Bharat (PM-JAY)", "Star Health", "HDFC ERGO", "ICICI Lombard", "ABHA Cashless"],
                recommended_hospital_id=None,
            ),
            Hospital(
                id=6,
                name="BGS Gleneagles Global Hospital",
                hospital_type="Private",
                area="Kengeri, Bengaluru",
                address="67, Uttarahalli Main Rd, Kengeri, Bengaluru 560060",
                status="Available",
                unavailable_reason="",
                specialties=["Multi-Specialty", "Neurology", "Gastro", "Critical Care"],
                accepted_schemes=["Star Health", "HDFC ERGO", "ICICI Lombard", "ABHA Cashless"],
                recommended_hospital_id=None,
            ),
            Hospital(
                id=7,
                name="Atreum Speciality Hospital",
                hospital_type="Private",
                area="Rajarajeshwari Nagar, Bengaluru",
                address="BEML Layout 3rd Stage, RR Nagar, Bengaluru 560098",
                status="Unavailable",
                unavailable_reason="Temporarily Closed for Maintenance",
                specialties=["General Medicine", "Orthopedics", "Emergency"],
                accepted_schemes=["Star Health", "HDFC ERGO"],
                recommended_hospital_id=5,  # Refers SPARSH Hospital, RR Nagar
            ),
            Hospital(
                id=8,
                name="Apollo Hospitals, Jayanagar",
                hospital_type="Private",
                area="Jayanagar, Bengaluru",
                address="21/2, 14th Cross Rd, Jayanagar 3rd Block, Bengaluru 560011",
                status="Available",
                unavailable_reason="",
                specialties=["Cardiology", "Oncology", "Multi-Specialty"],
                accepted_schemes=["Ayushman Bharat (PM-JAY)", "Star Health", "HDFC ERGO", "ICICI Lombard", "ABHA Cashless"],
                recommended_hospital_id=None,
            ),
        ]
        db.add_all(hospitals)

    # Reference Medicine Catalog (for Online Pharmacy)
    if not db.query(Medicine).first():
        medicines = [
            Medicine(id=1, name="Dolo 650mg Tablet", generic_name="Paracetamol 650mg", category="Fever & Pain", manufacturer="Micro Labs Ltd (Bengaluru)", price_inr=33.0, mrp_inr=35.0, pack_size="Strip of 15 Tablets", requires_rx=False),
            Medicine(id=2, name="Pan-D Capsule", generic_name="Pantoprazole 40mg + Domperidone 30mg", category="Gastric Care", manufacturer="Alkem Laboratories", price_inr=188.0, mrp_inr=210.0, pack_size="Strip of 15 Capsules", requires_rx=True),
            Medicine(id=3, name="Telma 40mg Tablet", generic_name="Telmisartan 40mg", category="Cardiac & BP", manufacturer="Glenmark Pharmaceuticals", price_inr=218.0, mrp_inr=245.0, pack_size="Strip of 15 Tablets", requires_rx=True),
            Medicine(id=4, name="Shelcal 500mg Tablet", generic_name="Calcium 500mg + Vitamin D3 250 IU", category="Vitamins & Bone", manufacturer="Torrent Pharmaceuticals", price_inr=131.0, mrp_inr=144.0, pack_size="Strip of 15 Tablets", requires_rx=False),
            Medicine(id=5, name="Augmentin 625 Duo Tablet", generic_name="Amoxycillin 500mg + Clavulanic Acid 125mg", category="Antibiotics", manufacturer="GSK India", price_inr=201.0, mrp_inr=223.0, pack_size="Strip of 10 Tablets", requires_rx=True),
            Medicine(id=6, name="Glycomet-GP 1 Tablet", generic_name="Glimepiride 1mg + Metformin 500mg", category="Diabetes Care", manufacturer="USV Pvt Ltd", price_inr=142.0, mrp_inr=160.0, pack_size="Strip of 15 Tablets", requires_rx=True),
            Medicine(id=7, name="Montair LC Tablet", generic_name="Montelukast 10mg + Levocetirizine 5mg", category="Respiratory & Allergy", manufacturer="Cipla Ltd", price_inr=212.0, mrp_inr=238.0, pack_size="Strip of 15 Tablets", requires_rx=True),
            Medicine(id=8, name="Neurobion Forte Tablet", generic_name="Vitamin B-Complex Forte with B12", category="Vitamins & Nerve", manufacturer="Procter & Gamble Health", price_inr=41.0, mrp_inr=45.0, pack_size="Strip of 30 Tablets", requires_rx=False),
            Medicine(id=9, name="Allegra 120mg Tablet", generic_name="Fexofenadine 120mg", category="Allergy Relief", manufacturer="Sanofi India", price_inr=198.0, mrp_inr=220.0, pack_size="Strip of 10 Tablets", requires_rx=False),
            Medicine(id=10, name="Accu-Chek Active Test Strips", generic_name="Blood Glucose Monitoring Strips", category="Diagnostics & Devices", manufacturer="Roche Diabetes Care", price_inr=895.0, mrp_inr=1049.0, pack_size="Box of 50 Strips", requires_rx=False),
        ]
        db.add_all(medicines)

    # Reference Blood Bank Stock
    if not db.query(BloodStock).first():
        blood_groups = [
            ("A+", 18, "Victoria Govt Blood Centre", "K.R. Road, Bengaluru", 6),
            ("A-", 4, "Lions Blood Bank", "Jayanagar, Bengaluru", 5),
            ("B+", 24, "SPARSH Blood Centre", "RR Nagar, Bengaluru", 6),
            ("B-", 6, "Bowring Blood Bank", "Shivajinagar, Bengaluru", 5),
            ("O+", 29, "K.C. General Blood Bank", "Malleshwaram, Bengaluru", 8),
            ("O-", 2, "Rotary TTK Blood Bank", "Indiranagar, Bengaluru", 5),
            ("AB+", 11, "BGS Gleneagles Blood Centre", "Kengeri, Bengaluru", 5),
            ("AB-", 3, "Apollo Blood Bank", "Jayanagar, Bengaluru", 5),
        ]
        for idx, (bg, units, bank, loc, thresh) in enumerate(blood_groups, start=1):
            db.add(
                BloodStock(
                    id=idx,
                    blood_group=bg,
                    units_available=units,
                    bank_name=bank,
                    locality=loc,
                    critical_threshold=thresh,
                    last_updated="Live Inventory",
                )
            )

    # Reference Blood Donation Camps
    if not db.query(DonationCamp).first():
        today = date.today()
        camps = [
            DonationCamp(id=1, title="RR Nagar Community Blood Drive", organizer="SPARSH Hospital & CareSync", venue="RR Nagar Arch Grounds, Bengaluru", date=(today + timedelta(days=3)).isoformat(), time_range="09:00 AM – 03:30 PM", registered_count=12, is_registered=False),
            DonationCamp(id=2, title="Victoria BMCRI LifeSaver Camp", organizer="Indian Red Cross Society Karnataka", venue="Victoria Hospital Auditorium, Fort", date=(today + timedelta(days=7)).isoformat(), time_range="10:00 AM – 04:00 PM", registered_count=24, is_registered=False),
            DonationCamp(id=3, title="Jayanagar Sunday Blood Camp", organizer="Apollo Hospitals Jayanagar", venue="Jayanagar 3rd Block Hall", date=(today + timedelta(days=10)).isoformat(), time_range="08:30 AM – 02:00 PM", registered_count=19, is_registered=False),
        ]
        db.add_all(camps)

    # Reference Insurance & Govt Schemes
    if not db.query(InsuranceScheme).first():
        schemes = [
            InsuranceScheme(
                id=1,
                name="Ayushman Bharat (PM-JAY)",
                provider_type="Government",
                tag="PM-JAY",
                coverage_amount_inr="₹5,00,000 / family / year",
                description="India's flagship public health assurance scheme providing cashless secondary & tertiary care across empanelled Bengaluru hospitals.",
                eligibility="SECC-2011 & Arogya Karnataka eligible families",
                benefits=["Cashless hospitalization up to ₹5 Lakh", "1,949 medical & surgical packages", "Pre-existing diseases covered from Day 1"],
                participating_hospitals=["Victoria Hospital (BMCRI)", "Bowring and Lady Curzon Hospital", "K.C. General Hospital", "SPARSH Hospital, RR Nagar", "Apollo Hospitals, Jayanagar"],
            ),
            InsuranceScheme(
                id=2,
                name="Karnataka Yashasvini Health Scheme",
                provider_type="Government",
                tag="State Scheme",
                coverage_amount_inr="₹5,00,000 / family",
                description="Government of Karnataka cooperative health scheme offering cashless surgical and specialist care.",
                eligibility="Karnataka cooperative members & eligible residents",
                benefits=["800+ surgical procedures covered", "Cashless ICU & cardiac care", "Discounted specialist consults"],
                participating_hospitals=["Victoria Hospital (BMCRI)", "Bowring and Lady Curzon Hospital", "K.C. General Hospital"],
            ),
            InsuranceScheme(
                id=3,
                name="ABHA Digital Health ID",
                provider_type="Government",
                tag="ABHA Cashless",
                coverage_amount_inr="Unified Health Locker",
                description="14-digit Ayushman Bharat Health Account linking digital prescriptions and lab reports across India.",
                eligibility="All Indian residents",
                benefits=["Instant OPD registration", "Interoperable digital prescriptions & reports"],
                participating_hospitals=["Victoria Hospital (BMCRI)", "SPARSH Hospital, RR Nagar", "BGS Gleneagles Global Hospital", "Apollo Hospitals, Jayanagar"],
            ),
            InsuranceScheme(
                id=4,
                name="Star Health Medi Classic",
                provider_type="Private",
                tag="Star Health",
                coverage_amount_inr="₹3,00,000 – ₹15,00,000",
                description="Cashless private family health insurance accepted across leading Bengaluru specialty hospitals.",
                eligibility="Individuals aged 18–65 & family dependents",
                benefits=["Cashless hospitalization", "Day-care & teleconsultation cover", "200% restoration benefit"],
                participating_hospitals=["SPARSH Hospital, RR Nagar", "BGS Gleneagles Global Hospital", "Apollo Hospitals, Jayanagar"],
            ),
            InsuranceScheme(
                id=5,
                name="HDFC ERGO Optima Secure",
                provider_type="Private",
                tag="HDFC ERGO",
                coverage_amount_inr="₹5,00,000 – ₹2 Crore",
                description="2X coverage from Day 1 with zero-deduction consumables and cashless specialist consults.",
                eligibility="Indian residents aged 18–65 years",
                benefits=["2X Secure cover from Day 1", "Covers consumables & diagnostics"],
                participating_hospitals=["SPARSH Hospital, RR Nagar", "BGS Gleneagles Global Hospital", "Apollo Hospitals, Jayanagar"],
            ),
            InsuranceScheme(
                id=6,
                name="ICICI Lombard Health AdvantEdge",
                provider_type="Private",
                tag="ICICI Lombard",
                coverage_amount_inr="₹5,00,000 – ₹50,00,000",
                description="Cashless inpatient, emergency ambulance, and teleconsultation cover across Bengaluru network hospitals.",
                eligibility="Individuals & families",
                benefits=["Worldwide emergency cover", "Zero claim bonus", "Cashless OPD & ambulance"],
                participating_hospitals=["SPARSH Hospital, RR Nagar", "BGS Gleneagles Global Hospital", "Apollo Hospitals, Jayanagar"],
            ),
        ]
        db.add_all(schemes)

    db.merge(SystemFlag(key="hospitals_seeded_v2", value="true"))
    db.commit()

    # Keep PostgreSQL serial sequences synchronized after seeding explicit IDs
    if db.bind and db.bind.dialect.name == "postgresql":
        from sqlalchemy import text

        for tbl in ("hospitals", "medicines", "blood_stock", "donation_camps", "insurance_schemes"):
            try:
                db.execute(
                    text(
                        f"SELECT setval(pg_get_serial_sequence('{tbl}', 'id'), COALESCE((SELECT MAX(id) FROM {tbl}), 1))"
                    )
                )
            except Exception:
                pass
        db.commit()


def reset_database(db: Session, target: str = "all", mode: str = "empty") -> dict:
    """Wipe user/activity tables cleanly; hospitals & reference catalogs stay intact."""
    from sqlalchemy.orm.attributes import flag_modified

    db.merge(SystemFlag(key="hospitals_seeded_v2", value="true"))

    if mode == "empty":
        if target in ("all", "activity", "patients"):
            db.query(PharmacyOrder).delete()
            db.query(Prescription).delete()
            db.query(Appointment).delete()
            db.query(MedicationReminder).delete()
            db.query(MedicalReport).delete()
            db.query(SOSAlert).delete()
        if target in ("all", "activity"):
            db.query(BloodRequest).delete()
            for doc in db.query(Doctor).all():
                doc.slots = [{**s, "is_booked": False} for s in (doc.slots or [])]
                flag_modified(doc, "slots")
            for drv in db.query(AmbulanceDriver).all():
                drv.duty_status = "Available"
        if target in ("all", "doctors"):
            db.query(PharmacyOrder).delete()
            db.query(Prescription).delete()
            db.query(Appointment).delete()
            db.query(Doctor).delete()
        if target in ("all", "ambulances"):
            db.query(SOSAlert).delete()
            db.query(AmbulanceDriver).delete()
        if target in ("all", "patients"):
            db.query(Patient).delete()
        db.commit()
        return {"status": "wiped", "target": target, "mode": mode}

    # Restore Hospitals & Reference Catalogs (Zero Fake Users)
    db.query(PharmacyOrder).delete()
    db.query(Prescription).delete()
    db.query(Appointment).delete()
    db.query(MedicationReminder).delete()
    db.query(MedicalReport).delete()
    db.query(SOSAlert).delete()
    db.query(BloodRequest).delete()
    db.query(Patient).delete()
    db.query(Doctor).delete()
    db.query(AmbulanceDriver).delete()
    db.query(Hospital).delete()
    db.query(Medicine).delete()
    db.query(BloodStock).delete()
    db.query(DonationCamp).delete()
    db.query(InsuranceScheme).delete()
    db.commit()
    seed_database(db, force=True)
    return {"status": "restored_hospitals_only", "target": target, "mode": mode}
