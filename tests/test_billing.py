import unittest

from backend.ai import answer_portfolio_question
from backend.billing import BillRequest, calculate_bill, format_invoice
from backend.demo import filter_portfolio


class BillingTests(unittest.TestCase):
    def test_legacy_floor_rent_and_missing_utilities(self):
        bill = calculate_bill(BillRequest(tenant_name="A", month="October", floor="g"))
        self.assertEqual(bill.rent, 13_500)
        self.assertEqual(bill.total_due, 13_500)
        self.assertEqual(bill.electricity_status, "Bill Not Generated Yet!")
        self.assertEqual(bill.gas_status, "Bill Not Generated Yet!")
        self.assertEqual(bill.payment_status, "PARTIAL PAID (Remaining: 13500.0)")

    def test_totals_include_arrears_deposit_and_new_water_charge(self):
        bill = calculate_bill(BillRequest(
            tenant_name="B",
            month="October",
            floor="2",
            electricity=1200,
            gas=800,
            water=500,
            previous_balance=2000,
            security_deposit=3000,
            security_deposit_status="Pending",
            cash_received=10_000,
        ))
        self.assertEqual(bill.total_due, 22_500)
        self.assertEqual(bill.next_month_balance, 12_500)
        self.assertTrue(bill.payment_status.startswith("PARTIAL PAID"))

    def test_full_and_advance_payments_keep_legacy_sign_convention(self):
        exact = calculate_bill(BillRequest(
            tenant_name="C", month="October", floor="1", cash_received=14_000
        ))
        advance = calculate_bill(BillRequest(
            tenant_name="D", month="October", floor="1", cash_received=15_500
        ))
        self.assertEqual(exact.payment_status, "FULL PAID")
        self.assertEqual(exact.next_month_balance, 0)
        self.assertEqual(advance.payment_status, "ADVANCE PAID (Credit: 1500.0)")
        self.assertEqual(advance.next_month_balance, -1500)
        self.assertIn("NEXT MONTH BALANCE: PKR -1,500.00", format_invoice(advance))

    def test_demo_copilot_finds_phase_six_arrears_above_threshold(self):
        rows = filter_portfolio(month="October 2026")
        result = answer_portfolio_question(
            "Which tenants in DHA Phase 6 have arrears over PKR 50,000?", rows
        )
        self.assertEqual(result["mode"], "mock")
        self.assertIn("Ayesha Khan", result["answer"])
        self.assertNotIn("Saad Hussain", result["answer"])

    def test_agency_switcher_scopes_the_demo_portfolio(self):
        dha_rows = filter_portfolio(month="October 2026", agency="DHA Portfolio")
        citywide_rows = filter_portfolio(month="October 2026", agency="Citywide Rentals")
        self.assertTrue(dha_rows)
        self.assertTrue(all(row["society"] == "DHA" for row in dha_rows))
        self.assertTrue(all(row["society"] != "DHA" for row in citywide_rows))


if __name__ == "__main__":
    unittest.main()
