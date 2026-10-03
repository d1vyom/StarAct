"""Field-visit spreadsheet template and import (no sample rows in git)."""

from __future__ import annotations

from io import BytesIO

from openpyxl import Workbook, load_workbook
from sqlmodel import Session, select

from app.models import Business, TransportPartner
from app.services.fares import VEHICLE_FARES, VEHICLE_TYPES
from app.services.phone import normalize_phone

BUSINESS_HEADERS = [
    "name",
    "type",
    "category",
    "description",
    "address",
    "phone",
    "gst_number",
    "verification_state",
]
TRANSPORT_HEADERS = [
    "name",
    "phone",
    "vehicle_type",
    "service_area",
    "verified",
]


def build_template() -> bytes:
    wb = Workbook()
    businesses = wb.active
    businesses.title = "Businesses"
    businesses.append(BUSINESS_HEADERS)
    transporters = wb.create_sheet("Transporters")
    transporters.append(TRANSPORT_HEADERS)
    buf = BytesIO()
    wb.save(buf)
    return buf.getvalue()


def _cell(row: tuple, idx: int) -> str:
    if idx >= len(row) or row[idx] is None:
        return ""
    return str(row[idx]).strip()


def _truthy(value: str) -> bool:
    return value.lower() in {"1", "true", "yes", "y", "verified"}


def _verification_state(value: str) -> str:
    v = value.lower()
    if v in {"verified", "true", "yes", "y", "1"}:
        return "verified"
    if v in {"contacted"}:
        return "contacted"
    return "unverified"


def _find_business(session: Session, phone: str) -> Business | None:
    for b in session.exec(select(Business)).all():
        if normalize_phone(b.phone) == phone:
            return b
    return None


def _find_partner(session: Session, phone: str) -> TransportPartner | None:
    for p in session.exec(select(TransportPartner)).all():
        if normalize_phone(p.phone) == phone:
            return p
    return None


def import_workbook(session: Session, data: bytes, filename: str) -> dict:
    created_b = updated_b = created_t = updated_t = 0
    errors: list[str] = []

    if filename.lower().endswith(".csv"):
        import csv

        text = data.decode("utf-8-sig")
        reader = csv.DictReader(text.splitlines())
        for i, row in enumerate(reader, start=2):
            kind = (row.get("kind") or row.get("type") or "supplier").strip().lower()
            try:
                if kind == "transporter":
                    c, u = _upsert_transporter(
                        session,
                        name=row.get("name", ""),
                        phone=row.get("phone", ""),
                        vehicle_type=row.get("vehicle_type", "tempo"),
                        service_area=row.get("service_area", "Meerut"),
                        verified=row.get("verified", ""),
                    )
                    created_t += c
                    updated_t += u
                else:
                    c, u = _upsert_business(
                        session,
                        name=row.get("name", ""),
                        type_=row.get("type", kind) or "supplier",
                        category=row.get("category", "general"),
                        description=row.get("description", ""),
                        address=row.get("address", ""),
                        phone=row.get("phone", ""),
                        gst=row.get("gst_number", ""),
                        state=row.get("verification_state", ""),
                    )
                    created_b += c
                    updated_b += u
            except Exception as exc:  # noqa: BLE001 — collect row errors for the operator
                errors.append(f"CSV row {i}: {exc}")
        session.commit()
        return _result(created_b, updated_b, created_t, updated_t, errors)

    wb = load_workbook(BytesIO(data), data_only=True)
    if "Businesses" in wb.sheetnames:
        ws = wb["Businesses"]
        for i, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
            if not row or not any(row):
                continue
            try:
                c, u = _upsert_business(
                    session,
                    name=_cell(row, 0),
                    type_=_cell(row, 1) or "supplier",
                    category=_cell(row, 2) or "general",
                    description=_cell(row, 3),
                    address=_cell(row, 4),
                    phone=_cell(row, 5),
                    gst=_cell(row, 6),
                    state=_cell(row, 7),
                )
                created_b += c
                updated_b += u
            except Exception as exc:  # noqa: BLE001
                errors.append(f"Businesses row {i}: {exc}")

    if "Transporters" in wb.sheetnames:
        ws = wb["Transporters"]
        for i, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
            if not row or not any(row):
                continue
            try:
                c, u = _upsert_transporter(
                    session,
                    name=_cell(row, 0),
                    phone=_cell(row, 1),
                    vehicle_type=_cell(row, 2) or "tempo",
                    service_area=_cell(row, 3) or "Meerut",
                    verified=_cell(row, 4),
                )
                created_t += c
                updated_t += u
            except Exception as exc:  # noqa: BLE001
                errors.append(f"Transporters row {i}: {exc}")

    session.commit()
    return _result(created_b, updated_b, created_t, updated_t, errors)


def _result(cb: int, ub: int, ct: int, ut: int, errors: list[str]) -> dict:
    return {
        "businesses_created": cb,
        "businesses_updated": ub,
        "transporters_created": ct,
        "transporters_updated": ut,
        "errors": errors,
    }


def _upsert_business(
    session: Session,
    *,
    name: str,
    type_: str,
    category: str,
    description: str,
    address: str,
    phone: str,
    gst: str,
    state: str,
) -> tuple[int, int]:
    name = name.strip()
    phone_n = normalize_phone(phone)
    if len(name) < 2:
        raise ValueError("name is required")
    if len(phone_n) < 10:
        raise ValueError("phone must have at least 10 digits")
    type_n = type_.strip().lower()
    if type_n not in {"supplier", "buyer"}:
        type_n = "supplier"
    existing = _find_business(session, phone_n)
    ver = _verification_state(state)
    if existing:
        existing.name = name
        existing.type = type_n
        existing.category = category.strip() or existing.category
        existing.description = description
        existing.address = address
        existing.phone = phone.strip() or existing.phone
        existing.gst_number = gst
        existing.verification_state = ver
        existing.source = "import"
        session.add(existing)
        return 0, 1
    session.add(
        Business(
            name=name,
            type=type_n,
            category=category.strip() or "general",
            description=description,
            address=address,
            phone=phone.strip(),
            gst_number=gst,
            verification_state=ver if type_n != "buyer" else "verified",
            source="import",
        )
    )
    return 1, 0


def _upsert_transporter(
    session: Session,
    *,
    name: str,
    phone: str,
    vehicle_type: str,
    service_area: str,
    verified: str,
) -> tuple[int, int]:
    name = name.strip()
    phone_n = normalize_phone(phone)
    if len(name) < 2:
        raise ValueError("name is required")
    if len(phone_n) < 10:
        raise ValueError("phone must have at least 10 digits")
    vt = vehicle_type.strip().lower().replace(" ", "_").replace("-", "_")
    if vt not in VEHICLE_TYPES:
        raise ValueError(f"vehicle_type must be one of {list(VEHICLE_TYPES)}")
    existing = _find_partner(session, phone_n)
    is_verified = _truthy(verified)
    if existing:
        existing.name = name
        existing.phone = phone.strip() or existing.phone
        existing.vehicle_type = vt
        existing.service_area = service_area.strip() or "Meerut"
        existing.verified = is_verified
        existing.base_fare_per_km = VEHICLE_FARES[vt]
        session.add(existing)
        return 0, 1
    session.add(
        TransportPartner(
            name=name,
            phone=phone.strip(),
            vehicle_type=vt,
            service_area=service_area.strip() or "Meerut",
            verified=is_verified,
            base_fare_per_km=VEHICLE_FARES[vt],
        )
    )
    return 1, 0
