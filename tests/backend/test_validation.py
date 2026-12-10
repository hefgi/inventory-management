"""
Edge-case validation tests for the write endpoints (purchase orders, tasks,
restock orders): malformed bodies, wrong types and non-finite numbers.
"""
import pytest

import main
from mock_data import purchase_orders

JSON = {"content-type": "application/json"}


@pytest.fixture(autouse=True)
def reset_state():
    """Snapshot every in-memory list the write endpoints touch."""
    saved = (list(purchase_orders), list(main.tasks), list(main.restock_orders))
    yield
    purchase_orders[:], main.tasks[:], main.restock_orders[:] = saved


@pytest.fixture
def lenient_client():
    """Client that returns 500 responses instead of raising, to assert on them."""
    from fastapi.testclient import TestClient
    with TestClient(main.app, raise_server_exceptions=False) as c:
        yield c


PO = {
    "backlog_item_id": "1",
    "supplier_name": "Acme Filters",
    "quantity": 5,
    "unit_cost": 2.5,
    "expected_delivery_date": "2026-12-20",
}


class TestPurchaseOrderValidation:
    @pytest.mark.parametrize("missing", list(PO))
    def test_missing_required_field(self, client, missing):
        body = {k: v for k, v in PO.items() if k != missing}
        assert client.post("/api/purchase-orders", json=body).status_code == 422

    @pytest.mark.parametrize("overrides", [
        {"quantity": 2.5},
        {"quantity": "five"},
        {"unit_cost": "cheap"},
        {"expected_delivery_date": "2026-13-01"},
    ])
    def test_wrong_types_rejected(self, client, overrides):
        before = len(purchase_orders)
        assert client.post("/api/purchase-orders", json={**PO, **overrides}).status_code == 422
        assert len(purchase_orders) == before

    def test_supplier_name_is_trimmed_and_notes_kept(self, client):
        response = client.post("/api/purchase-orders",
                               json={**PO, "supplier_name": "  Acme  ", "notes": "rush"})
        assert response.status_code == 201
        assert response.json()["supplier_name"] == "Acme"
        assert response.json()["notes"] == "rush"

    def test_supplier_id_replaces_name_and_date(self, client):
        """A known supplier names the PO and supplies the delivery date."""
        body = {k: v for k, v in PO.items() if k not in ("supplier_name", "expected_delivery_date")}
        response = client.post("/api/purchase-orders", json={**body, "supplier_id": "SUP-006"})
        assert response.status_code == 201
        assert response.json()["supplier_name"] == main.find_supplier("SUP-006")["name"]
        assert response.json()["expected_delivery_date"]

    def test_supplier_id_wins_over_free_text_name(self, client):
        response = client.post("/api/purchase-orders",
                               json={**PO, "supplier_id": "SUP-006", "supplier_name": "Someone else"})
        assert response.status_code == 201
        assert response.json()["supplier_name"] == main.find_supplier("SUP-006")["name"]

    def test_unknown_supplier_id_rejected(self, client):
        before = len(purchase_orders)
        response = client.post("/api/purchase-orders", json={**PO, "supplier_id": "SUP-999"})
        assert response.status_code == 400
        assert len(purchase_orders) == before

    def test_zero_unit_cost_allowed(self, client):
        assert client.post("/api/purchase-orders", json={**PO, "unit_cost": 0}).status_code == 201

    def test_malformed_json(self, client):
        assert client.post("/api/purchase-orders", content="{", headers=JSON).status_code == 422

    @pytest.mark.xfail(strict=True, reason="Known bug: NaN is rejected but the 422 body cannot be serialized, so the server returns 500")
    def test_nan_unit_cost_returns_422(self, lenient_client):
        body = '{"backlog_item_id":"1","supplier_name":"A","quantity":1,"unit_cost":NaN,"expected_delivery_date":"2026-12-20"}'
        response = lenient_client.post("/api/purchase-orders", content=body, headers=JSON)
        assert response.status_code == 422

    def test_nan_unit_cost_never_stored(self, lenient_client):
        before = len(purchase_orders)
        body = '{"backlog_item_id":"1","supplier_name":"A","quantity":1,"unit_cost":NaN,"expected_delivery_date":"2026-12-20"}'
        assert lenient_client.post("/api/purchase-orders", content=body, headers=JSON).status_code >= 400
        assert len(purchase_orders) == before


class TestTaskValidation:
    def test_title_is_trimmed(self, client):
        response = client.post("/api/tasks", json={"title": "  Call supplier  ", "dueDate": "2026-12-20"})
        assert response.status_code == 201
        assert response.json()["title"] == "Call supplier"

    def test_client_cannot_set_status_or_id(self, client):
        response = client.post("/api/tasks", json={
            "title": "x", "dueDate": "2026-12-20", "status": "completed", "id": "1",
        })
        assert response.status_code == 201
        assert response.json()["status"] == "pending"
        assert response.json()["id"] != "1"

    def test_missing_title(self, client):
        assert client.post("/api/tasks", json={"dueDate": "2026-12-20"}).status_code == 422

    def test_ids_are_unique(self, client):
        body = {"title": "same", "dueDate": "2026-12-20"}
        first = client.post("/api/tasks", json=body).json()["id"]
        second = client.post("/api/tasks", json=body).json()["id"]
        assert first != second

    def test_delete_only_removes_target(self, client):
        keep = client.post("/api/tasks", json={"title": "keep", "dueDate": "2026-12-20"}).json()
        drop = client.post("/api/tasks", json={"title": "drop", "dueDate": "2026-12-20"}).json()

        client.delete(f"/api/tasks/{drop['id']}")
        remaining = [t["id"] for t in client.get("/api/tasks").json()]
        assert keep["id"] in remaining
        assert drop["id"] not in remaining


class TestRestockValidation:
    def test_missing_lines(self, client):
        assert client.post("/api/restock-orders", json={"budget": 1000}).status_code == 422

    def test_missing_budget(self, client):
        body = {"lines": [{"item_sku": "GSK-203", "quantity": 1}]}
        assert client.post("/api/restock-orders", json=body).status_code == 422

    def test_negative_quantity(self, client):
        body = {"budget": 1000, "lines": [{"item_sku": "GSK-203", "quantity": -3}]}
        assert client.post("/api/restock-orders", json=body).status_code == 400

    def test_bad_line_rejects_whole_order(self, client):
        """A valid line next to an unknown SKU must not create a partial order."""
        before = len(main.restock_orders)
        body = {"budget": 100000, "lines": [
            {"item_sku": "GSK-203", "quantity": 1},
            {"item_sku": "NOPE-1", "quantity": 1},
        ]}
        assert client.post("/api/restock-orders", json=body).status_code == 400
        assert len(main.restock_orders) == before

    def test_order_numbers_are_sequential(self, client):
        main.restock_orders.clear()
        body = {"budget": 100000, "lines": [{"item_sku": "GSK-203", "quantity": 1}]}
        first = client.post("/api/restock-orders", json=body).json()
        second = client.post("/api/restock-orders", json=body).json()
        assert first["order_number"].endswith("-0001")
        assert second["order_number"].endswith("-0002")

    @pytest.mark.parametrize("value", ["NaN", "Infinity"])
    def test_non_finite_budget_never_stored(self, lenient_client, value):
        before = len(main.restock_orders)
        body = '{"budget":%s,"lines":[{"item_sku":"GSK-203","quantity":1}]}' % value
        assert lenient_client.post("/api/restock-orders", content=body, headers=JSON).status_code >= 400
        assert len(main.restock_orders) == before
