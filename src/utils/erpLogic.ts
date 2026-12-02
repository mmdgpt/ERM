import type {
  ErpState,
  Order,
  OrderStageRecord,
  PaperRoll,
  ProductionUnitKey,
  UserRole,
  WorkflowStageKey,
} from '../types/erp';

export const WORKFLOW_STAGE_ORDER: WorkflowStageKey[] = [
  'order_registered',
  'production_planning',
  'paper_allocation',
  'corrugator',
  'sheet_counted',
  'sheet_warehouse',
  'cutting',
  'flexo',
  'poster_received',
  'poster_mounted',
  'diecut',
  'gluing',
  'packing',
  'quality_control',
  'ready_for_delivery',
  'delivered',
];

export const STAGE_LABELS_FA: Record<WorkflowStageKey | 'unassigned', string> = {
  order_registered: 'ثبت سفارش مشتری',
  production_planning: 'برنامه‌ریزی تولید',
  paper_allocation: 'تخصیص کاغذ',
  corrugator: 'ورق‌سازی',
  sheet_counted: 'ثبت تعداد ورق تولیدشده',
  sheet_warehouse: 'انبار ورق',
  cutting: 'برش و کات',
  flexo: 'چاپ فلکسو',
  poster_received: 'ورود پوستر',
  poster_mounted: 'نصب پوستر',
  diecut: 'دایکات',
  gluing: 'چسب',
  packing: 'بسته‌بندی',
  quality_control: 'کنترل کیفیت',
  ready_for_delivery: 'آماده تحویل',
  delivered: 'تحویل به مشتری',
  unassigned: 'بدون تعیین مرحله بعد',
};

export const STAGE_STATUS_LABELS_FA = {
  not_started: 'شروع نشده',
  waiting: 'در انتظار',
  in_progress: 'در حال انجام',
  completed: 'تکمیل‌شده',
  paused: 'متوقف',
  needs_revision: 'نیازمند اصلاح',
} as const;

export const ORDER_STATUS_LABELS_FA = {
  registered: 'ثبت‌شده',
  planned: 'برنامه‌ریزی‌شده',
  in_production: 'در حال تولید',
  paused: 'متوقف‌شده',
  completed: 'تکمیل‌شده',
  delivered: 'تحویل‌شده',
} as const;

export const PAPER_TYPE_LABELS_FA = {
  fluting: 'فلوتینگ',
  testliner: 'تست‌لاینر',
  kraftliner: 'کرافت‌لاینر',
  p_kraft: 'پی‌کرافت',
  semi_kraft: 'شبه‌کرافت',
  white_top: 'وایت‌تاپ',
} as const;

export const SHIFT_LABELS_FA = {
  morning: 'شیفت صبح',
  evening: 'شیفت عصر',
  night: 'شیفت شب',
} as const;

export const UNIT_LABELS_FA: Record<string, string> = {
  corrugator: 'ورق‌سازی',
  cutting: 'برش و کات',
  flexo: 'چاپ فلکسو',
  poster: 'پوستر',
  poster_install: 'نصب پوستر',
  diecut: 'دایکات',
  gluing: 'چسب',
  packing: 'بسته‌بندی',
};

export const DOWNTIME_CAUSES_FA = [
  'خرابی دستگاه',
  'خرابی سیستم برق',
  'خرابی سیستم بخار',
  'مشکل چسب',
  'مشکل کاغذ',
  'پارگی کاغذ',
  'تنظیمات دستگاه',
  'کمبود مواد اولیه',
  'نبود سفارش آماده',
  'مشکل نیروی انسانی',
  'سایر موارد',
] as const;

export const SHORTAGE_CAUSES_FA = [
  'خرابی دستگاه',
  'کیفیت نامناسب کاغذ',
  'خرابی کلیشه',
  'اشتباه در تنظیمات',
  'کمبود مواد',
  'ضایعات بالا',
  'اشتباه اپراتور',
  'تغییر سفارش',
  'سایر موارد',
] as const;

export const ROLE_LABELS_FA: Record<UserRole, string> = {
  system_admin: 'مدیر کل سیستم',
  factory_manager: 'مدیر کارخانه',
  production_operator: 'اپراتور تولید',
  warehouse_keeper: 'انباردار',
};

/**
 * Generates a unique, sequential Karton Mohammad order number (e.g., KM-1405-079).
 */
export function generateNextOrderNumber(existingOrders: Order[], jalaliYear = 1405): string {
  const prefix = `KM-${jalaliYear}-`;
  let maxSeq = 70;
  for (const order of existingOrders) {
    if (order.orderNumber.startsWith(prefix)) {
      const num = parseInt(order.orderNumber.slice(prefix.length), 10);
      if (!Number.isNaN(num) && num > maxSeq) {
        maxSeq = num;
      }
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

/**
 * Builds the configurable manufacturing workflow for a new order based on its specs.
 * Orders do NOT necessarily pass through poster, diecut, or gluing if not required.
 */
export function buildOrderWorkflow(specs: {
  needsPoster: boolean;
  needsDiecut: boolean;
  needsGluing: boolean;
  needsPrint: boolean;
}): OrderStageRecord[] {
  return WORKFLOW_STAGE_ORDER.map((stage) => {
    let enabled = true;
    if ((stage === 'poster_received' || stage === 'poster_mounted') && !specs.needsPoster) {
      enabled = false;
    }
    if (stage === 'diecut' && !specs.needsDiecut) {
      enabled = false;
    }
    if (stage === 'gluing' && !specs.needsGluing) {
      enabled = false;
    }
    if (stage === 'flexo' && !specs.needsPrint) {
      enabled = false;
    }
    return {
      stage,
      enabled,
      status: stage === 'order_registered' ? 'completed' : stage === 'production_planning' ? 'waiting' : 'not_started',
    };
  });
}

/**
 * Computes production shortage separately from waste.
 * Shortage = max(0, requestedQty - goodProducedQty).
 * Never equals wasteQty directly (an order may have high waste yet meet target via overrun, or zero waste yet shortfall due to missing material).
 */
export function calculateShortage(requestedQty: number, goodProducedQty: number): number {
  return Math.max(0, Math.round(requestedQty) - Math.round(goodProducedQty));
}

/**
 * Computes waste percentage against total produced output safely.
 */
export function calculateWasteRate(wasteQty: number, totalProducedQty: number): number {
  if (totalProducedQty <= 0) return 0;
  return Number(((wasteQty / totalProducedQty) * 100).toFixed(2));
}

/**
 * Consumes weight from a paper roll while preserving half-used (partial) rolls in inventory.
 * Returns updated roll + validation error if requested consumption exceeds remaining weight.
 */
export function consumePaperRoll(
  roll: PaperRoll,
  consumeKg: number,
  nowIso: string
): { updatedRoll: PaperRoll | null; error?: string } {
  if (consumeKg <= 0 || Number.isNaN(consumeKg)) {
    return { updatedRoll: null, error: 'مقدار مصرف باید عددی مثبت باشد.' };
  }
  if (consumeKg > roll.remainingWeightKg) {
    return {
      updatedRoll: null,
      error: `وزن مصرفی (${consumeKg} کیلوگرم) بیشتر از مانده رول (${roll.remainingWeightKg} کیلوگرم) است.`,
    };
  }
  const newRemaining = Number((roll.remainingWeightKg - consumeKg).toFixed(2));
  const newConsumed = Number((roll.consumedWeightKg + consumeKg).toFixed(2));
  const isNowPartial = newRemaining > 0 && newRemaining < roll.initialWeightKg;

  return {
    updatedRoll: {
      ...roll,
      consumedWeightKg: newConsumed,
      remainingWeightKg: newRemaining,
      sourceType: isNowPartial ? 'partial' : roll.sourceType,
      parentRollCode: roll.parentRollCode || roll.rollCode,
      lastConsumedDate: nowIso,
    },
  };
}

/**
 * Determines whether an order is overdue as of referenceDateIso.
 */
export function isOrderDelayed(order: Order, referenceDateIso: string): boolean {
  if (order.status === 'completed' || order.status === 'delivered') return false;
  return new Date(order.dueDate).getTime() < new Date(referenceDateIso).getTime();
}

export interface DashboardMetrics {
  totalOrders: number;
  inProductionOrders: number;
  completedOrders: number;
  delayedOrders: number;
  pausedOrders: number;
  readyForDeliveryOrders: number;
  totalSheetsProduced: number;
  sheetsReadyForCutting: number;
  sheetsWaitingFlexo: number;
  ordersInDiecut: number;
  ordersInGluing: number;
  ordersReadyForPacking: number;
  totalCartonsProduced: number;
  dailyWasteQty: number;
  dailyWasteWeightKg: number;
  totalPaperStockKg: number;
  partialRollsStockKg: number;
  partialRollsCount: number;
  readySheetsStockQty: number;
  totalDowntimeMinutes: number;
  activeDowntimeCount: number;
  unassignedSheetsCount: number;
}

/**
 * Aggregates all 16+ executive dashboard KPIs from current ERP state.
 */
export function computeDashboardMetrics(
  state: ErpState,
  referenceDateIso = new Date().toISOString()
): DashboardMetrics {
  const totalOrders = state.orders.length;
  const inProductionOrders = state.orders.filter(
    (o) => o.status === 'in_production' || o.status === 'planned'
  ).length;
  const completedOrders = state.orders.filter(
    (o) => o.status === 'completed' || o.status === 'delivered'
  ).length;
  const delayedOrders = state.orders.filter((o) => isOrderDelayed(o, referenceDateIso)).length;
  const pausedOrders = state.orders.filter((o) => o.status === 'paused').length;
  const readyForDeliveryOrders = state.orders.filter(
    (o) => o.currentStage === 'ready_for_delivery' || o.status === 'completed'
  ).length;

  const totalSheetsProduced = state.sheetBatches.reduce((sum, b) => sum + b.producedQty, 0);
  const sheetsReadyForCutting = state.sheetBatches
    .filter((b) => b.currentStage === 'cutting' || b.currentStage === 'sheet_warehouse')
    .reduce((sum, b) => sum + b.remainingQty, 0);
  const sheetsWaitingFlexo = state.sheetBatches
    .filter((b) => b.currentStage === 'flexo')
    .reduce((sum, b) => sum + b.remainingQty, 0);

  const ordersInDiecut = state.orders.filter((o) => o.currentStage === 'diecut').length;
  const ordersInGluing = state.orders.filter((o) => o.currentStage === 'gluing').length;
  const ordersReadyForPacking = state.orders.filter((o) => o.currentStage === 'packing').length;

  const totalCartonsProduced = state.productionOps
    .filter((op) => op.unit === 'packing')
    .reduce((sum, op) => sum + op.goodQty, 0);

  const dailyWasteQty = state.wasteLogs.reduce((sum, w) => sum + w.wasteQty, 0);
  const dailyWasteWeightKg = state.wasteLogs.reduce((sum, w) => sum + (w.wasteWeightKg || 0), 0);

  const totalPaperStockKg = state.paperRolls.reduce((sum, r) => sum + r.remainingWeightKg, 0);
  const partialRolls = state.paperRolls.filter(
    (r) => r.sourceType === 'partial' && r.remainingWeightKg > 0
  );
  const partialRollsStockKg = partialRolls.reduce((sum, r) => sum + r.remainingWeightKg, 0);

  const readySheetsStockQty = state.sheetBatches
    .filter((b) => b.allocationType === 'stock_ready')
    .reduce((sum, b) => sum + b.remainingQty, 0);

  const totalDowntimeMinutes = state.downtimeLogs.reduce((sum, d) => sum + d.durationMinutes, 0);
  const activeDowntimeCount = state.downtimeLogs.filter((d) => !d.resolved).length;
  const unassignedSheetsCount = state.sheetBatches.filter(
    (b) => b.currentStage === 'unassigned'
  ).length;

  return {
    totalOrders,
    inProductionOrders,
    completedOrders,
    delayedOrders,
    pausedOrders,
    readyForDeliveryOrders,
    totalSheetsProduced,
    sheetsReadyForCutting,
    sheetsWaitingFlexo,
    ordersInDiecut,
    ordersInGluing,
    ordersReadyForPacking,
    totalCartonsProduced,
    dailyWasteQty,
    dailyWasteWeightKg,
    totalPaperStockKg,
    partialRollsStockKg,
    partialRollsCount: partialRolls.length,
    readySheetsStockQty,
    totalDowntimeMinutes,
    activeDowntimeCount,
    unassignedSheetsCount,
  };
}

export interface ManagementAlert {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  category: string;
  title: string;
  detail: string;
  targetSection:
    | 'orders'
    | 'order-detail'
    | 'paper-warehouse'
    | 'sheet-warehouse'
    | 'waste'
    | 'downtime';
  orderNumber?: string;
}

/**
 * Generates real, data-driven management alerts covering all 7 required executive alert classes.
 */
export function buildManagementAlerts(
  state: ErpState,
  referenceDateIso = new Date().toISOString()
): ManagementAlert[] {
  const alerts: ManagementAlert[] = [];

  for (const order of state.orders) {
    if (isOrderDelayed(order, referenceDateIso)) {
      alerts.push({
        id: `delayed-${order.id}`,
        severity: 'critical',
        category: 'سفارش عقب‌افتاده',
        title: `سفارش ${order.orderNumber} (${order.customerName}) از موعد تحویل گذشته است`,
        detail: `مرحله فعلی: ${STAGE_LABELS_FA[order.currentStage]} · مسئول: ${order.responsiblePerson}`,
        targetSection: 'order-detail',
        orderNumber: order.orderNumber,
      });
    }
    if (order.status === 'paused') {
      alerts.push({
        id: `paused-${order.id}`,
        severity: 'critical',
        category: 'تولید متوقف‌شده',
        title: `تولید سفارش ${order.orderNumber} متوقف شده است`,
        detail: order.pauseReason || `در مرحله ${STAGE_LABELS_FA[order.currentStage]}`,
        targetSection: 'order-detail',
        orderNumber: order.orderNumber,
      });
    }
  }

  // Low paper stock by paperType
  const stockByType: Record<string, number> = {};
  for (const roll of state.paperRolls) {
    stockByType[roll.paperType] = (stockByType[roll.paperType] || 0) + roll.remainingWeightKg;
  }
  for (const [paperType, kg] of Object.entries(stockByType)) {
    if (kg < state.settings.lowPaperThresholdKg) {
      const label = PAPER_TYPE_LABELS_FA[paperType as keyof typeof PAPER_TYPE_LABELS_FA] || paperType;
      alerts.push({
        id: `low-paper-${paperType}`,
        severity: 'warning',
        category: 'کمبود موجودی کاغذ',
        title: `موجودی کاغذ ${label} کمتر از حد مجاز است`,
        detail: `موجودی فعلی: ${new Intl.NumberFormat('fa-IR').format(Math.round(kg))} کیلوگرم (حداقل مجاز: ${new Intl.NumberFormat('fa-IR').format(state.settings.lowPaperThresholdKg)} کیلوگرم)`,
        targetSection: 'paper-warehouse',
      });
    }
  }

  // Sheets without next stage
  const unassignedSheets = state.sheetBatches.filter((b) => b.currentStage === 'unassigned');
  for (const batch of unassignedSheets) {
    alerts.push({
      id: `unassigned-sheet-${batch.id}`,
      severity: 'warning',
      category: 'ورق بدون تعیین مرحله بعد',
      title: `دسته ورق ${batch.batchCode} (${batch.orderNumber}) مرحله بعدی ندارد`,
      detail: `${new Intl.NumberFormat('fa-IR').format(batch.remainingQty)} عدد ورق در ${batch.location} منتظر تعیین تکلیف است`,
      targetSection: 'sheet-warehouse',
    });
  }

  // High waste rate
  const totalGood = state.productionOps.reduce((s, o) => s + o.goodQty, 0);
  const totalWaste = state.productionOps.reduce((s, o) => s + o.wasteQty, 0);
  const wastePct = calculateWasteRate(totalWaste, totalGood + totalWaste);
  if (wastePct > state.settings.highWasteThresholdPct) {
    alerts.push({
      id: 'high-waste-rate',
      severity: 'warning',
      category: 'افزایش غیرعادی ضایعات',
      title: `نرخ ضایعات تولید (${new Intl.NumberFormat('fa-IR').format(wastePct)}٪) بالاتر از آستانه مجاز است`,
      detail: `آستانه استاندارد کارخانه: ${new Intl.NumberFormat('fa-IR').format(state.settings.highWasteThresholdPct)}٪`,
      targetSection: 'waste',
    });
  }

  // Active machine breakdowns / line stoppages
  for (const dt of state.downtimeLogs.filter((d) => !d.resolved)) {
    alerts.push({
      id: `downtime-${dt.id}`,
      severity: 'critical',
      category: 'توقف خط و خرابی دستگاه',
      title: `توقف فعال در ${dt.machine} (${dt.unit})`,
      detail: `علت: ${dt.cause} · مدت ثبت‌شده: ${new Intl.NumberFormat('fa-IR').format(dt.durationMinutes)} دقیقه`,
      targetSection: 'downtime',
    });
  }

  return alerts;
}

export const ROLE_DESCRIPTIONS_FA: Record<UserRole, string> = {
  system_admin: 'دسترسی کامل به تمام ۲۰ بخش، مدیریت کاربران، تنظیمات، پشتیبان‌گیری و اصلاح موجودی',
  factory_manager: 'داشبورد، مشتریان، سفارشات، برنامه‌ریزی، انبار، خطوط تولید، کنترل کیفیت، شیفت‌ها و گزارشات مدیریتی',
  production_operator: 'داشبورد، سفارشات، برنامه‌ریزی، انبار ورق، خطوط تولید (ورق‌سازی تا بسته‌بندی)، ضایعات، توقف‌ها و شیفت‌ها',
  warehouse_keeper: 'داشبورد، انبار کاغذ و رول‌های نیمه‌مصرف، انبار ورق، سفارشات، تحویل و گزارشات انبار',
};

/**
 * Checks whether a role can access or mutate a given module.
 */
export function canRoleAccessModule(role: UserRole, module: string): boolean {
  if (role === 'system_admin') return true;
  if (role === 'factory_manager') {
    return module !== 'users' && module !== 'settings';
  }
  if (role === 'warehouse_keeper') {
    return [
      'dashboard',
      'paper-warehouse',
      'sheet-warehouse',
      'orders',
      'order-detail',
      'qc',
      'reports',
    ].includes(module);
  }
  // production_operator
  return [
    'dashboard',
    'orders',
    'order-detail',
    'planning',
    'sheet-warehouse',
    'corrugator',
    'cutting',
    'flexo',
    'poster',
    'diecut',
    'gluing',
    'packing',
    'waste',
    'downtime',
    'shifts',
  ].includes(module);
}

/**
 * Computes Order 360° summary answering all 16 executive tracking questions.
 */
export function getOrderTraceSummary(state: ErpState, order: Order) {
  const ops = state.productionOps.filter((op) => op.orderNumber === order.orderNumber);
  const sumUnit = (unit: ProductionUnitKey, field: 'goodQty' | 'wasteQty' | 'actualQty' | 'inputQty') =>
    ops.filter((o) => o.unit === unit).reduce((acc, o) => acc + o[field], 0);
  const fmt = (n: number) => new Intl.NumberFormat('fa-IR').format(Math.round(n));

  const sheetsProduced = state.sheetBatches
    .filter((b) => b.orderNumber === order.orderNumber)
    .reduce((acc, b) => acc + b.producedQty, 0) || sumUnit('corrugator', 'actualQty');
  const sentToCutting = sumUnit('cutting', 'inputQty');
  const flexoOp = ops.find((o) => o.unit === 'flexo');
  const poster = state.posterTracks.find((p) => p.orderNumber === order.orderNumber);
  const diecutOps = ops.filter((o) => o.unit === 'diecut');
  const gluingOps = ops.filter((o) => o.unit === 'gluing');
  const packedQty = sumUnit('packing', 'goodQty');
  const totalWaste = state.wasteLogs
    .filter((w) => w.orderNumber === order.orderNumber)
    .reduce((acc, w) => acc + w.wasteQty, 0);
  const deliveredQty = state.deliveries
    .filter((d) => d.orderNumber === order.orderNumber)
    .reduce((acc, d) => acc + d.deliveredQty, 0);
  const goodFinalQty = packedQty > 0 ? packedQty : Math.max(0, sheetsProduced - totalWaste);
  const remainingQty = Math.max(0, order.quantity - deliveredQty);
  const shortageQty = calculateShortage(order.quantity, goodFinalQty);
  const downtimes = state.downtimeLogs.filter((d) => d.orderNumber === order.orderNumber);
  const qc = state.qualityInspections.filter((q) => q.orderNumber === order.orderNumber);

  return {
    sheetsProduced,
    sentToCutting,
    flexoMachine: flexoOp ? flexoOp.machine : order.printColors > 0 ? 'در انتظار چاپ' : 'بدون چاپ',
    posterArrived: order.needsPoster ? (poster?.posterArrived ? 'بله، رسیده است' : 'خیر، نرسیده') : 'نیاز ندارد',
    posterMounted: order.needsPoster
      ? poster?.mountedToSheet
        ? `بله (${fmt(poster.mountedQty)} عدد نصب‌شده)`
        : 'خیر، نصب نشده'
      : 'نیاز ندارد',
    diecutDone: order.needsDiecut
      ? diecutOps.length > 0
        ? `انجام شده (${fmt(sumUnit('diecut', 'goodQty'))} سالم)`
        : 'انجام نشده'
      : 'نیاز ندارد',
    gluingDone: order.needsGluing
      ? gluingOps.length > 0
        ? `انجام شده (${fmt(sumUnit('gluing', 'goodQty'))} سالم)`
        : 'انجام نشده'
      : 'نیاز ندارد',
    packedQty,
    goodFinalQty,
    totalWaste,
    deliveredQty,
    remainingQty,
    shortageQty,
    downtimes,
    qc,
    ops,
  };
}
