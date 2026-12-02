import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { createInitialSeedData } from '../data/seedData';
import {
  IndexedDbAdapter,
  LocalAuthDatabaseService,
  type StoredLocalUser,
} from '../db/localDb';
import type {
  Customer,
  DeliveryRecord,
  DowntimeLog,
  ErpSettings,
  ErpState,
  NavSectionId,
  Order,
  PaperMovement,
  PaperRoll,
  PosterTrack,
  ProductionOperation,
  QualityInspection,
  SheetBatch,
  ShiftReport,
  ShiftType,
  ShortageLog,
  StageStatus,
  UserRole,
  WasteLog,
  WorkflowStageKey,
} from '../types/erp';
import {
  buildOrderWorkflow,
  canRoleAccessModule,
  consumePaperRoll,
  generateNextOrderNumber,
  ROLE_LABELS_FA,
} from '../utils/erpLogic';

const LEGACY_STORAGE_KEY = 'karton_mohammad_erp_state_v1';

export interface AuthenticatedSessionUser {
  id: string;
  username: string;
  fullName: string;
  email: string;
  role: UserRole;
  department: string;
  shift: ShiftType;
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
}

interface ErpContextValue {
  state: ErpState;
  activeSection: NavSectionId;
  setActiveSection: (section: NavSectionId) => void;
  selectedOrderNumber: string | null;
  openOrderDetail: (orderNumber: string) => void;
  // Offline Internal Database Auth & RBAC
  isAuthenticated: boolean;
  authReady: boolean;
  needsAdminSetup: boolean;
  authUser: AuthenticatedSessionUser | null;
  activeRole: UserRole;
  currentUserName: string;
  dbStatus: 'loading' | 'ready' | 'error';
  authBusy: boolean;
  toast: { id: number; type: 'success' | 'error' | 'info'; message: string } | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  bootstrapAdminAccount: (input: {
    username: string;
    fullName: string;
    password: string;
    email?: string;
  }) => Promise<AuthActionResult>;
  loginWithCredentials: (identifier: string, password: string) => Promise<AuthActionResult>;
  registerAccount: (input: {
    username: string;
    fullName: string;
    email?: string;
    department: string;
    shift: ShiftType;
    password: string;
  }) => Promise<AuthActionResult>;
  logout: () => void;
  // Internal DB Staff Account Management (System Admin)
  createStaffUser: (input: {
    username: string;
    fullName: string;
    email?: string;
    phone: string;
    role: UserRole;
    department: string;
    shift: ShiftType;
    password: string;
  }) => Promise<AuthActionResult>;
  updateStaffUser: (
    id: string,
    updates: {
      role?: UserRole;
      active?: boolean;
      department?: string;
      shift?: ShiftType;
      password?: string;
    }
  ) => Promise<AuthActionResult>;
  // Operational ERP Mutations
  addCustomer: (customer: Omit<Customer, 'id' | 'createdAt'>) => void;
  addOrder: (
    orderInput: Omit<Order, 'id' | 'orderNumber' | 'registeredDate' | 'status' | 'currentStage' | 'stages'>
  ) => Order;
  updateOrderStage: (
    orderId: string,
    stage: WorkflowStageKey,
    status: StageStatus,
    responsible?: string,
    notes?: string
  ) => void;
  updateOrderPlan: (
    orderId: string,
    updates: Partial<
      Pick<
        Order,
        'priority' | 'dueDate' | 'assignedMachine' | 'assignedShift' | 'responsiblePerson' | 'status' | 'pauseReason'
      >
    >
  ) => void;
  addPaperRoll: (roll: Omit<PaperRoll, 'id' | 'consumedWeightKg'>) => void;
  recordRollConsumption: (
    rollId: string,
    consumeKg: number,
    orderNumber: string,
    notes?: string
  ) => { ok: boolean; error?: string };
  addPaperMovement: (movement: Omit<PaperMovement, 'id' | 'timestamp'>) => void;
  addSheetBatch: (batch: Omit<SheetBatch, 'id' | 'producedAt'>) => void;
  updateSheetStage: (batchId: string, currentStage: WorkflowStageKey | 'unassigned', location?: string) => void;
  addProductionOp: (op: Omit<ProductionOperation, 'id'>) => void;
  upsertPosterTrack: (track: Omit<PosterTrack, 'id' | 'operationTimestamp'> & { id?: string }) => void;
  addQualityInspection: (qc: Omit<QualityInspection, 'id' | 'inspectedAt'>) => void;
  addDeliveryRecord: (del: Omit<DeliveryRecord, 'id' | 'deliveryDate'>) => void;
  addWasteLog: (waste: Omit<WasteLog, 'id' | 'timestamp'>) => void;
  addShortageLog: (shortage: Omit<ShortageLog, 'id' | 'recordedAt'>) => void;
  addDowntimeLog: (dt: Omit<DowntimeLog, 'id'>) => void;
  resolveDowntime: (id: string, restartTime: string) => void;
  addShiftReport: (report: Omit<ShiftReport, 'id'>) => void;
  updateSettings: (updates: Partial<ErpSettings>) => void;
  importBackupState: (newState: ErpState) => void;
  resetDemoData: () => void;
}

const ErpContext = createContext<ErpContextValue | null>(null);

function toSessionUser(u: StoredLocalUser): AuthenticatedSessionUser {
  return {
    id: u.id,
    username: u.username,
    fullName: u.fullName,
    email: u.email,
    role: u.role,
    department: u.department,
    shift: u.shift,
  };
}

function readLegacyLocalStorage(): ErpState | null {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ErpState;
    if (parsed && Array.isArray(parsed.orders) && Array.isArray(parsed.customers)) {
      return parsed;
    }
  } catch {
    // ignore storage parse error
  }
  return null;
}

export const ErpProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const dbAdapterRef = useRef<IndexedDbAdapter | null>(null);
  const authServiceRef = useRef<LocalAuthDatabaseService | null>(null);
  if (!dbAdapterRef.current) {
    dbAdapterRef.current = new IndexedDbAdapter();
    authServiceRef.current = new LocalAuthDatabaseService(dbAdapterRef.current);
  }

  const [state, setState] = useState<ErpState>(() => createInitialSeedData());
  const [activeSection, setActiveSectionRaw] = useState<NavSectionId>('dashboard');
  const [selectedOrderNumber, setSelectedOrderNumber] = useState<string | null>('KM-1405-078');

  const [authUser, setAuthUser] = useState<AuthenticatedSessionUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [needsAdminSetup, setNeedsAdminSetup] = useState<boolean>(true);
  const [dbStatus, setDbStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [toast, setToast] = useState<{ id: number; type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const hydratedRef = useRef<boolean>(false);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now();
    setToast({ id, type, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4500);
  }, []);

  // Hydrate internal IndexedDB database on startup (100% offline, zero network calls)
  useEffect(() => {
    let active = true;
    const adapter = dbAdapterRef.current!;
    const authService = authServiceRef.current!;

    (async () => {
      try {
        const seed = createInitialSeedData();
        let savedState = await adapter.getErpState();
        if (!savedState) {
          savedState = readLegacyLocalStorage() || seed;
          await adapter.saveErpState(savedState);
        }

        await authService.seedDirectoryIfEmpty(seed.employees);
        const publicEmployees = await authService.listPublicEmployees();
        const setupRequired = await authService.needsInitialAdminSetup();

        if (!active) return;
        setState({ ...savedState, employees: publicEmployees });
        setNeedsAdminSetup(setupRequired);
        setDbStatus('ready');
        hydratedRef.current = true;
      } catch {
        if (!active) return;
        setDbStatus('error');
        hydratedRef.current = true;
      } finally {
        if (active) setAuthReady(true);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Persist operational ERP state changes automatically to IndexedDB (excluding any password secrets)
  useEffect(() => {
    if (!hydratedRef.current || !dbAdapterRef.current) return;
    void dbAdapterRef.current.saveErpState(state).catch(() => {
      // ignore transient write error
    });
  }, [state]);

  const isAuthenticated = Boolean(authUser);
  const activeRole: UserRole = authUser?.role ?? 'production_operator';
  const currentUserName = authUser?.fullName ?? 'مهمان';

  // Ensure activeSection stays within permitted modules whenever activeRole changes
  useEffect(() => {
    if (isAuthenticated && !canRoleAccessModule(activeRole, activeSection)) {
      setActiveSectionRaw('dashboard');
    }
  }, [isAuthenticated, activeRole, activeSection]);

  const refreshEmployeesFromDb = useCallback(async () => {
    const authService = authServiceRef.current;
    if (!authService) return;
    const publicEmployees = await authService.listPublicEmployees();
    setState((prev) => ({ ...prev, employees: publicEmployees }));
  }, []);

  const setActiveSection = useCallback(
    (section: NavSectionId) => {
      if (!canRoleAccessModule(activeRole, section)) {
        showToast(`نقش «${ROLE_LABELS_FA[activeRole]}» مجوز دسترسی به این بخش را ندارد.`, 'error');
        return;
      }
      setActiveSectionRaw(section);
    },
    [activeRole, showToast]
  );

  const openOrderDetail = useCallback(
    (orderNumber: string) => {
      if (!canRoleAccessModule(activeRole, 'order-detail')) {
        showToast(`نقش «${ROLE_LABELS_FA[activeRole]}» مجوز مشاهده جزئیات سفارش را ندارد.`, 'error');
        return;
      }
      setSelectedOrderNumber(orderNumber);
      setActiveSectionRaw('order-detail');
    },
    [activeRole, showToast]
  );

  const bootstrapAdminAccount = useCallback(
    async (input: {
      username: string;
      fullName: string;
      password: string;
      email?: string;
    }): Promise<AuthActionResult> => {
      const authService = authServiceRef.current!;
      setAuthBusy(true);
      try {
        const res = await authService.bootstrapInitialAdmin(input);
        if (!res.ok || !res.user) {
          return { ok: false, error: res.error || 'خطا در راه‌اندازی حساب مدیر کل.' };
        }
        await refreshEmployeesFromDb();
        setNeedsAdminSetup(false);
        setAuthUser(toSessionUser(res.user));
        setActiveSectionRaw('dashboard');
        showToast('حساب مدیر کل با رمز عبور رمزنگاری‌شده در دیتابیس داخلی ذخیره شد.');
        return { ok: true };
      } finally {
        setAuthBusy(false);
      }
    },
    [refreshEmployeesFromDb, showToast]
  );

  const loginWithCredentials = useCallback(
    async (identifier: string, password: string): Promise<AuthActionResult> => {
      const authService = authServiceRef.current!;
      setAuthBusy(true);
      try {
        const res = await authService.authenticate(identifier, password);
        if (!res.ok || !res.user) {
          return { ok: false, error: res.error || 'ورود ناموفق بود.' };
        }
        await refreshEmployeesFromDb();
        setAuthUser(toSessionUser(res.user));
        setActiveSectionRaw('dashboard');
        showToast(`خوش آمدید، ${res.user.fullName} (${ROLE_LABELS_FA[res.user.role]}).`);
        return { ok: true };
      } finally {
        setAuthBusy(false);
      }
    },
    [refreshEmployeesFromDb, showToast]
  );

  const registerAccount = useCallback(
    async (input: {
      username: string;
      fullName: string;
      email?: string;
      department: string;
      shift: ShiftType;
      password: string;
    }): Promise<AuthActionResult> => {
      const authService = authServiceRef.current!;
      setAuthBusy(true);
      try {
        const res = await authService.registerSelfAccount(input);
        if (!res.ok || !res.user) {
          return { ok: false, error: res.error || 'ثبت‌نام ناموفق بود.' };
        }
        await refreshEmployeesFromDb();
        setAuthUser(toSessionUser(res.user));
        setActiveSectionRaw('dashboard');
        showToast('حساب کاربری با موفقیت در دیتابیس داخلی ثبت شد و ورود انجام گردید.');
        return { ok: true };
      } finally {
        setAuthBusy(false);
      }
    },
    [refreshEmployeesFromDb, showToast]
  );

  const logout = useCallback(() => {
    setAuthUser(null);
    setActiveSectionRaw('dashboard');
    showToast('با موفقیت از حساب کاربری خارج شدید.', 'info');
  }, [showToast]);

  const createStaffUser = useCallback(
    async (input: {
      username: string;
      fullName: string;
      email?: string;
      phone: string;
      role: UserRole;
      department: string;
      shift: ShiftType;
      password: string;
    }): Promise<AuthActionResult> => {
      if (!authUser || activeRole !== 'system_admin') {
        return { ok: false, error: 'فقط مدیر کل سیستم مجوز ایجاد حساب کاربری جدید را دارد.' };
      }
      const authService = authServiceRef.current!;
      const res = await authService.createStaffByAdmin(authUser.id, input);
      if (!res.ok || !res.user) {
        const msg = res.error || 'خطا در ایجاد حساب کاربری.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
      await refreshEmployeesFromDb();
      showToast(
        `حساب «${res.user.fullName}» با نام کاربری ${res.user.username} و نقش «${ROLE_LABELS_FA[res.user.role]}» در دیتابیس داخلی ذخیره شد.`
      );
      return { ok: true };
    },
    [authUser, activeRole, refreshEmployeesFromDb, showToast]
  );

  const updateStaffUser = useCallback(
    async (
      id: string,
      updates: {
        role?: UserRole;
        active?: boolean;
        department?: string;
        shift?: ShiftType;
        password?: string;
      }
    ): Promise<AuthActionResult> => {
      if (!authUser || activeRole !== 'system_admin') {
        return { ok: false, error: 'فقط مدیر کل سیستم مجوز ویرایش کاربران را دارد.' };
      }
      const authService = authServiceRef.current!;
      const res = await authService.updateStaffByAdmin(authUser.id, id, updates);
      if (!res.ok) {
        const msg = res.error || 'خطا در به‌روزرسانی اطلاعات کاربر.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
      await refreshEmployeesFromDb();
      showToast(
        updates.password
          ? 'رمز عبور جدید به‌صورت رمزنگاری‌شده در دیتابیس داخلی ذخیره شد.'
          : 'سطح دسترسی و وضعیت کارمند در دیتابیس داخلی به‌روزرسانی شد.'
      );
      return { ok: true };
    },
    [authUser, activeRole, refreshEmployeesFromDb, showToast]
  );

  const addCustomer = useCallback(
    (input: Omit<Customer, 'id' | 'createdAt'>) => {
      const id = `cust_${Date.now()}`;
      const newCustomer: Customer = { ...input, id, createdAt: new Date().toISOString() };
      setState((prev) => ({ ...prev, customers: [newCustomer, ...prev.customers] }));
      showToast(`مشتری «${input.companyName}» در دیتابیس داخلی ثبت شد.`);
    },
    [showToast]
  );

  const addOrder = useCallback(
    (input: Omit<Order, 'id' | 'orderNumber' | 'registeredDate' | 'status' | 'currentStage' | 'stages'>): Order => {
      const orderNumber = generateNextOrderNumber(state.orders, 1405);
      const id = `ord_${Date.now()}`;
      const stages = buildOrderWorkflow({
        needsPoster: input.needsPoster,
        needsDiecut: input.needsDiecut,
        needsGluing: input.needsGluing,
        needsPrint: input.printColors > 0,
      });
      const newOrder: Order = {
        ...input,
        id,
        orderNumber,
        registeredDate: new Date().toISOString(),
        status: 'registered',
        currentStage: 'production_planning',
        stages,
      };
      setState((prev) => ({
        ...prev,
        orders: [newOrder, ...prev.orders],
        posterTracks: input.needsPoster
          ? [
              {
                id: `pst_${Date.now()}`,
                orderNumber,
                customerName: input.customerName,
                posterRequired: true,
                posterOrdered: false,
                posterArrived: false,
                receivedQty: 0,
                goodPosterQty: 0,
                defectivePosterQty: 0,
                mountedToSheet: false,
                mountedQty: 0,
                remainingToMountQty: input.quantity,
                installerName: 'تعیین نشده',
                operationTimestamp: new Date().toISOString(),
                notes: 'ایجاد خودکار همراه با ثبت سفارش',
              },
              ...prev.posterTracks,
            ]
          : prev.posterTracks,
      }));
      showToast(`سفارش ${orderNumber} با موفقیت ثبت و در چرخه تولید قرار گرفت.`);
      return newOrder;
    },
    [state.orders, showToast]
  );

  const updateOrderStage = useCallback(
    (orderId: string, stage: WorkflowStageKey, status: StageStatus, responsible?: string, notes?: string) => {
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((ord) => {
          if (ord.id !== orderId) return ord;
          const updatedStages = ord.stages.map((st) =>
            st.stage === stage
              ? {
                  ...st,
                  status,
                  responsible: responsible || st.responsible,
                  notes: notes !== undefined ? notes : st.notes,
                  updatedAt: new Date().toISOString(),
                }
              : st
          );
          let nextOrderStatus = ord.status;
          let nextCurrentStage = ord.currentStage;
          if (status === 'in_progress') {
            nextCurrentStage = stage;
            nextOrderStatus = 'in_production';
          } else if (status === 'paused') {
            nextCurrentStage = stage;
            nextOrderStatus = 'paused';
          } else if (status === 'completed') {
            if (stage === 'delivered') {
              nextCurrentStage = 'delivered';
              nextOrderStatus = 'delivered';
            } else if (stage === 'ready_for_delivery') {
              nextCurrentStage = 'ready_for_delivery';
              nextOrderStatus = 'completed';
            } else {
              const enabledStages = updatedStages.filter((s) => s.enabled);
              const idx = enabledStages.findIndex((s) => s.stage === stage);
              if (idx >= 0 && idx + 1 < enabledStages.length) {
                nextCurrentStage = enabledStages[idx + 1].stage;
                nextOrderStatus = 'in_production';
              }
            }
          }
          return {
            ...ord,
            stages: updatedStages,
            status: nextOrderStatus,
            currentStage: nextCurrentStage,
            responsiblePerson: responsible || ord.responsiblePerson,
            pauseReason: status === 'paused' ? notes || ord.pauseReason : ord.pauseReason,
          };
        }),
      }));
      showToast('وضعیت مرحله سفارش با موفقیت به‌روزرسانی شد.');
    },
    [showToast]
  );

  const updateOrderPlan = useCallback(
    (
      orderId: string,
      updates: Partial<
        Pick<
          Order,
          'priority' | 'dueDate' | 'assignedMachine' | 'assignedShift' | 'responsiblePerson' | 'status' | 'pauseReason'
        >
      >
    ) => {
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? { ...o, ...updates } : o)),
      }));
      showToast('برنامه‌ریزی سفارش ذخیره شد.');
    },
    [showToast]
  );

  const addPaperRoll = useCallback(
    (rollInput: Omit<PaperRoll, 'id' | 'consumedWeightKg'>) => {
      const id = `roll_${Date.now()}`;
      const newRoll: PaperRoll = {
        ...rollInput,
        id,
        consumedWeightKg: Math.max(0, rollInput.initialWeightKg - rollInput.remainingWeightKg),
      };
      const movement: PaperMovement = {
        id: `pm_${Date.now()}`,
        rollId: id,
        rollCode: rollInput.rollCode,
        movementType: 'inbound',
        weightKg: rollInput.initialWeightKg,
        toLocation: rollInput.warehouseLocation,
        recordedBy: currentUserName,
        timestamp: new Date().toISOString(),
        notes: rollInput.sourceType === 'in_house' ? 'ثبت رول تولیدی کارخانه' : `ورود از ${rollInput.supplierOrMachine}`,
      };
      setState((prev) => ({
        ...prev,
        paperRolls: [newRoll, ...prev.paperRolls],
        paperMovements: [movement, ...prev.paperMovements],
      }));
      showToast(`رول کاغذ ${rollInput.rollCode} در انبار ثبت شد.`);
    },
    [currentUserName, showToast]
  );

  const recordRollConsumption = useCallback(
    (rollId: string, consumeKg: number, orderNumber: string, notes?: string): { ok: boolean; error?: string } => {
      const roll = state.paperRolls.find((r) => r.id === rollId);
      if (!roll) return { ok: false, error: 'رول مورد نظر یافت نشد.' };
      const nowIso = new Date().toISOString();
      const { updatedRoll, error } = consumePaperRoll(roll, consumeKg, nowIso);
      if (!updatedRoll || error) {
        return { ok: false, error: error || 'خطا در محاسبه مصرف رول.' };
      }

      const movementsToAdd: PaperMovement[] = [
        {
          id: `pm_c_${Date.now()}`,
          rollId,
          rollCode: roll.rollCode,
          movementType: 'production_consume',
          weightKg: consumeKg,
          orderNumber: orderNumber || undefined,
          recordedBy: currentUserName,
          timestamp: nowIso,
          notes: notes || 'مصرف در خط تولید',
        },
      ];
      if (updatedRoll.remainingWeightKg > 0) {
        movementsToAdd.unshift({
          id: `pm_p_${Date.now() + 1}`,
          rollId,
          rollCode: roll.rollCode,
          movementType: 'partial_balance',
          weightKg: updatedRoll.remainingWeightKg,
          orderNumber: orderNumber || undefined,
          toLocation: updatedRoll.warehouseLocation,
          recordedBy: currentUserName,
          timestamp: nowIso,
          notes: `حفظ مانده رول نیمه‌مصرف (${updatedRoll.remainingWeightKg} کیلوگرم) در موجودی`,
        });
      }

      setState((prev) => ({
        ...prev,
        paperRolls: prev.paperRolls.map((r) => (r.id === rollId ? updatedRoll : r)),
        paperMovements: [...movementsToAdd, ...prev.paperMovements],
      }));
      showToast(
        updatedRoll.remainingWeightKg > 0
          ? `مصرف ${new Intl.NumberFormat('fa-IR').format(consumeKg)} کیلوگرم ثبت شد و مانده ${new Intl.NumberFormat('fa-IR').format(updatedRoll.remainingWeightKg)} کیلوگرم در بخش رول‌های نیمه‌مصرف حفظ گردید.`
          : `رول ${roll.rollCode} به‌صورت کامل مصرف شد.`
      );
      return { ok: true };
    },
    [state.paperRolls, currentUserName, showToast]
  );

  const addPaperMovement = useCallback(
    (movement: Omit<PaperMovement, 'id' | 'timestamp'>) => {
      const entry: PaperMovement = {
        ...movement,
        id: `pm_${Date.now()}`,
        timestamp: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        paperMovements: [entry, ...prev.paperMovements],
      }));
      showToast('تراکنش گردش انبار کاغذ ثبت شد.');
    },
    [showToast]
  );

  const addSheetBatch = useCallback(
    (batch: Omit<SheetBatch, 'id' | 'producedAt'>) => {
      const newBatch: SheetBatch = {
        ...batch,
        id: `sh_${Date.now()}`,
        producedAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, sheetBatches: [newBatch, ...prev.sheetBatches] }));
      showToast(`دسته ورق ${batch.batchCode} در انبار ورق ثبت شد.`);
    },
    [showToast]
  );

  const updateSheetStage = useCallback(
    (batchId: string, currentStage: WorkflowStageKey | 'unassigned', location?: string) => {
      setState((prev) => ({
        ...prev,
        sheetBatches: prev.sheetBatches.map((b) =>
          b.id === batchId ? { ...b, currentStage, location: location || b.location } : b
        ),
      }));
      showToast('مرحله بعدی دسته ورق به‌روزرسانی شد.');
    },
    [showToast]
  );

  const addProductionOp = useCallback(
    (op: Omit<ProductionOperation, 'id'>) => {
      const id = `op_${Date.now()}`;
      const newOp: ProductionOperation = { ...op, id };
      setState((prev) => {
        const nextWaste =
          op.wasteQty > 0
            ? [
                {
                  id: `wst_${Date.now()}`,
                  orderNumber: op.orderNumber,
                  customerName: op.customerName,
                  unit: op.unit,
                  wasteQty: op.wasteQty,
                  wasteWeightKg: Math.round(op.wasteQty * 0.72),
                  cause: op.wasteReason || op.downtimeReason || 'ضایعات عملیاتی حین تولید',
                  operator: op.operator,
                  machine: op.machine,
                  timestamp: new Date().toISOString(),
                  notes: op.notes,
                } as WasteLog,
                ...prev.wasteLogs,
              ]
            : prev.wasteLogs;

        const nextShortage =
          op.shortageQty > 0
            ? [
                {
                  id: `shrt_${Date.now()}`,
                  orderNumber: op.orderNumber,
                  customerName: op.customerName,
                  requestedQty: op.plannedQty,
                  goodProducedQty: op.goodQty,
                  shortageQty: op.shortageQty,
                  cause: op.shortageReason || 'سایر موارد',
                  unit: op.unit,
                  recordedAt: new Date().toISOString(),
                  notes: op.notes,
                } as ShortageLog,
                ...prev.shortageLogs,
              ]
            : prev.shortageLogs;

        const nextDowntime =
          op.downtimeMinutes > 0
            ? [
                {
                  id: `dt_${Date.now()}`,
                  unit: op.unit,
                  machine: op.machine,
                  shift: op.shift,
                  cause: op.downtimeReason || 'تنظیمات دستگاه',
                  startTime: op.startTime,
                  restartTime: op.restartTime || op.endTime,
                  durationMinutes: op.downtimeMinutes,
                  resolved: true,
                  operator: op.operator,
                  orderNumber: op.orderNumber,
                  date: op.date,
                  notes: op.notes,
                } as DowntimeLog,
                ...prev.downtimeLogs,
              ]
            : prev.downtimeLogs;

        const nextSheets =
          op.unit === 'corrugator'
            ? [
                {
                  id: `sh_${Date.now()}`,
                  batchCode: `SH-1405-${Math.floor(410 + Math.random() * 500)}`,
                  orderNumber: op.orderNumber,
                  customerName: op.customerName,
                  sheetType: op.paperComposition || 'ورق تولیدی',
                  allocationType: 'allocated',
                  widthCm: op.sheetWidthCm || 110,
                  lengthCm: op.sheetLengthCm || 160,
                  producedQty: op.actualQty,
                  goodQty: op.goodQty,
                  wasteQty: op.wasteQty,
                  remainingQty: op.goodQty,
                  producedAt: new Date().toISOString(),
                  machine: op.machine,
                  shift: op.shift,
                  operator: op.operator,
                  location: 'انبار ورق - ورودی خط',
                  currentStage: 'cutting',
                } as SheetBatch,
                ...prev.sheetBatches,
              ]
            : prev.sheetBatches;

        return {
          ...prev,
          productionOps: [newOp, ...prev.productionOps],
          wasteLogs: nextWaste,
          shortageLogs: nextShortage,
          downtimeLogs: nextDowntime,
          sheetBatches: nextSheets,
        };
      });
      showToast(`عملیات تولید سفارش ${op.orderNumber} ثبت و با ضایعات، کسری و انبار همگام شد.`);
    },
    [showToast]
  );

  const upsertPosterTrack = useCallback(
    (track: Omit<PosterTrack, 'id' | 'operationTimestamp'> & { id?: string }) => {
      const nowIso = new Date().toISOString();
      setState((prev) => {
        if (track.id) {
          return {
            ...prev,
            posterTracks: prev.posterTracks.map((p) =>
              p.id === track.id ? { ...p, ...track, operationTimestamp: nowIso } : p
            ),
          };
        }
        return {
          ...prev,
          posterTracks: [{ ...track, id: `pst_${Date.now()}`, operationTimestamp: nowIso }, ...prev.posterTracks],
        };
      });
      showToast(`وضعیت پوستر و نصب سفارش ${track.orderNumber} ذخیره شد.`);
    },
    [showToast]
  );

  const addQualityInspection = useCallback(
    (qc: Omit<QualityInspection, 'id' | 'inspectedAt'>) => {
      const entry: QualityInspection = { ...qc, id: `qc_${Date.now()}`, inspectedAt: new Date().toISOString() };
      setState((prev) => ({
        ...prev,
        qualityInspections: [entry, ...prev.qualityInspections],
        orders: prev.orders.map((o) =>
          o.orderNumber === qc.orderNumber && qc.result === 'approved'
            ? { ...o, status: 'completed', currentStage: 'ready_for_delivery' }
            : o
        ),
      }));
      showToast(`فرم کنترل کیفیت سفارش ${qc.orderNumber} ثبت شد.`);
    },
    [showToast]
  );

  const addDeliveryRecord = useCallback(
    (del: Omit<DeliveryRecord, 'id' | 'deliveryDate'>) => {
      const entry: DeliveryRecord = { ...del, id: `del_${Date.now()}`, deliveryDate: new Date().toISOString() };
      setState((prev) => ({
        ...prev,
        deliveries: [entry, ...prev.deliveries],
        orders: prev.orders.map((o) =>
          o.orderNumber === del.orderNumber && del.remainingQty === 0
            ? { ...o, status: 'delivered', currentStage: 'delivered' }
            : o
        ),
      }));
      showToast(`حواله تحویل ${del.voucherNumber} برای سفارش ${del.orderNumber} صادر شد.`);
    },
    [showToast]
  );

  const addWasteLog = useCallback(
    (waste: Omit<WasteLog, 'id' | 'timestamp'>) => {
      setState((prev) => ({
        ...prev,
        wasteLogs: [{ ...waste, id: `wst_${Date.now()}`, timestamp: new Date().toISOString() }, ...prev.wasteLogs],
      }));
      showToast('رکورد ضایعات با موفقیت ثبت شد.');
    },
    [showToast]
  );

  const addShortageLog = useCallback(
    (shortage: Omit<ShortageLog, 'id' | 'recordedAt'>) => {
      setState((prev) => ({
        ...prev,
        shortageLogs: [
          { ...shortage, id: `shrt_${Date.now()}`, recordedAt: new Date().toISOString() },
          ...prev.shortageLogs,
        ],
      }));
      showToast('رکورد کسری تولید (تفکیک‌شده از ضایعات) ثبت شد.');
    },
    [showToast]
  );

  const addDowntimeLog = useCallback(
    (dt: Omit<DowntimeLog, 'id'>) => {
      setState((prev) => ({
        ...prev,
        downtimeLogs: [{ ...dt, id: `dt_${Date.now()}` }, ...prev.downtimeLogs],
      }));
      showToast(`توقف خط در ${dt.machine} ثبت شد.`);
    },
    [showToast]
  );

  const resolveDowntime = useCallback(
    (id: string, restartTime: string) => {
      setState((prev) => ({
        ...prev,
        downtimeLogs: prev.downtimeLogs.map((d) => (d.id === id ? { ...d, resolved: true, restartTime } : d)),
      }));
      showToast('رفع خرابی و راه‌اندازی مجدد خط ثبت شد.');
    },
    [showToast]
  );

  const addShiftReport = useCallback(
    (report: Omit<ShiftReport, 'id'>) => {
      setState((prev) => ({
        ...prev,
        shiftReports: [{ ...report, id: `sr_${Date.now()}` }, ...prev.shiftReports],
      }));
      showToast('گزارش پایان شیفت در دفتر گزارش روزانه ثبت شد.');
    },
    [showToast]
  );

  const updateSettings = useCallback(
    (updates: Partial<ErpSettings>) => {
      setState((prev) => ({ ...prev, settings: { ...prev.settings, ...updates } }));
      showToast('تنظیمات سامانه در دیتابیس داخلی ذخیره شد.');
    },
    [showToast]
  );

  const importBackupState = useCallback(
    (newState: ErpState) => {
      // Preserve authoritative local user accounts & credentials from IndexedDB
      setState((prev) => ({ ...newState, employees: prev.employees }));
      showToast('داده‌های عملیاتی نسخه پشتیبان با موفقیت در دیتابیس داخلی بازیابی شد.');
    },
    [showToast]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createInitialSeedData();
    // Preserve registered local user accounts in IndexedDB when resetting operational demo data
    setState((prev) => ({ ...fresh, employees: prev.employees }));
    showToast('داده‌های عملیاتی کارخانه بازنشانی شد (حساب‌های کاربری محفوظ ماندند).', 'info');
  }, [showToast]);

  return (
    <ErpContext.Provider
      value={{
        state,
        activeSection,
        setActiveSection,
        selectedOrderNumber,
        openOrderDetail,
        isAuthenticated,
        authReady,
        needsAdminSetup,
        authUser,
        activeRole,
        currentUserName,
        dbStatus,
        authBusy,
        toast,
        showToast,
        bootstrapAdminAccount,
        loginWithCredentials,
        registerAccount,
        logout,
        createStaffUser,
        updateStaffUser,
        addCustomer,
        addOrder,
        updateOrderStage,
        updateOrderPlan,
        addPaperRoll,
        recordRollConsumption,
        addPaperMovement,
        addSheetBatch,
        updateSheetStage,
        addProductionOp,
        upsertPosterTrack,
        addQualityInspection,
        addDeliveryRecord,
        addWasteLog,
        addShortageLog,
        addDowntimeLog,
        resolveDowntime,
        addShiftReport,
        updateSettings,
        importBackupState,
        resetDemoData,
      }}
    >
      {children}
    </ErpContext.Provider>
  );
};

export function useErp(): ErpContextValue {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error('useErp must be used inside ErpProvider');
  return ctx;
}
