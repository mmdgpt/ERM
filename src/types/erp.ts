export type UserRole =
  | 'system_admin'
  | 'factory_manager'
  | 'production_operator'
  | 'warehouse_keeper';

export type NavSectionId =
  | 'dashboard'
  | 'customers'
  | 'orders'
  | 'order-detail'
  | 'planning'
  | 'paper-warehouse'
  | 'sheet-warehouse'
  | 'corrugator'
  | 'cutting'
  | 'flexo'
  | 'poster'
  | 'diecut'
  | 'gluing'
  | 'packing'
  | 'qc'
  | 'waste'
  | 'downtime'
  | 'shifts'
  | 'reports'
  | 'users'
  | 'settings';

export type ShiftType = 'morning' | 'evening' | 'night';

export type OrderPriority = 'normal' | 'high' | 'urgent';

export type OrderStatus =
  | 'registered'
  | 'planned'
  | 'in_production'
  | 'paused'
  | 'completed'
  | 'delivered';

export type StageStatus =
  | 'not_started'
  | 'waiting'
  | 'in_progress'
  | 'completed'
  | 'paused'
  | 'needs_revision';

export type WorkflowStageKey =
  | 'order_registered'
  | 'production_planning'
  | 'paper_allocation'
  | 'corrugator'
  | 'sheet_counted'
  | 'sheet_warehouse'
  | 'cutting'
  | 'flexo'
  | 'poster_received'
  | 'poster_mounted'
  | 'diecut'
  | 'gluing'
  | 'packing'
  | 'quality_control'
  | 'ready_for_delivery'
  | 'delivered';

export type PaperSourceType = 'purchased' | 'in_house' | 'partial';

export type PaperType =
  | 'fluting'
  | 'testliner'
  | 'kraftliner'
  | 'p_kraft'
  | 'semi_kraft'
  | 'white_top';

export type PaperMovementType =
  | 'inbound'
  | 'outbound'
  | 'allocation'
  | 'transfer'
  | 'production_consume'
  | 'production_return'
  | 'waste'
  | 'partial_balance'
  | 'manager_adjustment';

export type SheetAllocationType = 'allocated' | 'stock_ready' | 'semi_finished';

export type ProductionUnitKey =
  | 'corrugator'
  | 'cutting'
  | 'flexo'
  | 'poster_install'
  | 'diecut'
  | 'gluing'
  | 'packing';

export type WasteUnitKey =
  | 'corrugator'
  | 'cutting'
  | 'flexo'
  | 'poster'
  | 'poster_install'
  | 'diecut'
  | 'gluing'
  | 'packing';

export type DiecutMoldStatus =
  | 'available'
  | 'in_fabrication'
  | 'ready'
  | 'needs_repair';

export type QcResult = 'approved' | 'rejected' | 'rework_needed';

export interface Customer {
  id: string;
  companyName: string;
  contactName: string;
  phone: string;
  address: string;
  activityType: string;
  notes?: string;
  createdAt: string;
}

export interface OrderStageRecord {
  stage: WorkflowStageKey;
  enabled: boolean;
  status: StageStatus;
  responsible?: string;
  machine?: string;
  goodQty?: number;
  wasteQty?: number;
  updatedAt?: string;
  notes?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  registeredDate: string; // ISO date
  customerId: string;
  customerName: string;
  productName: string;
  cartonType: string;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  quantity: number;
  boardLayers: '3-layer' | '5-layer';
  fluteType: string;
  paperComposition: string;
  printType: string;
  printColors: number;
  needsPoster: boolean;
  needsDiecut: boolean;
  needsGluing: boolean;
  packingType: string;
  dueDate: string; // ISO date
  priority: OrderPriority;
  status: OrderStatus;
  currentStage: WorkflowStageKey;
  responsiblePerson: string;
  technicalNotes?: string;
  artworkFileName?: string;
  pauseReason?: string;
  assignedMachine?: string;
  assignedShift?: ShiftType;
  stages: OrderStageRecord[];
}

export interface PaperRoll {
  id: string;
  rollCode: string;
  sourceType: PaperSourceType;
  paperType: PaperType;
  grammage: number;
  widthCm: number;
  initialWeightKg: number;
  consumedWeightKg: number;
  remainingWeightKg: number;
  batchNumber: string;
  parentRollCode?: string;
  supplierOrMachine: string;
  entryDate: string;
  lastConsumedDate?: string;
  warehouseLocation: string;
  invoiceNumber?: string;
  qcStatus?: QcResult;
  allocatedOrderNumber?: string;
}

export interface PaperMovement {
  id: string;
  rollId: string;
  rollCode: string;
  movementType: PaperMovementType;
  weightKg: number;
  orderNumber?: string;
  fromLocation?: string;
  toLocation?: string;
  recordedBy: string;
  timestamp: string;
  notes?: string;
}

export interface SheetBatch {
  id: string;
  batchCode: string;
  orderNumber: string;
  customerName: string;
  sheetType: string;
  allocationType: SheetAllocationType;
  widthCm: number;
  lengthCm: number;
  producedQty: number;
  goodQty: number;
  wasteQty: number;
  remainingQty: number;
  producedAt: string;
  machine: string;
  shift: ShiftType;
  operator: string;
  location: string;
  currentStage: WorkflowStageKey | 'unassigned';
}

export interface ProductionOperation {
  id: string;
  unit: ProductionUnitKey;
  date: string;
  orderNumber: string;
  customerName: string;
  machine: string;
  machineCode?: string;
  shift: ShiftType;
  operator: string;
  supervisor?: string;
  inputQty: number;
  plannedQty: number;
  actualQty: number;
  goodQty: number;
  wasteQty: number;
  shortageQty: number;
  shortageReason?: string;
  remainingQty: number;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  downtimeMinutes: number;
  downtimeReason?: string;
  restartTime?: string;
  // Unit-specific technical metadata
  paperComposition?: string;
  linerGrammage?: string;
  flutingGrammage?: string;
  sheetWidthCm?: number;
  sheetLengthCm?: number;
  cutDimensions?: string;
  deliveredToNextQty?: number;
  printColors?: number;
  clicheType?: string;
  wasteReason?: string;
  moldCode?: string;
  moldStatus?: DiecutMoldStatus;
  packingType?: string;
  cartonsPerBundle?: number;
  finalPackingStatus?: string;
  notes?: string;
}

export interface PosterTrack {
  id: string;
  orderNumber: string;
  customerName: string;
  posterRequired: boolean;
  posterOrdered: boolean;
  posterArrived: boolean;
  receivedQty: number;
  goodPosterQty: number;
  defectivePosterQty: number;
  mountedToSheet: boolean;
  mountedQty: number;
  remainingToMountQty: number;
  installerName: string;
  operationTimestamp: string;
  notes?: string;
}

export interface QualityInspection {
  id: string;
  orderNumber: string;
  customerName: string;
  inspector: string;
  inspectedAt: string;
  checks: {
    dimensions: boolean;
    sheetQuality: boolean;
    printQuality: boolean;
    posterQuality: boolean;
    diecutQuality: boolean;
    glueQuality: boolean;
    strength: boolean;
    appearance: boolean;
    packingQuality: boolean;
  };
  result: QcResult;
  notes?: string;
}

export interface DeliveryRecord {
  id: string;
  orderNumber: string;
  customerName: string;
  requestedQty: number;
  goodProducedQty: number;
  deliveredQty: number;
  remainingQty: number;
  deliveryDate: string;
  voucherNumber: string;
  deliveredBy: string;
  receivedBy: string;
  notes?: string;
}

export interface WasteLog {
  id: string;
  orderNumber: string;
  customerName: string;
  unit: WasteUnitKey;
  wasteQty: number;
  wasteWeightKg?: number;
  cause: string;
  operator: string;
  machine: string;
  timestamp: string;
  notes?: string;
}

export interface ShortageLog {
  id: string;
  orderNumber: string;
  customerName: string;
  requestedQty: number;
  goodProducedQty: number;
  shortageQty: number;
  cause: string;
  unit: string;
  recordedAt: string;
  notes?: string;
}

export interface DowntimeLog {
  id: string;
  unit: string;
  machine: string;
  shift: ShiftType;
  cause: string;
  startTime: string;
  restartTime?: string;
  durationMinutes: number;
  resolved: boolean;
  operator: string;
  orderNumber?: string;
  date: string;
  notes?: string;
}

export interface ShiftReport {
  id: string;
  date: string;
  shift: ShiftType;
  unit: string;
  machine: string;
  supervisor: string;
  operators: string;
  startTime: string;
  endTime: string;
  totalOutput: number;
  goodOutput: number;
  wasteOutput: number;
  shortageQty: number;
  shortageReason?: string;
  downtimeMinutes: number;
  downtimeReason?: string;
  technicalIssues?: string;
  nextShiftNotes?: string;
  handoverFrom: string;
  handoverTo: string;
  handoverStatus: 'completed' | 'pending';
}

export interface EmployeeAccount {
  id: string;
  username?: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  department: string;
  shift: ShiftType;
  active: boolean;
  hasPassword?: boolean;
  lastLogin: string;
}

export interface ErpSettings {
  showGregorianInTechnical: boolean;
  lowPaperThresholdKg: number;
  highWasteThresholdPct: number;
  factoryName: string;
  plantLocation: string;
}

export interface ErpState {
  customers: Customer[];
  orders: Order[];
  paperRolls: PaperRoll[];
  paperMovements: PaperMovement[];
  sheetBatches: SheetBatch[];
  productionOps: ProductionOperation[];
  posterTracks: PosterTrack[];
  qualityInspections: QualityInspection[];
  deliveries: DeliveryRecord[];
  wasteLogs: WasteLog[];
  shortageLogs: ShortageLog[];
  downtimeLogs: DowntimeLog[];
  shiftReports: ShiftReport[];
  employees: EmployeeAccount[];
  settings: ErpSettings;
}
