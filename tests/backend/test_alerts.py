"""
Tests for the low-stock alerts endpoint.
"""
import pytest

import main


def make_item(sku, on_hand, reorder_point, warehouse="Tokyo", category="Sensors"):
    return {
        "id": sku,
        "sku": sku,
        "name": f"Item {sku}",
        "category": category,
        "warehouse": warehouse,
        "quantity_on_hand": on_hand,
        "reorder_point": reorder_point,
        "unit_cost": 10.0,
        "location": "A-1",
        "last_updated": "2025-09-30T10:30:00",
    }


def make_forecast(sku, forecasted_demand, lead_time_days):
    return {
        "id": sku,
        "item_sku": sku,
        "item_name": f"Item {sku}",
        "current_demand": forecasted_demand,
        "forecasted_demand": forecasted_demand,
        "trend": "stable",
        "period": "Next 30 days",
        "unit_cost": 10.0,
        "lead_time_days": lead_time_days,
    }


@pytest.fixture
def fake_data(monkeypatch):
    """Swap in a small, controlled dataset covering every alert case."""
    items = [
        make_item("OK-1", on_hand=500, reorder_point=100),            # healthy, no forecast
        make_item("LOW-1", on_hand=40, reorder_point=100),            # below reorder point
        make_item("EDGE-1", on_hand=100, reorder_point=100),          # exactly at reorder point
        make_item("ZERO-1", on_hand=0, reorder_point=50, warehouse="London"),  # out of stock
        # 300 on hand, 600/30 = 20 a day -> 15 days of cover, lead time 10 -> warning
        make_item("PROJ-1", on_hand=300, reorder_point=50, category="Motors"),
        # 100 on hand, 20 a day -> 5 days of cover, lead time 10 -> critical
        make_item("PROJ-2", on_hand=100, reorder_point=50, warehouse="London"),
        # 3000 on hand, 20 a day -> 150 days of cover -> no alert
        make_item("FAR-1", on_hand=3000, reorder_point=50),
    ]
    forecasts = [
        make_forecast("PROJ-1", 600, 10),
        make_forecast("PROJ-2", 600, 10),
        make_forecast("FAR-1", 600, 10),
    ]
    monkeypatch.setattr(main, "inventory_items", items)
    monkeypatch.setattr(main, "demand_forecasts", forecasts)
    return items, forecasts


def alerts_by_sku(response):
    return {a["sku"]: a for a in response.json()["alerts"]}


class TestLowStockAlerts:
    """Test suite for GET /api/alerts/low-stock."""

    def test_real_data_flags_items_at_or_below_reorder_point(self, client):
        """Every real item at or below its reorder point appears in the alerts."""
        response = client.get("/api/alerts/low-stock")
        assert response.status_code == 200
        data = response.json()

        expected = {
            (i["sku"], i["warehouse"])
            for i in main.inventory_items
            if i["quantity_on_hand"] <= i["reorder_point"]
        }
        flagged = {
            (a["sku"], a["warehouse"])
            for a in data["alerts"]
            if "below_reorder_point" in a["reasons"]
        }
        assert flagged == expected
        assert data["total"] == len(data["alerts"])
        assert data["horizon_days"] == 30

    def test_count_matches_dashboard_low_stock(self, client):
        """The nav badge and the dashboard low-stock KPI agree on reorder breaches."""
        alerts = client.get("/api/alerts/low-stock").json()["alerts"]
        summary = client.get("/api/dashboard/summary").json()
        below = [a for a in alerts if "below_reorder_point" in a["reasons"]]
        assert len(below) == summary["low_stock_items"]

    def test_reorder_point_rules(self, client, fake_data):
        """At or below the reorder point alerts, above it does not."""
        alerts = alerts_by_sku(client.get("/api/alerts/low-stock"))

        assert "OK-1" not in alerts
        assert alerts["LOW-1"]["reasons"] == ["below_reorder_point"]
        assert alerts["LOW-1"]["shortfall"] == 60
        assert alerts["LOW-1"]["severity"] == "warning"
        assert alerts["LOW-1"]["restockable"] is False
        assert alerts["LOW-1"]["days_until_stockout"] is None

        assert alerts["EDGE-1"]["shortfall"] == 0
        assert alerts["ZERO-1"]["severity"] == "critical"

    def test_projected_stockout_uses_forecast(self, client, fake_data):
        """Items above reorder point still alert when the forecast runs them out."""
        alerts = alerts_by_sku(client.get("/api/alerts/low-stock"))

        proj = alerts["PROJ-1"]
        assert proj["reasons"] == ["projected_stockout"]
        assert proj["days_until_stockout"] == 15.0
        assert proj["lead_time_days"] == 10
        assert proj["severity"] == "warning"
        assert proj["shortfall"] == 0
        assert proj["restockable"] is True

        # Runs out (5 days) before a restock could arrive (10 days)
        assert alerts["PROJ-2"]["severity"] == "critical"
        assert "FAR-1" not in alerts

    def test_horizon_days_widens_projection(self, client, fake_data):
        """A longer horizon catches items with more days of cover."""
        short = alerts_by_sku(client.get("/api/alerts/low-stock?horizon_days=10"))
        assert "PROJ-1" not in short

        long = client.get("/api/alerts/low-stock?horizon_days=200")
        assert long.json()["horizon_days"] == 200
        assert "FAR-1" in alerts_by_sku(long)

    def test_sorted_critical_first(self, client, fake_data):
        """Critical alerts come before warnings, lowest stock ratio first."""
        data = client.get("/api/alerts/low-stock").json()
        severities = [a["severity"] for a in data["alerts"]]
        assert severities == sorted(severities, key=lambda s: s != "critical")
        assert data["alerts"][0]["sku"] == "ZERO-1"
        assert data["critical"] == 2
        assert data["total"] == 5

    @pytest.mark.parametrize(
        "query, expected",
        [
            ("warehouse=London", {"ZERO-1", "PROJ-2"}),
            ("category=motors", {"PROJ-1"}),
            ("warehouse=all&category=all", {"LOW-1", "EDGE-1", "ZERO-1", "PROJ-1", "PROJ-2"}),
            ("warehouse=Nowhere", set()),
        ],
    )
    def test_filters(self, client, fake_data, query, expected):
        """Warehouse and category filters behave like the inventory endpoint."""
        response = client.get(f"/api/alerts/low-stock?{query}")
        assert response.status_code == 200
        assert set(alerts_by_sku(response)) == expected

    @pytest.mark.parametrize("horizon", ["0", "-5", "366", "abc"])
    def test_invalid_horizon_rejected(self, client, horizon):
        """horizon_days must be a whole number of days between 1 and 365."""
        response = client.get(f"/api/alerts/low-stock?horizon_days={horizon}")
        assert response.status_code == 422

    def test_does_not_mutate_inventory(self, client, fake_data):
        """Building alerts leaves the source data untouched."""
        items, _ = fake_data
        before = [dict(i) for i in items]
        client.get("/api/alerts/low-stock")
        assert items == before

    def test_lead_time_comes_from_supplier(self, client, fake_data, monkeypatch):
        """A forecast linked to a supplier uses the supplier's lead time, not a stored one."""
        _, forecasts = fake_data
        # PROJ-1 has 15 days of cover: a warning at 10 days lead time, critical at 21
        forecast = forecasts[0]
        del forecast["lead_time_days"]
        forecast["supplier_id"] = "SUP-003"
        supplier_lead = main.find_supplier("SUP-003")["lead_time_days"]
        assert supplier_lead > 15

        alert = alerts_by_sku(client.get("/api/alerts/low-stock"))["PROJ-1"]
        assert alert["lead_time_days"] == supplier_lead
        assert alert["severity"] == "critical"
