"""
Mock data for the Factory Inventory Management System
This module loads sample data from JSON files for product categories, inventory items, orders, demand forecasts, and backlog items.
All data is from September 2025 and includes warehouse, category, and date fields for filtering.
"""

import json
import os

# Get the directory where this file is located
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, 'data')

def load_json_file(filename):
    """Load data from a JSON file in the data directory"""
    filepath = os.path.join(DATA_DIR, filename)
    with open(filepath, 'r') as f:
        return json.load(f)

# Load all datasets from JSON files
categories = load_json_file('categories.json')
categories_by_id = {c['id']: c for c in categories}

# Only one level of sub-categories is supported: a parent must be top-level.
for _category in categories:
    _parent = categories_by_id.get(_category['parent_id']) if _category['parent_id'] else None
    if _parent and _parent['parent_id']:
        raise ValueError(f"Category {_category['id']} is nested more than one level deep")


def resolve_item_category(item):
    """Fill in the category names an inventory item exposes from its category_id.

    Items store only category_id, which may point at a top-level category or at
    one of its sub-categories. The API keeps returning `category` as the
    top-level name (what the filter bar and existing views expect) and adds
    `subcategory` with the sub-category name when there is one.
    """
    category = categories_by_id.get(item['category_id'])
    if category is None:
        raise ValueError(f"Item {item['sku']} references unknown category {item['category_id']}")
    parent = categories_by_id.get(category['parent_id']) if category['parent_id'] else None
    if category['parent_id'] and parent is None:
        raise ValueError(f"Category {category['id']} references unknown parent {category['parent_id']}")
    item['category'] = parent['name'] if parent else category['name']
    item['subcategory'] = category['name'] if parent else None
    return item


inventory_items = [resolve_item_category(item) for item in load_json_file('inventory.json')]
orders = load_json_file('orders.json')
demand_forecasts = load_json_file('demand_forecasts.json')
backlog_items = load_json_file('backlog_items.json')

# Load spending data
spending_data = load_json_file('spending.json')
spending_summary = spending_data['spending_summary']
monthly_spending = spending_data['monthly_spending']
category_spending = spending_data['category_spending']

# Load transactions
recent_transactions = load_json_file('transactions.json')

# Load purchase orders
purchase_orders = load_json_file('purchase_orders.json')

# Load suppliers (inventory items and demand forecasts point at them via supplier_id)
suppliers = load_json_file('suppliers.json')

# All data is now loaded from JSON files in the data/ directory
# This allows for easier maintenance and updates of the sample data
