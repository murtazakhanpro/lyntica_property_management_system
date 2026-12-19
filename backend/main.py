from __future__ import annotations

from urllib.parse import quote

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from backend.ai import answer_portfolio_question, create_reminder
from backend.billing import BillRequest, calculate_bill, format_invoice
from backend.demo import AGENCIES, DEMO_PORTFOLIO, build_analytics, filter_portfolio

app = FastAPI(title="Lyntica Property Management API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class QuestionRequest(BaseModel):
    question: str = Field(min_length=2, max_length=500)
    city: str = "All"
    property_type: str = "All"
    month: str = "All"
    payment_status: str = "All"
    agency: str = AGENCIES[0]


class ReminderRequest(BaseModel):
    tenant_name: str = Field(min_length=1, max_length=120)
    phone: str = Field(min_length=1, max_length=40)
    month: str = Field(min_length=1, max_length=30)
    amount: float = Field(gt=0)
    language: str = "English"
    tone: str = "polite"
    items: list[dict[str, str | float]] = Field(default_factory=list)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/portfolio")
def portfolio(
    city: str = "All",
    property_type: str = "All",
    month: str = "All",
    payment_status: str = "All",
    agency: str = Query(default=AGENCIES[0]),
) -> dict[str, object]:
    selected_agency = agency if agency in AGENCIES else AGENCIES[0]
    rows = filter_portfolio(city, property_type, month, payment_status, selected_agency)
    return {
        "agency": selected_agency,
        "agencies": AGENCIES,
        "months": list(dict.fromkeys(row["month"] for row in DEMO_PORTFOLIO)),
        "cities": sorted({row["city"] for row in DEMO_PORTFOLIO}),
        "property_types": sorted({row["property_type"] for row in DEMO_PORTFOLIO}),
        "rows": rows,
        **build_analytics(rows),
    }


@app.post("/api/bills")
def generate_bill(request: BillRequest) -> dict[str, object]:
    bill = calculate_bill(request)
    return {**bill.as_dict(), "invoice_text": format_invoice(bill)}


@app.post("/api/ask")
def ask(request: QuestionRequest) -> dict[str, str]:
    rows = filter_portfolio(
        request.city,
        request.property_type,
        request.month,
        request.payment_status,
        request.agency,
    )
    try:
        return answer_portfolio_question(request.question, rows)
    except RuntimeError as error:
        raise HTTPException(status_code=502, detail=str(error)) from error


@app.post("/api/reminders")
def reminder(request: ReminderRequest) -> dict[str, str]:
    if not request.phone.replace("+", "").replace("-", "").replace(" ", "").isdigit():
        raise HTTPException(status_code=422, detail="Enter a valid phone number for the WhatsApp link.")
    try:
        result = create_reminder(
            request.tenant_name,
            request.month,
            request.amount,
            request.language,
            request.tone,
            request.items,
        )
    except RuntimeError as error:
        raise HTTPException(status_code=502, detail=str(error)) from error
    digits = request.phone.replace("+", "").replace("-", "").replace(" ", "")
    return {**result, "whatsapp_url": f"https://wa.me/{digits}?text={quote(result['message'])}"}
