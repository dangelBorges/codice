export const APP_VERSION = '0.19.2';

/**
 * URLs de actualización de contenido (manifest.json). El padre publica
 * la carpeta content/ generada en dist/ (GitHub Pages, Netlify, etc.)
 * y pone aquí la URL pública del manifiesto. También se puede cambiar
 * en caliente sin recompilar: localStorage 'codice-update-url'.
 */
export const CONTENT_UPDATE_URLS: string[] = [
  // 'https://TU-USUARIO.github.io/codice/content/manifest.json',
];

/**
 * URL base del servidor de sincronización (Cloudflare Worker, ver
 * workers/README.md). Ej.: 'https://codice-sync.TU-CUENTA.workers.dev'.
 * También se puede cambiar en caliente: localStorage 'codice-sync-url'.
 */
export const SYNC_API_URLS: string[] = [
  // 'https://codice-sync.TU-CUENTA.workers.dev',
];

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
