"""
Tests for task API endpoints.
"""
import pytest

import main


@pytest.fixture(autouse=True)
def reset_tasks():
    """Clear the in-memory tasks so each test starts empty."""
    main.tasks.clear()
    yield
    main.tasks.clear()


def create(client, **overrides):
    payload = {"title": "Check supplier quote", "priority": "high", "dueDate": "2026-12-20"}
    payload.update(overrides)
    return client.post("/api/tasks", json=payload)


class TestTaskEndpoints:
    """Test suite for task endpoints."""

    def test_get_tasks_empty(self, client):
        response = client.get("/api/tasks")
        assert response.status_code == 200
        assert response.json() == []

    def test_create_task(self, client):
        response = create(client, title="  Check supplier quote  ")
        assert response.status_code == 201

        task = response.json()
        assert task["title"] == "Check supplier quote"
        assert task["priority"] == "high"
        assert task["dueDate"] == "2026-12-20"
        assert task["status"] == "pending"
        # String ids keep API tasks apart from the client's numeric mock task ids
        assert isinstance(task["id"], str)

    def test_create_task_defaults_priority(self, client):
        response = client.post("/api/tasks", json={"title": "Audit", "dueDate": "2026-12-20"})
        assert response.status_code == 201
        assert response.json()["priority"] == "medium"

    def test_list_returns_newest_first(self, client):
        first = create(client, title="First").json()
        second = create(client, title="Second").json()

        ids = [t["id"] for t in client.get("/api/tasks").json()]
        assert ids == [second["id"], first["id"]]

    @pytest.mark.parametrize("overrides", [
        {"title": ""},
        {"title": "   "},
        {"priority": "urgent"},
        {"dueDate": "not-a-date"},
        {"dueDate": None},
    ])
    def test_create_task_rejects_invalid_input(self, client, overrides):
        response = create(client, **overrides)
        assert response.status_code in (400, 422)
        assert client.get("/api/tasks").json() == []

    def test_toggle_task(self, client):
        task = create(client).json()

        response = client.patch(f"/api/tasks/{task['id']}")
        assert response.status_code == 200
        assert response.json()["status"] == "completed"

        response = client.patch(f"/api/tasks/{task['id']}")
        assert response.json()["status"] == "pending"

    def test_toggle_unknown_task(self, client):
        assert client.patch("/api/tasks/missing").status_code == 404

    def test_delete_task(self, client):
        task = create(client).json()

        response = client.delete(f"/api/tasks/{task['id']}")
        assert response.status_code == 200
        assert client.get("/api/tasks").json() == []

    def test_delete_unknown_task(self, client):
        assert client.delete("/api/tasks/missing").status_code == 404
