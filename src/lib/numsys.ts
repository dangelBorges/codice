/**
 * Conversiones entre sistemas de numeración (Joyanes 1.4.1) con el
 * método pedagógico de las divisiones sucesivas, paso a paso.
 */

export const BASES = [2, 8, 10, 16] as const;
export type Base = (typeof BASES)[number];

export const BASE_LABEL: Record<Base, string> = {
  2: 'Binario',
  8: 'Octal',
  10: 'Decimal',
  16: 'Hexadecimal',
};

const DIGITS = '0123456789ABCDEF';

export function digitLabel(base: Base): string {
  return DIGITS.slice(0, base).split('').join(' ');
}

/** Convierte una cadena en base `from` a entero. Lanza si es inválida. */
export function parseBase(raw: string, from: Base): number {
  const s = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!s) throw new Error('Escribe un número');
  for (const ch of s) {
    const d = DIGITS.indexOf(ch);
    if (d === -1 || d >= from) {
      throw new Error(`El dígito «${ch}» no existe en ${BASE_LABEL[from].toLowerCase()} (0-${DIGITS[from - 1]})`);
    }
  }
  return parseInt(s, from);
}

export function toBase(n: number, base: Base): string {
  return n.toString(base).toUpperCase();
}

export interface DivisionStep {
  dividend: number;
  divisor: number;
  quotient: number;
  remainder: string; // dígito (puede ser letra en hex)
}

/** Divisiones sucesivas: 156 → binario paso a paso. */
export function divisionSteps(n: number, base: Base): DivisionStep[] {
  if (n === 0) return [];
  const steps: DivisionStep[] = [];
  let q = n;
  while (q > 0) {
    const rem = q % base;
    steps.push({
      dividend: q,
      divisor: base,
      quotient: Math.floor(q / base),
      remainder: DIGITS[rem],
    });
    q = Math.floor(q / base);
  }
  return steps;
}

/** Agrupa bits de 4 en 4 (binario ↔ hexadecimal). */
export function group4(bits: string): string[] {
  const padded = bits.length % 4 === 0 ? bits : '0'.repeat(4 - (bits.length % 4)) + bits;
  const out: string[] = [];
  for (let i = 0; i < padded.length; i += 4) out.push(padded.slice(i, i + 4));
  return out;
}

/** Descompone un número en potencias de la base: 156 = 1·10² + 5·10¹ + 6·10⁰. */
export function positionalParts(s: string, base: Base): { digit: string; power: number; value: number }[] {
  return s
    .toUpperCase()
    .split('')
    .map((ch, i) => {
      const power = s.length - 1 - i;
      return { digit: ch, power, value: DIGITS.indexOf(ch) * Math.pow(base, power) };
    });
}

const ASCII_PRINTABLE = (n: number): string =>
  n >= 32 && n <= 126 ? String.fromCharCode(n) : n === 0 ? '(nulo)' : n < 32 ? '(control)' : '(extendido)';

export function byteInfo(bits: string): { decimal: number; hex: string; ascii: string } {
  const n = parseInt(bits, 2);
  return { decimal: n, hex: n.toString(16).toUpperCase().padStart(2, '0'), ascii: ASCII_PRINTABLE(n) };
}
