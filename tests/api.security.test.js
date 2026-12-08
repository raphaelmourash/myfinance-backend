const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');
const { clearRateLimitBuckets } = require('../src/middlewares/rateLimitMiddleware');

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function requestJson(baseUrl, path, { method = 'GET', body, headers = {} } = {}) {
  const payload = body !== undefined ? JSON.stringify(body) : undefined;
  const url = new URL(path, baseUrl);

  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: `${url.pathname}${url.search}`,
        method,
        headers: {
          ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
          ...headers,
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          let parsed = null;
          try {
            parsed = raw ? JSON.parse(raw) : null;
          } catch {
            parsed = raw;
          }
          resolve({ status: res.statusCode, headers: res.headers, body: parsed });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test('GET /api/health retorna status ok', async (t) => {
  clearRateLimitBuckets();
  const { server, baseUrl } = await startServer();
  t.after(() => server.close());

  const res = await requestJson(baseUrl, '/api/health');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { status: 'ok', service: 'myfinance-backend' });
});

test('Rotas protegidas bloqueiam requisicoes sem token', async (t) => {
  clearRateLimitBuckets();
  const { server, baseUrl } = await startServer();
  t.after(() => server.close());

  const res = await requestJson(baseUrl, '/api/budgets');
  assert.equal(res.status, 401);
});

test('Validacao estrita rejeita payload invalido no login e no registro', async (t) => {
  clearRateLimitBuckets();
  const { server, baseUrl } = await startServer();
  t.after(() => server.close());

  const badLogin = await requestJson(baseUrl, '/api/auth/login', {
    method: 'POST',
    body: { email: 'email-invalido', password: '' },
  });
  assert.equal(badLogin.status, 400);

  const badRegister = await requestJson(baseUrl, '/api/auth/register', {
    method: 'POST',
    body: { name: '', email: 'teste@exemplo.com', password: '123' },
  });
  assert.equal(badRegister.status, 400);
});

test('Rate limiter bloqueia excesso de tentativas em /api/auth/login com HTTP 429', async (t) => {
  clearRateLimitBuckets();
  const { server, baseUrl } = await startServer();
  t.after(() => server.close());

  let lastStatus = 0;
  for (let i = 0; i < 11; i += 1) {
    const res = await requestJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'naoexiste@exemplo.com', password: 'SenhaErrada123' },
    });
    lastStatus = res.status;
  }

  assert.equal(lastStatus, 429);
});
