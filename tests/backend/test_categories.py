"""
Tests for product category API endpoints and the category fields on inventory items.
"""
import pytest

from mock_data import resolve_item_category

VALID_POLICIES = {"reorder_point", "min_max", "just_in_time"}


def stock_value(items):
    return sum(item["quantity_on_hand"] * item["unit_cost"] for item in items)


class TestCategoryEndpoints:
    """Test suite for /api/categories endpoints."""

    def test_get_all_categories(self, client):
        """Test listing categories with their summary fields."""
        response = client.get("/api/categories")
        assert response.status_code == 200

        data = response.json()
        assert isinstance(data, list)
        assert len(data) > 0

        for category in data:
            for field in ("id", "name", "description", "parent_id", "target_margin_pct",
                          "reorder_policy", "item_count", "total_units", "stock_value",
                          "low_stock_count", "subcategory_ids"):
                assert field in category
            assert category["reorder_policy"] in VALID_POLICIES
            assert isinstance(category["item_count"], int)
            assert isinstance(category["stock_value"], (int, float))

    def test_top_level_names_match_filter_bar(self, client):
        """Top-level category names stay the ones the filter bar sends."""
        data = client.get("/api/categories").json()
        top_level = {c["name"].lower() for c in data if c["parent_id"] is None}
        assert top_level == {"circuit boards", "sensors", "actuators", "controllers", "power supplies"}

    def test_subcategories_are_one_level_deep(self, client):
        """Every parent_id points at an existing top-level category."""
        data = client.get("/api/categories").json()
        by_id = {c["id"]: c for c in data}
        for category in data:
            if category["parent_id"]:
                assert category["parent_id"] in by_id
                assert by_id[category["parent_id"]]["parent_id"] is None
                assert category["subcategory_ids"] == []

    def test_category_totals_calculation(self, client):
        """Parent totals include sub-category items and match raw inventory."""
        categories = client.get("/api/categories").json()
        inventory = client.get("/api/inventory").json()

        for category in categories:
            tree = {category["id"], *category["subcategory_ids"]}
            items = [i for i in inventory if i["category_id"] in tree]
            assert category["item_count"] == len(items)
            assert category["total_units"] == sum(i["quantity_on_hand"] for i in items)
            assert abs(category["stock_value"] - stock_value(items)) < 0.01
            assert category["low_stock_count"] == sum(
                1 for i in items if i["quantity_on_hand"] <= i["reorder_point"]
            )

    def test_top_level_totals_cover_all_inventory(self, client):
        """Summing top-level rows gives the whole inventory, with no double counting."""
        categories = client.get("/api/categories").json()
        inventory = client.get("/api/inventory").json()
        top_level = [c for c in categories if c["parent_id"] is None]

        assert sum(c["item_count"] for c in top_level) == len(inventory)
        assert abs(sum(c["stock_value"] for c in top_level) - stock_value(inventory)) < 0.01

    def test_get_categories_by_warehouse(self, client):
        """The warehouse filter narrows the counted items."""
        categories = client.get("/api/categories?warehouse=Tokyo").json()
        inventory = client.get("/api/inventory?warehouse=Tokyo").json()
        top_level = [c for c in categories if c["parent_id"] is None]

        assert sum(c["item_count"] for c in top_level) == len(inventory)
        assert abs(sum(c["stock_value"] for c in top_level) - stock_value(inventory)) < 0.01

    def test_get_category_by_id(self, client):
        """Test the detail of a parent category."""
        response = client.get("/api/categories/cat-sensors")
        assert response.status_code == 200

        detail = response.json()
        assert detail["id"] == "cat-sensors"
        assert detail["parent"] is None
        assert {s["id"] for s in detail["subcategories"]} == set(detail["subcategory_ids"])
        assert len(detail["items"]) == detail["item_count"]
        for item in detail["items"]:
            assert item["category"] == "Sensors"

    def test_category_detail_warehouse_breakdown(self, client):
        """The per-warehouse rows add up to the category totals."""
        detail = client.get("/api/categories/cat-power-supplies").json()

        assert sum(w["item_count"] for w in detail["warehouses"]) == detail["item_count"]
        assert sum(w["total_units"] for w in detail["warehouses"]) == detail["total_units"]
        assert abs(sum(w["stock_value"] for w in detail["warehouses"]) - detail["stock_value"]) < 0.01
        values = [w["stock_value"] for w in detail["warehouses"]]
        assert values == sorted(values, reverse=True)

    def test_get_subcategory_by_id(self, client):
        """A sub-category's detail names its parent and lists only its own items."""
        detail = client.get("/api/categories/cat-actuators-servo").json()

        assert detail["parent"]["id"] == "cat-actuators"
        assert detail["subcategories"] == []
        assert detail["item_count"] > 0
        for item in detail["items"]:
            assert item["category_id"] == "cat-actuators-servo"
            assert item["subcategory"] == "Servo Motors"

    def test_get_category_with_warehouse_filter(self, client):
        """The detail honours the warehouse filter."""
        detail = client.get("/api/categories/cat-sensors?warehouse=London").json()
        for item in detail["items"]:
            assert item["warehouse"] == "London"
        assert all(w["warehouse"] == "London" for w in detail["warehouses"])

    def test_get_nonexistent_category(self, client):
        """Test getting a category that doesn't exist."""
        response = client.get("/api/categories/nonexistent-999")
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()


class TestInventoryCategoryFields:
    """Inventory items reference a category id but keep the old category name."""

    def test_inventory_items_reference_category(self, client):
        """Every item has a category_id that resolves, and names that agree with it."""
        categories = {c["id"]: c for c in client.get("/api/categories").json()}
        for item in client.get("/api/inventory").json():
            category = categories[item["category_id"]]
            if category["parent_id"]:
                assert item["category"] == categories[category["parent_id"]]["name"]
                assert item["subcategory"] == category["name"]
            else:
                assert item["category"] == category["name"]
                assert item["subcategory"] is None

    def test_filter_by_parent_name_includes_subcategories(self, client):
        """The filter bar's lowercase name still returns the whole category tree."""
        data = client.get("/api/inventory?category=sensors").json()
        detail = client.get("/api/categories/cat-sensors").json()
        assert {i["id"] for i in data} == {i["id"] for i in detail["items"]}
        assert any(i["subcategory"] for i in data)
        assert any(i["subcategory"] is None for i in data)

    def test_filter_by_subcategory_name(self, client):
        """A sub-category name narrows the inventory list to that sub-category."""
        data = client.get("/api/inventory?category=Stepper Motors").json()
        assert len(data) > 0
        for item in data:
            assert item["category_id"] == "cat-actuators-stepper"

    def test_dashboard_category_filter_unchanged(self, client):
        """Dashboard stock value for a category matches the category endpoint."""
        summary = client.get("/api/dashboard/summary?category=controllers").json()
        category = client.get("/api/categories/cat-controllers").json()
        assert abs(summary["total_inventory_value"] - category["stock_value"]) < 0.01

    def test_unknown_category_id_is_rejected(self):
        """Loading an item with a dangling category_id fails loudly."""
        with pytest.raises(ValueError):
            resolve_item_category({"sku": "BAD-1", "category_id": "cat-missing"})
