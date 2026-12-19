from __future__ import annotations

from collections import defaultdict
from typing import Any


def _record(
    identifier: int,
    tenant: str,
    phone: str,
    city: str,
    property_type: str,
    society: str,
    unit: str,
    month: str,
    rent: int,
    electricity: int,
    gas: int,
    water: int,
    arrears: int,
    paid: int,
    days_overdue: int,
    area: int,
    value: int,
) -> dict[str, Any]:
    due = rent + electricity + gas + water + arrears
    return {
        "id": identifier,
        "tenant_name": tenant,
        "phone": phone,
        "city": city,
        "property_type": property_type,
        "society": society,
        "unit": unit,
        "month": month,
        "rent": rent,
        "electricity": electricity,
        "gas": gas,
        "water": water,
        "arrears": arrears,
        "amount_due": due,
        "amount_paid": paid,
        "balance": max(due - paid, 0),
        "payment_status": "Paid" if paid >= due else ("Partial" if paid else "Overdue"),
        "days_overdue": days_overdue,
        "occupied": True,
        "area_sqft": area,
        "estimated_value": value,
    }


DEMO_PORTFOLIO: list[dict[str, Any]] = [
    _record(1, "Ayesha Khan", "0300-555-0101", "Karachi", "Flat", "DHA", "DHA Phase 6 / A-12", "October 2026", 85000, 18200, 4200, 1800, 72000, 109200, 16, 1450, 25_000_000),
    _record(2, "Bilal Ahmed", "0301-555-0102", "Karachi", "Commercial", "Clifton", "Clifton / Shop 08", "October 2026", 145000, 28600, 0, 3200, 18000, 120000, 12, 2100, 48_000_000),
    _record(3, "Sana Malik", "0302-555-0103", "Karachi", "House", "PECHS", "PECHS / 44-B", "October 2026", 110000, 22100, 5600, 2400, 52000, 90000, 41, 1950, 37_000_000),
    _record(4, "Hamza Raza", "0303-555-0104", "Karachi", "Flat", "Gulshan-e-Iqbal", "Gulshan / C-4", "October 2026", 62000, 13800, 3300, 1400, 0, 80500, 0, 1100, 18_000_000),
    _record(5, "Zara Iqbal", "0304-555-0105", "Lahore", "House", "DHA", "DHA Lahore / H-21", "October 2026", 125000, 24400, 5100, 2600, 0, 157100, 0, 2400, 42_000_000),
    _record(6, "Usman Tariq", "0305-555-0106", "Lahore", "Flat", "Bahria Town", "Bahria / Tower 2-14", "October 2026", 72000, 16500, 3900, 1600, 12000, 65000, 18, 1250, 21_000_000),
    _record(7, "Mariam Shah", "0306-555-0107", "Lahore", "Commercial", "Gulberg", "Gulberg / Plaza 9", "October 2026", 180000, 34500, 0, 4100, 0, 218600, 0, 2800, 65_000_000),
    _record(8, "Daniyal Khan", "0307-555-0108", "Lahore", "House", "Johar Town", "Johar / 17-C", "October 2026", 95000, 20500, 4700, 2200, 38000, 50000, 36, 1850, 32_000_000),
    _record(9, "Noor Fatima", "0308-555-0109", "Islamabad", "Flat", "Bahria Town", "Bahria / E-704", "October 2026", 98000, 19300, 4400, 2000, 0, 123700, 0, 1550, 34_000_000),
    _record(10, "Saad Hussain", "0309-555-0110", "Islamabad", "House", "DHA", "DHA-2 / 91", "October 2026", 155000, 30200, 6200, 3100, 24000, 130000, 24, 2650, 58_000_000),
    _record(11, "Hira Javed", "0310-555-0111", "Islamabad", "Commercial", "Blue Area", "Blue Area / Suite 16", "October 2026", 210000, 39200, 0, 5000, 0, 254200, 0, 3300, 84_000_000),
    _record(12, "Omar Siddiqui", "0311-555-0112", "Islamabad", "Flat", "G-11", "G-11 / 3B", "October 2026", 68000, 14800, 3500, 1600, 67000, 40000, 55, 1180, 23_000_000),
    _record(13, "Ayesha Khan", "0300-555-0101", "Karachi", "Flat", "DHA", "DHA-6 / A-12", "September 2026", 85000, 14300, 4000, 1800, 0, 105100, 0, 1450, 25_000_000),
    _record(14, "Bilal Ahmed", "0301-555-0102", "Karachi", "Commercial", "Clifton", "Clifton / Shop 08", "September 2026", 145000, 22300, 0, 3200, 0, 170500, 0, 2100, 48_000_000),
    _record(15, "Zara Iqbal", "0304-555-0105", "Lahore", "House", "DHA", "DHA Lahore / H-21", "September 2026", 125000, 20100, 5000, 2600, 0, 152700, 0, 2400, 42_000_000),
    _record(16, "Noor Fatima", "0308-555-0109", "Islamabad", "Flat", "Bahria Town", "Bahria / E-704", "September 2026", 98000, 16500, 4200, 2000, 0, 120700, 0, 1550, 34_000_000),
    _record(17, "Sana Malik", "0302-555-0103", "Karachi", "House", "PECHS", "PECHS / 44-B", "August 2026", 110000, 17200, 5300, 2400, 22000, 100000, 8, 1950, 37_000_000),
    _record(18, "Mariam Shah", "0306-555-0107", "Lahore", "Commercial", "Gulberg", "Gulberg / Plaza 9", "August 2026", 180000, 29000, 0, 4100, 0, 213100, 0, 2800, 65_000_000),
]

AGENCIES = ["Lyntica Properties", "DHA Portfolio", "Citywide Rentals"]


def filter_portfolio(
    city: str = "All",
    property_type: str = "All",
    month: str = "All",
    payment_status: str = "All",
    agency: str = AGENCIES[0],
) -> list[dict[str, Any]]:
    rows = DEMO_PORTFOLIO
    if agency == "DHA Portfolio":
        rows = [row for row in rows if row["society"] == "DHA"]
    elif agency == "Citywide Rentals":
        rows = [row for row in rows if row["society"] != "DHA"]
    if city != "All":
        rows = [row for row in rows if row["city"] == city]
    if property_type != "All":
        rows = [row for row in rows if row["property_type"] == property_type]
    if month != "All":
        rows = [row for row in rows if row["month"] == month]
    if payment_status == "Critical":
        rows = [row for row in rows if row["balance"] and row["days_overdue"] > 30]
    elif payment_status != "All":
        rows = [row for row in rows if row["payment_status"] == payment_status]
    return [dict(row) for row in rows]


def build_analytics(rows: list[dict[str, Any]]) -> dict[str, Any]:
    billed = sum(row["amount_due"] for row in rows)
    collected = sum(min(row["amount_paid"], row["amount_due"]) for row in rows)
    pending = max(billed - collected, 0)
    rent_and_arrears = sum(row["rent"] + row["arrears"] for row in rows)
    utilities = sum(row["electricity"] + row["gas"] + row["water"] for row in rows)
    utility_recovered = sum(
        min(max(row["amount_paid"] - row["rent"] - row["arrears"], 0),
            row["electricity"] + row["gas"] + row["water"])
        for row in rows
    )

    monthly: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"month": "", "rent": 0, "electricity": 0, "gas": 0, "water": 0, "arrears": 0}
    )
    aging = {"Paid": 0, "Partial": 0, "Overdue (1–30 days)": 0, "Critical (30+ days)": 0}
    societies: dict[str, dict[str, float]] = defaultdict(lambda: {"yield": 0, "count": 0})

    for row in rows:
        bucket = monthly[row["month"]]
        bucket["month"] = row["month"][:3]
        for field in ("rent", "electricity", "gas", "water", "arrears"):
            bucket[field] += row[field]

        if row["payment_status"] == "Paid":
            aging["Paid"] += 1
        elif row["days_overdue"] > 30:
            aging["Critical (30+ days)"] += 1
        elif row["days_overdue"] > 0:
            aging["Overdue (1–30 days)"] += 1
        else:
            aging["Partial"] += 1

        society = societies[row["society"]]
        society["yield"] += row["rent"] * 12 / row["estimated_value"] * 100
        society["count"] += 1

    yield_by_society = [
        {"society": name, "yield": round(value["yield"] / value["count"], 2)}
        for name, value in sorted(societies.items())
    ]
    return {
        "kpis": {
            "billed": billed,
            "collected": collected,
            "pending": pending,
            "collection_efficiency": round(collected / billed * 100, 1) if billed else 0,
            "occupancy_rate": 100 if rows else 0,
            "utility_recovery_ratio": round(utility_recovered / utilities * 100, 1) if utilities else 0,
        },
        "monthly_breakdown": sorted(monthly.values(), key=lambda item: item["month"]),
        "aging": [{"name": name, "value": count} for name, count in aging.items()],
        "yield_by_society": yield_by_society,
        "total_tenants": len({row["tenant_name"] for row in rows}),
        "total_units": len(rows),
    }
