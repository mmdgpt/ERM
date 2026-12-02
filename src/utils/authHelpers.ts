export const STAFF_LOGIN_DOMAIN = 'kartonmohammad.ir';
export const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,40}$/;

/**
 * Resolves a staff login identifier (bare username like "akbari" OR full email)
 * into the canonical Firebase Auth email address without unauthenticated DB reads.
 */
export function resolveAuthEmail(identifier: string): string {
  const cleaned = identifier.trim().toLowerCase();
  if (!cleaned) return '';
  if (cleaned.includes('@')) return cleaned;
  return `${cleaned}@${STAFF_LOGIN_DOMAIN}`;
}

/**
 * Validates username strictly against the firebase-blueprint.json pattern.
 */
export function validateUsername(username: string): boolean {
  return USERNAME_PATTERN.test(username.trim());
}

/**
 * Derives a blueprint-compliant username from an email address.
 */
export function deriveUsernameFromEmail(email: string): string {
  const raw = (email || 'user').split('@')[0].toLowerCase();
  const sanitized = raw.replace(/[^a-z0-9._-]/g, '').slice(0, 40);
  if (sanitized.length >= 3) return sanitized;
  return `usr_${sanitized || 'km'}1`.slice(0, 40);
}

export interface MappedAuthError {
  message: string;
  needsEmailPasswordConsoleEnable: boolean;
}

/**
 * Maps Firebase Auth error codes to clear Persian user-facing messages.
 */
export function mapFirebaseAuthErrorFa(error: unknown): MappedAuthError {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';

  switch (code) {
    case 'auth/operation-not-allowed':
      return {
        message:
          'روش ورود با ایمیل و رمز عبور (Email/Password) هنوز در کنسول Firebase فعال نشده است. لطفاً آن را در کنسول فعال کنید یا همین الان با حساب گوگل وارد شوید.',
        needsEmailPasswordConsoleEnable: true,
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        message: 'نام کاربری (یا ایمیل) یا رمز عبور نادرست است.',
        needsEmailPasswordConsoleEnable: false,
      };
    case 'auth/invalid-email':
      return {
        message: 'فرمت نام کاربری یا ایمیل واردشده معتبر نیست.',
        needsEmailPasswordConsoleEnable: false,
      };
    case 'auth/email-already-in-use':
      return {
        message: 'این نام کاربری یا ایمیل قبلاً در پایگاه داده ثبت شده است.',
        needsEmailPasswordConsoleEnable: false,
      };
    case 'auth/weak-password':
      return {
        message: 'رمز عبور باید حداقل ۶ کاراکتر باشد.',
        needsEmailPasswordConsoleEnable: false,
      };
    case 'auth/too-many-requests':
      return {
        message: 'تعداد تلاش‌های ناموفق بیش از حد مجاز است. لطفاً چند دقیقه دیگر مجدداً تلاش کنید.',
        needsEmailPasswordConsoleEnable: false,
      };
    case 'auth/user-disabled':
      return {
        message: 'این حساب کاربری توسط مدیر کل غیرفعال شده است.',
        needsEmailPasswordConsoleEnable: false,
      };
    case 'auth/popup-closed-by-user':
      return {
        message: 'پنجره ورود گوگل بسته شد. در صورت تمایل مجدداً تلاش کنید.',
        needsEmailPasswordConsoleEnable: false,
      };
    case 'auth/network-request-failed':
      return {
        message: 'خطا در اتصال به شبکه اینترنت و سرورهای Firebase. لطفاً اتصال خود را بررسی کنید.',
        needsEmailPasswordConsoleEnable: false,
      };
    default:
      return {
        message: 'احراز هویت ناموفق بود. لطفاً مشخصات ورود را بررسی کرده و مجدداً تلاش کنید.',
        needsEmailPasswordConsoleEnable: false,
      };
  }
}
