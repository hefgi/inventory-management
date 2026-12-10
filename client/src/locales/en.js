export default {
  // Theme
  theme: {
    toggle: 'Toggle dark mode'
  },

  // Navigation
  nav: {
    overview: 'Overview',
    inventory: 'Inventory',
    categories: 'Categories',
    orders: 'Orders',
    finance: 'Finance',
    demandForecast: 'Demand Forecast',
    restocking: 'Restocking',
    suppliers: 'Suppliers',
    reports: 'Reports',
    auditLog: 'Audit Log',
    companyName: 'Catalyst Components',
    subtitle: 'Inventory Management System'
  },

  // Dashboard
  dashboard: {
    title: 'Overview',
    kpi: {
      title: 'Key Performance Indicators',
      inventoryTurnover: 'Inventory Turnover Rate',
      ordersFulfilled: 'Orders Fulfilled',
      orderFillRate: 'Order Fill Rate',
      revenue: 'Revenue (Orders)',
      revenueYTD: 'Revenue (Orders) YTD',
      revenueMTD: 'Revenue (Orders) MTD',
      avgProcessingTime: 'Avg Processing Time (Days)',
      goal: 'Goal'
    },
    summary: {
      title: 'Summary'
    },
    orderHealth: {
      title: 'Order Health',
      totalOrders: 'Total Orders',
      revenue: 'Revenue',
      avgOrderValue: 'Avg Order Value',
      onTimeRate: 'On-Time Rate',
      avgFulfillmentDays: 'Avg Fulfillment (Days)',
      total: 'Total'
    },
    ordersByMonth: {
      title: 'Orders by Month'
    },
    inventoryValue: {
      title: 'Inventory Value by Category'
    },
    inventoryShortages: {
      title: 'Inventory Shortages',
      noShortages: 'No inventory shortages - all orders can be fulfilled!',
      noData: 'No inventory data for selected filters',
      orderId: 'Order ID',
      sku: 'SKU',
      itemName: 'Item Name',
      quantityNeeded: 'Quantity Needed',
      quantityAvailable: 'Quantity Available',
      shortage: 'Shortage',
      daysDelayed: 'Days Delayed',
      priority: 'Priority',
      unitsShort: 'units short',
      days: 'days'
    },
    topProducts: {
      title: 'Top Products by Revenue',
      sku: 'SKU',
      product: 'Product',
      category: 'Category',
      warehouse: 'Warehouse',
      stockStatus: 'Stock Status',
      revenue: 'Revenue',
      unitsOrdered: 'Units Ordered',
      firstOrder: 'First Order',
      inStock: 'In Stock',
      lowStock: 'Low Stock'
    }
  },

  // Inventory
  inventory: {
    title: 'Inventory',
    description: 'Track and manage all inventory items',
    stockLevels: 'Stock Levels',
    skus: 'SKUs',
    searchPlaceholder: 'Search by item name...',
    clearSearch: 'Clear search',
    exportCsv: 'Export CSV',
    exportCsvTitle: 'Download the items shown as a CSV file',
    totalItems: 'Total Items',
    totalValue: 'Total Value',
    lowStockItems: 'Low Stock Items',
    warehouses: 'Warehouses',
    table: {
      sku: 'SKU',
      itemName: 'Item Name',
      name: 'Name',
      category: 'Category',
      warehouse: 'Warehouse',
      quantity: 'Quantity',
      quantityOnHand: 'Quantity on Hand',
      reorderPoint: 'Reorder Point',
      supplier: 'Supplier',
      unitCost: 'Unit Cost',
      unitPrice: 'Unit Price',
      totalValue: 'Total Value',
      location: 'Location',
      status: 'Status'
    }
  },

  // Restocking
  restocking: {
    title: 'Restocking',
    description: 'Plan a restock order within budget, prioritised by demand trend',
    budget: 'Budget',
    plannedSpend: 'Planned Spend',
    remainingBudget: 'Remaining Budget',
    budgetSlider: 'Restock budget',
    candidates: 'Restock Candidates',
    noCandidates: 'No items are forecast to exceed current demand',
    placeOrder: 'Place Order',
    submitting: 'Submitting...',
    orderPlaced: 'Order {orderNumber} was submitted.',
    viewOrders: 'View in Orders',
    loadError: 'Failed to load demand forecasts',
    submitError: 'Failed to place the order',
    focusFound: 'Showing alert for SKU {sku}',
    focusClear: 'Clear',
    focusNotCandidate: 'SKU {sku} ({warehouse}) is below its reorder point ({onHand} / {reorderPoint}) but has no demand forecast, so it can\'t be added to a restocking order here.',
    focusNotCandidateNoData: 'SKU {sku} has no demand forecast, so it can\'t be added to a restocking order here.',
    table: {
      include: 'Include',
      sku: 'SKU',
      itemName: 'Item Name',
      trend: 'Trend',
      gap: 'Demand Gap',
      recommendedQty: 'Recommended Qty',
      unitCost: 'Unit Cost',
      lineTotal: 'Line Total',
      leadTime: 'Lead Time (days)',
      supplier: 'Supplier'
    }
  },

  // Low-stock alerts
  alerts: {
    title: 'Low-stock alerts',
    openLabel: 'Open low-stock alerts ({count})',
    navBadgeLabel: '{count} low-stock alerts',
    summary: '{count} items need attention',
    summaryOne: '1 item needs attention',
    summaryCritical: '{count} critical',
    loadError: 'Failed to load low-stock alerts',
    retry: 'Try again',
    empty: 'No low-stock alerts',
    emptyHint: 'Every item is above its reorder point.',
    allDismissed: 'All alerts are dismissed',
    severity: {
      critical: 'Critical',
      warning: 'Warning'
    },
    onHand: 'On hand / reorder point',
    reason: {
      below_reorder_point: 'Below reorder point',
      projected_stockout: 'Runs out in ~{days} days',
      projected_stockout_unknown: 'Projected stockout'
    },
    restock: 'Restock',
    dismiss: 'Dismiss alert for {sku}',
    showDismissed: 'Show {count} dismissed'
  },

  // Orders
  orders: {
    title: 'Orders',
    description: 'View and manage customer orders',
    allOrders: 'All Orders',
    submittedOrders: 'Submitted Orders',
    noSubmittedOrders: 'No restock orders have been submitted yet',
    submittedOrdersError: 'Failed to load submitted orders',
    leadTime: 'Lead Time',
    submittedDate: 'Submitted',
    daysCount: '{count} days',
    totalOrders: 'Total Orders',
    totalRevenue: 'Total Revenue',
    avgOrderValue: 'Avg Order Value',
    onTimeDelivery: 'On-Time Delivery',
    itemsCount: '{count} items',
    quantity: 'Qty',
    table: {
      orderNumber: 'Order Number',
      orderId: 'Order ID',
      orderDate: 'Order Date',
      date: 'Date',
      customer: 'Customer',
      category: 'Category',
      warehouse: 'Warehouse',
      items: 'Items',
      value: 'Value',
      totalValue: 'Total Value',
      status: 'Status',
      expectedDelivery: 'Expected Delivery',
      actualDelivery: 'Actual Delivery'
    }
  },

  // Finance/Spending
  finance: {
    title: 'Finance Dashboard',
    description: 'Track revenue, costs, and financial performance',
    totalRevenue: 'Total Revenue',
    totalCosts: 'Total Costs',
    netProfit: 'Net Profit',
    avgOrderValue: 'Avg Order Value',
    fromOrders: 'From {count} orders',
    costBreakdown: 'Procurement + Operational + Labor + Overhead',
    margin: 'margin',
    perOrderRevenue: 'Per order revenue',
    revenueVsCosts: {
      title: 'Monthly Revenue vs Costs',
      revenue: 'Revenue',
      costs: 'Total Costs'
    },
    monthlyCostFlow: {
      title: 'Monthly Cost Flow',
      procurement: 'Procurement',
      operational: 'Operational',
      labor: 'Labor',
      overhead: 'Overhead'
    },
    categorySpending: {
      title: 'Spending by Category',
      ofTotal: 'of total'
    },
    transactions: {
      title: 'Recent Transactions',
      id: 'ID',
      description: 'Description',
      vendor: 'Vendor',
      date: 'Date',
      amount: 'Amount',
      category: 'Category',
      type: 'Type',
      detailTitle: 'Transaction details'
    }
  },

  // Demand Forecast
  demand: {
    title: 'Demand Forecast',
    description: 'Analyze demand trends and forecasts',
    increasingDemand: 'Increasing Demand',
    stableDemand: 'Stable Demand',
    decreasingDemand: 'Decreasing Demand',
    itemsCount: '{count} items',
    more: 'more...',
    demandForecasts: 'Demand Forecasts',
    table: {
      sku: 'SKU',
      itemName: 'Item Name',
      currentDemand: 'Current Demand',
      forecastedDemand: 'Forecasted Demand',
      change: 'Change',
      trend: 'Trend',
      period: 'Period'
    }
  },

  // Filters
  filters: {
    timePeriod: 'Time Period',
    location: 'Location',
    category: 'Category',
    orderStatus: 'Order Status',
    all: 'All',
    allMonths: 'All Months'
  },

  // Statuses
  status: {
    delivered: 'Delivered',
    submitted: 'Submitted',
    shipped: 'Shipped',
    processing: 'Processing',
    backordered: 'Backordered',
    inStock: 'In Stock',
    lowStock: 'Low Stock',
    adequate: 'Adequate'
  },

  // Trends
  trends: {
    increasing: 'increasing',
    stable: 'stable',
    decreasing: 'decreasing'
  },

  // Priority
  priority: {
    high: 'High',
    medium: 'Medium',
    low: 'Low'
  },

  // Categories
  categories: {
    circuitBoards: 'Circuit Boards',
    sensors: 'Sensors',
    actuators: 'Actuators',
    controllers: 'Controllers',
    powerSupplies: 'Power Supplies'
  },

  // Spending Categories
  spendingCategories: {
    rawMaterials: 'Raw Materials',
    components: 'Components',
    equipment: 'Equipment',
    consumables: 'Consumables'
  },

  // Warehouses
  warehouses: {
    sanFrancisco: 'San Francisco',
    london: 'London',
    tokyo: 'Tokyo'
  },

  // Months
  months: {
    jan: 'Jan',
    feb: 'Feb',
    mar: 'Mar',
    apr: 'Apr',
    may: 'May',
    jun: 'Jun',
    jul: 'Jul',
    aug: 'Aug',
    sep: 'Sep',
    oct: 'Oct',
    nov: 'Nov',
    dec: 'Dec',
    january: 'January',
    february: 'February',
    march: 'March',
    april: 'April',
    june: 'June',
    july: 'July',
    august: 'August',
    september: 'September',
    october: 'October',
    november: 'November',
    december: 'December'
  },

  // Profile Menu
  profile: {
    profileDetails: 'Profile Details',
    myTasks: 'My Tasks',
    logout: 'Logout'
  },

  // Profile Details Modal
  profileDetails: {
    title: 'Profile Details',
    email: 'Email',
    department: 'Department',
    location: 'Location',
    phone: 'Phone',
    joinDate: 'Join Date',
    employeeId: 'Employee ID',
    close: 'Close'
  },

  // Tasks Modal
  tasks: {
    title: 'My Tasks',
    taskTitle: 'Task Title',
    taskTitlePlaceholder: 'Enter task title...',
    priority: 'Priority',
    dueDate: 'Due Date',
    addTask: 'Add Task',
    noTasks: 'No tasks yet. Add your first task above!'
  },

  // Language
  language: {
    english: 'English',
    japanese: 'Japanese',
    selectLanguage: 'Select Language'
  },

  // Suppliers
  suppliers: {
    title: 'Suppliers',
    description: 'Supplier performance, lead times and the items each one supplies',
    loadError: 'Failed to load suppliers',
    detailLoadError: 'Failed to load supplier',
    listTitle: 'All Suppliers',
    stats: {
      count: 'Suppliers',
      avgOnTime: 'Avg. On-Time Rate',
      avgLeadTime: 'Avg. Lead Time',
      underReview: 'Under Review'
    },
    table: {
      name: 'Supplier',
      categories: 'Categories',
      items: 'Items',
      leadTime: 'Lead Time (days)',
      onTimeRate: 'On-Time Rate',
      reliability: 'Reliability',
      status: 'Status'
    },
    reliability: { high: 'High', medium: 'Medium', low: 'Low' },
    status: { active: 'Active', under_review: 'Under Review' },
    noSuppliers: 'No suppliers found',
    detail: {
      title: 'Supplier Details',
      contact: 'Contact',
      contactName: 'Contact Name',
      email: 'Email',
      phone: 'Phone',
      location: 'Location',
      leadTime: 'Lead Time',
      days: '{count} days',
      onTimeRate: 'On-Time Rate',
      onTimeSummary: '{onTime} of {total} deliveries on time, last 12 months',
      reliability: 'Reliability',
      status: 'Status',
      stockValue: 'Stock Value',
      lowStockCount: 'Low Stock Items',
      suppliedItems: 'Supplied Items',
      noItems: 'This supplier does not supply any stocked inventory items.',
      sku: 'SKU',
      itemName: 'Item Name',
      warehouse: 'Warehouse',
      onHand: 'On Hand',
      reorderPoint: 'Reorder Point',
      lowStock: 'Low Stock'
    },
    leadTimeDays: '{name}, {count} days lead time',
    viewSupplier: 'View supplier'
  },

  // Purchase order modal
  purchaseOrder: {
    supplier: 'Supplier',
    supplierName: 'Supplier name',
    supplierLeadTime: 'Lead time: {count} days. Expected delivery defaults to today plus lead time.',
    suggestedSupplier: 'Suggested supplier',
    customSupplierHint: 'Different from the suggested supplier ({name}); the order will use this name.',
    expectedDelivery: 'Expected delivery date'
  },

  // Common
  common: {
    loading: 'Loading...',
    error: 'Error',
    noData: 'No data available',
    viewDetails: 'View Details',
    viewDetailsFor: 'View details for {name}',
    close: 'Close',
    save: 'Save',
    cancel: 'Cancel',
    search: 'Search',
    filter: 'Filter',
    export: 'Export',
    items: 'items'
  },

  // Reports
  reports: {
    title: 'Performance Reports',
    description: 'View quarterly performance metrics and monthly trends',
    loading: 'Loading reports...',
    loadError: 'Failed to load reports: {message}',
    noData: 'No orders match the current filters',
    quarterly: {
      title: 'Quarterly Performance',
      quarter: 'Quarter',
      totalOrders: 'Total Orders',
      totalRevenue: 'Total Revenue',
      avgOrderValue: 'Avg Order Value',
      fulfillmentRate: 'Fulfillment Rate'
    },
    monthlyTrend: {
      title: 'Monthly Revenue Trend'
    },
    monthOverMonth: {
      title: 'Month-over-Month Analysis',
      month: 'Month',
      orders: 'Orders',
      revenue: 'Revenue',
      change: 'Change',
      growthRate: 'Growth Rate',
      notAvailable: 'N/A'
    },
    stats: {
      totalRevenue: 'Total Revenue',
      avgMonthlyRevenue: 'Avg Monthly Revenue',
      totalOrders: 'Total Orders',
      bestQuarter: 'Best Performing Quarter'
    }
  },

  // Categories page
  categoriesPage: {
    title: 'Categories',
    description: 'Product categories with stock value, margin targets and reorder policy',
    loading: 'Loading categories...',
    loadError: 'Failed to load categories: {message}',
    noData: 'No categories match the selected filters',
    stats: {
      categories: 'Categories',
      stockValue: 'Total Stock Value',
      totalUnits: 'Total Units',
      lowStock: 'Low-Stock Items'
    },
    table: {
      title: 'Category Overview',
      category: 'Category',
      items: 'Items',
      units: 'Units',
      stockValue: 'Stock Value',
      share: 'Share of Value',
      targetMargin: 'Target Margin',
      reorderPolicy: 'Reorder Policy',
      lowStock: 'Low Stock'
    },
    detail: {
      selectPrompt: 'Select a category to see its breakdown',
      loading: 'Loading category details...',
      loadError: 'Failed to load category details: {message}',
      close: 'Close',
      parentCategory: 'Parent category',
      description: 'Description',
      reorderPolicy: 'Reorder policy',
      targetMargin: 'Target margin',
      byWarehouse: 'Stock Value by Warehouse',
      subcategories: 'Sub-categories',
      items: 'Items',
      noItems: 'No items in this category for the selected warehouse',
      sku: 'SKU',
      name: 'Name',
      subcategory: 'Sub-category',
      warehouse: 'Warehouse',
      quantity: 'Quantity',
      value: 'Value',
      status: 'Status',
      lowStock: 'Low stock',
      ok: 'OK',
      itemCount: '{count} items'
    },
    modal: {
      category: 'Category',
      description: 'Category Description',
      targetMargin: 'Target Margin',
      reorderPolicy: 'Reorder Policy'
    },
    policies: {
      reorder_point: 'Reorder point',
      min_max: 'Min/Max',
      just_in_time: 'Just in time'
    }
  },

  // Category names and descriptions keyed by category id
  categoryData: {
    'cat-circuit-boards': { name: 'Circuit Boards', description: 'Assembled printed circuit boards, from single layer to multi layer.' },
    'cat-sensors': { name: 'Sensors', description: 'Sensing modules plus the small mechanical parts shipped with sensor kits.' },
    'cat-sensors-environmental': { name: 'Environmental Sensors', description: 'Temperature, humidity, pressure and light sensing modules.' },
    'cat-sensors-motion': { name: 'Motion Sensors', description: 'Proximity, distance, acceleration and rotation sensing modules.' },
    'cat-actuators': { name: 'Actuators', description: 'Motors that turn control signals into movement.' },
    'cat-actuators-servo': { name: 'Servo Motors', description: 'Closed loop servo motors for precise angular positioning.' },
    'cat-actuators-stepper': { name: 'Stepper Motors', description: 'NEMA frame stepper motors for open loop positioning.' },
    'cat-controllers': { name: 'Controllers', description: 'Processors and driver ICs that run and drive the hardware.' },
    'cat-controllers-processors': { name: 'Processors', description: 'Microcontrollers and digital signal processors.' },
    'cat-controllers-drivers': { name: 'Driver ICs', description: 'Motor, PWM and LED driver integrated circuits.' },
    'cat-power-supplies': { name: 'Power Supplies', description: 'AC-DC and DC-DC power supply units and modules.' }
  },

  // Audit Log
  auditLog: {
    title: 'Audit Log',
    description: 'Every change made through the system, newest first',
    filters: {
      entityType: 'Entity type',
      action: 'Action',
      from: 'From',
      to: 'To',
      all: 'All',
      reset: 'Reset'
    },
    columns: {
      time: 'Time',
      actor: 'Actor',
      action: 'Action',
      entity: 'Entity',
      summary: 'Summary',
      details: 'Details'
    },
    actions: {
      create: 'Create',
      toggle: 'Toggle',
      delete: 'Delete'
    },
    entities: {
      task: 'Task',
      purchase_order: 'Purchase order',
      restock_order: 'Restock order'
    },
    diff: {
      field: 'Field',
      before: 'Before',
      after: 'After'
    },
    noChanges: 'No field changes recorded',
    empty: 'No audit entries match the current filters',
    loading: 'Loading audit log...',
    loadError: 'Failed to load audit log: {message}',
    pagination: {
      showing: 'Showing {from}-{to} of {total}',
      previous: 'Previous',
      next: 'Next',
      perPage: 'Per page'
    }
  }
}
