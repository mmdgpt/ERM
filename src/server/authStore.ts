import crypto from 'node:crypto';
import type { ShiftType, UserRole } from '../types/erp';

export interface ServerStaffRecord {
  id: string;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  department: string;
  shift: ShiftType;
  active: boolean;
  lastLogin: string;
  passwordSalt?: string;
  passwordHash?: string;
}

export interface PublicStaffUser {
  id: string;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  department: string;
  shift: ShiftType;
  active: boolean;
  lastLogin: string;
  hasPassword: boolean;
}

export interface SessionPayload {
  sub: string;
  username: string;
  role: UserRole;
  iat: number;
  exp: number;
  jti: string;
}

const VALID_ROLES: readonly UserRole[] = [
  'system_admin',
  'factory_manager',
  'production_operator',
  'warehouse_keeper',
];

const VALID_SHIFTS: readonly ShiftType[] = ['morning', 'evening', 'night'];

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,40}$/;

const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const MAX_FAILED_ATTEMPTS = 10;
const LOCKOUT_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

export function isValidRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (VALID_ROLES as readonly string[]).includes(value);
}

export function isValidShift(value: unknown): value is ShiftType {
  return typeof value === 'string' && (VALID_SHIFTS as readonly string[]).includes(value);
}

export function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function toPublicUser(rec: ServerStaffRecord): PublicStaffUser {
  return {
    id: rec.id,
    username: rec.username,
    fullName: rec.fullName,
    email: rec.email,
    phone: rec.phone,
    role: rec.role,
    department: rec.department,
    shift: rec.shift,
    active: rec.active,
    lastLogin: rec.lastLogin,
    hasPassword: Boolean(rec.passwordHash && rec.passwordSalt),
  };
}

function createDefaultStaffRecords(): ServerStaffRecord[] {
  return [
    {
      id: 'emp-1',
      username: 'admin',
      fullName: 'محمدرضا نقدی‌پور',
      email: 'mmdgptt@gmail.com',
      phone: '0916-641-2201',
      role: 'system_admin',
      department: 'مدیریت کل و سامانه',
      shift: 'morning',
      active: true,
      lastLogin: '2026-12-01T14:35:00Z',
    },
    {
      id: 'emp-2',
      username: 'akbari',
      fullName: 'مهندس علی اکبری',
      email: 'akbari@kartonmohammad.ir',
      phone: '0916-642-8810',
      role: 'factory_manager',
      department: 'مدیریت تولید و کارخانه',
      shift: 'morning',
      active: true,
      lastLogin: '2026-12-01T13:10:00Z',
    },
    {
      id: 'emp-3',
      username: 'bahrami',
      fullName: 'محمود بهرامی',
      email: 'bahrami@kartonmohammad.ir',
      phone: '0916-341-5519',
      role: 'production_operator',
      department: 'واحد ورق‌سازی (خط ۱)',
      shift: 'morning',
      active: true,
      lastLogin: '2026-12-01T07:05:00Z',
    },
    {
      id: 'emp-4',
      username: 'dezfuli',
      fullName: 'عباس دزفولی',
      email: 'dezfuli@kartonmohammad.ir',
      phone: '0916-644-3190',
      role: 'warehouse_keeper',
      department: 'انبار کاغذ و ورق',
      shift: 'morning',
      active: true,
      lastLogin: '2026-12-01T08:20:00Z',
    },
    {
      id: 'emp-5',
      username: 'naderi',
      fullName: 'مهندس سارا نادری',
      email: 'naderi@kartonmohammad.ir',
      phone: '0916-940-7745',
      role: 'factory_manager',
      department: 'واحد کنترل کیفیت (QC)',
      shift: 'morning',
      active: true,
      lastLogin: '2026-12-01T12:15:00Z',
    },
  ];
}

export interface AuthStoreOptions {
  sessionSecret?: string;
  adminInitialPassword?: string;
}

export class AuthStore {
  private readonly sessionSecret: Buffer;
  private readonly envAdminPasscode: string;
  private staff: ServerStaffRecord[];
  private adminClaimed = false;
  private revokedTokenIds = new Set<string>();
  private failedAttempts = new Map<string, { count: number; windowStart: number }>();

  constructor(options: AuthStoreOptions = {}) {
    const secretStr = options.sessionSecret?.trim();
    this.sessionSecret = secretStr ? Buffer.from(secretStr, 'utf8') : crypto.randomBytes(32);
    this.envAdminPasscode = (options.adminInitialPassword || '').trim();
    this.staff = createDefaultStaffRecords();

    if (this.envAdminPasscode.length > 0) {
      const admin = this.staff.find((s) => s.role === 'system_admin');
      if (admin) {
        const { salt, hash } = hashPassword(this.envAdminPasscode);
        admin.passwordSalt = salt;
        admin.passwordHash = hash;
        this.adminClaimed = true;
      }
    }
  }

  public needsAdminSetup(): boolean {
    if (this.envAdminPasscode.length > 0) return false;
    return !this.adminClaimed;
  }

  public isEnvAdminConfigured(): boolean {
    return this.envAdminPasscode.length > 0;
  }

  public listUsers(): PublicStaffUser[] {
    return this.staff.map(toPublicUser);
  }

  public findUserById(id: string): PublicStaffUser | null {
    const rec = this.staff.find((s) => s.id === id);
    return rec ? toPublicUser(rec) : null;
  }

  public bootstrapAdmin(input: {
    password: string;
    fullName?: string;
    username?: string;
  }): { ok: true; token: string; user: PublicStaffUser } | { ok: false; status: number; error: string } {
    if (!this.needsAdminSetup()) {
      return {
        ok: false,
        status: 409,
        error: 'حساب مدیر کل پیش‌تر راه‌اندازی شده است. لطفاً از بخش ورود استفاده کنید.',
      };
    }

    const password = typeof input.password === 'string' ? input.password : '';
    if (password.length < 8 || password.length > 128) {
      return {
        ok: false,
        status: 400,
        error: 'رمز عبور مدیر کل باید حداقل ۸ کاراکتر باشد.',
      };
    }

    const admin = this.staff.find((s) => s.role === 'system_admin');
    if (!admin) {
      return { ok: false, status: 500, error: 'پروفایل مدیر کل یافت نشد.' };
    }

    if (input.fullName && typeof input.fullName === 'string' && input.fullName.trim().length >= 2) {
      admin.fullName = input.fullName.trim().slice(0, 120);
    }
    if (input.username && typeof input.username === 'string' && input.username.trim().length > 0) {
      const cleanedUsername = input.username.trim().toLowerCase();
      if (!USERNAME_REGEX.test(cleanedUsername)) {
        return {
          ok: false,
          status: 400,
          error: 'نام کاربری باید بین ۳ تا ۴۰ کاراکتر و شامل حروف انگلیسی، عدد یا نقطه باشد.',
        };
      }
      admin.username = cleanedUsername;
    }

    const { salt, hash } = hashPassword(password);
    admin.passwordSalt = salt;
    admin.passwordHash = hash;
    admin.active = true;
    admin.lastLogin = new Date().toISOString();
    this.adminClaimed = true;

    const token = this.issueToken(admin);
    return { ok: true, token, user: toPublicUser(admin) };
  }

  public login(
    identifier: string,
    password: string,
    rateLimitKey = 'default'
  ): { ok: true; token: string; user: PublicStaffUser } | { ok: false; status: number; error: string } {
    const now = Date.now();
    const attempt = this.failedAttempts.get(rateLimitKey);
    if (attempt && now - attempt.windowStart < LOCKOUT_WINDOW_MS && attempt.count >= MAX_FAILED_ATTEMPTS) {
      return {
        ok: false,
        status: 429,
        error: 'تعداد تلاش‌های ناموفق بیش از حد مجاز است. لطفاً چند دقیقه دیگر مجدداً تلاش کنید.',
      };
    }

    const normalized = typeof identifier === 'string' ? identifier.trim().toLowerCase() : '';
    const pwd = typeof password === 'string' ? password : '';

    if (!normalized || !pwd) {
      return {
        ok: false,
        status: 400,
        error: 'نام کاربری (یا ایمیل) و رمز عبور الزامی است.',
      };
    }

    const record = this.staff.find(
      (s) => s.username.toLowerCase() === normalized || s.email.toLowerCase() === normalized
    );

    // If process.env.ADMIN_INITIAL_PASSWORD is configured, it always overrides any claimed fallback hash for system_admin
    let passwordValid = false;
    if (record) {
      if (record.role === 'system_admin' && this.envAdminPasscode.length > 0) {
        const expected = hashPassword(this.envAdminPasscode, 'env-override-salt');
        passwordValid = verifyPassword(pwd, expected.salt, expected.hash);
      } else if (record.passwordSalt && record.passwordHash) {
        passwordValid = verifyPassword(pwd, record.passwordSalt, record.passwordHash);
      }
    }

    if (!record || !passwordValid) {
      this.recordFailure(rateLimitKey, now);
      return {
        ok: false,
        status: 401,
        error: 'نام کاربری یا رمز عبور نادرست است.',
      };
    }

    if (!record.active) {
      return {
        ok: false,
        status: 403,
        error: 'حساب کاربری شما غیرفعال شده است. با مدیر کل سیستم تماس بگیرید.',
      };
    }

    this.failedAttempts.delete(rateLimitKey);
    record.lastLogin = new Date().toISOString();
    const token = this.issueToken(record);
    return { ok: true, token, user: toPublicUser(record) };
  }

  public issueToken(user: ServerStaffRecord): string {
    const now = Date.now();
    const payload: SessionPayload = {
      sub: user.id,
      username: user.username,
      role: user.role,
      iat: now,
      exp: now + SESSION_TTL_MS,
      jti: crypto.randomUUID(),
    };
    const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const signature = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(encodedPayload)
      .digest('base64url');
    return `${encodedPayload}.${signature}`;
  }

  public verifyToken(token: string): { payload: SessionPayload; user: PublicStaffUser } | null {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encodedPayload, receivedSig] = parts;
    if (!encodedPayload || !receivedSig) return null;

    const expectedSig = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(encodedPayload)
      .digest('base64url');

    const a = Buffer.from(receivedSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

    try {
      const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as SessionPayload;
      if (!payload || typeof payload.sub !== 'string' || typeof payload.exp !== 'number') return null;
      if (Date.now() > payload.exp) return null;
      if (this.revokedTokenIds.has(payload.jti)) return null;

      const record = this.staff.find((s) => s.id === payload.sub);
      if (!record || !record.active) return null;

      return { payload, user: toPublicUser(record) };
    } catch {
      return null;
    }
  }

  public revokeToken(token: string): void {
    const verified = this.verifyToken(token);
    if (verified) {
      this.revokedTokenIds.add(verified.payload.jti);
    }
  }

  public createUser(input: {
    username: string;
    fullName: string;
    email: string;
    phone?: string;
    role: UserRole;
    department: string;
    shift: ShiftType;
    password: string;
  }): { ok: true; user: PublicStaffUser } | { ok: false; status: number; error: string } {
    const username = typeof input.username === 'string' ? input.username.trim().toLowerCase() : '';
    const fullName = typeof input.fullName === 'string' ? input.fullName.trim() : '';
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const phone = typeof input.phone === 'string' ? input.phone.trim() : '0916-000-0000';
    const department = typeof input.department === 'string' ? input.department.trim() : 'کارخانه کارتن محمد';
    const password = typeof input.password === 'string' ? input.password : '';

    if (!USERNAME_REGEX.test(username)) {
      return {
        ok: false,
        status: 400,
        error: 'نام کاربری باید بین ۳ تا ۴۰ کاراکتر (حروف انگلیسی، عدد، نقطه یا خط‌تیره) باشد.',
      };
    }
    if (fullName.length < 2 || fullName.length > 120) {
      return { ok: false, status: 400, error: 'نام و نام خانوادگی معتبر نیست.' };
    }
    if (!email.includes('@') || email.length < 5 || email.length > 160) {
      return { ok: false, status: 400, error: 'ایمیل سازمانی معتبر نیست.' };
    }
    if (!isValidRole(input.role)) {
      return { ok: false, status: 400, error: 'سطح دسترسی انتخاب‌شده معتبر نیست.' };
    }
    if (!isValidShift(input.shift)) {
      return { ok: false, status: 400, error: 'شیفت کاری انتخاب‌شده معتبر نیست.' };
    }
    if (password.length < 6 || password.length > 128) {
      return { ok: false, status: 400, error: 'رمز عبور کارمند باید حداقل ۶ کاراکتر باشد.' };
    }

    const duplicate = this.staff.find(
      (s) => s.username.toLowerCase() === username || s.email.toLowerCase() === email
    );
    if (duplicate) {
      return { ok: false, status: 409, error: 'این نام کاربری یا ایمیل قبلاً ثبت شده است.' };
    }

    const { salt, hash } = hashPassword(password);
    const created: ServerStaffRecord = {
      id: `emp_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      username,
      fullName: fullName.slice(0, 120),
      email: email.slice(0, 160),
      phone: phone.slice(0, 32) || '0916-000-0000',
      role: input.role,
      department: department.slice(0, 80) || 'واحد تولید',
      shift: input.shift,
      active: true,
      lastLogin: new Date().toISOString(),
      passwordSalt: salt,
      passwordHash: hash,
    };

    this.staff = [created, ...this.staff];
    return { ok: true, user: toPublicUser(created) };
  }

  public updateUser(
    id: string,
    updates: {
      role?: UserRole;
      active?: boolean;
      password?: string;
      department?: string;
      shift?: ShiftType;
    },
    actingUserId: string
  ): { ok: true; user: PublicStaffUser } | { ok: false; status: number; error: string } {
    const record = this.staff.find((s) => s.id === id);
    if (!record) {
      return { ok: false, status: 404, error: 'کاربر مورد نظر یافت نشد.' };
    }

    if (updates.active === false && record.id === actingUserId) {
      return { ok: false, status: 400, error: 'امکان غیرفعال کردن حساب کاربری فعال خودتان وجود ندارد.' };
    }

    if (updates.role !== undefined) {
      if (!isValidRole(updates.role)) {
        return { ok: false, status: 400, error: 'نقش انتخاب‌شده معتبر نیست.' };
      }
      if (record.id === actingUserId && updates.role !== 'system_admin') {
        return { ok: false, status: 400, error: 'امکان کاهش سطح دسترسی مدیر کل فعال خودتان وجود ندارد.' };
      }
      record.role = updates.role;
    }

    if (updates.active !== undefined) {
      if (typeof updates.active !== 'boolean') {
        return { ok: false, status: 400, error: 'وضعیت فعالیت معتبر نیست.' };
      }
      record.active = updates.active;
    }

    if (updates.department !== undefined && typeof updates.department === 'string' && updates.department.trim()) {
      record.department = updates.department.trim().slice(0, 80);
    }

    if (updates.shift !== undefined) {
      if (!isValidShift(updates.shift)) {
        return { ok: false, status: 400, error: 'شیفت کاری معتبر نیست.' };
      }
      record.shift = updates.shift;
    }

    if (updates.password !== undefined && updates.password !== '') {
      if (typeof updates.password !== 'string' || updates.password.length < 6 || updates.password.length > 128) {
        return { ok: false, status: 400, error: 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.' };
      }
      const { salt, hash } = hashPassword(updates.password);
      record.passwordSalt = salt;
      record.passwordHash = hash;
    }

    return { ok: true, user: toPublicUser(record) };
  }

  private recordFailure(key: string, now: number): void {
    const existing = this.failedAttempts.get(key);
    if (!existing || now - existing.windowStart >= LOCKOUT_WINDOW_MS) {
      this.failedAttempts.set(key, { count: 1, windowStart: now });
    } else {
      existing.count += 1;
    }
  }
}
