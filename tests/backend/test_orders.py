"""
Tests for the orders API: order identity, lookups and the month/quarter filters.
"""
from collections import Counter

import pytest


class TestOrdersEndpoints:
    """Test suite for order-related endpoints."""

    def test_order_ids_are_unique(self, client):
        """Every order has its own id, so /api/orders/{id} resolves to one order."""
        data = client.get("/api/orders").json()
        dupes = [k for k, v in Counter(o["id"] for o in data).items() if v > 1]
        assert dupes == [], f"Duplicate order ids: {dupes}"

    def test_order_numbers_are_unique(self, client):
        """Every order has its own order number."""
        data = client.get("/api/orders").json()
        dupes = [k for k, v in Counter(o["order_number"] for o in data).items() if v > 1]
        assert dupes == [], f"Duplicate order numbers: {dupes}"

    def test_get_order_by_id_returns_matching_order(self, client):
        """Looking up each order by id returns that exact order."""
        for order in client.get("/api/orders").json():
            response = client.get(f"/api/orders/{order['id']}")
            assert response.status_code == 200
            assert response.json() == order


    def test_get_all_orders(self, client):
        response = client.get("/api/orders")
        assert response.status_code == 200

        data = response.json()
        assert isinstance(data, list)
        assert len(data) > 0
        for field in ("id", "order_number", "customer", "items", "status", "order_date", "total_value"):
            assert field in data[0]

    def test_get_nonexistent_order(self, client):
        response = client.get("/api/orders/nonexistent-order-999")
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()

    def test_get_orders_by_warehouse(self, client):
        data = client.get("/api/orders?warehouse=Tokyo").json()
        assert len(data) > 0
        assert all(order["warehouse"] == "Tokyo" for order in data)

    def test_get_orders_by_status_is_case_insensitive(self, client):
        upper = client.get("/api/orders?status=Delivered").json()
        lower = client.get("/api/orders?status=delivered").json()
        assert len(upper) > 0
        assert [o["id"] for o in upper] == [o["id"] for o in lower]

    def test_get_orders_by_category_is_case_insensitive(self, client):
        upper = client.get("/api/orders?category=Sensors").json()
        lower = client.get("/api/orders?category=sensors").json()
        assert len(upper) > 0
        assert [o["id"] for o in upper] == [o["id"] for o in lower]

    def test_get_orders_multiple_filters(self, client):
        data = client.get("/api/orders?warehouse=London&status=Shipped&month=2025-03").json()
        for order in data:
            assert order["warehouse"] == "London"
            assert order["status"] == "Shipped"
            assert order["order_date"].startswith("2025-03")

    def test_get_orders_by_month(self, client):
        data = client.get("/api/orders?month=2025-02").json()
        assert len(data) > 0
        assert all(order["order_date"].startswith("2025-02") for order in data)

    @pytest.mark.parametrize("quarter,months", [
        ("Q1-2025", ("2025-01", "2025-02", "2025-03")),
        ("Q4-2025", ("2025-10", "2025-11", "2025-12")),
    ])
    def test_get_orders_by_quarter(self, client, quarter, months):
        data = client.get(f"/api/orders?month={quarter}").json()
        assert len(data) > 0
        assert all(order["order_date"][:7] in months for order in data)

    def test_quarters_partition_all_orders(self, client):
        """Every 2025 order falls in exactly one quarter."""
        total = len(client.get("/api/orders").json())
        by_quarter = sum(
            len(client.get(f"/api/orders?month=Q{q}-2025").json()) for q in range(1, 5)
        )
        assert by_quarter == total

    def test_unknown_quarter_returns_all_orders(self, client):
        """A quarter outside the known map does not filter anything."""
        all_orders = client.get("/api/orders").json()
        assert client.get("/api/orders?month=Q5-2025").json() == all_orders

    @pytest.mark.parametrize("params", ["month=all", "warehouse=all", "category=all", "status=all"])
    def test_all_value_disables_filter(self, client, params):
        assert client.get(f"/api/orders?{params}").json() == client.get("/api/orders").json()

    @pytest.mark.parametrize("params", [
        "warehouse=Atlantis",
        "category=Nothing",
        "status=Lost",
        "month=2030-01",
    ])
    def test_unmatched_filter_returns_empty_list(self, client, params):
        response = client.get(f"/api/orders?{params}")
        assert response.status_code == 200
        assert response.json() == []
