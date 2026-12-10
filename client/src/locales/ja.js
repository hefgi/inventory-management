export default {
  theme: {
    toggle: 'ダークモードを切り替え'
  },

  // Navigation
  nav: {
    overview: '概要',
    inventory: '在庫',
    categories: 'カテゴリ',
    orders: '注文',
    finance: '財務',
    demandForecast: '需要予測',
    restocking: '補充発注',
    suppliers: 'サプライヤー',
    reports: 'レポート',
    auditLog: '監査ログ',
    companyName: '触媒コンポーネンツ',
    subtitle: '在庫管理システム'
  },

  // Dashboard
  dashboard: {
    title: '概要',
    kpi: {
      title: '主要業績評価指標',
      inventoryTurnover: '在庫回転率',
      ordersFulfilled: '注文履行数',
      orderFillRate: '注文充足率',
      revenue: '収益（注文）',
      revenueYTD: '収益（注文）年初来',
      revenueMTD: '収益（注文）月初来',
      avgProcessingTime: '平均処理時間（日）',
      goal: '目標'
    },
    summary: {
      title: '概要'
    },
    orderHealth: {
      title: '注文状況',
      totalOrders: '総注文数',
      revenue: '収益',
      avgOrderValue: '平均注文額',
      onTimeRate: '定時配達率',
      avgFulfillmentDays: '平均履行日数',
      total: '合計'
    },
    ordersByMonth: {
      title: '月別注文数'
    },
    inventoryValue: {
      title: 'カテゴリ別在庫価値'
    },
    inventoryShortages: {
      title: '在庫不足',
      noShortages: '在庫不足なし - すべての注文を履行できます！',
      noData: '選択したフィルターのデータがありません',
      orderId: '注文ID',
      sku: 'SKU',
      itemName: '品目名',
      quantityNeeded: '必要数量',
      quantityAvailable: '在庫数量',
      shortage: '不足',
      daysDelayed: '遅延日数',
      priority: '優先度',
      unitsShort: '単位不足',
      days: '日'
    },
    topProducts: {
      title: '収益別トップ製品',
      sku: 'SKU',
      product: '製品',
      category: 'カテゴリ',
      warehouse: '倉庫',
      stockStatus: '在庫状況',
      revenue: '収益',
      unitsOrdered: '注文数量',
      firstOrder: '初回注文',
      inStock: '在庫あり',
      lowStock: '在庫僅少'
    }
  },

  // Inventory
  inventory: {
    title: '在庫',
    description: 'すべての在庫品目の追跡と管理',
    stockLevels: '在庫レベル',
    skus: 'SKU',
    searchPlaceholder: '品目名で検索...',
    clearSearch: '検索をクリア',
    exportCsv: 'CSVエクスポート',
    exportCsvTitle: '表示中の品目をCSVファイルでダウンロード',
    totalItems: '総品目数',
    totalValue: '総価値',
    lowStockItems: '在庫僅少品目',
    warehouses: '倉庫',
    table: {
      sku: 'SKU',
      itemName: '品目名',
      name: '名前',
      category: 'カテゴリ',
      warehouse: '倉庫',
      quantity: '数量',
      quantityOnHand: '手持在庫数',
      reorderPoint: '再注文点',
      supplier: 'サプライヤー',
      unitCost: '単価',
      unitPrice: '単価',
      totalValue: '総価値',
      location: '場所',
      status: 'ステータス'
    }
  },

  // Restocking
  restocking: {
    title: '補充発注',
    description: '予算内で需要トレンドを優先した補充発注を計画します',
    budget: '予算',
    plannedSpend: '計画支出',
    remainingBudget: '残り予算',
    budgetSlider: '補充予算',
    candidates: '補充候補',
    noCandidates: '現在の需要を上回る予測の品目はありません',
    placeOrder: '発注する',
    submitting: '送信中...',
    orderPlaced: '注文 {orderNumber} を提出しました。',
    viewOrders: '注文を表示',
    loadError: '需要予測の読み込みに失敗しました',
    submitError: '注文の発注に失敗しました',
    focusFound: 'SKU {sku} のアラートを表示中',
    focusClear: 'クリア',
    focusNotCandidate: 'SKU {sku}({warehouse})は発注点を下回っています({onHand} / {reorderPoint})が、需要予測がないため、ここでは補充発注に追加できません。',
    focusNotCandidateNoData: 'SKU {sku} は需要予測がないため、ここでは補充発注に追加できません。',
    table: {
      include: '対象',
      sku: 'SKU',
      itemName: '品目名',
      trend: 'トレンド',
      gap: '需要ギャップ',
      recommendedQty: '推奨数量',
      unitCost: '単価',
      lineTotal: '明細合計',
      leadTime: 'リードタイム(日)',
      supplier: 'サプライヤー'
    }
  },

  // 在庫不足アラート
  alerts: {
    title: '在庫不足アラート',
    openLabel: '在庫不足アラートを開く({count}件)',
    navBadgeLabel: '在庫不足アラート {count}件',
    summary: '{count}件の品目に対応が必要です',
    summaryOne: '1件の品目に対応が必要です',
    summaryCritical: '緊急 {count}件',
    loadError: '在庫不足アラートの読み込みに失敗しました',
    retry: '再試行',
    empty: '在庫不足アラートはありません',
    emptyHint: 'すべての品目が発注点を上回っています。',
    allDismissed: 'すべてのアラートを非表示にしました',
    severity: {
      critical: '緊急',
      warning: '警告'
    },
    onHand: '在庫数 / 発注点',
    reason: {
      below_reorder_point: '発注点を下回っています',
      projected_stockout: '約{days}日で在庫切れ',
      projected_stockout_unknown: '在庫切れの見込み'
    },
    restock: '補充する',
    dismiss: '{sku}のアラートを非表示',
    showDismissed: '非表示の{count}件を表示'
  },

  // Orders
  orders: {
    title: '注文',
    description: '顧客注文の表示と管理',
    allOrders: 'すべての注文',
    submittedOrders: '提出済み注文',
    noSubmittedOrders: '提出済みの補充発注はまだありません',
    submittedOrdersError: '提出済み注文の読み込みに失敗しました',
    leadTime: 'リードタイム',
    submittedDate: '提出日',
    daysCount: '{count}日',
    totalOrders: '総注文数',
    totalRevenue: '総収益',
    avgOrderValue: '平均注文額',
    onTimeDelivery: '定時配達',
    itemsCount: '{count}件',
    quantity: '数量',
    table: {
      orderNumber: '注文番号',
      orderId: '注文ID',
      orderDate: '注文日',
      date: '日付',
      customer: '顧客',
      category: 'カテゴリ',
      warehouse: '倉庫',
      items: '品目',
      value: '価格',
      totalValue: '合計金額',
      status: 'ステータス',
      expectedDelivery: '予定配達日',
      actualDelivery: '実際の配達日'
    }
  },

  // Finance/Spending
  finance: {
    title: '財務ダッシュボード',
    description: '収益、コスト、財務パフォーマンスの追跡',
    totalRevenue: '総収益',
    totalCosts: '総コスト',
    netProfit: '純利益',
    avgOrderValue: '平均注文額',
    fromOrders: '{count}件の注文から',
    costBreakdown: '調達 + 運営 + 人件費 + 間接費',
    margin: 'マージン',
    perOrderRevenue: '注文あたりの収益',
    revenueVsCosts: {
      title: '月別収益対コスト',
      revenue: '収益',
      costs: '総コスト'
    },
    monthlyCostFlow: {
      title: '月別コストフロー',
      procurement: '調達',
      operational: '運営',
      labor: '人件費',
      overhead: '間接費'
    },
    categorySpending: {
      title: 'カテゴリ別支出',
      ofTotal: '全体の'
    },
    transactions: {
      title: '最近の取引',
      id: 'ID',
      description: '説明',
      vendor: 'ベンダー',
      date: '日付',
      amount: '金額',
      category: 'カテゴリ',
      type: '種類',
      detailTitle: '取引の詳細'
    }
  },

  // Demand Forecast
  demand: {
    title: '需要予測',
    description: '需要動向の分析と将来のニーズの予測',
    increasingDemand: '需要増加',
    stableDemand: '需要安定',
    decreasingDemand: '需要減少',
    itemsCount: '{count}件',
    more: 'さらに...',
    demandForecasts: '需要予測',
    table: {
      sku: 'SKU',
      itemName: '品目名',
      currentDemand: '現在の需要',
      forecastedDemand: '予測需要',
      change: '変化',
      trend: 'トレンド',
      period: '期間'
    }
  },

  // Filters
  filters: {
    timePeriod: '期間',
    location: '場所',
    category: 'カテゴリ',
    orderStatus: '注文ステータス',
    all: 'すべて',
    allMonths: 'すべての月'
  },

  // Statuses
  status: {
    delivered: '配達済み',
    submitted: '提出済み',
    shipped: '出荷済み',
    processing: '処理中',
    backordered: 'バックオーダー',
    inStock: '在庫あり',
    lowStock: '在庫僅少',
    adequate: '適量'
  },

  // Trends
  trends: {
    increasing: '増加',
    stable: '安定',
    decreasing: '減少'
  },

  // Priority
  priority: {
    high: '高',
    medium: '中',
    low: '低'
  },

  // Categories
  categories: {
    circuitBoards: '回路基板',
    sensors: 'センサー',
    actuators: 'アクチュエータ',
    controllers: 'コントローラー',
    powerSupplies: '電源'
  },

  // Spending Categories
  spendingCategories: {
    rawMaterials: '原材料',
    components: '部品',
    equipment: '設備',
    consumables: '消耗品'
  },

  // Warehouses
  warehouses: {
    sanFrancisco: 'サンフランシスコ',
    london: 'ロンドン',
    tokyo: '東京'
  },

  // Months
  months: {
    jan: '1月',
    feb: '2月',
    mar: '3月',
    apr: '4月',
    may: '5月',
    jun: '6月',
    jul: '7月',
    aug: '8月',
    sep: '9月',
    oct: '10月',
    nov: '11月',
    dec: '12月',
    january: '1月',
    february: '2月',
    march: '3月',
    april: '4月',
    june: '6月',
    july: '7月',
    august: '8月',
    september: '9月',
    october: '10月',
    november: '11月',
    december: '12月'
  },

  // Profile Menu
  profile: {
    profileDetails: 'プロフィール詳細',
    myTasks: 'マイタスク',
    logout: 'ログアウト'
  },

  // Profile Details Modal
  profileDetails: {
    title: 'プロフィール詳細',
    email: 'メールアドレス',
    department: '部署',
    location: '勤務地',
    phone: '電話番号',
    joinDate: '入社日',
    employeeId: '社員ID',
    close: '閉じる'
  },

  // Tasks Modal
  tasks: {
    title: 'マイタスク',
    taskTitle: 'タスク名',
    taskTitlePlaceholder: 'タスク名を入力...',
    priority: '優先度',
    dueDate: '期限',
    addTask: 'タスクを追加',
    noTasks: 'タスクがありません。上記からタスクを追加してください！'
  },

  // Language
  language: {
    english: 'English',
    japanese: '日本語',
    selectLanguage: '言語を選択'
  },

  // サプライヤー
  suppliers: {
    title: 'サプライヤー',
    description: 'サプライヤーの実績、リードタイム、取扱品目を確認します',
    loadError: 'サプライヤーの読み込みに失敗しました',
    detailLoadError: 'サプライヤー情報の読み込みに失敗しました',
    listTitle: 'サプライヤー一覧',
    stats: {
      count: 'サプライヤー数',
      avgOnTime: '平均納期遵守率',
      avgLeadTime: '平均リードタイム',
      underReview: '審査中'
    },
    table: {
      name: 'サプライヤー',
      categories: 'カテゴリー',
      items: '品目数',
      leadTime: 'リードタイム（日）',
      onTimeRate: '納期遵守率',
      reliability: '信頼性',
      status: 'ステータス'
    },
    reliability: { high: '高', medium: '中', low: '低' },
    status: { active: '取引中', under_review: '審査中' },
    noSuppliers: 'サプライヤーが見つかりません',
    detail: {
      title: 'サプライヤー詳細',
      contact: '連絡先',
      contactName: '担当者',
      email: 'メール',
      phone: '電話',
      location: '所在地',
      leadTime: 'リードタイム',
      days: '{count}日',
      onTimeRate: '納期遵守率',
      onTimeSummary: '過去12か月の納品 {total} 件中 {onTime} 件が納期どおり',
      reliability: '信頼性',
      status: 'ステータス',
      stockValue: '在庫金額',
      lowStockCount: '在庫僅少の品目数',
      suppliedItems: '取扱品目',
      noItems: 'このサプライヤーから仕入れている在庫品目はありません。',
      sku: 'SKU',
      itemName: '品名',
      warehouse: '倉庫',
      onHand: '現在庫数',
      reorderPoint: '発注点',
      lowStock: '在庫僅少'
    },
    leadTimeDays: '{name}（リードタイム{count}日）',
    viewSupplier: 'サプライヤーを表示'
  },

  // 発注書モーダル
  purchaseOrder: {
    supplier: 'サプライヤー',
    supplierName: 'サプライヤー名',
    supplierLeadTime: 'リードタイム: {count}日。納品予定日の初期値は本日にリードタイムを加えた日です。',
    suggestedSupplier: '推奨サプライヤー',
    customSupplierHint: '推奨サプライヤー（{name}）と異なります。この名前で発注されます。',
    expectedDelivery: '納品予定日'
  },

  // Common
  common: {
    loading: '読み込み中...',
    error: 'エラー',
    noData: 'データがありません',
    viewDetails: '詳細を見る',
    viewDetailsFor: '{name}の詳細を見る',
    close: '閉じる',
    save: '保存',
    cancel: 'キャンセル',
    search: '検索',
    filter: 'フィルター',
    export: 'エクスポート',
    items: '件'
  },

  // Product Names
  productNames: {
    'Single Layer PCB Assembly': '単層PCB組立',
    'Dual Layer PCB Assembly': '二層PCB組立',
    'Multi Layer PCB Assembly': '多層PCB組立',
    'Temperature Sensor Module': '温度センサーモジュール',
    'Humidity Sensor Module': '湿度センサーモジュール',
    'Pressure Sensor Module': '圧力センサーモジュール',
    'Proximity Sensor': '近接センサー',
    'Ultrasonic Distance Sensor': '超音波距離センサー',
    'Micro Servo Motor': 'マイクロサーボモータ',
    'Standard Servo Motor': '標準サーボモータ',
    'Stepper Motor NEMA 17': 'ステッピングモータNEMA 17',
    '8-bit Microcontroller': '8ビットマイコン',
    '32-bit ARM Microcontroller': '32ビットARMマイコン',
    'Digital Signal Processor': 'デジタル信号処理装置',
    '3-Axis Accelerometer': '3軸加速度センサー',
    'Gyroscope Module': 'ジャイロスコープモジュール',
    'Light Dependent Resistor': '光依存抵抗器',
    'Coil Spring Heavy Duty': 'コイルばね(重量用)',
    'Compression Spring': '圧縮ばね',
    'PWM Motor Controller': 'PWMモータコントローラ',
    'H-Bridge Motor Driver': 'Hブリッジモータドライバ',
    'Stepper Motor NEMA 23': 'ステッピングモータNEMA 23',
    'Drive Pulley': 'ドライブプーリー',
    'LED Driver IC': 'LEDドライバIC',
    '5V 10A Switching Power Supply': '5V 10Aスイッチング電源',
    '12V 5A Power Supply Module': '12V 5A電源モジュール',
    '24V 3A Industrial Power Supply': '24V 3A産業用電源',
    'Dual Output ±15V Power Supply': 'デュアル出力±15V電源',
    '48V DC Power Supply Unit': '48V DC電源ユニット',
    'USB-C PD 100W Power Supply': 'USB-C PD 100W電源',
    'Battery Backup Power Supply': 'バッテリバックアップ電源',
    'Adjustable Bench Power Supply': '可変ベンチ電源'
  },

  // Customer Names
  customerNames: {
    'MegaCorp Industries': 'メガコープ工業',
    'Elite Systems Corp': 'エリートシステムズ',
    'Horizon Technologies': 'ホライズン技術',
    'FastAssembly Ltd': 'ファストアセンブリー',
    'TechSolutions Group': 'テックソリューションズグループ',
    'Apex Engineering': 'アペックスエンジニアリング',
    'Superior Manufacturing': 'スーペリアマニュファクチャリング',
    'Cascade Manufacturing': 'カスケードマニュファクチャリング',
    'Acme Manufacturing Corp': 'アクメ製造',
    'TechBuild Industries': 'テックビルド工業',
    'Advanced Components Inc': 'アドバンストコンポーネンツ',
    'Premier Industries': 'プレミア工業',
    'Stellar Components Ltd': 'ステラコンポーネンツ',
    'Dynamic Systems Ltd': 'ダイナミックシステムズ'
  },

  // Reports
  reports: {
    title: '業績レポート',
    description: '四半期ごとの業績指標と月次推移を表示',
    loading: 'レポートを読み込み中...',
    loadError: 'レポートの読み込みに失敗しました: {message}',
    noData: '現在のフィルターに一致する注文はありません',
    quarterly: {
      title: '四半期業績',
      quarter: '四半期',
      totalOrders: '総注文数',
      totalRevenue: '総収益',
      avgOrderValue: '平均注文額',
      fulfillmentRate: '履行率'
    },
    monthlyTrend: {
      title: '月次収益推移'
    },
    monthOverMonth: {
      title: '前月比分析',
      month: '月',
      orders: '注文数',
      revenue: '収益',
      change: '変動',
      growthRate: '成長率',
      notAvailable: '該当なし'
    },
    stats: {
      totalRevenue: '総収益',
      avgMonthlyRevenue: '月平均収益',
      totalOrders: '総注文数',
      bestQuarter: '最高業績の四半期'
    }
  },

  // カテゴリページ
  categoriesPage: {
    title: 'カテゴリ',
    description: '在庫金額、目標マージン、発注方式を含む製品カテゴリ',
    loading: 'カテゴリを読み込み中...',
    loadError: 'カテゴリの読み込みに失敗しました: {message}',
    noData: '選択した条件に一致するカテゴリはありません',
    stats: {
      categories: 'カテゴリ数',
      stockValue: '在庫総額',
      totalUnits: '総数量',
      lowStock: '在庫僅少品目'
    },
    table: {
      title: 'カテゴリ概要',
      category: 'カテゴリ',
      items: '品目数',
      units: '数量',
      stockValue: '在庫金額',
      share: '金額構成比',
      targetMargin: '目標マージン',
      reorderPolicy: '発注方式',
      lowStock: '在庫僅少'
    },
    detail: {
      selectPrompt: 'カテゴリを選択すると内訳が表示されます',
      loading: 'カテゴリ詳細を読み込み中...',
      loadError: 'カテゴリ詳細の読み込みに失敗しました: {message}',
      close: '閉じる',
      parentCategory: '親カテゴリ',
      description: '説明',
      reorderPolicy: '発注方式',
      targetMargin: '目標マージン',
      byWarehouse: '倉庫別在庫金額',
      subcategories: 'サブカテゴリ',
      items: '品目',
      noItems: '選択した倉庫にはこのカテゴリの品目がありません',
      sku: 'SKU',
      name: '品名',
      subcategory: 'サブカテゴリ',
      warehouse: '倉庫',
      quantity: '数量',
      value: '金額',
      status: '状態',
      lowStock: '在庫僅少',
      ok: '正常',
      itemCount: '{count}品目'
    },
    modal: {
      category: 'カテゴリ',
      description: 'カテゴリの説明',
      targetMargin: '目標マージン',
      reorderPolicy: '発注方式'
    },
    policies: {
      reorder_point: '発注点方式',
      min_max: '最小・最大方式',
      just_in_time: 'ジャストインタイム'
    }
  },

  // カテゴリ名と説明（カテゴリIDをキーとする）
  categoryData: {
    'cat-circuit-boards': { name: '回路基板', description: '単層から多層までの実装済みプリント回路基板。' },
    'cat-sensors': { name: 'センサー', description: 'センシングモジュールと、センサーキットに同梱される小型機構部品。' },
    'cat-sensors-environmental': { name: '環境センサー', description: '温度、湿度、気圧、光を検知するセンシングモジュール。' },
    'cat-sensors-motion': { name: 'モーションセンサー', description: '近接、距離、加速度、回転を検知するセンシングモジュール。' },
    'cat-actuators': { name: 'アクチュエーター', description: '制御信号を動きに変換するモーター。' },
    'cat-actuators-servo': { name: 'サーボモーター', description: '精密な角度位置決めを行うクローズドループ式サーボモーター。' },
    'cat-actuators-stepper': { name: 'ステッピングモーター', description: 'オープンループで位置決めを行うNEMAフレームのステッピングモーター。' },
    'cat-controllers': { name: 'コントローラー', description: 'ハードウェアを制御・駆動するプロセッサーおよびドライバーIC。' },
    'cat-controllers-processors': { name: 'プロセッサー', description: 'マイクロコントローラーとデジタルシグナルプロセッサー。' },
    'cat-controllers-drivers': { name: 'ドライバーIC', description: 'モーター、PWM、LED用のドライバー集積回路。' },
    'cat-power-supplies': { name: '電源', description: 'AC-DCおよびDC-DC電源ユニットとモジュール。' }
  },

  // Audit Log
  auditLog: {
    title: '監査ログ',
    description: 'システム上で行われたすべての変更を新しい順に表示します',
    filters: {
      entityType: '対象の種類',
      action: '操作',
      from: '開始日',
      to: '終了日',
      all: 'すべて',
      reset: 'リセット'
    },
    columns: {
      time: '日時',
      actor: '実行者',
      action: '操作',
      entity: '対象',
      summary: '概要',
      details: '詳細'
    },
    actions: {
      create: '作成',
      toggle: '切り替え',
      delete: '削除'
    },
    entities: {
      task: 'タスク',
      purchase_order: '発注書',
      restock_order: '補充発注'
    },
    diff: {
      field: '項目',
      before: '変更前',
      after: '変更後'
    },
    noChanges: '記録された項目の変更はありません',
    empty: '条件に一致する監査ログはありません',
    loading: '監査ログを読み込み中...',
    loadError: '監査ログの読み込みに失敗しました: {message}',
    pagination: {
      showing: '{total}件中 {from}-{to}件を表示',
      previous: '前へ',
      next: '次へ',
      perPage: '表示件数'
    }
  }
}
