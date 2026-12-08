import { validPayload, type SyncPayload } from './syncProtocol';

/**
 * Código de respaldo (QR / copiar-pegar): el progreso comprimido con
 * gzip y codificado en base64url, con prefijo de versión «CODO1.».
 * Funciona 100% offline: no sale ningún dato del equipo.
 */

export const BACKUP_PREFIX = 'CODO1.';

function b64urlEncode(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function gzip(data: Uint8Array): Promise<Uint8Array> {
  const cs = new CompressionStream('gzip');
  const stream = new Blob([data.buffer as ArrayBuffer]).stream().pipeThrough(cs);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function gunzip(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('gzip');
  const stream = new Blob([data.buffer as ArrayBuffer]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function encodeBackup(payload: SyncPayload): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify(payload));
  return BACKUP_PREFIX + b64urlEncode(await gzip(raw));
}

export async function decodeBackup(code: string): Promise<SyncPayload | null> {
  const clean = code.trim().replace(/\s+/g, '');
  if (!clean.startsWith(BACKUP_PREFIX)) return null;
  try {
    const raw = await gunzip(b64urlDecode(clean.slice(BACKUP_PREFIX.length)));
    const parsed: unknown = JSON.parse(new TextDecoder().decode(raw));
    return validPayload(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
