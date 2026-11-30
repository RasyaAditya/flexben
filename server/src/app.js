import fs from 'node:fs';
import path from 'node:path';
import compression from 'compression';
import express from 'express';
import multer from 'multer';
import { createToken, keysMatch, verifyToken } from './auth.js';
import { ApiError, badRequest, notFound, unauthorized } from './errors.js';
import { createFlexbenService } from './services/flexben.js';

const asyncSafe = (fn) => (req, res, next) => {
  try {
    const result = fn(req, res, next);
    if (result && typeof result.catch === 'function') result.catch(next);
  } catch (err) {
    next(err);
  }
};

/** Multer reads file names as latin1; convert back to UTF-8 so non-ASCII names stay correct. */
const fixName = (name) => Buffer.from(String(name || ''), 'latin1').toString('utf8');

export function createApp({ db, config, clock }) {
  const service = createFlexbenService({ db, config, clock });
  const app = express();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: config.maxFileBytes, files: config.maxFiles + 1, fields: 10 },
  });

  app.disable('x-powered-by');
  app.use(compression());
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.set('Referrer-Policy', 'no-referrer');
    res.set('X-Content-Type-Options', 'nosniff');
    next();
  });

  const session = (req, _res, next) => {
    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    req.personNumber = verifyToken(config.sharedSecret, token, 'session', clock ? clock().getTime() : Date.now()).pn;
    next();
  };
  const nowMs = () => (clock ? clock().getTime() : Date.now());

  // ── Public ────────────────────────────────────────────────────
  app.get('/api/health', (_req, res) => res.json({ status: 'UP', service: 'flexben', demoMode: config.demoMode }));
  app.get('/api/rules', asyncSafe((_req, res) => res.json(service.rules())));
  app.get('/api/chatbot/flexben-info', asyncSafe((_req, res) => res.json(service.chatbotInfo())));

  app.post('/api/chatbot/link', asyncSafe((req, res) => {
    if (!keysMatch(req.get('x-api-key') || '', config.chatbotApiKey)) throw unauthorized('Invalid chatbot API key');
    const personNumber = String(req.body?.personNumber || '').trim();
    if (!personNumber) throw badRequest('personNumber is required');
    if (!service.profileExists(personNumber)) throw notFound('Employee not found');
    const { token, expiresAt } = createToken(config.sharedSecret,
      { personNumber, typ: 'link', ttlSeconds: config.linkTtlSeconds }, nowMs());
    res.json({ url: `${config.publicUrl}/?token=${encodeURIComponent(token)}`, expiresAt });
  }));

  app.post('/api/auth/exchange', asyncSafe((req, res) => {
    const payload = verifyToken(config.sharedSecret, req.body?.token, 'link', nowMs());
    if (!service.profileExists(payload.pn)) throw notFound('Your Flexben data is not available yet, please contact HR');
    const s = createToken(config.sharedSecret,
      { personNumber: payload.pn, typ: 'session', ttlSeconds: config.sessionTtlSeconds }, nowMs());
    res.json({ sessionToken: s.token, expiresAt: s.expiresAt });
  }));

  const demoOnly = (_req, _res, next) => (config.demoMode ? next() : next(notFound('Not found')));
  app.get('/api/demo/users', demoOnly, asyncSafe((_req, res) => res.json(service.demoUsers())));
  app.get('/api/demo/default', demoOnly, asyncSafe((_req, res) => {
    const personNumber = config.defaultPersonNumber;
    if (!personNumber || !service.profileExists(personNumber)) throw notFound('No default demo employee');
    res.json({ personNumber });
  }));
  app.post('/api/demo/login', demoOnly, asyncSafe((req, res) => {
    const personNumber = String(req.body?.personNumber || '').trim();
    if (!service.profileExists(personNumber)) throw notFound('Demo employee not found');
    const s = createToken(config.sharedSecret,
      { personNumber, typ: 'session', ttlSeconds: config.sessionTtlSeconds }, nowMs());
    res.json({ sessionToken: s.token, expiresAt: s.expiresAt });
  }));

  // ── Requires a session ────────────────────────────────────────────────
  const api = express.Router();
  api.use(asyncSafe(session));
  api.get('/me', asyncSafe((req, res) => res.json(service.me(req.personNumber))));
  api.get('/summary', asyncSafe((req, res) => res.json(service.summary(req.personNumber, req.query.year))));

  api.get('/registrations/context', asyncSafe((req, res) => res.json(service.registrationContext(req.personNumber))));
  api.get('/registrations', asyncSafe((req, res) => res.json(service.listRegistrations(req.personNumber))));
  api.post('/registrations', asyncSafe((req, res) => res.status(201).json(service.submitRegistration(req.personNumber, req.body))));
  api.post('/registrations/:id/cancel', asyncSafe((req, res) => res.json(service.cancelRegistration(req.personNumber, req.params.id))));

  api.get('/reimbursements/context', asyncSafe((req, res) => res.json(service.reimbContext(req.personNumber))));
  api.get('/reimbursements', asyncSafe((req, res) => res.json(service.listReimbs(req.personNumber, req.query))));
  api.post('/reimbursements', upload.array('files'), asyncSafe((req, res) => {
    let data;
    try {
      data = JSON.parse(req.body?.data || '{}');
    } catch {
      throw badRequest('Invalid form data');
    }
    const files = (req.files || []).map((f) => ({ ...f, originalname: fixName(f.originalname) }));
    res.status(201).json(service.submitReimb(req.personNumber, data, files));
  }));
  api.get('/reimbursements/:id', asyncSafe((req, res) => res.json(service.reimbDetail(req.personNumber, req.params.id))));
  api.post('/reimbursements/:id/cancel', asyncSafe((req, res) => res.json(service.cancelReimb(req.personNumber, req.params.id))));
  api.get('/reimbursements/:id/files/:fileId', asyncSafe((req, res, next) => {
    const f = service.reimbFile(req.personNumber, req.params.id, req.params.fileId);
    res.type('application/pdf');
    res.download(f.path, f.originalName, (err) => { if (err && !res.headersSent) next(err); });
  }));
  app.use('/api', api);

  app.use('/api', (_req, _res, next) => next(notFound('Endpoint not found')));

  // ── Frontend (build output) ────────────────────────────────────
  const indexFile = path.join(config.clientDir, 'index.html');
  if (fs.existsSync(indexFile)) {
    // Hashed build assets never change, so they cache for a year; index.html is always revalidated so a new deploy shows up at once.
    app.use('/assets', express.static(path.join(config.clientDir, 'assets'), { immutable: true, maxAge: '365d' }));
    app.use(express.static(config.clientDir, { index: false, maxAge: '1h' }));
    app.get(/^\/(?!api\/).*/, (_req, res) => {
      res.set('Cache-Control', 'no-cache');
      res.sendFile(indexFile);
    });
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof ApiError) {
      return res.status(err.status).json({ error: { message: err.message, code: err.code } });
    }
    if (err instanceof multer.MulterError) {
      const message = err.code === 'LIMIT_FILE_SIZE'
        ? `Attachment size must not exceed ${Math.floor(config.maxFileBytes / (1024 * 1024))} MB`
        : 'Invalid attachment or too many attachments';
      return res.status(400).json({ error: { message, code: 'BAD_REQUEST' } });
    }
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: { message: 'Invalid data format', code: 'BAD_REQUEST' } });
    }
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({ error: { message: 'Data is too large', code: 'TOO_LARGE' } });
    }
    console.error('[flexben] unexpected error:', err);
    return res.status(500).json({ error: { message: 'Something went wrong on the server, please try again', code: 'INTERNAL' } });
  });

  return app;
}
