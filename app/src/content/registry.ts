import { mundo1 as bundledWorld, CONTENT_VERSION } from './mundo1';
import { parseContentPack, type ContentPack } from './validate';
import type { World } from './types';

/**
 * Registro de contenido: la fuente única del currículo en runtime.
 *
 * Por defecto se usa el contenido integrado en la app. Si el usuario
 * descargó un pack más nuevo (cuando tuvo internet), se guarda en
 * localStorage y se aplica en el siguiente arranque. Si el pack está
 * corrupto, se descarta y se vuelve al contenido integrado.
 *
 * Los imports son "live bindings": quien importe `mundo1` desde aquí
 * verá el mundo activo aunque cambie antes del primer render.
 */

export const PACK_STORAGE_KEY = 'codice-content-pack';

export let mundo1: World = bundledWorld;
export let activeContentVersion: number = CONTENT_VERSION;
export let contentSource: 'bundled' | 'pack' = 'bundled';

export function readStoredPack(): ContentPack | null {
  try {
    const raw = localStorage.getItem(PACK_STORAGE_KEY);
    if (!raw) return null;
    return parseContentPack(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function storePack(pack: ContentPack): void {
  localStorage.setItem(PACK_STORAGE_KEY, JSON.stringify(pack));
}

export function clearStoredPack(): void {
  localStorage.removeItem(PACK_STORAGE_KEY);
}

/** Llamar UNA vez antes del primer render (main.tsx). Sincrónico. */
export function initContentFromStorage(): void {
  const pack = readStoredPack();
  if (!pack) {
    if (localStorage.getItem(PACK_STORAGE_KEY)) clearStoredPack(); // estaba corrupto
    return;
  }
  if (pack.version >= CONTENT_VERSION) {
    mundo1 = pack.world;
    activeContentVersion = pack.version;
    contentSource = 'pack';
  }
  // Si el pack es más viejo que el contenido integrado (p. ej. tras
  // actualizar el exe), el integrado manda; conservamos el pack por
  // si el servidor aún no publicó la versión equivalente.
}
