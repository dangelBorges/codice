export type AttemptEvent = { type: 'hint'; level: number } | { type: 'fail' };

/**
 * Regla de estrellas de una lección (el avance nunca depende de ellas):
 *  - 3★: sin abrir ninguna pista y sin ningún intento fallido en toda la lección.
 *  - 2★: completada sin llegar a la pista 3 (guía paso a paso).
 *  - 1★: completada usando la pista 3.
 */
export function calcularEstrellas(maxHint: number, fails: number, recharges = 0): number {
  if (recharges > 0) return 1;
  if (maxHint === 0 && fails === 0) return 3;
  if (maxHint <= 2) return 2;
  return 1;
}

export const STAR_LABELS: Record<number, string> = {
  3: 'Maestría: sin pistas y sin fallos',
  2: 'Superada con pistas de apoyo',
  1: 'Superada con guía paso a paso',
};

export const BOSS_STAR_LABELS: Record<number, string> = {
  3: 'Jefe superado · Maestría sin escudos rotos',
  2: 'Núcleo estabilizado con apoyo',
  1: 'Núcleo estabilizado tras recarga de emergencia',
};
