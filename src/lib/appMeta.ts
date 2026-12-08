export const APP_VERSION = '0.20.0';

/**
 * URL base del hosting oficial (Vercel): de ahí salen version.json
 * (avisos de nueva versión) y content/ (packs de contenido).
 * Se puede cambiar en caliente: localStorage 'codice-update-url'.
 */
export const APP_UPDATE_URL = 'https://codice-ten.vercel.app';

/**
 * Manifiestos de actualización de contenido (manifest.json). La app los
 * consulta con internet y aplica el pack nuevo al reiniciar; si el pack
 * está corrupto se descarta y vuelve al contenido integrado.
 */
export const CONTENT_UPDATE_URLS: string[] = [
  `${APP_UPDATE_URL}/content/manifest.json`,
];

/**
 * Sincronización en la nube (Supabase). La publishable key es pública por
 * diseño: va embebida en el cliente y las tablas están cerradas con RLS —
 * el único acceso posible son las RPC sync_pull/sync_push
 * (ver supabase/migrations/0001_init.sql).
 * Se puede apuntar a otro proyecto en caliente, sin recompilar:
 * localStorage 'codice-sync-url' y 'codice-sync-key'.
 */
export const SUPABASE_URL = 'https://abqryimzvbhxfwawopqq.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_pasL1ATobydeFLogAreSzw_A9qPotgi';

export interface RemoteVersion {
  version: string;
  downloadUrl: string;
  notes?: string;
}

/** Compara versiones semver simples: 1 si a>b, -1 si a<b, 0 si iguales. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x > y) return 1;
    if (x < y) return -1;
  }
  return 0;
}

/**
 * Consulta el manifiesto remoto de versiones.
 * El padre publica un archivo version.json en su hosting:
 * { "version": "0.2.0", "downloadUrl": "https://.../Codice-0.2.0.exe", "notes": "..." }
 */
export async function checkForUpdate(baseUrl: string): Promise<RemoteVersion> {
  const url = baseUrl.replace(/\/+$/, '') + '/version.json';
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`No se pudo leer el manifiesto (HTTP ${res.status})`);
  const data = (await res.json()) as RemoteVersion;
  if (!data.version || !data.downloadUrl) {
    throw new Error('El manifiesto no tiene el formato esperado (version, downloadUrl)');
  }
  return data;
}
