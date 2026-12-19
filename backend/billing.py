from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Literal

from pydantic import BaseModel, Field

Floor = Literal["g", "1", "2"]
RENT_BY_FLOOR: dict[Floor, int] = {"g": 13_500, "1": 14_000, "2": 15_000}


class BillRequest(BaseModel):
    tenant_name: str = Field(min_length=1, max_length=120)
    contact: str = Field(default="", max_length=40)
    month: str = Field(min_length=1, max_length=30)
    floor: Floor = "g"
    electricity: float | None = Field(default=None, ge=0)
    gas: float | None = Field(default=None, ge=0)
    water: float | None = Field(default=None, ge=0)
    previous_balance: float = Field(default=0, ge=0)
    security_deposit: float = Field(default=0, ge=0)
    security_deposit_status: Literal["Paid", "Pending"] = "Paid"
    cash_received: float = Field(default=0, ge=0)


@dataclass(frozen=True)
class BillResult:
    tenant_name: str
    contact: str
    month: str
    floor: str
    rent: int
    electricity: float
    electricity_status: str
    gas: float
    gas_status: str
    water: float
    water_status: str
    previous_balance: float
    security_deposit: float
    security_deposit_status: str
    total_due: float
    cash_received: float
    next_month_balance: float
    payment_status: str

    def as_dict(self) -> dict[str, str | int | float]:
        return asdict(self)


def calculate_bill(request: BillRequest) -> BillResult:
    """Apply the legacy bill arithmetic, including deposit and advance-credit behavior."""
    electricity = request.electricity or 0.0
    gas = request.gas or 0.0
    water = request.water or 0.0
    total_due = (
        RENT_BY_FLOOR[request.floor]
        + electricity
        + gas
        + water
        + request.previous_balance
        + request.security_deposit
    )
    balance = total_due - request.cash_received
    if balance > 0:
        status = f"PARTIAL PAID (Remaining: {balance})"
    elif balance < 0:
        status = f"ADVANCE PAID (Credit: {abs(balance)})"
    else:
        status = "FULL PAID"

    return BillResult(
        tenant_name=request.tenant_name,
        contact=request.contact,
        month=request.month,
        floor=request.floor,
        rent=RENT_BY_FLOOR[request.floor],
        electricity=electricity,
        electricity_status="Generated" if request.electricity is not None else "Bill Not Generated Yet!",
        gas=gas,
        gas_status="Generated" if request.gas is not None else "Bill Not Generated Yet!",
        water=water,
        water_status="Generated" if request.water is not None else "Bill Not Generated Yet!",
        previous_balance=request.previous_balance,
        security_deposit=request.security_deposit,
        security_deposit_status=request.security_deposit_status,
        total_due=total_due,
        cash_received=request.cash_received,
        next_month_balance=balance,
        payment_status=status,
    )


def format_invoice(bill: BillResult) -> str:
    month = bill.month.capitalize()
    return f"""LYNTICA PROPERTY MANAGEMENT
Tenant: {bill.tenant_name.upper()}
Contact: {bill.contact}
Month: {month}
----------------------------------------
{month} Rent: PKR {bill.rent:,.2f}
Electricity: PKR {bill.electricity:,.2f} ({bill.electricity_status})
Gas: PKR {bill.gas:,.2f} ({bill.gas_status})
Water: PKR {bill.water:,.2f} ({bill.water_status})
Previous Arrears: PKR {bill.previous_balance:,.2f}
Security Deposit: PKR {bill.security_deposit:,.2f} ({bill.security_deposit_status})
----------------------------------------
TOTAL DUE: PKR {bill.total_due:,.2f}
CASH RECEIVED: PKR {bill.cash_received:,.2f}
PAYMENT STATUS: {bill.payment_status}
NEXT MONTH BALANCE: PKR {bill.next_month_balance:,.2f}
"""
