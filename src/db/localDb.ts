import type { EmployeeAccount, ErpState, ShiftType, UserRole } from '../types/erp';
import { hashPasswordLocal, verifyPasswordLocal } from '../utils/localCrypto';
import { STAFF_LOGIN_DOMAIN, validateUsername } from '../utils/authHelpers';

export const LOCAL_DB_NAME = 'KartonMohammadERP_LocalDB';
export const LOCAL_DB_VERSION = 1;
const STORE_USERS = 'users';
const STORE_APP_STATE = 'app_state';
const ERP_STATE_RECORD_KEY = 'primary_erp_state';

export interface StoredLocalUser {
  id: string;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  department: string;
  shift: ShiftType;
  active: boolean;
  passwordSalt: string | null;
  passwordHash: string | null;
  createdAt: string;
  updatedAt: string;
  lastLogin: string;
}

export interface LocalDbAdapter {
  getAllUsers(): Promise<StoredLocalUser[]>;
  getUserById(id: string): Promise<StoredLocalUser | null>;
  putUser(user: StoredLocalUser): Promise<void>;
  getErpState(): Promise<ErpState | null>;
  saveErpState(state: ErpState): Promise<void>;
}

/**
 * Pure offline IndexedDB persistence adapter for Karton Mohammad ERP.
 * Stores all user credentials (PBKDF2-hashed), RBAC roles, and factory ERP records locally.
 */
export class IndexedDbAdapter implements LocalDbAdapter {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private open(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(LOCAL_DB_NAME, LOCAL_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_USERS)) {
          const usersStore = db.createObjectStore(STORE_USERS, { keyPath: 'id' });
          usersStore.createIndex('username', 'username', { unique: true });
          usersStore.createIndex('email', 'email', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_APP_STATE)) {
          db.createObjectStore(STORE_APP_STATE, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('خطا در باز کردن دیتابیس داخلی مرورگر'));
    });
    return this.dbPromise;
  }

  async getAllUsers(): Promise<StoredLocalUser[]> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_USERS, 'readonly');
      const req = tx.objectStore(STORE_USERS).getAll();
      req.onsuccess = () => resolve((req.result as StoredLocalUser[]) || []);
      req.onerror = () => reject(req.error);
    });
  }

  async getUserById(id: string): Promise<StoredLocalUser | null> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_USERS, 'readonly');
      const req = tx.objectStore(STORE_USERS).get(id);
      req.onsuccess = () => resolve((req.result as StoredLocalUser) || null);
      req.onerror = () => reject(req.error);
    });
  }

  async putUser(user: StoredLocalUser): Promise<void> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_USERS, 'readwrite');
      tx.objectStore(STORE_USERS).put(user);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async getErpState(): Promise<ErpState | null> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_APP_STATE, 'readonly');
      const req = tx.objectStore(STORE_APP_STATE).get(ERP_STATE_RECORD_KEY);
      req.onsuccess = () => {
        const row = req.result as { key: string; data: ErpState } | undefined;
        resolve(row?.data || null);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async saveErpState(state: ErpState): Promise<void> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_APP_STATE, 'readwrite');
      tx.objectStore(STORE_APP_STATE).put({
        key: ERP_STATE_RECORD_KEY,
        data: state,
        updatedAt: new Date().toISOString(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}

/**
 * In-memory adapter used for deterministic unit testing via node:test.
 */
export class MemoryLocalDbAdapter implements LocalDbAdapter {
  private users = new Map<string, StoredLocalUser>();
  private erpState: ErpState | null = null;

  async getAllUsers(): Promise<StoredLocalUser[]> {
    return Array.from(this.users.values());
  }

  async getUserById(id: string): Promise<StoredLocalUser | null> {
    return this.users.get(id) || null;
  }

  async putUser(user: StoredLocalUser): Promise<void> {
    this.users.set(user.id, { ...user });
  }

  async getErpState(): Promise<ErpState | null> {
    return this.erpState;
  }

  async saveErpState(state: ErpState): Promise<void> {
    this.erpState = state;
  }
}

export function toPublicEmployeeAccount(u: StoredLocalUser): EmployeeAccount {
  return {
    id: u.id,
    username: u.username,
    fullName: u.fullName,
    email: u.email,
    phone: u.phone,
    role: u.role,
    department: u.department,
    shift: u.shift,
    active: u.active,
    hasPassword: Boolean(u.passwordHash && u.passwordSalt),
    lastLogin: u.lastLogin,
  };
}

export interface LocalAuthResult {
  ok: boolean;
  user?: StoredLocalUser;
  error?: string;
}

/**
 * Offline Local Database Authentication & RBAC Service.
 * All credentials (PBKDF2 hashes) and role assignments live strictly inside the internal database.
 */
export class LocalAuthDatabaseService {
  constructor(private adapter: LocalDbAdapter) {}

  async seedDirectoryIfEmpty(seedEmployees: EmployeeAccount[]): Promise<StoredLocalUser[]> {
    const existing = await this.adapter.getAllUsers();
    if (existing.length > 0) return existing;

    const now = new Date().toISOString();
    const created: StoredLocalUser[] = [];
    for (const emp of seedEmployees) {
      const username = (emp.username || emp.email.split('@')[0] || emp.id)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, '');
      const record: StoredLocalUser = {
        id: emp.id,
        username: username.length >= 3 ? username : `usr_${emp.id}`,
        fullName: emp.fullName,
        email: emp.email.toLowerCase(),
        phone: emp.phone,
        role: emp.role,
        department: emp.department,
        shift: emp.shift,
        active: emp.active,
        // Never seed hardcoded passwords; admin sets initial password on first run
        passwordSalt: null,
        passwordHash: null,
        createdAt: now,
        updatedAt: now,
        lastLogin: emp.lastLogin || now,
      };
      await this.adapter.putUser(record);
      created.push(record);
    }
    return created;
  }

  async needsInitialAdminSetup(): Promise<boolean> {
    const users = await this.adapter.getAllUsers();
    return !users.some((u) => u.role === 'system_admin' && u.active && Boolean(u.passwordHash));
  }

  async listPublicEmployees(): Promise<EmployeeAccount[]> {
    const users = await this.adapter.getAllUsers();
    return users
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map(toPublicEmployeeAccount);
  }

  async bootstrapInitialAdmin(input: {
    username: string;
    fullName: string;
    password: string;
    email?: string;
  }): Promise<LocalAuthResult> {
    const stillNeedsSetup = await this.needsInitialAdminSetup();
    if (!stillNeedsSetup) {
      return {
        ok: false,
        error: 'حساب مدیر کل قبلاً راه‌اندازی شده است. لطفاً از بخش ورود وارد سامانه شوید.',
      };
    }

    const cleanedUsername = input.username.trim().toLowerCase();
    if (!validateUsername(cleanedUsername)) {
      return {
        ok: false,
        error: 'نام کاربری باید بین ۳ تا ۴۰ کاراکتر انگلیسی (حروف، عدد، نقطه یا خط‌تیره) باشد.',
      };
    }
    if (input.fullName.trim().length < 2) {
      return { ok: false, error: 'لطفاً نام و نام خانوادگی معتبر وارد کنید.' };
    }
    if (input.password.length < 6) {
      return { ok: false, error: 'رمز عبور مدیر کل باید حداقل ۶ کاراکتر باشد.' };
    }

    const users = await this.adapter.getAllUsers();
    const existingAdmin = users.find((u) => u.role === 'system_admin');
    const duplicate = users.find(
      (u) => u.username === cleanedUsername && u.id !== existingAdmin?.id
    );
    if (duplicate) {
      return { ok: false, error: 'این نام کاربری قبلاً در دیتابیس ثبت شده است.' };
    }

    const { salt, hash } = await hashPasswordLocal(input.password);
    const now = new Date().toISOString();
    const email =
      input.email && input.email.trim().includes('@')
        ? input.email.trim().toLowerCase()
        : existingAdmin?.email || `${cleanedUsername}@${STAFF_LOGIN_DOMAIN}`;

    const adminRecord: StoredLocalUser = {
      id: existingAdmin?.id || `usr_admin_${Date.now()}`,
      username: cleanedUsername,
      fullName: input.fullName.trim().slice(0, 120),
      email,
      phone: existingAdmin?.phone || '061-42240000',
      role: 'system_admin',
      department: existingAdmin?.department || 'مدیریت کل و سامانه',
      shift: existingAdmin?.shift || 'morning',
      active: true,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: existingAdmin?.createdAt || now,
      updatedAt: now,
      lastLogin: now,
    };

    await this.adapter.putUser(adminRecord);
    return { ok: true, user: adminRecord };
  }

  async authenticate(identifier: string, password: string): Promise<LocalAuthResult> {
    const cleaned = identifier.trim().toLowerCase();
    if (!cleaned || !password) {
      return { ok: false, error: 'نام کاربری (یا ایمیل) و رمز عبور الزامی است.' };
    }

    const users = await this.adapter.getAllUsers();
    const user = users.find((u) => u.username === cleaned || u.email.toLowerCase() === cleaned);
    if (!user) {
      return { ok: false, error: 'نام کاربری یا رمز عبور نادرست است.' };
    }
    if (!user.active) {
      return {
        ok: false,
        error: 'این حساب کاربری غیرفعال شده است. با مدیر کل سیستم تماس بگیرید.',
      };
    }
    if (!user.passwordHash || !user.passwordSalt) {
      return {
        ok: false,
        error: 'برای این حساب هنوز رمز عبور تعریف نشده است. مدیر کل باید رمز آن را در بخش کاربران تنظیم کند.',
      };
    }

    const valid = await verifyPasswordLocal(password, user.passwordSalt, user.passwordHash);
    if (!valid) {
      return { ok: false, error: 'نام کاربری یا رمز عبور نادرست است.' };
    }

    const updated: StoredLocalUser = {
      ...user,
      lastLogin: new Date().toISOString(),
    };
    await this.adapter.putUser(updated);
    return { ok: true, user: updated };
  }

  /**
   * Self-registration on the Login screen always assigns the lowest operational role
   * ('production_operator') and prevents privilege escalation.
   */
  async registerSelfAccount(input: {
    username: string;
    fullName: string;
    email?: string;
    department: string;
    shift: ShiftType;
    password: string;
  }): Promise<LocalAuthResult> {
    const cleanedUsername = input.username.trim().toLowerCase();
    if (!validateUsername(cleanedUsername)) {
      return {
        ok: false,
        error: 'نام کاربری باید بین ۳ تا ۴۰ کاراکتر انگلیسی (حروف، عدد، نقطه یا خط‌تیره) باشد.',
      };
    }
    if (input.fullName.trim().length < 2) {
      return { ok: false, error: 'لطفاً نام و نام خانوادگی معتبر وارد کنید.' };
    }
    if (input.password.length < 6) {
      return { ok: false, error: 'رمز عبور باید حداقل ۶ کاراکتر باشد.' };
    }

    const users = await this.adapter.getAllUsers();
    const email =
      input.email && input.email.trim().includes('@')
        ? input.email.trim().toLowerCase()
        : `${cleanedUsername}@${STAFF_LOGIN_DOMAIN}`;

    if (users.some((u) => u.username === cleanedUsername || u.email.toLowerCase() === email)) {
      return { ok: false, error: 'این نام کاربری یا ایمیل قبلاً در دیتابیس داخلی ثبت شده است.' };
    }

    const { salt, hash } = await hashPasswordLocal(input.password);
    const now = new Date().toISOString();
    const record: StoredLocalUser = {
      id: `usr_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      username: cleanedUsername,
      fullName: input.fullName.trim().slice(0, 120),
      email,
      phone: '0916-000-0000',
      role: 'production_operator',
      department: (input.department.trim() || 'واحد تولید').slice(0, 80),
      shift: input.shift,
      active: true,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: now,
      updatedAt: now,
      lastLogin: now,
    };

    await this.adapter.putUser(record);
    return { ok: true, user: record };
  }

  /**
   * System Admin creates any staff account with username, hashed password, and assigned RBAC role.
   */
  async createStaffByAdmin(
    actingUserId: string,
    input: {
      username: string;
      fullName: string;
      email?: string;
      phone: string;
      role: UserRole;
      department: string;
      shift: ShiftType;
      password: string;
    }
  ): Promise<LocalAuthResult> {
    const actor = await this.adapter.getUserById(actingUserId);
    if (!actor || !actor.active || actor.role !== 'system_admin') {
      return { ok: false, error: 'فقط مدیر کل سیستم مجوز ایجاد حساب کاربری جدید را دارد.' };
    }

    const cleanedUsername = input.username.trim().toLowerCase();
    if (!validateUsername(cleanedUsername)) {
      return {
        ok: false,
        error: 'نام کاربری باید بین ۳ تا ۴۰ کاراکتر انگلیسی (حروف، عدد، نقطه یا خط‌تیره) باشد.',
      };
    }
    if (input.fullName.trim().length < 2) {
      return { ok: false, error: 'نام و نام خانوادگی کارمند الزامی است.' };
    }
    if (input.password.length < 6) {
      return { ok: false, error: 'رمز عبور کارمند باید حداقل ۶ کاراکتر باشد.' };
    }

    const users = await this.adapter.getAllUsers();
    const email =
      input.email && input.email.trim().includes('@')
        ? input.email.trim().toLowerCase()
        : `${cleanedUsername}@${STAFF_LOGIN_DOMAIN}`;

    if (users.some((u) => u.username === cleanedUsername || u.email.toLowerCase() === email)) {
      return { ok: false, error: 'این نام کاربری یا ایمیل قبلاً در دیتابیس ثبت شده است.' };
    }

    const { salt, hash } = await hashPasswordLocal(input.password);
    const now = new Date().toISOString();
    const record: StoredLocalUser = {
      id: `usr_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      username: cleanedUsername,
      fullName: input.fullName.trim().slice(0, 120),
      email,
      phone: (input.phone.trim() || '0916-000-0000').slice(0, 32),
      role: input.role,
      department: (input.department.trim() || 'واحد تولید').slice(0, 80),
      shift: input.shift,
      active: true,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: now,
      updatedAt: now,
      lastLogin: now,
    };

    await this.adapter.putUser(record);
    return { ok: true, user: record };
  }

  /**
   * System Admin updates role, active status, department, shift, or sets/changes password.
   */
  async updateStaffByAdmin(
    actingUserId: string,
    targetUserId: string,
    updates: {
      role?: UserRole;
      active?: boolean;
      department?: string;
      shift?: ShiftType;
      password?: string;
    }
  ): Promise<LocalAuthResult> {
    const actor = await this.adapter.getUserById(actingUserId);
    if (!actor || !actor.active || actor.role !== 'system_admin') {
      return { ok: false, error: 'فقط مدیر کل سیستم مجوز ویرایش کاربران را دارد.' };
    }

    if (
      targetUserId === actingUserId &&
      (updates.active === false || (updates.role && updates.role !== 'system_admin'))
    ) {
      return {
        ok: false,
        error: 'امکان غیرفعال کردن یا کاهش دسترسی حساب مدیر کل فعال خودتان وجود ندارد.',
      };
    }

    const target = await this.adapter.getUserById(targetUserId);
    if (!target) {
      return { ok: false, error: 'کاربر مورد نظر در دیتابیس داخلی یافت نشد.' };
    }

    const next: StoredLocalUser = {
      ...target,
      updatedAt: new Date().toISOString(),
    };

    if (updates.role !== undefined) next.role = updates.role;
    if (updates.active !== undefined) next.active = updates.active;
    if (updates.department !== undefined) next.department = updates.department.trim().slice(0, 80);
    if (updates.shift !== undefined) next.shift = updates.shift;

    if (updates.password !== undefined) {
      if (updates.password.length < 6) {
        return { ok: false, error: 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.' };
      }
      const { salt, hash } = await hashPasswordLocal(updates.password);
      next.passwordSalt = salt;
      next.passwordHash = hash;
    }

    await this.adapter.putUser(next);
    return { ok: true, user: next };
  }
}
