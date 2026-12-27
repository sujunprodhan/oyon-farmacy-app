import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMemoryStateStore, createOushodhClient } from '../src/lib/oushodhClient.js';
import { formatOushodhMedicine } from '../src/lib/oushodhDisplay.js';

function makeJsonResponse(status, body, headers = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get(name) {
        const key = Object.keys(headers).find((k) => k.toLowerCase() === name.toLowerCase());
        return key ? headers[key] : null;
      },
    },
    async json() {
      return body;
    },
  };
}

test('429 rate_limited waits Retry-After seconds, retries, and holds shared queue', async () => {
  let now = 1000;
  const sleeps = [];
  const callLog = [];

  const fetchFn = async (url) => {
    callLog.push({ url, at: now });
    if (url.endsWith('/v1/meta')) {
      return makeJsonResponse(200, { cache_limit_days: 0 });
    }
    if (callLog.filter((c) => c.url.includes('/v1/medicines/uuid-1')).length === 1) {
      return makeJsonResponse(
        429,
        { error: { code: 'rate_limited', message: 'Slow down' } },
        { 'Retry-After': '2' }
      );
    }
    return makeJsonResponse(200, {
      uuid: 'uuid-1',
      product_name: 'Napa 500mg',
      generic_name: 'Paracetamol',
      manufacturer: { id: 1, name: 'Beximco' },
      product_image: null,
      prices: { unit: { amount: 1.2, source: 'dgda' }, strip: null },
    });
  };

  const client = createOushodhClient({
    apiKey: 'fake-secret-key-for-test',
    fetchFn,
    sleepFn: async (ms) => {
      sleeps.push(ms);
      now += ms;
    },
    nowFn: () => now,
    stateStore: createMemoryStateStore(),
  });

  await client.getMeta();

  const [res1, res2] = await Promise.all([
    client.getMedicineByUuid('uuid-1'),
    client.searchMedicines('napa'),
  ]);

  assert.equal(res1.ok, true);
  assert.equal(sleeps[0], 2000);
  const searchCall = callLog.find((c) => c.url.includes('/v1/medicines/search'));
  assert.ok(searchCall.at >= 3000, 'Queued search call must wait until 429 Retry-After completes');
  assert.equal(res2.ok, true);
});

test('404 never retries and 500 retries once after 2000ms', async () => {
  let now = 0;
  const sleeps = [];
  let calls404 = 0;
  let calls500 = 0;

  const client = createOushodhClient({
    apiKey: 'fake-key',
    fetchFn: async (url) => {
      if (url.endsWith('/v1/meta')) return makeJsonResponse(200, { cache_limit_days: 0 });
      if (url.includes('missing-id')) {
        calls404 += 1;
        return makeJsonResponse(404, { error: { code: 'not_found', message: 'Not found' } });
      }
      calls500 += 1;
      return makeJsonResponse(500, { error: { code: 'internal', message: 'Server error' } });
    },
    sleepFn: async (ms) => {
      sleeps.push(ms);
      now += ms;
    },
    nowFn: () => now,
    stateStore: createMemoryStateStore(),
  });

  const r404 = await client.getMedicineByUuid('missing-id');
  const r500 = await client.getMedicineByUuid('broken-id');

  assert.equal(r404.ok, false);
  assert.equal(calls404, 1, '404 must never retry');
  assert.equal(r500.ok, false);
  assert.equal(calls500, 2, '500 must retry once after 2 seconds');
  assert.deepEqual(sleeps, [2000]);
});

test('429 rate_limited stops after 3 attempts maximum', async () => {
  let now = 0;
  let attempts = 0;
  const client = createOushodhClient({
    apiKey: 'fake-key',
    fetchFn: async (url) => {
      if (url.endsWith('/v1/meta')) return makeJsonResponse(200, { cache_limit_days: 0 });
      attempts += 1;
      return makeJsonResponse(
        429,
        { error: { code: 'rate_limited', message: 'Too fast' } },
        { 'Retry-After': '1' }
      );
    },
    sleepFn: async (ms) => {
      now += ms;
    },
    nowFn: () => now,
    stateStore: createMemoryStateStore(),
  });

  const res = await client.getMedicineByUuid('uuid-x');
  assert.equal(res.ok, false);
  assert.equal(attempts, 3);
});

test('429 quota_exceeded blocks all calls and logs error.code', async () => {
  const logged = [];
  let calls = 0;
  const client = createOushodhClient({
    apiKey: 'fake-key',
    fetchFn: async () => {
      calls += 1;
      return makeJsonResponse(
        429,
        { error: { code: 'quota_exceeded', message: 'Quota over' } },
        { 'Retry-After': '60' }
      );
    },
    sleepFn: async () => {},
    nowFn: () => 1000,
    stateStore: createMemoryStateStore(),
    logger: { error: (msg) => logged.push(msg) },
  });

  const first = await client.searchMedicines('napa');
  const second = await client.getMedicineByUuid('uuid-1');

  assert.equal(first.ok, false);
  assert.equal(first.code, 'quota_exceeded');
  assert.equal(second.ok, false);
  assert.equal(calls, 1, 'Second call must be blocked locally before Retry-After expires');
  assert.ok(logged.some((m) => m.includes('quota_exceeded')));
});

test('429 daily_page_limit blocks list/search but allows single uuid lookup', async () => {
  const logged = [];
  let searchCalls = 0;
  const client = createOushodhClient({
    apiKey: 'fake-key',
    fetchFn: async (url) => {
      if (url.endsWith('/v1/meta')) return makeJsonResponse(200, { cache_limit_days: 0 });
      if (url.includes('/v1/medicines/search')) {
        searchCalls += 1;
        return makeJsonResponse(
          429,
          { error: { code: 'daily_page_limit', message: 'Daily page limit' } },
          { 'Retry-After': '120' }
        );
      }
      return makeJsonResponse(200, {
        uuid: 'uuid-1',
        product_name: 'Seclo 20mg',
        generic_name: 'Omeprazole',
        manufacturer: null,
        product_image: null,
        prices: { unit: null, strip: null },
      });
    },
    sleepFn: async () => {},
    nowFn: () => 1000,
    stateStore: createMemoryStateStore(),
    logger: { error: (msg) => logged.push(msg) },
  });

  const s1 = await client.searchMedicines('seclo');
  const s2 = await client.listMedicines({ generic: 'Omeprazole' });
  const single = await client.getMedicineByUuid('uuid-1');

  assert.equal(s1.ok, false);
  assert.equal(s2.ok, false);
  assert.equal(searchCalls, 1, 'List/search must be blocked after daily_page_limit');
  assert.equal(single.ok, true, 'Single medicine by UUID must still work');
  assert.ok(logged.some((m) => m.includes('daily_page_limit')));
});

test('null values render as Not available, never 0, and omit null image', () => {
  const formatted = formatOushodhMedicine({
    uuid: 'uuid-null',
    product_name: 'Test Med',
    generic_name: null,
    manufacturer: null,
    product_image: null,
    prices: {
      currency: 'BDT',
      unit: null,
      strip: null,
    },
  });

  assert.equal(formatted.product_name, 'Test Med');
  assert.equal(formatted.generic_name, 'Not available');
  assert.equal(formatted.manufacturer_name, 'Not available');
  assert.equal(formatted.product_image, null);
  assert.equal(formatted.unit_price_label, 'Not available');
  assert.equal(formatted.strip_price_label, 'Not available');
});

test('OUSHODH_API_KEY never appears in client components or formatted output', () => {
  const fakeKey = 'super_secret_oushodh_key_12345';
  const formatted = formatOushodhMedicine({
    uuid: 'u1',
    product_name: 'Napa',
    generic_name: 'Paracetamol',
    manufacturer: { name: 'Beximco' },
    product_image: 'https://api.oushodh.dev/v1/images/abc.jpg',
    prices: { unit: { amount: 1.2 }, strip: { amount: 12 } },
  });
  assert.ok(!JSON.stringify(formatted).includes(fakeKey));

  const srcDir = path.join(process.cwd(), 'src');
  const clientFiles = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|jsx)$/.test(entry.name)) {
        const content = fs.readFileSync(full, 'utf8');
        if (content.includes("'use client'") || content.includes('"use client"')) {
          clientFiles.push({ full, content });
        }
      }
    }
  }
  walk(srcDir);

  assert.ok(clientFiles.length > 0);
  for (const file of clientFiles) {
    assert.ok(
      !file.content.includes('OUSHODH_API_KEY'),
      `Client file ${file.full} must never reference OUSHODH_API_KEY`
    );
  }
});
