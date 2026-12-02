import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AuthStore, type PublicStaffUser } from './src/server/authStore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const isProduction = process.env.NODE_ENV === 'production';

const authStore = new AuthStore({
  sessionSecret: process.env.SESSION_SECRET,
  adminInitialPassword: process.env.ADMIN_INITIAL_PASSWORD,
});

function extractBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

interface AuthenticatedRequest extends express.Request {
  authUser?: PublicStaffUser;
  authToken?: string;
}

function requireAuth(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'احراز هویت انجام نشده است. لطفاً وارد سامانه شوید.' });
    return;
  }
  const verified = authStore.verifyToken(token);
  if (!verified) {
    res.status(401).json({ error: 'نشست کاربری منقضی یا نامعتبر است. مجدداً وارد شوید.' });
    return;
  }
  req.authUser = verified.user;
  req.authToken = token;
  next();
}

function requireSystemAdmin(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
): void {
  if (!req.authUser || req.authUser.role !== 'system_admin') {
    res.status(403).json({ error: 'فقط مدیر کل سیستم مجوز انجام این عملیات را دارد.' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Public auth status endpoint (never reveals passwords or sensitive PII)
  app.get('/api/auth/status', (_req, res) => {
    res.json({
      needsAdminSetup: authStore.needsAdminSetup(),
      envAdminConfigured: authStore.isEnvAdminConfigured(),
    });
  });

  // One-time first-run admin password claim (locked automatically once claimed or when ADMIN_INITIAL_PASSWORD is set)
  app.post('/api/auth/bootstrap-admin', (req, res) => {
    const { password, fullName, username } = req.body ?? {};
    const result = authStore.bootstrapAdmin({ password, fullName, username });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({
      token: result.token,
      user: result.user,
    });
  });

  // Staff login with username or email + password
  app.post('/api/auth/login', (req, res) => {
    const { identifier, password } = req.body ?? {};
    const clientIp = req.ip || 'unknown';
    const rateKey = `${clientIp}:${typeof identifier === 'string' ? identifier.trim().toLowerCase() : ''}`;
    const result = authStore.login(identifier, password, rateKey);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({
      token: result.token,
      user: result.user,
    });
  });

  // Verify current Bearer session
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.authUser });
  });

  // Logout and revoke active Bearer token
  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.authToken) {
      authStore.revokeToken(req.authToken);
    }
    res.json({ ok: true });
  });

  // List staff directory (authenticated; admin sees full list, others see basic directory)
  app.get('/api/auth/users', requireAuth, requireSystemAdmin, (_req, res) => {
    res.json({ users: authStore.listUsers() });
  });

  // Create new staff account with password & role (system_admin only)
  app.post('/api/auth/users', requireAuth, requireSystemAdmin, (req, res) => {
    const { username, fullName, email, phone, role, department, shift, password } = req.body ?? {};
    const result = authStore.createUser({
      username,
      fullName,
      email,
      phone,
      role,
      department,
      shift,
      password,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({ user: result.user });
  });

  // Update staff role, active status, shift, department, or password (system_admin only)
  app.patch('/api/auth/users/:id', requireAuth, requireSystemAdmin, (req: AuthenticatedRequest, res) => {
    const id = req.params.id;
    const { role, active, password, department, shift } = req.body ?? {};
    const result = authStore.updateUser(
      id,
      { role, active, password, department, shift },
      req.authUser!.id
    );
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ user: result.user });
  });

  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KARTON MOHAMMAD ERP server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
