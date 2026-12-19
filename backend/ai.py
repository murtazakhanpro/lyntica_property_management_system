from __future__ import annotations

import json
import os
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from typing import Any


def _chat_completion(system_prompt: str, user_prompt: str) -> str:
    groq_key = os.getenv("GROQ_API_KEY")
    openai_key = os.getenv("OPENAI_API_KEY")
    if not groq_key and not openai_key:
        raise RuntimeError("No LLM API key is configured.")

    is_groq = bool(groq_key)
    endpoint = (
        "https://api.groq.com/openai/v1/chat/completions"
        if is_groq else "https://api.openai.com/v1/chat/completions"
    )
    payload = {
        "model": os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
        if is_groq else os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
        "temperature": 0.3,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }
    request = Request(
        endpoint,
        data=json.dumps(payload).encode(),
        headers={
            "Authorization": f"Bearer {groq_key or openai_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urlopen(request, timeout=20) as response:
            result = json.loads(response.read())
    except (HTTPError, URLError, TimeoutError) as error:
        raise RuntimeError(f"LLM request failed: {error}") from error
    return result["choices"][0]["message"]["content"].strip()


def answer_portfolio_question(question: str, rows: list[dict[str, Any]]) -> dict[str, str]:
    lowered = question.lower()
    if any(token in lowered for token in ("arrear", "overdue", "defaulter")):
        import re

        amount_match = re.search(
            r"(?:over|above|more than|exceeding)\s*(?:pkr|rs\.?|₨)?\s*([\d,]+)\s*(k\b)?",
            lowered,
        )
        threshold = 0
        if amount_match:
            threshold = int(amount_match.group(1).replace(",", ""))
            if amount_match.group(2):
                threshold *= 1000
        locations = {
            place
            for row in rows
            for place in (row["society"].lower(), row["city"].lower())
            if place in lowered
        }
        dha_phase_six = "dha phase 6" in lowered or "dha phase six" in lowered
        arrears_query = "arrear" in lowered
        filtered = [
            row for row in rows
            if (row["arrears"] if arrears_query else row["balance"]) > threshold
            and (not locations or row["society"].lower() in locations or row["city"].lower() in locations)
            and (not dha_phase_six or "dha phase 6" in row["unit"].lower())
        ]
        if filtered:
            names = ", ".join(
                f'{row["tenant_name"]} ({row["unit"]}: PKR {row["arrears"] if arrears_query else row["balance"]:,.0f})'
                for row in filtered[:8]
            )
            return {"mode": "mock", "answer": f"Matching accounts: {names}."}

    summary = {
        "rows": len(rows),
        "billed_pkr": sum(row["amount_due"] for row in rows),
        "collected_pkr": sum(min(row["amount_paid"], row["amount_due"]) for row in rows),
        "pending_pkr": sum(row["balance"] for row in rows),
        "cities": sorted({row["city"] for row in rows}),
        "societies": sorted({row["society"] for row in rows}),
    }
    if os.getenv("GROQ_API_KEY") or os.getenv("OPENAI_API_KEY"):
        answer = _chat_completion(
            "Answer portfolio questions concisely using only the supplied aggregate data. "
            "Do not invent tenant-level facts; say when the data cannot answer the question.",
            f"Question: {question}\nAggregate portfolio data: {json.dumps(summary)}",
        )
        return {"mode": "llm", "answer": answer}

    return {
        "mode": "mock",
        "answer": (
            f"The filtered portfolio contains {summary['rows']} ledger entries, "
            f"with PKR {summary['billed_pkr']:,.0f} billed, "
            f"PKR {summary['collected_pkr']:,.0f} collected, and "
            f"PKR {summary['pending_pkr']:,.0f} outstanding. "
            "Add a GROQ_API_KEY or OPENAI_API_KEY for broader natural-language analysis."
        ),
    }


def create_reminder(
    tenant_name: str,
    month: str,
    amount: float,
    language: str,
    tone: str,
    items: list[dict[str, Any]],
) -> dict[str, str]:
    itemized = "\n".join(f"- {item['label']}: PKR {item['amount']:,.0f}" for item in items)
    prompt = (
        f"Write a short {tone} rent payment reminder in {language}. "
        "Do not add legal claims or payment details not supplied. "
        "Address the tenant by name, include the month and amount, and keep it WhatsApp-ready.\n"
        f"Tenant: {tenant_name}\nMonth: {month}\nAmount due: PKR {amount:,.0f}\n{itemized}"
    )
    if os.getenv("GROQ_API_KEY") or os.getenv("OPENAI_API_KEY"):
        message = _chat_completion(
            "You write respectful property payment reminders for Pakistan. "
            "Use Roman Urdu when requested, not Urdu script unless explicitly requested.",
            prompt,
        )
        mode = "llm"
    else:
        if language == "Roman Urdu":
            message = (
                f"Assalam-o-alaikum {tenant_name}, {month} ka PKR {amount:,.0f} bill ada karna baqi hai. "
                "Meherbani farma kar jald payment kar dein. Shukriya, Lyntica."
            )
        else:
            greeting = "Dear" if tone == "polite" else "Hello"
            message = (
                f"{greeting} {tenant_name}, your {month} balance of PKR {amount:,.0f} is outstanding. "
                "Please arrange payment at your earliest convenience. Thank you, Lyntica."
            )
        mode = "mock"
    if items:
        message = f"{message}\n\n{itemized}"
    return {"mode": mode, "message": message}
