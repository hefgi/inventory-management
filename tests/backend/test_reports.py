"""
Tests for the report endpoints, cross-checked against the raw orders.
"""
from collections import Counter


class TestReportsEndpoints:
    """Test suite for quarterly and monthly reports."""

    def test_quarterly_reports(self, client):
        response = client.get("/api/reports/quarterly")
        assert response.status_code == 200

        data = response.json()
        assert [q["quarter"] for q in data] == ["Q1-2025", "Q2-2025", "Q3-2025", "Q4-2025"]
        for q in data:
            for field in ("total_orders", "total_revenue", "delivered_orders",
                          "avg_order_value", "fulfillment_rate"):
                assert field in q
            assert 0 <= q["fulfillment_rate"] <= 100
            assert q["delivered_orders"] <= q["total_orders"]

    def test_quarterly_totals_match_orders(self, client):
        orders = client.get("/api/orders").json()
        data = client.get("/api/reports/quarterly").json()

        assert sum(q["total_orders"] for q in data) == len(orders)
        assert abs(sum(q["total_revenue"] for q in data) - sum(o["total_value"] for o in orders)) < 0.01

    def test_quarterly_values_match_quarter_filter(self, client):
        for q in client.get("/api/reports/quarterly").json():
            orders = client.get(f"/api/orders?month={q['quarter']}").json()
            delivered = sum(1 for o in orders if o["status"] == "Delivered")

            assert q["total_orders"] == len(orders)
            assert q["delivered_orders"] == delivered
            assert abs(q["avg_order_value"] - q["total_revenue"] / len(orders)) < 0.01
            assert q["fulfillment_rate"] == round(delivered / len(orders) * 100, 1)

    def test_monthly_trends(self, client):
        response = client.get("/api/reports/monthly-trends")
        assert response.status_code == 200

        data = response.json()
        months = [m["month"] for m in data]
        assert months == sorted(months)
        assert len(months) == len(set(months))

    def test_monthly_trends_match_orders(self, client):
        orders = client.get("/api/orders").json()
        counts = Counter(o["order_date"][:7] for o in orders)

        for m in client.get("/api/reports/monthly-trends").json():
            assert m["order_count"] == counts[m["month"]]
            assert m["delivered_count"] <= m["order_count"]
        assert sum(m["order_count"] for m in client.get("/api/reports/monthly-trends").json()) == len(orders)

    def test_reports_respect_filters(self, client):
        """Filtered reports count the same orders as the filtered orders endpoint."""
        params = "warehouse=Tokyo&status=Delivered"
        orders = client.get(f"/api/orders?{params}").json()

        quarterly = client.get(f"/api/reports/quarterly?{params}").json()
        monthly = client.get(f"/api/reports/monthly-trends?{params}").json()
        assert len(orders) > 0
        assert sum(q["total_orders"] for q in quarterly) == len(orders)
        assert sum(m["order_count"] for m in monthly) == len(orders)
