from datetime import date, datetime, timedelta
from uuid import uuid4
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from typing import Any, List, Literal, Optional
from pydantic import BaseModel, Field, model_validator
import audit
from audit import audited
from mock_data import categories, categories_by_id, inventory_items, orders, demand_forecasts, backlog_items, spending_summary, monthly_spending, category_spending, recent_transactions, purchase_orders, suppliers

app = FastAPI(title="Factory Inventory Management System")

# Quarter mapping for date filtering
QUARTER_MAP = {
    'Q1-2025': ['2025-01', '2025-02', '2025-03'],
    'Q2-2025': ['2025-04', '2025-05', '2025-06'],
    'Q3-2025': ['2025-07', '2025-08', '2025-09'],
    'Q4-2025': ['2025-10', '2025-11', '2025-12']
}

def filter_by_month(items: list, month: Optional[str]) -> list:
    """Filter items by month/quarter based on order_date field"""
    if not month or month == 'all':
        return items

    if month.startswith('Q'):
        # Handle quarters
        if month in QUARTER_MAP:
            months = QUARTER_MAP[month]
            return [item for item in items if any(m in item.get('order_date', '') for m in months)]
    else:
        # Direct month match
        return [item for item in items if month in item.get('order_date', '')]

    return items

def apply_filters(items: list, warehouse: Optional[str] = None, category: Optional[str] = None,
                 status: Optional[str] = None) -> list:
    """Apply common filters to a list of items"""
    filtered = items

    if warehouse and warehouse != 'all':
        filtered = [item for item in filtered if item.get('warehouse') == warehouse]

    if category and category != 'all':
        # `category` is a top-level name, so filtering by it keeps matching every
        # item in its sub-categories too. Inventory items also carry a
        # `subcategory` name, which lets a sub-category name narrow the list.
        wanted = category.lower()
        filtered = [
            item for item in filtered
            if item.get('category', '').lower() == wanted
            or (item.get('subcategory') or '').lower() == wanted
        ]

    if status and status != 'all':
        filtered = [item for item in filtered if item.get('status', '').lower() == status.lower()]

    return filtered

# CORS: only browsers on a local dev origin may call the API. A regex rather than a
# fixed list because the Vite dev server and per-branch previews run on many ports.
# Anchored so look-alikes such as http://localhost.evil.example are rejected.
# No credentials: the client sends no cookies or auth, only the X-Actor header.
ALLOWED_ORIGIN_REGEX = r"^http://(localhost|127\.0\.0\.1)(:\d{1,5})?$"
ALLOWED_METHODS = ["GET", "POST", "PATCH", "DELETE"]
ALLOWED_HEADERS = ["Content-Type", audit.ACTOR_HEADER]

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=ALLOWED_ORIGIN_REGEX,
    allow_credentials=False,
    allow_methods=ALLOWED_METHODS,
    allow_headers=ALLOWED_HEADERS,
)

@app.middleware("http")
async def bind_actor(request: Request, call_next):
    """Expose the acting user to @audited endpoints for this request only."""
    token = audit.current_actor.set(audit.actor_from_header(request.headers.get(audit.ACTOR_HEADER)))
    try:
        return await call_next(request)
    finally:
        audit.current_actor.reset(token)

# Data models
class InventoryItem(BaseModel):
    id: str
    sku: str
    name: str
    # Top-level category name, kept for the filter bar and existing views
    category: str
    # The category the item actually belongs to (top-level or sub-category)
    category_id: str
    subcategory: Optional[str] = None
    warehouse: str
    quantity_on_hand: int
    reorder_point: int
    unit_cost: float
    location: str
    last_updated: str
    supplier_id: Optional[str] = None
    # Filled in from the supplier record when the item is served
    supplier_name: Optional[str] = None
    supplier_lead_time_days: Optional[int] = None

SupplierStatus = Literal["active", "under_review"]
Reliability = Literal["high", "medium", "low"]

class Supplier(BaseModel):
    id: str
    name: str
    contact_name: str
    email: str
    phone: str
    country: str
    city: str
    lead_time_days: int
    deliveries_last_12m: int
    on_time_deliveries: int
    status: SupplierStatus
    # Derived from the delivery counts, see supplier_summary()
    on_time_rate: float
    reliability: Reliability
    item_count: int
    categories: List[str]

class SupplierDetail(Supplier):
    items: List[InventoryItem]
    stock_value: float
    low_stock_count: int

ReorderPolicy = Literal["reorder_point", "min_max", "just_in_time"]

class Category(BaseModel):
    id: str
    name: str
    description: str
    parent_id: Optional[str] = None
    target_margin_pct: float
    reorder_policy: ReorderPolicy

class CategorySummary(Category):
    # Totals cover the category's own items plus those of its sub-categories
    item_count: int
    total_units: int
    stock_value: float
    low_stock_count: int
    subcategory_ids: List[str]

class WarehouseBreakdown(BaseModel):
    warehouse: str
    item_count: int
    total_units: int
    stock_value: float

class CategoryDetail(CategorySummary):
    parent: Optional[Category] = None
    subcategories: List[CategorySummary]
    warehouses: List[WarehouseBreakdown]
    items: List[InventoryItem]

class Order(BaseModel):
    id: str
    order_number: str
    customer: str
    items: List[dict]
    status: str
    order_date: str
    expected_delivery: str
    total_value: float
    actual_delivery: Optional[str] = None
    warehouse: Optional[str] = None
    category: Optional[str] = None

class DemandForecast(BaseModel):
    id: str
    item_sku: str
    item_name: str
    current_demand: int
    forecasted_demand: int
    trend: str
    period: str
    unit_cost: float
    # Lead time is the supplier's, so it stays in step with the Suppliers page
    lead_time_days: int
    supplier_id: Optional[str] = None
    supplier_name: Optional[str] = None

class BacklogItem(BaseModel):
    id: str
    order_id: str
    item_sku: str
    item_name: str
    quantity_needed: int
    quantity_available: int
    days_delayed: int
    priority: str
    has_purchase_order: Optional[bool] = False
    # The dashboard decides between "Create PO" and "View PO" from this id, so it
    # must survive a page reload rather than only being set client-side.
    purchase_order_id: Optional[str] = None
    # Supplier of the backlog SKU, used to prefill the purchase order form
    supplier_id: Optional[str] = None
    supplier_name: Optional[str] = None
    supplier_lead_time_days: Optional[int] = None

class PurchaseOrder(BaseModel):
    id: str
    backlog_item_id: str
    supplier_id: Optional[str] = None
    supplier_name: str
    quantity: int
    unit_cost: float
    expected_delivery_date: str
    status: str
    created_date: str
    notes: Optional[str] = None

class CreatePurchaseOrderRequest(BaseModel):
    backlog_item_id: str
    # Give a known supplier_id, or a free-text supplier_name for a one-off vendor
    supplier_id: Optional[str] = None
    supplier_name: Optional[str] = Field(default=None, min_length=1)
    quantity: int = Field(gt=0)
    unit_cost: float = Field(ge=0, allow_inf_nan=False)
    # Defaults to today plus the supplier's lead time when a supplier_id is given
    expected_delivery_date: Optional[date] = None
    notes: Optional[str] = None

    @model_validator(mode="after")
    def require_supplier_and_date(self):
        # Without a known supplier there is nothing to name the PO after or to
        # derive a delivery date from, so both fields become required (422).
        if not self.supplier_id:
            if self.supplier_name is None:
                raise ValueError("supplier_id or supplier_name is required")
            if self.expected_delivery_date is None:
                raise ValueError("expected_delivery_date is required without a supplier_id")
        return self

TaskPriority = Literal["high", "medium", "low"]

class Task(BaseModel):
    # Field names match what TasksModal.vue reads (camelCase dueDate)
    id: str
    title: str
    priority: TaskPriority
    dueDate: str
    status: Literal["pending", "completed"]

class CreateTaskRequest(BaseModel):
    title: str = Field(min_length=1)
    priority: TaskPriority = "medium"
    dueDate: date

class RestockLine(BaseModel):
    item_sku: str
    quantity: int

class CreateRestockOrderRequest(BaseModel):
    # Finite and non-negative: NaN would make the over-budget check always pass
    budget: float = Field(ge=0, allow_inf_nan=False)
    lines: List[RestockLine]

class RestockOrderLine(BaseModel):
    item_sku: str
    item_name: str
    supplier_id: Optional[str] = None
    supplier_name: Optional[str] = None
    quantity: int
    unit_cost: float
    line_total: float
    lead_time_days: int

class RestockOrder(BaseModel):
    id: str
    order_number: str
    submitted_date: str
    lines: List[RestockOrderLine]
    total_value: float
    budget: float
    lead_time_days: int
    expected_delivery: str
    status: str

class AuditChange(BaseModel):
    field: str
    before: Any = None
    after: Any = None

class AuditEntry(BaseModel):
    id: int
    timestamp: datetime
    actor: str
    action: str
    entity_type: str
    entity_id: str
    summary: str
    changes: List[AuditChange]

class AuditLogPage(BaseModel):
    items: List[AuditEntry]
    total: int
    page: int
    page_size: int
    # Every known value, so the client can build filter dropdowns before any
    # matching entry exists
    entity_types: List[str]
    actions: List[str]

# Restocking orders placed from the Restocking tab. Kept in memory only, like the
# rest of the demo data, so they reset when the server restarts.
restock_orders: List[dict] = []

# Tasks created from the Tasks modal, in memory like restock_orders. Ids are UUID
# strings so they can never collide with the numeric ids of the mock tasks the
# client keeps on the current user.
tasks: List[dict] = []

def find_supplier(supplier_id: Optional[str]) -> Optional[dict]:
    return next((s for s in suppliers if s["id"] == supplier_id), None)

def supplier_id_for_sku(sku: str) -> Optional[str]:
    """Supplier of a SKU. Inventory and demand forecasts each record it; backlog
    items carry no supplier of their own and are resolved through their SKU."""
    for item in inventory_items:
        if item["sku"] == sku:
            return item.get("supplier_id")
    for forecast in demand_forecasts:
        if forecast["item_sku"] == sku:
            return forecast.get("supplier_id")
    return None

def forecast_lead_time(forecast: dict) -> int:
    """Lead time of a forecast SKU: its supplier's, or a stored value when the
    SKU has no supplier on file"""
    supplier = find_supplier(forecast.get("supplier_id"))
    return supplier["lead_time_days"] if supplier else forecast.get("lead_time_days", 0)

def reliability_tier(on_time_rate: float) -> str:
    # Thresholds on the 12-month on-time delivery rate (percent)
    if on_time_rate >= 95:
        return "high"
    if on_time_rate >= 85:
        return "medium"
    return "low"

def with_supplier(item: dict) -> dict:
    """Copy of an inventory item with its supplier's name and lead time added"""
    result = dict(item)
    supplier = find_supplier(item.get("supplier_id"))
    result["supplier_name"] = supplier["name"] if supplier else None
    result["supplier_lead_time_days"] = supplier["lead_time_days"] if supplier else None
    return result

def supplier_summary(supplier: dict) -> dict:
    deliveries = supplier["deliveries_last_12m"]
    on_time_rate = round(supplier["on_time_deliveries"] / deliveries * 100, 1) if deliveries else 0.0
    items = [i for i in inventory_items if i.get("supplier_id") == supplier["id"]]
    return {
        **supplier,
        "on_time_rate": on_time_rate,
        "reliability": reliability_tier(on_time_rate),
        "item_count": len(items),
        "categories": sorted({i["category"] for i in items}),
    }

# API endpoints
@app.get("/")
def root():
    return {"message": "Factory Inventory Management System API", "version": "1.0.0"}

@app.get("/api/inventory", response_model=List[InventoryItem])
def get_inventory(
    warehouse: Optional[str] = None,
    category: Optional[str] = None
):
    """Get all inventory items with optional filtering"""
    return [with_supplier(item) for item in apply_filters(inventory_items, warehouse, category)]

@app.get("/api/inventory/{item_id}", response_model=InventoryItem)
def get_inventory_item(item_id: str):
    """Get a specific inventory item"""
    item = next((item for item in inventory_items if item["id"] == item_id), None)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    return with_supplier(item)

def category_tree_ids(category_id: str) -> set:
    """A category's own id plus the ids of its direct sub-categories (one level deep)."""
    return {category_id} | {c["id"] for c in categories if c["parent_id"] == category_id}

def summarize_category(category: dict, items: list) -> dict:
    """Attach item totals to a category, counting items of its sub-categories too."""
    tree = category_tree_ids(category["id"])
    own_items = [item for item in items if item["category_id"] in tree]
    return {
        **category,
        "item_count": len(own_items),
        "total_units": sum(item["quantity_on_hand"] for item in own_items),
        "stock_value": round(sum(item["quantity_on_hand"] * item["unit_cost"] for item in own_items), 2),
        "low_stock_count": len([item for item in own_items if item["quantity_on_hand"] <= item["reorder_point"]]),
        "subcategory_ids": [c["id"] for c in categories if c["parent_id"] == category["id"]],
    }

@app.get("/api/categories", response_model=List[CategorySummary])
def get_categories(warehouse: Optional[str] = None):
    """List every category (parents and sub-categories) with item counts and stock value.

    Each parent's totals already include its sub-categories, so add up only the
    top-level rows (parent_id null) to get an overall total.
    """
    items = apply_filters(inventory_items, warehouse)
    return [summarize_category(category, items) for category in categories]

@app.get("/api/categories/{category_id}", response_model=CategoryDetail)
def get_category(category_id: str, warehouse: Optional[str] = None):
    """Get one category with its sub-categories, a per-warehouse breakdown and its items"""
    category = categories_by_id.get(category_id)
    if not category:
        raise HTTPException(status_code=404, detail=f"Category {category_id} not found")

    items = apply_filters(inventory_items, warehouse)
    tree = category_tree_ids(category_id)
    own_items = [item for item in items if item["category_id"] in tree]

    warehouses = {}
    for item in own_items:
        data = warehouses.setdefault(item["warehouse"], {
            "warehouse": item["warehouse"], "item_count": 0, "total_units": 0, "stock_value": 0,
        })
        data["item_count"] += 1
        data["total_units"] += item["quantity_on_hand"]
        data["stock_value"] += item["quantity_on_hand"] * item["unit_cost"]
    for data in warehouses.values():
        data["stock_value"] = round(data["stock_value"], 2)

    return {
        **summarize_category(category, items),
        "parent": categories_by_id.get(category["parent_id"]) if category["parent_id"] else None,
        "subcategories": [
            summarize_category(c, items) for c in categories if c["parent_id"] == category_id
        ],
        "warehouses": sorted(warehouses.values(), key=lambda w: w["stock_value"], reverse=True),
        "items": own_items,
    }

@app.get("/api/orders", response_model=List[Order])
def get_orders(
    warehouse: Optional[str] = None,
    category: Optional[str] = None,
    status: Optional[str] = None,
    month: Optional[str] = None
):
    """Get all orders with optional filtering"""
    filtered_orders = apply_filters(orders, warehouse, category, status)
    filtered_orders = filter_by_month(filtered_orders, month)
    return filtered_orders

@app.get("/api/orders/{order_id}", response_model=Order)
def get_order(order_id: str):
    """Get a specific order"""
    order = next((order for order in orders if order["id"] == order_id), None)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order

@app.get("/api/demand", response_model=List[DemandForecast])
def get_demand_forecasts():
    """Get demand forecasts, with lead time taken from each item's supplier"""
    result = []
    for forecast in demand_forecasts:
        supplier = find_supplier(forecast.get("supplier_id"))
        result.append({
            **forecast,
            "supplier_name": supplier["name"] if supplier else None,
            "lead_time_days": forecast_lead_time(forecast),
        })
    return result

@app.get("/api/backlog", response_model=List[BacklogItem])
def get_backlog():
    """Get backlog items with purchase order status"""
    # Add has_purchase_order flag to each backlog item
    result = []
    for item in backlog_items:
        item_dict = dict(item)
        # Check if this backlog item has a purchase order
        po = next((po for po in purchase_orders if po["backlog_item_id"] == item["id"]), None)
        item_dict["has_purchase_order"] = po is not None
        item_dict["purchase_order_id"] = po["id"] if po else None
        supplier = find_supplier(supplier_id_for_sku(item["item_sku"]))
        item_dict["supplier_id"] = supplier["id"] if supplier else None
        item_dict["supplier_name"] = supplier["name"] if supplier else None
        item_dict["supplier_lead_time_days"] = supplier["lead_time_days"] if supplier else None
        result.append(item_dict)
    return result

@app.get("/api/purchase-orders/{backlog_item_id}", response_model=PurchaseOrder)
def get_purchase_order_by_backlog_item(backlog_item_id: str):
    """Get the purchase order raised for a backlog item"""
    po = next((po for po in purchase_orders if po["backlog_item_id"] == backlog_item_id), None)
    if not po:
        raise HTTPException(status_code=404, detail="Purchase order not found")
    return po

@app.post("/api/purchase-orders", response_model=PurchaseOrder, status_code=201)
@audited("purchase_order", "create",
         summary=lambda _, po: f"Raised PO for backlog item {po['backlog_item_id']}: {po['quantity']} units from {po['supplier_name']}")
def create_purchase_order(request: CreatePurchaseOrderRequest):
    """Raise a purchase order for a backlog item (one PO per backlog item)"""
    if not any(item["id"] == request.backlog_item_id for item in backlog_items):
        raise HTTPException(status_code=404, detail="Backlog item not found")
    if any(po["backlog_item_id"] == request.backlog_item_id for po in purchase_orders):
        raise HTTPException(status_code=409, detail="A purchase order already exists for this backlog item")
    supplier = None
    if request.supplier_id:
        supplier = find_supplier(request.supplier_id)
        if not supplier:
            raise HTTPException(status_code=400, detail=f"Unknown supplier: {request.supplier_id}")
        supplier_name = supplier["name"]
    else:
        # min_length=1 lets "   " through; reject it here, the same way tasks do,
        # so a PO is never stored with an empty supplier after stripping.
        supplier_name = request.supplier_name.strip()
        if not supplier_name:
            raise HTTPException(status_code=400, detail="Supplier name must not be blank")

    # The request validator guarantees a date whenever there is no supplier, so
    # a missing one means "use the supplier's usual lead time".
    expected_delivery = request.expected_delivery_date or (
        date.today() + timedelta(days=supplier["lead_time_days"])
    )

    po = {
        "id": f"PO-{uuid4().hex[:8].upper()}",
        "backlog_item_id": request.backlog_item_id,
        "supplier_id": supplier["id"] if supplier else None,
        "supplier_name": supplier_name,
        "quantity": request.quantity,
        "unit_cost": request.unit_cost,
        "expected_delivery_date": expected_delivery.isoformat(),
        "status": "Pending",
        "created_date": datetime.now().replace(microsecond=0).isoformat(),
        "notes": request.notes,
    }
    purchase_orders.append(po)
    return po

@app.get("/api/tasks", response_model=List[Task])
def get_tasks():
    """Get tasks, newest first (the client prepends new ones the same way)"""
    return list(reversed(tasks))

@app.post("/api/tasks", response_model=Task, status_code=201)
@audited("task", "create", summary=lambda _, task: f"Created task \"{task['title']}\"")
def create_task(request: CreateTaskRequest):
    """Create a pending task"""
    title = request.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="Title must not be blank")
    task = {
        "id": uuid4().hex,
        "title": title,
        "priority": request.priority,
        "dueDate": request.dueDate.isoformat(),
        "status": "pending",
    }
    tasks.append(task)
    return task

def lookup_task(task_id: str) -> Optional[dict]:
    return next((t for t in tasks if t["id"] == task_id), None)

def find_task(task_id: str) -> dict:
    task = lookup_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task

@app.patch("/api/tasks/{task_id}", response_model=Task)
@audited("task", "toggle", id_param="task_id", lookup=lookup_task,
         summary=lambda before, after: f"Marked task \"{after['title']}\" as {after['status']}")
def toggle_task(task_id: str):
    """Toggle a task between pending and completed (the client sends no body)"""
    task = find_task(task_id)
    task["status"] = "completed" if task["status"] == "pending" else "pending"
    return task

@app.delete("/api/tasks/{task_id}")
@audited("task", "delete", id_param="task_id", lookup=lookup_task,
         summary=lambda before, _: f"Deleted task \"{before['title']}\"")
def delete_task(task_id: str):
    """Delete a task"""
    task = find_task(task_id)
    tasks.remove(task)
    return {"message": "Task deleted", "id": task_id}

@app.get("/api/restock-orders", response_model=List[RestockOrder])
def get_restock_orders():
    """Get submitted restocking orders, newest first"""
    return list(reversed(restock_orders))

@app.post("/api/restock-orders", response_model=RestockOrder, status_code=201)
@audited("restock_order", "create",
         summary=lambda _, o: f"Submitted restock order {o['order_number']}: {len(o['lines'])} item(s), ${o['total_value']:,.2f}")
def create_restock_order(request: CreateRestockOrderRequest):
    """Submit a restocking order for items from the demand forecast.

    Prices and lead times come from the server's forecast data, never from the
    client, and the computed total must fit within the stated budget.
    """
    if not request.lines:
        raise HTTPException(status_code=400, detail="Order must contain at least one item")

    skus = [line.item_sku for line in request.lines]
    if len(skus) != len(set(skus)):
        raise HTTPException(status_code=400, detail="Each SKU may appear only once per order")

    forecasts_by_sku = {f["item_sku"]: f for f in demand_forecasts}
    lines = []
    for line in request.lines:
        forecast = forecasts_by_sku.get(line.item_sku)
        if not forecast:
            raise HTTPException(status_code=400, detail=f"Unknown SKU: {line.item_sku}")
        if line.quantity <= 0:
            raise HTTPException(status_code=400, detail=f"Quantity must be positive for {line.item_sku}")
        # Each line ships from the item's supplier, so it takes that supplier's lead time
        supplier = find_supplier(forecast.get("supplier_id"))
        lines.append({
            "item_sku": line.item_sku,
            "item_name": forecast["item_name"],
            "supplier_id": supplier["id"] if supplier else None,
            "supplier_name": supplier["name"] if supplier else None,
            "quantity": line.quantity,
            "unit_cost": forecast["unit_cost"],
            "line_total": round(line.quantity * forecast["unit_cost"], 2),
            "lead_time_days": forecast_lead_time(forecast),
        })

    total_value = round(sum(l["line_total"] for l in lines), 2)
    if total_value > request.budget:
        raise HTTPException(status_code=400, detail="Order total exceeds budget")

    # The order arrives once its slowest item does, so the order's lead time is the
    # longest lead time among its lines.
    lead_time_days = max(l["lead_time_days"] for l in lines)
    submitted = datetime.now().replace(microsecond=0)
    sequence = len(restock_orders) + 1
    order = {
        "id": str(sequence),
        "order_number": f"RST-{submitted.year}-{sequence:04d}",
        "submitted_date": submitted.isoformat(),
        "lines": lines,
        "total_value": total_value,
        "budget": request.budget,
        "lead_time_days": lead_time_days,
        "expected_delivery": (submitted + timedelta(days=lead_time_days)).isoformat(),
        "status": "Submitted",
    }
    restock_orders.append(order)
    return order

class LowStockAlert(BaseModel):
    sku: str
    name: str
    category: str
    warehouse: str
    quantity_on_hand: int
    reorder_point: int
    # Units needed to get back up to the reorder point (0 for forecast-only alerts)
    shortfall: int
    # "below_reorder_point" or "projected_stockout"; an item can carry both
    reasons: List[str]
    severity: Literal["critical", "warning"]
    days_until_stockout: Optional[float] = None
    lead_time_days: Optional[int] = None
    # True when the SKU has a demand forecast, i.e. it appears on the Restocking tab
    restockable: bool

class LowStockAlertsResponse(BaseModel):
    total: int
    critical: int
    horizon_days: int
    alerts: List[LowStockAlert]

# Forecasts cover "Next 30 days"; used to turn forecasted demand into a daily rate
FORECAST_PERIOD_DAYS = 30

def build_low_stock_alerts(items: list, forecasts: list, horizon_days: int) -> List[dict]:
    """Compute low-stock alerts from inventory and demand forecasts.

    An item is flagged when it is at or below its reorder point, or when its
    forecast daily demand would use up the stock on hand within horizon_days.
    It is critical when it is out of stock or would run out before a restock
    ordered today could arrive (its supplier lead time); otherwise a warning.
    """
    forecasts_by_sku = {f["item_sku"]: f for f in forecasts}
    alerts = []
    for item in items:
        on_hand = item["quantity_on_hand"]
        reorder_point = item["reorder_point"]
        forecast = forecasts_by_sku.get(item["sku"])

        days_until_stockout = None
        lead_time_days = None
        if forecast:
            lead_time_days = forecast_lead_time(forecast)
            daily_demand = forecast["forecasted_demand"] / FORECAST_PERIOD_DAYS
            if daily_demand > 0:
                days_until_stockout = round(on_hand / daily_demand, 1)

        reasons = []
        if on_hand <= reorder_point:
            reasons.append("below_reorder_point")
        if days_until_stockout is not None and days_until_stockout <= horizon_days:
            reasons.append("projected_stockout")
        if not reasons:
            continue

        runs_out_before_restock = (
            days_until_stockout is not None and days_until_stockout <= lead_time_days
        )
        severity = "critical" if on_hand == 0 or runs_out_before_restock else "warning"

        alerts.append({
            "sku": item["sku"],
            "name": item["name"],
            "category": item["category"],
            "warehouse": item["warehouse"],
            "quantity_on_hand": on_hand,
            "reorder_point": reorder_point,
            "shortfall": max(reorder_point - on_hand, 0),
            "reasons": reasons,
            "severity": severity,
            "days_until_stockout": days_until_stockout,
            "lead_time_days": lead_time_days,
            "restockable": forecast is not None,
        })

    # Most urgent first: critical before warning, then the lowest stock relative
    # to its reorder point, then SKU for a stable order.
    alerts.sort(key=lambda a: (
        a["severity"] != "critical",
        a["quantity_on_hand"] / a["reorder_point"] if a["reorder_point"] else 0,
        a["sku"],
    ))
    return alerts

@app.get("/api/alerts/low-stock", response_model=LowStockAlertsResponse)
def get_low_stock_alerts(
    warehouse: Optional[str] = None,
    category: Optional[str] = None,
    horizon_days: int = Query(30, ge=1, le=365),
):
    """Get low-stock alerts (reorder point breaches and projected stockouts)"""
    alerts = build_low_stock_alerts(
        apply_filters(inventory_items, warehouse, category), demand_forecasts, horizon_days
    )
    return {
        "total": len(alerts),
        "critical": sum(1 for a in alerts if a["severity"] == "critical"),
        "horizon_days": horizon_days,
        "alerts": alerts,
    }

@app.get("/api/audit-log", response_model=AuditLogPage)
def get_audit_log(
    entity_type: Optional[str] = None,
    action: Optional[str] = None,
    start: Optional[datetime] = None,
    end: Optional[datetime] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
):
    """Audit entries, newest first. start/end are inclusive; naive values are UTC."""
    start, end = audit.as_utc(start), audit.as_utc(end)
    if start and end and start > end:
        raise HTTPException(status_code=400, detail="start must not be after end")
    matches = audit.query(
        entity_type=entity_type if entity_type != 'all' else None,
        action=action if action != 'all' else None,
        start=start,
        end=end,
    )
    offset = (page - 1) * page_size
    return {
        "items": matches[offset:offset + page_size],
        "total": len(matches),
        "page": page,
        "page_size": page_size,
        "entity_types": sorted(audit.known_entity_types),
        "actions": sorted(audit.known_actions),
    }

@app.get("/api/suppliers", response_model=List[Supplier])
def get_suppliers(status: Optional[str] = None):
    """Get suppliers with their on-time rate, reliability and item count"""
    result = [supplier_summary(s) for s in suppliers]
    if status and status != 'all':
        result = [s for s in result if s["status"] == status.lower()]
    return result

@app.get("/api/suppliers/{supplier_id}", response_model=SupplierDetail)
def get_supplier(supplier_id: str):
    """Get one supplier with the inventory items it supplies"""
    supplier = find_supplier(supplier_id)
    if not supplier:
        raise HTTPException(status_code=404, detail=f"Supplier {supplier_id} not found")
    items = [with_supplier(i) for i in inventory_items if i.get("supplier_id") == supplier_id]
    return {
        **supplier_summary(supplier),
        "items": items,
        "stock_value": round(sum(i["quantity_on_hand"] * i["unit_cost"] for i in items), 2),
        "low_stock_count": sum(1 for i in items if i["quantity_on_hand"] <= i["reorder_point"]),
    }

@app.get("/api/dashboard/summary")
def get_dashboard_summary(
    warehouse: Optional[str] = None,
    category: Optional[str] = None,
    status: Optional[str] = None,
    month: Optional[str] = None
):
    """Get summary statistics for dashboard with optional filtering"""
    # Filter inventory
    filtered_inventory = apply_filters(inventory_items, warehouse, category)

    # Filter orders
    filtered_orders = apply_filters(orders, warehouse, category, status)
    filtered_orders = filter_by_month(filtered_orders, month)

    total_inventory_value = sum(item["quantity_on_hand"] * item["unit_cost"] for item in filtered_inventory)
    low_stock_items = len([item for item in filtered_inventory if item["quantity_on_hand"] <= item["reorder_point"]])
    pending_orders = len([order for order in filtered_orders if order["status"] in ["Processing", "Backordered"]])
    total_backlog_items = len(backlog_items)

    return {
        "total_inventory_value": round(total_inventory_value, 2),
        "low_stock_items": low_stock_items,
        "pending_orders": pending_orders,
        "total_backlog_items": total_backlog_items,
        "total_orders_value": sum(order["total_value"] for order in filtered_orders)
    }

@app.get("/api/spending/summary")
def get_spending_summary():
    """Get spending summary statistics"""
    return spending_summary

@app.get("/api/spending/monthly")
def get_monthly_spending():
    """Get monthly spending breakdown"""
    return monthly_spending

@app.get("/api/spending/categories")
def get_category_spending():
    """Get spending by category"""
    return category_spending

@app.get("/api/spending/transactions")
def get_recent_transactions():
    """Get recent transactions"""
    return recent_transactions

class QuarterlyReport(BaseModel):
    quarter: str
    total_orders: int
    total_revenue: float
    delivered_orders: int
    avg_order_value: float
    fulfillment_rate: float

class MonthlyTrend(BaseModel):
    month: str
    order_count: int
    revenue: float
    delivered_count: int

def get_filtered_report_orders(warehouse, category, status, month) -> list:
    """Reports honour the same global filters as /api/orders and the dashboard."""
    filtered = apply_filters(orders, warehouse, category, status)
    return filter_by_month(filtered, month)

@app.get("/api/reports/quarterly", response_model=List[QuarterlyReport])
def get_quarterly_reports(
    warehouse: Optional[str] = None,
    category: Optional[str] = None,
    status: Optional[str] = None,
    month: Optional[str] = None
):
    """Get quarterly performance reports"""
    # Reverse QUARTER_MAP so each YYYY-MM resolves to its quarter in one lookup
    month_to_quarter = {m: q for q, months in QUARTER_MAP.items() for m in months}
    quarters = {}

    for order in get_filtered_report_orders(warehouse, category, status, month):
        quarter = month_to_quarter.get(order.get('order_date', '')[:7])
        if not quarter:
            continue

        data = quarters.setdefault(quarter, {
            'quarter': quarter,
            'total_orders': 0,
            'total_revenue': 0,
            'delivered_orders': 0,
        })
        data['total_orders'] += 1
        data['total_revenue'] += order.get('total_value', 0)
        if order.get('status') == 'Delivered':
            data['delivered_orders'] += 1

    # Buckets only exist once an order lands in them, so total_orders is never 0
    result = []
    for data in quarters.values():
        data['total_revenue'] = round(data['total_revenue'], 2)
        data['avg_order_value'] = round(data['total_revenue'] / data['total_orders'], 2)
        data['fulfillment_rate'] = round(data['delivered_orders'] / data['total_orders'] * 100, 1)
        result.append(data)

    result.sort(key=lambda x: x['quarter'])
    return result

@app.get("/api/reports/monthly-trends", response_model=List[MonthlyTrend])
def get_monthly_trends(
    warehouse: Optional[str] = None,
    category: Optional[str] = None,
    status: Optional[str] = None,
    month: Optional[str] = None
):
    """Get month-over-month trends"""
    months = {}

    for order in get_filtered_report_orders(warehouse, category, status, month):
        order_month = order.get('order_date', '')[:7]  # YYYY-MM
        if not order_month:
            continue

        data = months.setdefault(order_month, {
            'month': order_month,
            'order_count': 0,
            'revenue': 0,
            'delivered_count': 0
        })
        data['order_count'] += 1
        data['revenue'] += order.get('total_value', 0)
        if order.get('status') == 'Delivered':
            data['delivered_count'] += 1

    result = list(months.values())
    for data in result:
        data['revenue'] = round(data['revenue'], 2)
    result.sort(key=lambda x: x['month'])
    return result

if __name__ == "__main__":
    import os
    import uvicorn
    # Loopback by default: the API has no auth, so it must not be reachable from the
    # LAN. Set HOST=0.0.0.0 to expose it on purpose (e.g. inside a container).
    uvicorn.run(app, host=os.environ.get("HOST", "127.0.0.1"), port=8001)
