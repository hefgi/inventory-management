"""
Unit tests for the shared filter helpers in main.py.
"""
from main import apply_filters, filter_by_month

ITEMS = [
    {"id": "1", "warehouse": "Tokyo", "category": "Sensors", "status": "Delivered", "order_date": "2025-01-15T10:00:00"},
    {"id": "2", "warehouse": "London", "category": "Connectors", "status": "Shipped", "order_date": "2025-05-02T10:00:00"},
    {"id": "3", "warehouse": "Tokyo", "category": "Connectors", "status": "Processing", "order_date": "2025-11-20T10:00:00"},
    {"id": "4", "warehouse": "London"},  # no category, status or date
]


def ids(items):
    return [item["id"] for item in items]


class TestFilterByMonth:
    def test_none_and_all_return_everything(self):
        assert filter_by_month(ITEMS, None) is ITEMS
        assert filter_by_month(ITEMS, "") is ITEMS
        assert filter_by_month(ITEMS, "all") is ITEMS

    def test_single_month(self):
        assert ids(filter_by_month(ITEMS, "2025-05")) == ["2"]

    def test_quarter(self):
        assert ids(filter_by_month(ITEMS, "Q4-2025")) == ["3"]

    def test_unknown_quarter_returns_everything(self):
        assert filter_by_month(ITEMS, "Q9-2025") is ITEMS

    def test_items_without_date_are_excluded(self):
        assert "4" not in ids(filter_by_month(ITEMS, "Q1-2025"))
        assert "4" not in ids(filter_by_month(ITEMS, "2025-01"))


class TestApplyFilters:
    def test_no_filters(self):
        assert apply_filters(ITEMS) is ITEMS

    def test_all_values_are_ignored(self):
        assert apply_filters(ITEMS, "all", "all", "all") is ITEMS

    def test_warehouse(self):
        assert ids(apply_filters(ITEMS, warehouse="Tokyo")) == ["1", "3"]

    def test_category_and_status_ignore_case(self):
        assert ids(apply_filters(ITEMS, category="CONNECTORS")) == ["2", "3"]
        assert ids(apply_filters(ITEMS, status="shipped")) == ["2"]

    def test_combined(self):
        assert ids(apply_filters(ITEMS, warehouse="Tokyo", category="connectors", status="processing")) == ["3"]

    def test_missing_fields_do_not_crash(self):
        assert apply_filters(ITEMS, category="Sensors", status="Delivered") == [ITEMS[0]]

    def test_does_not_mutate_input(self):
        before = list(ITEMS)
        apply_filters(ITEMS, warehouse="Tokyo")
        assert ITEMS == before
