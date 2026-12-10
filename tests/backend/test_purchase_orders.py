"""
Tests for purchase order API endpoints.
"""
import pytest

from mock_data import purchase_orders


@pytest.fixture(autouse=True)
def reset_purchase_orders():
    """Restore the shared purchase order list after each test."""
    snapshot = list(purchase_orders)
    yield
    purchase_orders[:] = snapshot


def po_payload(**overrides):
    payload = {
        "backlog_item_id": "1",
        "supplier_name": "Acme Filters",
        "quantity": 350,
        "unit_cost": 12.5,
        "expected_delivery_date": "2026-12-24",
        "notes": "Rush order",
    }
    payload.update(overrides)
    return payload


class TestPurchaseOrderEndpoints:
    """Test suite for purchase order endpoints."""

    def test_create_purchase_order(self, client):
        response = client.post("/api/purchase-orders", json=po_payload())
        assert response.status_code == 201

        po = response.json()
        assert po["id"]
        assert po["backlog_item_id"] == "1"
        assert po["supplier_name"] == "Acme Filters"
        assert po["quantity"] == 350
        assert po["unit_cost"] == 12.5
        assert po["expected_delivery_date"] == "2026-12-24"
        assert po["status"] == "Pending"
        assert po["created_date"]
        assert po["notes"] == "Rush order"

    def test_get_purchase_order_by_backlog_item(self, client):
        created = client.post("/api/purchase-orders", json=po_payload()).json()

        response = client.get("/api/purchase-orders/1")
        assert response.status_code == 200
        assert response.json() == created

    def test_get_purchase_order_not_found(self, client):
        assert client.get("/api/purchase-orders/1").status_code == 404

    def test_backlog_reflects_purchase_order(self, client):
        created = client.post("/api/purchase-orders", json=po_payload()).json()

        backlog = {b["id"]: b for b in client.get("/api/backlog").json()}
        assert backlog["1"]["has_purchase_order"] is True
        assert backlog["1"]["purchase_order_id"] == created["id"]
        assert backlog["2"]["has_purchase_order"] is False
        assert backlog["2"]["purchase_order_id"] is None

    def test_duplicate_purchase_order_rejected(self, client):
        assert client.post("/api/purchase-orders", json=po_payload()).status_code == 201

        response = client.post("/api/purchase-orders", json=po_payload())
        assert response.status_code == 409
        assert len(purchase_orders) == 1

    def test_unknown_backlog_item(self, client):
        response = client.post("/api/purchase-orders", json=po_payload(backlog_item_id="9999"))
        assert response.status_code == 404

    @pytest.mark.parametrize("overrides", [
        {"supplier_name": ""},
        {"quantity": 0},
        {"quantity": -5},
        {"unit_cost": -1},
        {"expected_delivery_date": "soon"},
    ])
    def test_invalid_purchase_order_rejected(self, client, overrides):
        response = client.post("/api/purchase-orders", json=po_payload(**overrides))
        assert response.status_code == 422
        assert purchase_orders == []

    def test_blank_supplier_name_rejected(self, client):
        """A whitespace-only supplier must not create a PO with an empty name."""
        response = client.post("/api/purchase-orders", json=po_payload(supplier_name="   "))
        assert response.status_code == 400
        assert purchase_orders == []
