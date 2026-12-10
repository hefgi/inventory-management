"""
Tests for order identity in the orders API.
"""
from collections import Counter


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
