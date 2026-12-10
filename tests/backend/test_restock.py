"""
Tests for restocking API endpoints.
"""
from datetime import datetime, timedelta

import pytest

import main


@pytest.fixture(autouse=True)
def reset_restock_orders():
    """Clear the in-memory restock orders so each test starts empty."""
    main.restock_orders.clear()
    yield
    main.restock_orders.clear()


class TestRestockEndpoints:
    """Test suite for restocking-related endpoints."""

    def test_demand_forecasts_include_cost_and_lead_time(self, client):
        """Test that demand forecasts carry the pricing data restocking needs."""
        response = client.get("/api/demand")
        assert response.status_code == 200

        for forecast in response.json():
            assert isinstance(forecast["unit_cost"], (int, float))
            assert forecast["unit_cost"] > 0
            assert isinstance(forecast["lead_time_days"], int)
            assert forecast["lead_time_days"] > 0

    def test_get_restock_orders_empty(self, client):
        """Test that no restock orders exist before any are placed."""
        response = client.get("/api/restock-orders")
        assert response.status_code == 200
        assert response.json() == []

    def test_create_restock_order(self, client):
        """Test placing a restock order prices lines from server data."""
        forecasts = {f["item_sku"]: f for f in client.get("/api/demand").json()}

        response = client.post("/api/restock-orders", json={
            "budget": 5000,
            "lines": [
                {"item_sku": "WDG-001", "quantity": 100},
                {"item_sku": "FLT-405", "quantity": 50},
            ],
        })
        assert response.status_code == 201

        order = response.json()
        assert order["status"] == "Submitted"
        assert order["order_number"].startswith("RST-")
        assert order["budget"] == 5000
        assert len(order["lines"]) == 2

        expected_total = 0
        for line in order["lines"]:
            forecast = forecasts[line["item_sku"]]
            assert line["item_name"] == forecast["item_name"]
            assert line["unit_cost"] == forecast["unit_cost"]
            assert line["lead_time_days"] == forecast["lead_time_days"]
            assert abs(line["line_total"] - line["quantity"] * forecast["unit_cost"]) < 0.01
            expected_total += line["line_total"]
        assert abs(order["total_value"] - expected_total) < 0.01

    def test_restock_order_lead_time_is_longest_line(self, client):
        """Test that the order lead time and delivery date follow the slowest item."""
        forecasts = {f["item_sku"]: f for f in client.get("/api/demand").json()}

        response = client.post("/api/restock-orders", json={
            "budget": 5000,
            "lines": [
                {"item_sku": "FLT-405", "quantity": 10},
                {"item_sku": "CTL-330", "quantity": 1},
            ],
        })
        order = response.json()

        expected_days = max(forecasts["FLT-405"]["lead_time_days"], forecasts["CTL-330"]["lead_time_days"])
        assert order["lead_time_days"] == expected_days

        submitted = datetime.fromisoformat(order["submitted_date"])
        delivery = datetime.fromisoformat(order["expected_delivery"])
        assert delivery - submitted == timedelta(days=expected_days)

    def test_get_restock_orders_newest_first(self, client):
        """Test that placed orders are listed newest first."""
        for qty in (1, 2):
            client.post("/api/restock-orders", json={
                "budget": 1000,
                "lines": [{"item_sku": "GSK-203", "quantity": qty}],
            })

        data = client.get("/api/restock-orders").json()
        assert len(data) == 2
        assert data[0]["lines"][0]["quantity"] == 2
        assert data[1]["lines"][0]["quantity"] == 1

    def test_create_restock_order_over_budget(self, client):
        """Test that an order costing more than the budget is rejected."""
        response = client.post("/api/restock-orders", json={
            "budget": 100,
            "lines": [{"item_sku": "MTR-304", "quantity": 1}],
        })
        assert response.status_code == 400
        assert "budget" in response.json()["detail"].lower()
        assert client.get("/api/restock-orders").json() == []

    def test_create_restock_order_unknown_sku(self, client):
        """Test that an order for a SKU outside the forecast is rejected."""
        response = client.post("/api/restock-orders", json={
            "budget": 1000,
            "lines": [{"item_sku": "NOPE-999", "quantity": 1}],
        })
        assert response.status_code == 400
        assert "unknown sku" in response.json()["detail"].lower()

    def test_create_restock_order_empty_lines(self, client):
        """Test that an order with no lines is rejected."""
        response = client.post("/api/restock-orders", json={"budget": 1000, "lines": []})
        assert response.status_code == 400

    def test_create_restock_order_non_positive_quantity(self, client):
        """Test that zero or negative quantities are rejected."""
        response = client.post("/api/restock-orders", json={
            "budget": 1000,
            "lines": [{"item_sku": "GSK-203", "quantity": 0}],
        })
        assert response.status_code == 400

    def test_create_restock_order_duplicate_sku(self, client):
        """Test that a SKU listed twice in one order is rejected."""
        response = client.post("/api/restock-orders", json={
            "budget": 1000,
            "lines": [
                {"item_sku": "GSK-203", "quantity": 1},
                {"item_sku": "GSK-203", "quantity": 2},
            ],
        })
        assert response.status_code == 400

    def test_create_restock_order_total_equal_to_budget(self, client):
        """Test that an order costing exactly the budget is accepted."""
        cost = next(f["unit_cost"] for f in client.get("/api/demand").json() if f["item_sku"] == "MTR-304")
        response = client.post("/api/restock-orders", json={
            "budget": cost * 2,
            "lines": [{"item_sku": "MTR-304", "quantity": 2}],
        })
        assert response.status_code == 201

    def test_create_restock_order_negative_budget(self, client):
        """Test that a negative budget fails validation."""
        response = client.post("/api/restock-orders", json={
            "budget": -1,
            "lines": [{"item_sku": "GSK-203", "quantity": 1}],
        })
        assert response.status_code == 422

    def test_create_restock_order_ignores_client_price(self, client):
        """Test that a unit cost sent by the client does not change the price."""
        response = client.post("/api/restock-orders", json={
            "budget": 1000,
            "lines": [{"item_sku": "GSK-203", "quantity": 10, "unit_cost": 0.01}],
        })
        assert response.status_code == 201
        assert response.json()["lines"][0]["unit_cost"] != 0.01
