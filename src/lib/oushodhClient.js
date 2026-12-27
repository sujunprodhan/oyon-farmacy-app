import { collection, dbConnect } from './dbConnect.js';

const BASE_URL = 'https://api.oushodh.dev';
const DEFAULT_TIMEOUT_MS = 10000;
const LIST_SEARCH_LIMIT_CODES = new Set([
  'daily_page_limit',
  'daily_search_limit',
  'sweep_paused',
  'daily_limit',
]);
const RETRY_AFTER_CODES = new Set(['rate_limited', 'busy', 'not_ready']);
const NO_RETRY_STATUSES = new Set([400, 401, 403, 404, 413]);

export function parseRetryAfterMs(headerValue, nowMs = Date.now()) {
  if (!headerValue) return 1000;
  const trimmed = String(headerValue).trim();
  const seconds = Number(trimmed);
  if (!Number.isNaN(seconds) && seconds >= 0) {
    return Math.ceil(seconds * 1000);
  }
  const dateMs = Date.parse(trimmed);
  if (!Number.isNaN(dateMs)) {
    return Math.max(0, dateMs - nowMs);
  }
  return 1000;
}

export function createMemoryStateStore() {
  const state = {
    waitUntil: 0,
    blockAllUntil: 0,
    blockListSearchUntil: 0,
    cacheLimitDays: null,
    cacheLimitCheckedAt: 0,
  };
  const cache = new Map();

  return {
    async getState() {
      return { ...state };
    },
    async patchState(patch) {
      Object.assign(state, patch);
    },
    async getCache(key, nowMs) {
      const entry = cache.get(key);
      if (!entry) return null;
      if (entry.expiresAt <= nowMs) {
        cache.delete(key);
        return null;
      }
      return entry.value;
    },
    async setCache(key, value, expiresAt) {
      cache.set(key, { value, expiresAt });
    },
  };
}

export function createMongoStateStore() {
  const STATE_ID = 'oushodh_shared_state';
  return {
    async getState() {
      try {
        const col = dbConnect(collection.OUSHODH_STATE);
        const doc = await col.findOne({ _id: STATE_ID });
        return {
          waitUntil: doc?.waitUntil || 0,
          blockAllUntil: doc?.blockAllUntil || 0,
          blockListSearchUntil: doc?.blockListSearchUntil || 0,
          cacheLimitDays: doc?.cacheLimitDays ?? null,
          cacheLimitCheckedAt: doc?.cacheLimitCheckedAt || 0,
        };
      } catch {
        return {
          waitUntil: 0,
          blockAllUntil: 0,
          blockListSearchUntil: 0,
          cacheLimitDays: null,
          cacheLimitCheckedAt: 0,
        };
      }
    },
    async patchState(patch) {
      try {
        const col = dbConnect(collection.OUSHODH_STATE);
        await col.updateOne(
          { _id: STATE_ID },
          { $set: patch },
          { upsert: true }
        );
      } catch {
        // Ignore state persistence failure so app stays resilient
      }
    },
    async getCache(key, nowMs) {
      try {
        const col = dbConnect(collection.OUSHODH_CACHE);
        const doc = await col.findOne({ _id: key });
        if (!doc || doc.expiresAt <= nowMs) return null;
        return doc.value;
      } catch {
        return null;
      }
    },
    async setCache(key, value, expiresAt) {
      try {
        const col = dbConnect(collection.OUSHODH_CACHE);
        await col.updateOne(
          { _id: key },
          { $set: { value, expiresAt } },
          { upsert: true }
        );
      } catch {
        // Ignore cache write errors
      }
    },
  };
}

export function createOushodhClient({
  apiKey,
  baseUrl = BASE_URL,
  fetchFn = globalThis.fetch,
  sleepFn = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  nowFn = () => Date.now(),
  stateStore = createMemoryStateStore(),
  logger = console,
} = {}) {
  let queueTail = Promise.resolve();

  function enqueue(task) {
    const run = queueTail.then(task, task);
    queueTail = run.catch(() => {});
    return run;
  }

  async function waitIfNeeded(isListOrSearch) {
    const state = await stateStore.getState();
    const now = nowFn();

    if (state.blockAllUntil > now) {
      return {
        blocked: true,
        code: 'quota_exceeded',
        retryAt: state.blockAllUntil,
      };
    }

    if (isListOrSearch && state.blockListSearchUntil > now) {
      return {
        blocked: true,
        code: state.blockListSearchCode || 'daily_limit',
        retryAt: state.blockListSearchUntil,
      };
    }

    if (state.waitUntil > now) {
      await sleepFn(state.waitUntil - now);
    }

    return { blocked: false };
  }

  async function performSingleRequest({
    path,
    method = 'GET',
    body,
    isListOrSearch = false,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  }) {
    if (!apiKey) {
      return {
        ok: false,
        code: 'missing_api_key',
        message: 'Medicine data is not available now.',
      };
    }

    let attempt = 0;
    let internalRetried = false;

    while (attempt < 3) {
      attempt += 1;

      const gate = await waitIfNeeded(isListOrSearch);
      if (gate.blocked) {
        return {
          ok: false,
          unavailable: true,
          code: gate.code,
          message: 'Medicine data is not available now.',
        };
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      let response;
      try {
        response = await fetchFn(`${baseUrl}${path}`, {
          method,
          headers: {
            Authorization: `Bearer ${apiKey}`,
            Accept: 'application/json',
            ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          },
          ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
          signal: controller.signal,
          cache: 'no-store',
        });
      } catch {
        clearTimeout(timer);
        if (!internalRetried) {
          internalRetried = true;
          await sleepFn(2000);
          continue;
        }
        return {
          ok: false,
          unavailable: true,
          code: 'network_or_timeout',
          message: 'Medicine data is not available now.',
        };
      } finally {
        clearTimeout(timer);
      }

      if (response.ok) {
        const data = await response.json();
        return { ok: true, status: response.status, data };
      }

      let errorPayload = null;
      try {
        errorPayload = await response.json();
      } catch {
        errorPayload = null;
      }

      const errorCode = errorPayload?.error?.code || `http_${response.status}`;

      if (NO_RETRY_STATUSES.has(response.status)) {
        return {
          ok: false,
          status: response.status,
          code: errorCode,
          message: 'Medicine data is not available now.',
        };
      }

      if (response.status === 429 && errorCode === 'quota_exceeded') {
        const waitMs = parseRetryAfterMs(response.headers?.get?.('Retry-After'), nowFn());
        await stateStore.patchState({ blockAllUntil: nowFn() + waitMs });
        logger.error(`[Oushodh] error.code=${errorCode}`);
        return {
          ok: false,
          unavailable: true,
          status: 429,
          code: errorCode,
          message: 'Medicine data is not available now.',
        };
      }

      if (response.status === 429 && LIST_SEARCH_LIMIT_CODES.has(errorCode)) {
        const waitMs = parseRetryAfterMs(response.headers?.get?.('Retry-After'), nowFn());
        await stateStore.patchState({
          blockListSearchUntil: nowFn() + waitMs,
          blockListSearchCode: errorCode,
        });
        logger.error(`[Oushodh] error.code=${errorCode}`);
        return {
          ok: false,
          unavailable: true,
          status: 429,
          code: errorCode,
          message: 'Medicine data is not available now.',
        };
      }

      if (
        (response.status === 429 || response.status === 503) &&
        RETRY_AFTER_CODES.has(errorCode)
      ) {
        const waitMs = parseRetryAfterMs(response.headers?.get?.('Retry-After'), nowFn());
        await stateStore.patchState({ waitUntil: nowFn() + waitMs });
        if (attempt < 3) {
          await sleepFn(waitMs);
          continue;
        }
        return {
          ok: false,
          unavailable: true,
          status: response.status,
          code: errorCode,
          message: 'Medicine data is not available now.',
        };
      }

      if (response.status >= 500) {
        if (!internalRetried) {
          internalRetried = true;
          await sleepFn(2000);
          continue;
        }
        return {
          ok: false,
          unavailable: true,
          status: response.status,
          code: errorCode,
          message: 'Medicine data is not available now.',
        };
      }

      return {
        ok: false,
        status: response.status,
        code: errorCode,
        message: 'Medicine data is not available now.',
      };
    }

    return {
      ok: false,
      unavailable: true,
      code: 'max_retries',
      message: 'Medicine data is not available now.',
    };
  }

  function request(opts) {
    return enqueue(() => performSingleRequest(opts));
  }

  async function getCacheLimitDays() {
    const state = await stateStore.getState();
    const now = nowFn();
    if (
      state.cacheLimitDays !== null &&
      now - (state.cacheLimitCheckedAt || 0) < 60 * 60 * 1000
    ) {
      return state.cacheLimitDays;
    }
    const metaRes = await request({ path: '/v1/meta', method: 'GET' });
    if (metaRes.ok && typeof metaRes.data?.cache_limit_days === 'number') {
      const days = Math.max(0, metaRes.data.cache_limit_days);
      await stateStore.patchState({ cacheLimitDays: days, cacheLimitCheckedAt: nowFn() });
      return days;
    }
    return 0;
  }

  return {
    getMeta() {
      return request({ path: '/v1/meta', method: 'GET' });
    },

    searchMedicines(query, { limit = 10, offset = 0, form, manufacturer } = {}) {
      const q = String(query || '').trim();
      if (q.length < 2) {
        return Promise.resolve({
          ok: false,
          code: 'query_too_short',
          message: 'Enter at least 2 characters.',
          data: { items: [], total: 0 },
        });
      }
      const params = new URLSearchParams({
        q,
        limit: String(Math.min(10, Math.max(1, Number(limit) || 10))),
      });
      if (offset > 0) params.set('offset', String(offset));
      if (form) params.set('form', String(form));
      if (manufacturer) params.set('manufacturer', String(manufacturer));
      return request({
        path: `/v1/medicines/search?${params.toString()}`,
        method: 'GET',
        isListOrSearch: true,
      });
    },

    getMedicineByUuid(uuid, { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
      const cleanUuid = String(uuid || '').trim();
      if (!cleanUuid) {
        return Promise.resolve({ ok: false, code: 'bad_request', message: 'UUID is required.' });
      }

      return enqueue(async () => {
        const state = await stateStore.getState();
        const now = nowFn();
        let limitDays = state.cacheLimitDays;

        if (
          limitDays === null ||
          now - (state.cacheLimitCheckedAt || 0) >= 60 * 60 * 1000
        ) {
          const metaRes = await performSingleRequest({ path: '/v1/meta', method: 'GET' });
          if (metaRes.ok && typeof metaRes.data?.cache_limit_days === 'number') {
            limitDays = Math.max(0, metaRes.data.cache_limit_days);
            await stateStore.patchState({ cacheLimitDays: limitDays, cacheLimitCheckedAt: nowFn() });
          } else {
            limitDays = 0;
          }
        }

        if (limitDays > 0) {
          const cached = await stateStore.getCache(`med:${cleanUuid}`, nowFn());
          if (cached) {
            return { ok: true, fromCache: true, data: cached };
          }
        }

        const res = await performSingleRequest({
          path: `/v1/medicines/${encodeURIComponent(cleanUuid)}`,
          method: 'GET',
          isListOrSearch: false,
          timeoutMs,
        });

        if (res.ok && limitDays > 0 && res.data) {
          const ttlMs = limitDays * 24 * 60 * 60 * 1000;
          await stateStore.setCache(`med:${cleanUuid}`, res.data, nowFn() + ttlMs);
        }

        return res;
      });
    },

    lookupMedicines(refs = []) {
      const list = Array.isArray(refs) ? refs.slice(0, 10) : [];
      if (list.length === 0) {
        return Promise.resolve({ ok: true, data: { items: [] } });
      }
      return request({
        path: '/v1/medicines/lookup',
        method: 'POST',
        body: { refs: list },
        isListOrSearch: false,
      });
    },

    listMedicines({ generic, form, manufacturer, cursor, limit = 10 } = {}) {
      const params = new URLSearchParams({
        limit: String(Math.min(10, Math.max(1, Number(limit) || 10))),
      });
      if (generic) params.set('generic', String(generic));
      if (form) params.set('form', String(form));
      if (manufacturer) params.set('manufacturer', String(manufacturer));
      if (cursor) params.set('cursor', String(cursor));
      return request({
        path: `/v1/medicines?${params.toString()}`,
        method: 'GET',
        isListOrSearch: true,
      });
    },
  };
}

let defaultClient = null;

export function getOushodhClient() {
  if (!defaultClient) {
    defaultClient = createOushodhClient({
      apiKey: process.env.OUSHODH_API_KEY,
      stateStore: createMongoStateStore(),
    });
  }
  return defaultClient;
}
