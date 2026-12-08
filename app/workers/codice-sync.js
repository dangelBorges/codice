/**
 * Códice Sync — Cloudflare Worker + KV
 * Servidor mínimo de sincronización del progreso. Sin cuentas:
 * el código de operador (XXXX-XXXX-XXXX) es la única llave.
 *
 * Rutas:
 *   GET /sync/{codigo}  → 200 payload | 404
 *   PUT /sync/{codigo}  → guarda el payload (solo si es más reciente)
 *
 * Despliegue: ver README.md de esta carpeta.
 */

const CODE_RE = /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/;
const MAX_BODY = 200_000; // 200 KB de sobra (el progreso real pesa <5 KB)

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

function validPayload(p) {
  return (
    p && p.v === 1 &&
    typeof p.updatedAt === 'number' &&
    p.progress && typeof p.progress.xp === 'number' &&
    Array.isArray(p.progress.completedLessons) &&
    p.profile && typeof p.profile.name === 'string'
  );
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });

    const url = new URL(request.url);
    const m = url.pathname.match(/^\/sync\/([A-Za-z0-9-]+)\/?$/);
    if (!m || !CODE_RE.test(m[1].toUpperCase())) {
      return json({ error: 'ruta no válida' }, 404);
    }
    const key = 'sync:' + m[1].toUpperCase();

    if (request.method === 'GET') {
      const stored = await env.SYNC_KV.get(key);
      if (!stored) return json({ error: 'no encontrado' }, 404);
      return new Response(stored, { headers: { ...CORS, 'Content-Type': 'application/json' } });
    }

    if (request.method === 'PUT') {
      const len = Number(request.headers.get('content-length') || 0);
      if (len > MAX_BODY) return json({ error: 'demasiado grande' }, 413);

      let payload;
      try {
        payload = await request.json();
      } catch {
        return json({ error: 'JSON inválido' }, 400);
      }
      if (!validPayload(payload)) return json({ error: 'formato inválido' }, 400);

      // Nunca pisa datos nuevos con viejos (el cliente fusiona, pero doble seguro).
      const prev = await env.SYNC_KV.get(key);
      if (prev) {
        try {
          if (JSON.parse(prev).updatedAt > payload.updatedAt) {
            return json({ ok: true, skipped: 'hay datos más recientes' });
          }
        } catch { /* si el previo está corrupto, se sobrescribe */ }
      }

      await env.SYNC_KV.put(key, JSON.stringify(payload));
      return json({ ok: true });
    }

    return json({ error: 'método no permitido' }, 405);
  },
};
