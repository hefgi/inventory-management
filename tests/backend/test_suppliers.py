"""
Tests for supplier API endpoints and the places that use supplier data
(inventory, demand forecasts, backlog, restock orders, purchase orders).
"""
from datetime import date, timedelta

import pytest

import main
from mock_data import purchase_orders


@pytest.fixture(autouse=True)
def reset_orders():
    """Restore the in-memory order lists so each test starts from the mock data."""
    po_snapshot = list(purchase_orders)
    main.restock_orders.clear()
    yield
    purchase_orders[:] = po_snapshot
    main.restock_orders.clear()


def suppliers_by_id(client):
    return {s["id"]: s for s in client.get("/api/suppliers").json()}


class TestSupplierEndpoints:
    """Test suite for /api/suppliers."""

    def test_get_all_suppliers(self, client):
        """Test getting all suppliers."""
        response = client.get("/api/suppliers")
        assert response.status_code == 200

        data = response.json()
        assert isinstance(data, list)
        assert len(data) > 0

        for supplier in data:
            for field in ("id", "name", "contact_name", "email", "phone", "country", "city",
                          "lead_time_days", "on_time_rate", "reliability", "item_count",
                          "categories", "status"):
                assert field in supplier
            assert isinstance(supplier["lead_time_days"], int)
            assert supplier["lead_time_days"] > 0
            assert 0 <= supplier["on_time_rate"] <= 100
            assert supplier["reliability"] in ("high", "medium", "low")
            assert supplier["status"] in ("active", "under_review")

    def test_supplier_on_time_rate_calculation(self, client):
        """Test that the on-time rate comes from the delivery counts."""
        for supplier in client.get("/api/suppliers").json():
            expected = supplier["on_time_deliveries"] / supplier["deliveries_last_12m"] * 100
            assert abs(supplier["on_time_rate"] - expected) < 0.1

    @pytest.mark.parametrize("rate,tier", [
        (100, "high"), (95, "high"), (94.9, "medium"), (85, "medium"), (84.9, "low"), (0, "low"),
    ])
    def test_reliability_tier_thresholds(self, rate, tier):
        """Test the reliability tier boundaries."""
        assert main.reliability_tier(rate) == tier

    def test_supplier_item_count_matches_inventory(self, client):
        """Test that item counts and categories match the inventory links."""
        inventory = client.get("/api/inventory").json()
        for supplier in client.get("/api/suppliers").json():
            items = [i for i in inventory if i["supplier_id"] == supplier["id"]]
            assert supplier["item_count"] == len(items)
            assert supplier["categories"] == sorted({i["category"] for i in items})

    def test_get_suppliers_by_status(self, client):
        """Test filtering suppliers by status."""
        response = client.get("/api/suppliers?status=under_review")
        assert response.status_code == 200
        data = response.json()
        assert len(data) > 0
        assert all(s["status"] == "under_review" for s in data)

        assert len(client.get("/api/suppliers?status=all").json()) == len(suppliers_by_id(client))

    def test_get_supplier_by_id(self, client):
        """Test getting a supplier with the items it supplies."""
        response = client.get("/api/suppliers/SUP-002")
        assert response.status_code == 200

        supplier = response.json()
        assert supplier["id"] == "SUP-002"
        assert len(supplier["items"]) == supplier["item_count"] > 0
        for item in supplier["items"]:
            assert item["supplier_id"] == "SUP-002"
            assert item["supplier_name"] == supplier["name"]

        expected_value = sum(i["quantity_on_hand"] * i["unit_cost"] for i in supplier["items"])
        assert abs(supplier["stock_value"] - expected_value) < 0.01
        expected_low = sum(1 for i in supplier["items"] if i["quantity_on_hand"] <= i["reorder_point"])
        assert supplier["low_stock_count"] == expected_low

    def test_get_nonexistent_supplier(self, client):
        """Test getting a supplier that doesn't exist."""
        response = client.get("/api/suppliers/SUP-999")
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()


class TestSupplierLinks:
    """Supplier data surfaced on other resources."""

    def test_every_inventory_item_has_a_known_supplier(self, client):
        """Test that inventory items carry their supplier's name and lead time."""
        suppliers = suppliers_by_id(client)
        for item in client.get("/api/inventory").json():
            supplier = suppliers[item["supplier_id"]]
            assert item["supplier_name"] == supplier["name"]
            assert item["supplier_lead_time_days"] == supplier["lead_time_days"]

    def test_inventory_item_detail_has_supplier(self, client):
        """Test that the single-item endpoint includes the supplier too."""
        item = client.get("/api/inventory/1").json()
        assert item["supplier_id"]
        assert item["supplier_name"]

    def test_demand_lead_time_comes_from_supplier(self, client):
        """Test that forecast lead times follow the supplier record."""
        suppliers = suppliers_by_id(client)
        for forecast in client.get("/api/demand").json():
            supplier = suppliers[forecast["supplier_id"]]
            assert forecast["supplier_name"] == supplier["name"]
            assert forecast["lead_time_days"] == supplier["lead_time_days"]

    def test_backlog_items_have_supplier(self, client):
        """Test that backlog items are linked to a supplier through their SKU."""
        suppliers = suppliers_by_id(client)
        for item in client.get("/api/backlog").json():
            supplier = suppliers[item["supplier_id"]]
            assert item["supplier_lead_time_days"] == supplier["lead_time_days"]

    def test_restock_lines_use_supplier_lead_time(self, client):
        """Test that restock lines name the supplier and take its lead time."""
        suppliers = suppliers_by_id(client)
        response = client.post("/api/restock-orders", json={
            "budget": 100000,
            "lines": [{"item_sku": "MTR-304", "quantity": 2}, {"item_sku": "FLT-405", "quantity": 5}],
        })
        assert response.status_code == 201
        order = response.json()
        for line in order["lines"]:
            supplier = suppliers[line["supplier_id"]]
            assert line["supplier_name"] == supplier["name"]
            assert line["lead_time_days"] == supplier["lead_time_days"]
        assert order["lead_time_days"] == max(l["lead_time_days"] for l in order["lines"])


class TestPurchaseOrdersWithSupplier:
    """Purchase orders raised against a known supplier."""

    def test_po_with_supplier_defaults_delivery_to_lead_time(self, client):
        """Test that a PO without a date is due after the supplier's lead time."""
        supplier = client.get("/api/suppliers/SUP-006").json()
        response = client.post("/api/purchase-orders", json={
            "backlog_item_id": "1", "supplier_id": "SUP-006", "quantity": 100, "unit_cost": 4.5,
        })
        assert response.status_code == 201

        po = response.json()
        assert po["supplier_id"] == "SUP-006"
        assert po["supplier_name"] == supplier["name"]
        expected = date.today() + timedelta(days=supplier["lead_time_days"])
        assert po["expected_delivery_date"] == expected.isoformat()

    def test_po_with_supplier_keeps_explicit_date(self, client):
        """Test that an explicit delivery date wins over the lead time."""
        response = client.post("/api/purchase-orders", json={
            "backlog_item_id": "1", "supplier_id": "SUP-006", "quantity": 100, "unit_cost": 4.5,
            "expected_delivery_date": "2027-01-15",
        })
        assert response.status_code == 201
        assert response.json()["expected_delivery_date"] == "2027-01-15"

    def test_po_unknown_supplier_rejected(self, client):
        response = client.post("/api/purchase-orders", json={
            "backlog_item_id": "1", "supplier_id": "SUP-999", "quantity": 1, "unit_cost": 1,
        })
        assert response.status_code == 400
        assert purchase_orders == []

    @pytest.mark.parametrize("payload", [
        # No supplier at all
        {"quantity": 1, "unit_cost": 1, "expected_delivery_date": "2027-01-15"},
        # Free-text supplier but no date to fall back on
        {"supplier_name": "Acme", "quantity": 1, "unit_cost": 1},
    ])
    def test_po_missing_supplier_or_date_rejected(self, client, payload):
        """Without a supplier_id, supplier_name and the date are required fields."""
        response = client.post("/api/purchase-orders", json={"backlog_item_id": "1", **payload})
        assert response.status_code == 422
        assert purchase_orders == []

    def test_po_blank_supplier_name_rejected(self, client):
        response = client.post("/api/purchase-orders", json={
            "backlog_item_id": "1", "supplier_name": "   ", "quantity": 1, "unit_cost": 1,
            "expected_delivery_date": "2027-01-15",
        })
        assert response.status_code == 400
        assert purchase_orders == []
