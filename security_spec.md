# KARTON MOHAMMAD ERP — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. Every document write requires an authenticated, email-verified user (`request.auth != null && request.auth.token.email_verified == true`).
2. User PII (`/users/{userId}`) is strictly isolated: only the profile owner (`isOwner(userId)`) or a verified administrator (`isAdmin()`) may read it.
3. Users cannot self-assign elevated roles (`system_admin` or `factory_manager`) when creating or updating their own `/users/{userId}` document.
4. Every operational record enforces `ownerId == request.auth.uid` on creation and immutability of `ownerId` and `createdAt` on updates.
5. Terminal state lock: once an `/orders/{orderId}` reaches `status == 'delivered'`, non-admin updates are blocked.
6. Immutable ledgers (`/paperMovements`, `/productionOperations`, `/qualityInspections`, `/deliveries`, `/shiftReports`) forbid arbitrary tampering by non-admins after creation.
7. All document IDs are hardened against ID poisoning via `isValidId(id)` (`^[a-zA-Z0-9_\\-]+$`, max 128 chars).
8. Every `allow list` rule evaluates `resource.data` directly without `get()` or `exists()` lookups.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Order Create**: `auth = null`, creating `/orders/ord_1` -> DENIED.
2. **Unverified Admin Email Spoof**: `auth = { uid: 'x', token: { email: 'mmdgptt@gmail.com', email_verified: false } }` -> DENIED.
3. **Self-Assigned Admin Role**: Normal user creating `/users/{uid}` with `role: 'system_admin'` -> DENIED.
4. **Role Escalation Update**: Normal user updating `/users/{uid}` changing `role` to `'factory_manager'` -> DENIED.
5. **Cross-User PII Read**: Non-admin user reading `/users/other_uid` -> DENIED.
6. **Shadow Field Injection**: Creating `/orders/ord_2` with extra ghost key `isApprovedByCEO: true` -> DENIED (`keys().hasOnly`).
7. **OwnerId Spoofing**: User A creating `/customers/cust_1` with `ownerId: 'user_B'` -> DENIED.
8. **ID Poisoning**: Creating `/orders/` with 200-char or slash-injected ID -> DENIED (`isValidId`).
9. **String Overflow (Denial of Wallet)**: Creating `/customers/cust_2` with 5000-char `companyName` -> DENIED (`size() <= 160`).
10. **Client Timestamp Forgery**: Creating `/orders/ord_3` with client `createdAt` != `request.time` -> DENIED.
11. **Terminal State Violation**: Non-admin modifying `/orders/ord_delivered` whose existing `status == 'delivered'` -> DENIED.
12. **Blanket Query Scrape**: Non-admin listing `/orders` without owning `resource.data.ownerId` -> DENIED.
