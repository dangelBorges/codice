/**
 * Evaluador de expresiones aritméticas y lógicas, compartido por el
 * constructor de flujogramas y el de ecuaciones.
 *
 * Soporta: números, cadenas "...", variables, + - * / % ^ (potencia),
 * comparaciones > < >= <= == !=, operadores lógicos y/o/no (también
 * && || !), paréntesis. Devuelve number | string | boolean.
 * Nunca usa eval(): parser propio de descenso recursivo.
 */

export type ExprValue = number | string | boolean;
export type Vars = Record<string, ExprValue>;

export class ExprError extends Error {}

interface Tok { t: 'num' | 'str' | 'var' | 'op'; v: string }

function tokenize(src: string): Tok[] {
  const toks: Tok[] = [];
  let i = 0;
  const isOp = (c: string) => '+-*/%^(),<>='.includes(c) || c === '!';
  while (i < src.length) {
    const c = src[i];
    if (c === ' ' || c === '\t' || c === '\n') { i++; continue; }
    if (c >= '0' && c <= '9' || (c === '.' && src[i + 1] >= '0' && src[i + 1] <= '9')) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      const raw = src.slice(i, j);
      const n = parseFloat(raw);
      if (isNaN(n)) throw new ExprError(`Número no válido: ${raw}`);
      toks.push({ t: 'num', v: String(n) });
      i = j; continue;
    }
    if (c === '"' || c === "'") {
      const j = src.indexOf(c, i + 1);
      if (j === -1) throw new ExprError('Cadena sin cerrar');
      toks.push({ t: 'str', v: src.slice(i + 1, j) });
      i = j + 1; continue;
    }
    if (/[A-Za-z_áéíóúñüÁÉÍÓÚÑÜ]/.test(c)) {
      let j = i;
      while (j < src.length && /[\wáéíóúñüÁÉÍÓÚÑÜ]/.test(src[j])) j++;
      const word = src.slice(i, j);
      const lw = word.toLowerCase();
      if (lw === 'y' || lw === 'and') toks.push({ t: 'op', v: '&&' });
      else if (lw === 'o' || lw === 'or') toks.push({ t: 'op', v: '||' });
      else if (lw === 'no' || lw === 'not') toks.push({ t: 'op', v: '!' });
      else if (word === '==' ) toks.push({ t: 'op', v: '==' });
      else toks.push({ t: 'var', v: word });
      i = j; continue;
    }
    // operadores de dos caracteres
    const two = src.slice(i, i + 2);
    if (['>=', '<=', '==', '!=', '&&', '||', '**'].includes(two)) {
      toks.push({ t: 'op', v: two === '**' ? '^' : two });
      i += 2; continue;
    }
    if (isOp(c)) {
      // '=' solo → error amable (se usa ==)
      if (c === '=' && src[i + 1] !== '=') throw new ExprError('Para comparar usa == (doble igual)');
      toks.push({ t: 'op', v: c });
      i++; continue;
    }
    throw new ExprError(`Carácter no reconocido: ${c}`);
  }
  return toks;
}

export function evalExpr(src: string, vars: Vars): ExprValue {
  const toks = tokenize(src);
  let pos = 0;
  const peek = () => toks[pos];
  const eat = () => toks[pos++];

  function parseOr(): ExprValue {
    let left = parseAnd();
    while (peek()?.v === '||') { eat(); const r = parseAnd(); left = truthy(left) || truthy(r); }
    return left;
  }
  function parseAnd(): ExprValue {
    let left = parseCmp();
    while (peek()?.v === '&&') { eat(); const r = parseCmp(); left = truthy(left) && truthy(r); }
    return left;
  }
  function parseCmp(): ExprValue {
    let left = parseAdd();
    const p = peek();
    if (p && ['>', '<', '>=', '<=', '==', '!='].includes(p.v)) {
      eat();
      const right = parseAdd();
      switch (p.v) {
        case '>': return num(left) > num(right);
        case '<': return num(left) < num(right);
        case '>=': return num(left) >= num(right);
        case '<=': return num(left) <= num(right);
        case '==': return left === right;
        case '!=': return left !== right;
      }
    }
    return left;
  }
  function parseAdd(): ExprValue {
    let left = parseMul();
    while (peek() && (peek()!.v === '+' || peek()!.v === '-')) {
      const op = eat()!.v;
      const right = parseMul();
      if (op === '+' && (typeof left === 'string' || typeof right === 'string')) {
        left = str(left) + str(right);
      } else {
        left = op === '+' ? num(left) + num(right) : num(left) - num(right);
      }
    }
    return left;
  }
  function parseMul(): ExprValue {
    let left = parsePow();
    while (peek() && (peek()!.v === '*' || peek()!.v === '/' || peek()!.v === '%')) {
      const op = eat()!.v;
      const right = parsePow();
      if (op === '/' && num(right) === 0) throw new ExprError('División entre cero');
      left = op === '*' ? num(left) * num(right) : op === '/' ? num(left) / num(right) : num(left) % num(right);
    }
    return left;
  }
  function parsePow(): ExprValue {
    const base = parseUnary();
    if (peek()?.v === '^') {
      eat();
      const exp = parsePow(); // asociativa a la derecha
      return Math.pow(num(base), num(exp));
    }
    return base;
  }
  function parseUnary(): ExprValue {
    const p = peek();
    if (p?.v === '-') { eat(); return -num(parseUnary()); }
    if (p?.v === '+') { eat(); return parseUnary(); }
    if (p?.v === '!') { eat(); return !truthy(parseUnary()); }
    return parseAtom();
  }
  function parseAtom(): ExprValue {
    const p = eat();
    if (!p) throw new ExprError('Expresión incompleta');
    if (p.t === 'num') return parseFloat(p.v);
    if (p.t === 'str') return p.v;
    if (p.t === 'var') {
      const fn = p.v.toLowerCase();
      if ((fn === 'sqrt' || fn === 'raiz') && peek()?.v === '(') {
        eat();
        const v = parseOr();
        if (peek()?.v !== ')') throw new ExprError('Falta cerrar el paréntesis de la raíz');
        eat();
        if (num(v) < 0) throw new ExprError('La raíz de un número negativo no es real');
        return Math.sqrt(num(v));
      }
      if (p.v in vars) return vars[p.v];
      if (p.v === 'verdadero' || p.v === 'true') return true;
      if (p.v === 'falso' || p.v === 'false') return false;
      throw new ExprError(`La variable «${p.v}» no tiene valor todavía`);
    }
    if (p.v === '(') {
      const v = parseOr();
      if (peek()?.v !== ')') throw new ExprError('Falta cerrar un paréntesis');
      eat();
      return v;
    }
    throw new ExprError(`No se esperaba «${p.v}»`);
  }

  const result = parseOr();
  if (pos < toks.length) throw new ExprError(`Sobra algo al final: «${toks[pos].v}»`);
  return result;
}

function num(v: ExprValue): number {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  const n = parseFloat(v);
  if (isNaN(n)) throw new ExprError(`«${v}» no es un número`);
  return n;
}
function truthy(v: ExprValue): boolean {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  return v.length > 0;
}
function str(v: ExprValue): string {
  if (typeof v === 'boolean') return v ? 'verdadero' : 'falso';
  return String(v);
}

export function displayValue(v: ExprValue): string {
  if (typeof v === 'boolean') return v ? 'verdadero' : 'falso';
  if (typeof v === 'number' && !Number.isInteger(v)) return String(Math.round(v * 10000) / 10000);
  return String(v);
}

/** Lista los nombres de variables que usa una expresión. */
export function exprVars(src: string): string[] {
  return tokenize(src).filter((t) => t.t === 'var' && !['verdadero', 'falso', 'true', 'false'].includes(t.v)).map((t) => t.v);
}
