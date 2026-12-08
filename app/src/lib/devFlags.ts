/**
 * Banderas de diagnóstico visual (temporales, para depurar el temblor
 * de scroll en WebViews de Android). Se activan por URL (?diag=1, ?nofx=1)
 * o desde el panel Mentor y se guardan en localStorage.
 */

export function flagOn(key: 'diag' | 'nofx'): boolean {
  try {
    if (new URLSearchParams(window.location.search).has(key)) return true;
    return localStorage.getItem(`codice-${key}`) === '1';
  } catch {
    return false;
  }
}

export function setFlag(key: 'diag' | 'nofx', on: boolean): void {
  try {
    if (on) localStorage.setItem(`codice-${key}`, '1');
    else localStorage.removeItem(`codice-${key}`);
  } catch {
    /* sin espacio */
  }
}
