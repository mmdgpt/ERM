import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, testFirestoreConnection } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import { createInitialSeedData } from '../data/seedData';
import type {
  Customer,
  DeliveryRecord,
  DowntimeLog,
  EmployeeAccount,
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

const STORAGE_KEY = 'karton_mohammad_erp_state_v1';

export interface AuthenticatedSessionUser {
  id: string;
  username: string;
  fullName: string;
  email: string;
  role: UserRole;
  department: string;
  shift: ShiftType;
  authMode: 'staff' | 'google';
}

interface AuthResult {
  ok: boolean;
  error?: string;
}

interface ErpContextValue {
  state: ErpState;
  activeSection: NavSectionId;
  setActiveSection: (section: NavSectionId) => void;
  selectedOrderNumber: string | null;
  openOrderDetail: (orderNumber: string) => void;
  // Auth & RBAC
  isAuthenticated: boolean;
  authReady: boolean;
  needsAdminSetup: boolean;
  authUser: AuthenticatedSessionUser | null;
  activeRole: UserRole;
  currentUserName: string;
  firebaseUser: FirebaseUser | null;
  cloudStatus: 'local' | 'connecting' | 'synced' | 'offline';
  authBusy: boolean;
  hasServerAdminSession: boolean;
  toast: { id: number; type: 'success' | 'error' | 'info'; message: string } | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  loginWithCredentials: (identifier: string, password: string) => Promise<AuthResult>;
  bootstrapAdminAccount: (input: {
    username: string;
    fullName: string;
    password: string;
  }) => Promise<AuthResult>;
  signInGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  syncSeedToCloud: () => Promise<void>;
  // Staff management (server-backed when admin logged in via staff session)
  createStaffUser: (input: {
    username: string;
    fullName: string;
    email: string;
    phone: string;
    role: UserRole;
    department: string;
    shift: ShiftType;
    password: string;
  }) => Promise<AuthResult>;
  updateStaffUser: (
    id: string,
    updates: {
      role?: UserRole;
      active?: boolean;
      password?: string;
      department?: string;
      shift?: ShiftType;
    }
  ) => Promise<AuthResult>;
  // Mutations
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
  addEmployee: (emp: Omit<EmployeeAccount, 'id' | 'lastLogin'>) => void;
  toggleEmployeeActive: (id: string) => void;
  updateSettings: (updates: Partial<ErpSettings>) => void;
  importBackupState: (newState: ErpState) => void;
  resetDemoData: () => void;
}

const ErpContext = createContext<ErpContextValue | null>(null);

function loadInitialState(): ErpState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ErpState;
      if (parsed && Array.isArray(parsed.orders) && Array.isArray(parsed.customers)) {
        return parsed;
      }
    }
  } catch {
    // ignore storage parse error
  }
  return createInitialSeedData();
}

export const ErpProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<ErpState>(loadInitialState);
  const [activeSection, setActiveSectionRaw] = useState<NavSectionId>('dashboard');
  const [selectedOrderNumber, setSelectedOrderNumber] = useState<string | null>('KM-1405-078');

  // In-memory server auth token (NEVER stored in localStorage or sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [staffUser, setStaffUser] = useState<AuthenticatedSessionUser | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [googleSessionUser, setGoogleSessionUser] = useState<AuthenticatedSessionUser | null>(null);
  const [needsAdminSetup, setNeedsAdminSetup] = useState<boolean>(false);
  const [serverStatusLoaded, setServerStatusLoaded] = useState<boolean>(false);
  const [firebaseAuthLoaded, setFirebaseAuthLoaded] = useState<boolean>(false);

  const [cloudStatus, setCloudStatus] = useState<'local' | 'connecting' | 'synced' | 'offline'>('local');
  const [authBusy, setAuthBusy] = useState(false);
  const [toast, setToast] = useState<{ id: number; type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const employeesRef = useRef(state.employees);
  employeesRef.current = state.employees;

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now();
    setToast({ id, type, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4000);
  }, []);

  // Persist operational ERP cache (non-auth data only)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota
    }
  }, [state]);

  // Check server auth status on startup
  const refreshAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status');
      if (res.ok) {
        const data = (await res.json()) as { needsAdminSetup?: boolean };
        setNeedsAdminSetup(Boolean(data.needsAdminSetup));
      }
    } catch {
      // server unreachable fallback
    } finally {
      setServerStatusLoaded(true);
    }
  }, []);

  useEffect(() => {
    refreshAuthStatus();
  }, [refreshAuthStatus]);

  // Startup Firestore connectivity check
  useEffect(() => {
    testFirestoreConnection().then((res) => {
      if (res === 'offline') {
        setCloudStatus('offline');
      }
    });
  }, []);

  // Firebase Auth listener with Firestore role resolution
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setCloudStatus('synced');
        let resolvedRole: UserRole =
          user.email?.toLowerCase() === 'mmdgptt@gmail.com' ? 'system_admin' : 'production_operator';
        let resolvedDepartment = 'کارخانه کارتن محمد دزفول';
        let resolvedFullName = user.displayName || 'کاربر کارتن محمد';

        // Match against employee directory if present
        const matchedEmp = employeesRef.current.find(
          (e) => e.email.toLowerCase() === (user.email || '').toLowerCase()
        );
        if (matchedEmp && matchedEmp.active) {
          resolvedRole = matchedEmp.role;
          resolvedDepartment = matchedEmp.department;
          resolvedFullName = matchedEmp.fullName;
        }

        // Prefer authoritative Firestore /users/{uid} role when available
        try {
          const snap = await getDoc(doc(db, 'users', user.uid));
          if (snap.exists()) {
            const data = snap.data();
            if (
              data.role === 'system_admin' ||
              data.role === 'factory_manager' ||
              data.role === 'production_operator' ||
              data.role === 'warehouse_keeper'
            ) {
              resolvedRole = data.role;
            }
            if (typeof data.department === 'string' && data.department) {
              resolvedDepartment = data.department;
            }
            if (typeof data.fullName === 'string' && data.fullName) {
              resolvedFullName = data.fullName;
            }
          }
        } catch {
          // Safe fallback if profile not yet created
        }

        if (user.email?.toLowerCase() === 'mmdgptt@gmail.com') {
          resolvedRole = 'system_admin';
        }

        setGoogleSessionUser({
          id: user.uid,
          username: (user.email || 'user').split('@')[0],
          fullName: resolvedFullName,
          email: user.email || '',
          role: resolvedRole,
          department: resolvedDepartment,
          shift: matchedEmp?.shift || 'morning',
          authMode: 'google',
        });
      } else {
        setCloudStatus('local');
        setGoogleSessionUser(null);
      }
      setFirebaseAuthLoaded(true);
    });
    return () => unsub();
  }, []);

  const authUser = staffUser || googleSessionUser;
  const isAuthenticated = Boolean(authUser);
  const authReady = serverStatusLoaded && firebaseAuthLoaded;
  const activeRole: UserRole = authUser?.role ?? 'production_operator';
  const currentUserName = authUser?.fullName ?? 'مهمان';
  const hasServerAdminSession = Boolean(authToken && staffUser?.role === 'system_admin');

  // Ensure activeSection stays within permitted modules whenever activeRole changes
  useEffect(() => {
    if (isAuthenticated && !canRoleAccessModule(activeRole, activeSection)) {
      setActiveSectionRaw('dashboard');
    }
  }, [isAuthenticated, activeRole, activeSection]);

  // Fetch authoritative staff list when system_admin authenticates with server token
  const fetchServerUsers = useCallback(async (token: string) => {
    try {
      const res = await fetch('/api/auth/users', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { users: EmployeeAccount[] };
        if (Array.isArray(data.users)) {
          setState((prev) => ({ ...prev, employees: data.users }));
        }
      }
    } catch {
      // ignore fetch error
    }
  }, []);

  // Real-time Firestore listener for orders when authenticated via Firebase
  useEffect(() => {
    if (!firebaseUser) return;
    const q = query(collection(db, 'orders'), where('ownerId', '==', firebaseUser.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (snap.empty) return;
        setState((prev) => {
          const existingMap = new Map(prev.orders.map((o) => [o.orderNumber, o]));
          snap.forEach((d) => {
            const data = d.data();
            const orderNum = String(data.orderNumber || '');
            if (orderNum && !existingMap.has(orderNum)) {
              existingMap.set(orderNum, {
                id: d.id,
                orderNumber: orderNum,
                registeredDate: new Date().toISOString(),
                customerId: String(data.customerId || 'cust-1'),
                customerName: String(data.customerName || ''),
                productName: String(data.productName || ''),
                cartonType: String(data.cartonType || 'کارتن آمریکایی'),
                lengthCm: Number(data.lengthCm || 40),
                widthCm: Number(data.widthCm || 30),
                heightCm: Number(data.heightCm || 25),
                quantity: Number(data.quantity || 1000),
                boardLayers: data.boardLayers === '5-layer' ? '5-layer' : '3-layer',
                fluteType: String(data.fluteType || 'BC'),
                paperComposition: String(data.paperComposition || ''),
                printType: String(data.printType || 'چاپ فلکسو'),
                printColors: Number(data.printColors || 2),
                needsPoster: Boolean(data.needsPoster),
                needsDiecut: Boolean(data.needsDiecut),
                needsGluing: Boolean(data.needsGluing),
                packingType: String(data.packingType || 'تسمه‌کشی ۲۰ تایی'),
                dueDate: String(data.dueDate || new Date().toISOString()),
                priority: (data.priority as Order['priority']) || 'normal',
                status: (data.status as Order['status']) || 'registered',
                currentStage: (data.currentStage as WorkflowStageKey) || 'order_registered',
                responsiblePerson: String(data.responsiblePerson || 'مدیر تولید'),
                technicalNotes: String(data.technicalNotes || ''),
                stages: buildOrderWorkflow({
                  needsPoster: Boolean(data.needsPoster),
                  needsDiecut: Boolean(data.needsDiecut),
                  needsGluing: Boolean(data.needsGluing),
                  needsPrint: Number(data.printColors || 0) > 0,
                }),
              });
            }
          });
          return { ...prev, orders: Array.from(existingMap.values()) };
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      }
    );
    return () => unsub();
  }, [firebaseUser]);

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

  const loginWithCredentials = useCallback(
    async (identifier: string, password: string): Promise<AuthResult> => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier, password }),
        });
        const data = (await res.json()) as {
          token?: string;
          user?: EmployeeAccount & { username: string };
          error?: string;
        };
        if (!res.ok || !data.token || !data.user) {
          return { ok: false, error: data.error || 'نام کاربری یا رمز عبور نادرست است.' };
        }
        setAuthToken(data.token);
        setStaffUser({
          id: data.user.id,
          username: data.user.username,
          fullName: data.user.fullName,
          email: data.user.email,
          role: data.user.role,
          department: data.user.department,
          shift: data.user.shift,
          authMode: 'staff',
        });
        setActiveSectionRaw('dashboard');
        if (data.user.role === 'system_admin') {
          await fetchServerUsers(data.token);
        }
        showToast(`خوش آمدید، ${data.user.fullName} (${ROLE_LABELS_FA[data.user.role]}).`);
        return { ok: true };
      } catch {
        return { ok: false, error: 'ارتباط با سرور احراز هویت برقرار نشد.' };
      }
    },
    [fetchServerUsers, showToast]
  );

  const bootstrapAdminAccount = useCallback(
    async (input: { username: string; fullName: string; password: string }): Promise<AuthResult> => {
      try {
        const res = await fetch('/api/auth/bootstrap-admin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const data = (await res.json()) as {
          token?: string;
          user?: EmployeeAccount & { username: string };
          error?: string;
        };
        if (!res.ok || !data.token || !data.user) {
          return { ok: false, error: data.error || 'خطا در راه‌اندازی اولیه حساب مدیر کل.' };
        }
        setNeedsAdminSetup(false);
        setAuthToken(data.token);
        setStaffUser({
          id: data.user.id,
          username: data.user.username,
          fullName: data.user.fullName,
          email: data.user.email,
          role: data.user.role,
          department: data.user.department,
          shift: data.user.shift,
          authMode: 'staff',
        });
        setActiveSectionRaw('dashboard');
        await fetchServerUsers(data.token);
        showToast('حساب مدیر کل سیستم با موفقیت راه‌اندازی و فعال شد.');
        return { ok: true };
      } catch {
        return { ok: false, error: 'ارتباط با سرور برقرار نشد.' };
      }
    },
    [fetchServerUsers, showToast]
  );

  const signInGoogle = useCallback(async () => {
    setAuthBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user) {
        const userRef = doc(db, 'users', cred.user.uid);
        try {
          await setDoc(
            userRef,
            {
              uid: cred.user.uid,
              fullName: (cred.user.displayName || 'کاربر کارتن محمد').slice(0, 120),
              email: (cred.user.email || 'user@kartonmohammad.ir').slice(0, 160),
              phone: '061-42240000',
              role: cred.user.email === 'mmdgptt@gmail.com' ? 'system_admin' : 'production_operator',
              department: 'کارخانه کارتن محمد دزفول',
              active: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        } catch {
          // Existing user profile may block role change; safe to proceed
        }
        setActiveSectionRaw('dashboard');
        showToast('ورود با حساب گوگل و اتصال به پایگاه داده ابری انجام شد.');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? `خطا در ورود با گوگل: ${err.message}` : 'خطا در ورود با حساب گوگل',
        'error'
      );
    } finally {
      setAuthBusy(false);
    }
  }, [showToast]);

  const logout = useCallback(async () => {
    const tokenToRevoke = authToken;
    setAuthToken(null);
    setStaffUser(null);
    setActiveSectionRaw('dashboard');
    if (tokenToRevoke) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenToRevoke}` },
      }).catch(() => {
        // ignore network error during logout
      });
    }
    if (firebaseUser) {
      await signOut(auth);
    }
    await refreshAuthStatus();
    showToast('با موفقیت از حساب کاربری خارج شدید.', 'info');
  }, [authToken, firebaseUser, refreshAuthStatus, showToast]);

  const createStaffUser = useCallback(
    async (input: {
      username: string;
      fullName: string;
      email: string;
      phone: string;
      role: UserRole;
      department: string;
      shift: ShiftType;
      password: string;
    }): Promise<AuthResult> => {
      if (authToken) {
        try {
          const res = await fetch('/api/auth/users', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify(input),
          });
          const data = (await res.json()) as { user?: EmployeeAccount; error?: string };
          if (!res.ok || !data.user) {
            showToast(data.error || 'خطا در ایجاد حساب کاربری.', 'error');
            return { ok: false, error: data.error };
          }
          setState((prev) => ({ ...prev, employees: [data.user!, ...prev.employees] }));
          showToast(`حساب کاربری «${data.user.fullName}» با نام کاربری ${data.user.username} ایجاد شد.`);
          return { ok: true };
        } catch {
          return { ok: false, error: 'ارتباط با سرور برقرار نشد.' };
        }
      }
      // Fallback when signed in only via Google without server staff token
      const fallbackEmp: EmployeeAccount = {
        id: `emp_${Date.now()}`,
        username: input.username,
        fullName: input.fullName,
        email: input.email,
        phone: input.phone || '0916-000-0000',
        role: input.role,
        department: input.department,
        shift: input.shift,
        active: true,
        hasPassword: false,
        lastLogin: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, employees: [fallbackEmp, ...prev.employees] }));
      showToast(
        `پروفایل «${input.fullName}» در فهرست ذخیره شد. برای فعال‌سازی رمز ورود کارمندان، با حساب مدیر کل سامانه وارد شوید.`,
        'info'
      );
      return { ok: true };
    },
    [authToken, showToast]
  );

  const updateStaffUser = useCallback(
    async (
      id: string,
      updates: {
        role?: UserRole;
        active?: boolean;
        password?: string;
        department?: string;
        shift?: ShiftType;
      }
    ): Promise<AuthResult> => {
      if (authToken) {
        try {
          const res = await fetch(`/api/auth/users/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify(updates),
          });
          const data = (await res.json()) as { user?: EmployeeAccount; error?: string };
          if (!res.ok || !data.user) {
            showToast(data.error || 'خطا در به‌روزرسانی اطلاعات کاربر.', 'error');
            return { ok: false, error: data.error };
          }
          setState((prev) => ({
            ...prev,
            employees: prev.employees.map((e) => (e.id === id ? data.user! : e)),
          }));
          showToast('تغییرات حساب کاربری با موفقیت اعمال شد.');
          return { ok: true };
        } catch {
          return { ok: false, error: 'ارتباط با سرور برقرار نشد.' };
        }
      }
      setState((prev) => ({
        ...prev,
        employees: prev.employees.map((e) =>
          e.id === id
            ? {
                ...e,
                role: updates.role ?? e.role,
                active: updates.active ?? e.active,
                department: updates.department ?? e.department,
                shift: updates.shift ?? e.shift,
              }
            : e
        ),
      }));
      showToast('اطلاعات کارمند به‌روزرسانی شد.');
      return { ok: true };
    },
    [authToken, showToast]
  );

  const syncSeedToCloud = useCallback(async () => {
    if (!firebaseUser) {
      showToast('برای همگام‌سازی ابری ابتدا با حساب گوگل وارد شوید.', 'error');
      return;
    }
    try {
      for (const customer of state.customers) {
        await setDoc(doc(db, 'customers', customer.id), {
          companyName: customer.companyName.slice(0, 160),
          contactName: customer.contactName.slice(0, 120),
          phone: customer.phone.slice(0, 32),
          address: customer.address.slice(0, 300),
          activityType: customer.activityType.slice(0, 120),
          notes: (customer.notes || '').slice(0, 600),
          ownerId: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const order of state.orders) {
        await setDoc(doc(db, 'orders', order.id), {
          orderNumber: order.orderNumber,
          customerId: order.customerId,
          customerName: order.customerName.slice(0, 160),
          productName: order.productName.slice(0, 160),
          cartonType: order.cartonType.slice(0, 80),
          lengthCm: order.lengthCm,
          widthCm: order.widthCm,
          heightCm: order.heightCm,
          quantity: order.quantity,
          boardLayers: order.boardLayers,
          fluteType: order.fluteType.slice(0, 30),
          paperComposition: order.paperComposition.slice(0, 180),
          printType: order.printType.slice(0, 60),
          printColors: order.printColors,
          needsPoster: order.needsPoster,
          needsDiecut: order.needsDiecut,
          needsGluing: order.needsGluing,
          packingType: order.packingType.slice(0, 80),
          dueDate: order.dueDate.slice(0, 32),
          priority: order.priority,
          status: order.status,
          currentStage: order.currentStage,
          responsiblePerson: order.responsiblePerson.slice(0, 120),
          technicalNotes: (order.technicalNotes || '').slice(0, 800),
          ownerId: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      showToast('اطلاعات مشتریان و سفارشات با موفقیت در پایگاه داده ابری ذخیره شد.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'orders');
    }
  }, [firebaseUser, state.customers, state.orders, showToast]);

  const addCustomer = useCallback(
    (input: Omit<Customer, 'id' | 'createdAt'>) => {
      const id = `cust_${Date.now()}`;
      const newCustomer: Customer = { ...input, id, createdAt: new Date().toISOString() };
      setState((prev) => ({ ...prev, customers: [newCustomer, ...prev.customers] }));
      if (firebaseUser) {
        setDoc(doc(db, 'customers', id), {
          companyName: input.companyName.slice(0, 160),
          contactName: input.contactName.slice(0, 120),
          phone: input.phone.slice(0, 32),
          address: input.address.slice(0, 300),
          activityType: input.activityType.slice(0, 120),
          notes: (input.notes || '').slice(0, 600),
          ownerId: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `customers/${id}`));
      }
      showToast(`مشتری «${input.companyName}» با موفقیت ثبت شد.`);
    },
    [firebaseUser, showToast]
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
      if (firebaseUser) {
        setDoc(doc(db, 'orders', id), {
          orderNumber,
          customerId: input.customerId,
          customerName: input.customerName.slice(0, 160),
          productName: input.productName.slice(0, 160),
          cartonType: input.cartonType.slice(0, 80),
          lengthCm: input.lengthCm,
          widthCm: input.widthCm,
          heightCm: input.heightCm,
          quantity: input.quantity,
          boardLayers: input.boardLayers,
          fluteType: input.fluteType.slice(0, 30),
          paperComposition: input.paperComposition.slice(0, 180),
          printType: input.printType.slice(0, 60),
          printColors: input.printColors,
          needsPoster: input.needsPoster,
          needsDiecut: input.needsDiecut,
          needsGluing: input.needsGluing,
          packingType: input.packingType.slice(0, 80),
          dueDate: input.dueDate.slice(0, 32),
          priority: input.priority,
          status: 'registered',
          currentStage: 'production_planning',
          responsiblePerson: input.responsiblePerson.slice(0, 120),
          technicalNotes: (input.technicalNotes || '').slice(0, 800),
          ownerId: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `orders/${id}`));
      }
      showToast(`سفارش ${orderNumber} با موفقیت ثبت و در چرخه تولید قرار گرفت.`);
      return newOrder;
    },
    [state.orders, firebaseUser, showToast]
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
          if (firebaseUser) {
            updateDoc(doc(db, 'orders', orderId), {
              status: nextOrderStatus,
              currentStage: nextCurrentStage,
              responsiblePerson: (responsible || ord.responsiblePerson).slice(0, 120),
              updatedAt: serverTimestamp(),
            }).catch(() => {
              // ignore if local-only seed document not yet pushed to cloud
            });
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
    [firebaseUser, showToast]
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

  const addEmployee = useCallback(
    (emp: Omit<EmployeeAccount, 'id' | 'lastLogin'>) => {
      setState((prev) => ({
        ...prev,
        employees: [{ ...emp, id: `emp_${Date.now()}`, lastLogin: new Date().toISOString() }, ...prev.employees],
      }));
      showToast(`حساب کاربری «${emp.fullName}» ایجاد شد.`);
    },
    [showToast]
  );

  const toggleEmployeeActive = useCallback(
    (id: string) => {
      const target = state.employees.find((e) => e.id === id);
      if (!target) return;
      void updateStaffUser(id, { active: !target.active });
    },
    [state.employees, updateStaffUser]
  );

  const updateSettings = useCallback(
    (updates: Partial<ErpSettings>) => {
      setState((prev) => ({ ...prev, settings: { ...prev.settings, ...updates } }));
      showToast('تنظیمات سامانه ذخیره شد.');
    },
    [showToast]
  );

  const importBackupState = useCallback(
    (newState: ErpState) => {
      setState(newState);
      showToast('نسخه پشتیبان با موفقیت بازیابی شد.');
    },
    [showToast]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createInitialSeedData();
    setState(fresh);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    showToast('داده‌های سامانه به وضعیت استاندارد کارخانه بازنشانی شد.', 'info');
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
        firebaseUser,
        cloudStatus,
        authBusy,
        hasServerAdminSession,
        toast,
        showToast,
        loginWithCredentials,
        bootstrapAdminAccount,
        signInGoogle,
        logout,
        syncSeedToCloud,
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
        addEmployee,
        toggleEmployeeActive,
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
