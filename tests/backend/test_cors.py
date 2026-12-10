"""
Tests for the CORS policy: only local dev origins may call the API from a browser.
"""
import pytest


def preflight(client, origin, method="POST", headers="content-type,x-actor"):
    return client.options(
        "/api/tasks",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": method,
            "Access-Control-Request-Headers": headers,
        },
    )


class TestCorsAllowedOrigins:
    @pytest.mark.parametrize("origin", [
        "http://localhost:3000",
        "http://localhost:3012",
        "http://localhost",
        "http://127.0.0.1:5173",
    ])
    def test_preflight_allows_local_origins(self, client, origin):
        response = preflight(client, origin)
        assert response.status_code == 200
        assert response.headers["access-control-allow-origin"] == origin

    @pytest.mark.parametrize("method", ["GET", "POST", "PATCH", "DELETE"])
    def test_preflight_allows_used_methods(self, client, method):
        response = preflight(client, "http://localhost:3000", method=method)
        assert response.status_code == 200
        assert method in response.headers["access-control-allow-methods"]

    def test_simple_request_echoes_local_origin(self, client):
        response = client.get("/api/inventory", headers={"Origin": "http://localhost:3000"})
        assert response.status_code == 200
        assert response.headers["access-control-allow-origin"] == "http://localhost:3000"

    def test_credentials_not_allowed(self, client):
        response = preflight(client, "http://localhost:3000")
        assert "access-control-allow-credentials" not in response.headers


class TestCorsRejectedOrigins:
    @pytest.mark.parametrize("origin", [
        "https://evil.example",
        "http://localhost.evil.example",
        "http://evil.example/http://localhost:3000",
        "https://localhost:3000",
        "http://192.168.1.10:3000",
        "null",
    ])
    def test_preflight_rejects_other_origins(self, client, origin):
        response = preflight(client, origin)
        assert response.status_code == 400
        assert "access-control-allow-origin" not in response.headers

    def test_simple_request_from_other_origin_gets_no_cors_header(self, client):
        response = client.get("/api/inventory", headers={"Origin": "https://evil.example"})
        assert "access-control-allow-origin" not in response.headers

    @pytest.mark.parametrize("method", ["PUT", "TRACE"])
    def test_preflight_rejects_unused_methods(self, client, method):
        response = preflight(client, "http://localhost:3000", method=method)
        assert response.status_code == 400

    def test_preflight_rejects_unlisted_headers(self, client):
        response = preflight(client, "http://localhost:3000", headers="authorization")
        assert response.status_code == 400
