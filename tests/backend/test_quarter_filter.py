"""
Tests for the quarter (Time Period) filter on order endpoints.
"""
import pytest

QUARTERS = {
    "Q1-2025": {"2025-01", "2025-02", "2025-03"},
    "Q2-2025": {"2025-04", "2025-05", "2025-06"},
    "Q3-2025": {"2025-07", "2025-08", "2025-09"},
    "Q4-2025": {"2025-10", "2025-11", "2025-12"},
}


class TestQuarterFilter:
    """Each quarter must cover exactly its three calendar months."""

    @pytest.mark.parametrize("quarter,months", QUARTERS.items())
    def test_get_orders_by_quarter_only_returns_its_months(self, client, quarter, months):
        """Orders returned for a quarter all fall inside that quarter's months."""
        response = client.get(f"/api/orders?month={quarter}")
        assert response.status_code == 200

        data = response.json()
        assert len(data) > 0
        for order in data:
            assert order["order_date"][:7] in months, (
                f"{quarter} returned order dated {order['order_date']}"
            )

    @pytest.mark.parametrize("quarter,months", QUARTERS.items())
    def test_quarter_count_matches_sum_of_its_months(self, client, quarter, months):
        """A quarter returns the same orders as its three months combined."""
        quarter_count = len(client.get(f"/api/orders?month={quarter}").json())
        month_count = sum(
            len(client.get(f"/api/orders?month={m}").json()) for m in months
        )
        assert quarter_count == month_count
