"""
Tests for the audit log: recording via @audited and GET /api/audit-log.
"""
from datetime import datetime, timedelta, timezone
from urllib.parse import quote

import pytest
from fastapi.routing import APIRoute

import audit
import main
from mock_data import purchase_orders


@pytest.fixture(autouse=True)
def reset_state():
    """Start every test with an empty log and no tasks/orders created by others."""
    po_snapshot = list(purchase_orders)
    audit.clear()
    main.tasks.clear()
    main.restock_orders.clear()
    yield
    audit.clear()
    main.tasks.clear()
    main.restock_orders.clear()
    purchase_orders[:] = po_snapshot


def create_task(client, title="Check supplier quote", **kwargs):
    payload = {"title": title, "priority": "high", "dueDate": "2026-12-20"}
    return client.post("/api/tasks", json=payload, **kwargs).json()


def entries(client, **params):
    response = client.get("/api/audit-log", params=params)
    assert response.status_code == 200
    return response.json()


class TestAuditRecording:
    """Each mutating endpoint leaves exactly one entry describing the change."""

    def test_every_mutating_route_is_audited(self):
        # Guards against a new POST/PATCH/PUT/DELETE route that forgets @audited
        mutating = [
            route for route in main.app.routes
            if isinstance(route, APIRoute) and route.methods & {"POST", "PUT", "PATCH", "DELETE"}
        ]
        assert mutating
        missing = [route.path for route in mutating if not hasattr(route.endpoint, "__audited__")]
        assert missing == []

    def test_create_task_logs_full_after_snapshot(self, client):
        task = create_task(client)

        [entry] = entries(client)["items"]
        assert entry["action"] == "create"
        assert entry["entity_type"] == "task"
        assert entry["entity_id"] == task["id"]
        assert entry["actor"] == audit.DEFAULT_ACTOR
        assert entry["summary"] == 'Created task "Check supplier quote"'
        changes = {c["field"]: c for c in entry["changes"]}
        assert changes["title"] == {"field": "title", "before": None, "after": "Check supplier quote"}
        assert changes["status"]["after"] == "pending"

    def test_toggle_task_logs_only_changed_field(self, client):
        task = create_task(client)
        client.patch(f"/api/tasks/{task['id']}")

        entry = entries(client)["items"][0]
        assert entry["action"] == "toggle"
        assert entry["entity_id"] == task["id"]
        assert entry["changes"] == [{"field": "status", "before": "pending", "after": "completed"}]
        assert entry["summary"] == 'Marked task "Check supplier quote" as completed'

    def test_delete_task_logs_before_snapshot(self, client):
        task = create_task(client)
        client.delete(f"/api/tasks/{task['id']}")

        entry = entries(client)["items"][0]
        assert entry["action"] == "delete"
        assert entry["entity_id"] == task["id"]
        assert all(c["after"] is None for c in entry["changes"])
        assert {"field": "title", "before": "Check supplier quote", "after": None} in entry["changes"]

    def test_purchase_order_create_is_logged(self, client):
        response = client.post("/api/purchase-orders", json={
            "backlog_item_id": "1",
            "supplier_name": "Acme Filters",
            "quantity": 350,
            "unit_cost": 12.5,
            "expected_delivery_date": "2026-12-24",
        })
        assert response.status_code == 201

        [entry] = entries(client)["items"]
        assert entry["entity_type"] == "purchase_order"
        assert entry["entity_id"] == response.json()["id"]
        assert "Acme Filters" in entry["summary"]

    def test_purchase_order_with_supplier_id_logs_supplier_name(self, client):
        response = client.post("/api/purchase-orders", json={
            "backlog_item_id": "1", "supplier_id": "SUP-006", "quantity": 10, "unit_cost": 1,
        })
        assert response.status_code == 201

        [entry] = entries(client)["items"]
        assert response.json()["supplier_name"] in entry["summary"]

    def test_restock_order_create_is_logged(self, client):
        sku = main.demand_forecasts[0]["item_sku"]
        response = client.post("/api/restock-orders", json={
            "budget": 1_000_000,
            "lines": [{"item_sku": sku, "quantity": 2}],
        })
        assert response.status_code == 201

        [entry] = entries(client)["items"]
        assert entry["entity_type"] == "restock_order"
        assert entry["entity_id"] == response.json()["id"]
        assert response.json()["order_number"] in entry["summary"]

    @pytest.mark.parametrize("request_args", [
        ("post", "/api/tasks", {"json": {"title": "  ", "dueDate": "2026-12-20"}}),
        ("patch", "/api/tasks/missing", {}),
        ("delete", "/api/tasks/missing", {}),
        ("post", "/api/restock-orders", {"json": {"budget": 10, "lines": []}}),
        ("post", "/api/purchase-orders", {"json": {
            "backlog_item_id": "nope", "supplier_name": "X", "quantity": 1,
            "unit_cost": 1, "expected_delivery_date": "2026-12-24"}}),
        ("post", "/api/purchase-orders", {"json": {
            "backlog_item_id": "1", "supplier_id": "SUP-999", "quantity": 1, "unit_cost": 1}}),
    ])
    def test_failed_requests_are_not_logged(self, client, request_args):
        method, url, kwargs = request_args
        response = getattr(client, method)(url, **kwargs)
        assert response.status_code >= 400
        assert entries(client)["total"] == 0

    def test_actor_comes_from_header(self, client):
        create_task(client, headers={"X-Actor": quote("田中 太郎")})
        create_task(client, headers={"X-Actor": "Jane Roe"})

        actors = [e["actor"] for e in entries(client)["items"]]
        assert actors == ["Jane Roe", "田中 太郎"]

    def test_actor_falls_back_to_demo_user(self, client):
        create_task(client, headers={"X-Actor": "   "})
        assert entries(client)["items"][0]["actor"] == audit.DEFAULT_ACTOR


class TestAuditLogEndpoint:
    """Filtering and pagination of GET /api/audit-log."""

    def test_empty_log(self, client):
        data = entries(client)
        assert data["items"] == []
        assert data["total"] == 0
        assert data["page"] == 1
        assert data["page_size"] == 20
        # Facets are known up front, before anything is logged
        assert set(data["entity_types"]) == {"task", "purchase_order", "restock_order"}
        assert set(data["actions"]) == {"create", "toggle", "delete"}

    def test_newest_first(self, client):
        first = create_task(client, title="First")
        second = create_task(client, title="Second")
        ids = [e["entity_id"] for e in entries(client)["items"]]
        assert ids == [second["id"], first["id"]]

    def test_filter_by_action_and_entity_type(self, client):
        task = create_task(client)
        client.patch(f"/api/tasks/{task['id']}")
        client.delete(f"/api/tasks/{task['id']}")

        assert [e["action"] for e in entries(client, action="toggle")["items"]] == ["toggle"]
        assert entries(client, entity_type="task")["total"] == 3
        assert entries(client, entity_type="task", action="all")["total"] == 3
        assert entries(client, entity_type="purchase_order")["total"] == 0

    def test_filter_by_date_range(self, client):
        create_task(client)
        now = datetime.now(timezone.utc)

        assert entries(client, start=(now - timedelta(minutes=5)).isoformat())["total"] == 1
        assert entries(client, end=(now - timedelta(minutes=5)).isoformat())["total"] == 0
        assert entries(client, start=(now + timedelta(minutes=5)).isoformat())["total"] == 0
        # Naive datetimes are read as UTC
        naive = (now - timedelta(minutes=5)).replace(tzinfo=None).isoformat()
        assert entries(client, start=naive)["total"] == 1

    def test_start_after_end_is_rejected(self, client):
        response = client.get("/api/audit-log", params={
            "start": "2026-12-10T00:00:00Z", "end": "2026-12-09T00:00:00Z"})
        assert response.status_code == 400

    def test_pagination(self, client):
        for i in range(5):
            create_task(client, title=f"Task {i}")

        page1 = entries(client, page=1, page_size=2)
        page3 = entries(client, page=3, page_size=2)
        assert page1["total"] == 5
        assert [e["summary"] for e in page1["items"]] == ['Created task "Task 4"', 'Created task "Task 3"']
        assert [e["summary"] for e in page3["items"]] == ['Created task "Task 0"']
        assert entries(client, page=4, page_size=2)["items"] == []

    @pytest.mark.parametrize("params", [{"page": 0}, {"page_size": 0}, {"page_size": 101}, {"start": "yesterday"}])
    def test_invalid_params(self, client, params):
        assert client.get("/api/audit-log", params=params).status_code == 422

    def test_timestamps_are_utc_iso(self, client):
        create_task(client)
        timestamp = entries(client)["items"][0]["timestamp"]
        assert timestamp.endswith("Z") or timestamp.endswith("+00:00")
        datetime.fromisoformat(timestamp.replace("Z", "+00:00"))
