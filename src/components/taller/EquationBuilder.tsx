import { useState } from 'react';
import { Equal, Eraser, Trash2, Undo2 } from 'lucide-react';
import { evalExpr, displayValue, ExprError } from '@/lib/expr';
import { playSound } from '@/lib/sound';

/**
 * Constructor de ecuaciones: se arma la expresión con fichas visuales
 * (números, operadores, fracciones, raíces, potencias) y se evalúa con
 * un clic. Todo es arrastrable mentalmente: tocar para añadir, ✕ para quitar.
 */

type Chip =
  | { kind: 'atom'; text: string }
  | { kind: 'frac'; num: string; den: string }
  | { kind: 'sqrt'; of: string }
  | { kind: 'pow'; base: string; exp: string };

const OP_DISPLAY: Record<string, string> = { '+': '+', '-': '−', '*': '×', '/': '÷', '=': '=', '(': '(', ')': ')' };

const PALETTE: { label: string; chip: Chip; hint?: string }[] = [
  ...'0123456789'.split('').map((d) => ({ label: d, chip: { kind: 'atom', text: d } as Chip })),
  { label: 'x', chip: { kind: 'atom', text: 'x' } },
  { label: 'y', chip: { kind: 'atom', text: 'y' } },
  { label: 'z', chip: { kind: 'atom', text: 'z' } },
  { label: '+', chip: { kind: 'atom', text: '+' } },
  { label: '−', chip: { kind: 'atom', text: '-' } },
  { label: '×', chip: { kind: 'atom', text: '*' } },
  { label: '÷', chip: { kind: 'atom', text: '/' } },
  { label: '=', chip: { kind: 'atom', text: '=' } },
  { label: '(', chip: { kind: 'atom', text: '(' } },
  { label: ')', chip: { kind: 'atom', text: ')' } },
];

const SPECIALS: { label: string; chip: Chip; hint: string }[] = [
  { label: 'a/b', chip: { kind: 'frac', num: '1', den: '2' }, hint: 'Fracción: numerador sobre denominador' },
  { label: '√', chip: { kind: 'sqrt', of: '16' }, hint: 'Raíz cuadrada' },
  { label: 'xʸ', chip: { kind: 'pow', base: '2', exp: '3' }, hint: 'Potencia: base elevada a exponente' },
];

function chipToExpr(c: Chip): string {
  switch (c.kind) {
    case 'atom': return c.text;
    case 'frac': return `((${c.num.trim() || '0'})/(${c.den.trim() || '1'}))`;
    case 'sqrt': return `sqrt(${c.of.trim() || '0'})`;
    case 'pow': return `((${c.base.trim() || '0'})^(${c.exp.trim() || '0'}))`;
  }
}

const EJEMPLOS: { nombre: string; chips: Chip[] }[] = [
  {
    nombre: 'Orden de operaciones',
    chips: [
      { kind: 'atom', text: '3' }, { kind: 'atom', text: '+' }, { kind: 'atom', text: '2' },
      { kind: 'atom', text: '*' }, { kind: 'atom', text: '5' },
    ],
  },
  {
    nombre: 'Media de 3 notas',
    chips: [
      { kind: 'frac', num: '(8+7+9)', den: '3' },
    ],
  },
  {
    nombre: 'Hipotenusa (3-4-5)',
    chips: [
      { kind: 'sqrt', of: '(3^2)+(4^2)' },
    ],
  },
];

export function EquationBuilder() {
  const [chips, setChips] = useState<Chip[]>(EJEMPLOS[0].chips.map((c) => ({ ...c })));
  const [result, setResult] = useState<string | null>(null);
  const [check, setCheck] = useState<{ left: string; right: string; eq: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const addChip = (c: Chip) => {
    setChips((prev) => [...prev, { ...c }]);
    setResult(null); setCheck(null); setError(null);
    playSound('blip');
  };

  const removeChip = (i: number) => {
    setChips((prev) => prev.filter((_, j) => j !== i));
    setResult(null); setCheck(null); setError(null);
    playSound('click');
  };

  const updateChip = (i: number, c: Chip) => {
    setChips((prev) => prev.map((p, j) => (j === i ? c : p)));
    setResult(null); setCheck(null); setError(null);
  };

  const calcular = () => {
    try {
      const expr = chips.map(chipToExpr).join(' ');
      const eqPos = chips.findIndex((c) => c.kind === 'atom' && c.text === '=');
      if (eqPos !== -1) {
        const left = chips.slice(0, eqPos).map(chipToExpr).join(' ');
        const right = chips.slice(eqPos + 1).map(chipToExpr).join(' ');
        if (!left.trim() || !right.trim()) throw new ExprError('El signo = necesita algo a ambos lados');
        const lv = evalExpr(left, {});
        const rv = evalExpr(right, {});
        setCheck({ left: displayValue(lv), right: displayValue(rv), eq: lv === rv });
        setResult(null);
      } else {
        const v = evalExpr(expr, {});
        setResult(displayValue(v));
        setCheck(null);
      }
      setError(null);
      playSound('success');
    } catch (e) {
      const msg = e instanceof ExprError ? e.message : 'No se pudo calcular';
      setError(
        msg.includes('no tiene valor')
          ? 'Las letras no tienen valor numérico aquí: sustitúyelas por números para calcular.'
          : msg
      );
      setResult(null); setCheck(null);
    }
  };

  return (
    <div className="eqb">
      <div className="hud-panel corners">
        <i className="cn" aria-hidden="true" />
        <div className="panel-head">
          <span className="led" aria-hidden="true" />
          <span className="kicker" style={{ fontSize: 10 }}>CONSTRUCTOR DE ECUACIONES</span>
        </div>
        <div className="px-5 py-4">
          <p className="text-[13px] text-muted-foreground leading-relaxed">
            Toca las fichas para añadirlas a tu expresión. Fracciones, raíces y potencias
            traen sus propias casillas editables. El botón <Equal className="inline h-3.5 w-3.5" aria-hidden="true" /> comprueba
            igualdades completas.
          </p>

          {/* paleta */}
          <div className="eqb-palette mt-3" aria-label="Fichas básicas">
            {PALETTE.map((p, i) => (
              <button key={i} onClick={() => addChip(p.chip)} className="eqb-chip-btn">
                {p.label}
              </button>
            ))}
            {SPECIALS.map((s, i) => (
              <button key={`s${i}`} onClick={() => addChip(s.chip)} className="eqb-chip-btn special" title={s.hint}>
                {s.label}
              </button>
            ))}
            <button
              onClick={() => setChips((p) => p.slice(0, -1))}
              disabled={chips.length === 0}
              className="eqb-chip-btn util"
              title="Quitar la última ficha"
              aria-label="Quitar la última ficha"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              onClick={() => { setChips([]); setResult(null); setCheck(null); setError(null); }}
              disabled={chips.length === 0}
              className="eqb-chip-btn util"
              title="Vaciar todo"
              aria-label="Vaciar la expresión"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* lienzo */}
          <div className="eqb-canvas mt-4" aria-label="Expresión construida">
            {chips.length === 0 ? (
              <span className="eqb-empty">Toca las fichas de arriba para construir…</span>
            ) : (
              chips.map((c, i) => (
                <span key={i} className="eqb-chip-wrap">
                  <ChipView chip={c} onChange={(nc) => updateChip(i, nc)} />
                  <button className="eqb-chip-del" onClick={() => removeChip(i)} aria-label={`Quitar ficha ${i + 1}`}>×</button>
                </span>
              ))
            )}
          </div>

          {/* acciones + resultado */}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button onClick={calcular} disabled={chips.length === 0} className="btn-hud btn--primary">
              <Equal className="h-3.5 w-3.5" aria-hidden="true" /> Calcular
            </button>
            <button
              onClick={() => setChips(EJEMPLOS[0].chips.map((c) => ({ ...c })))}
              className="btn-hud btn--ghost"
            >
              <Eraser className="h-3.5 w-3.5" aria-hidden="true" /> Ejemplo base
            </button>
            {EJEMPLOS.slice(1).map((e) => (
              <button key={e.nombre} onClick={() => setChips(e.chips.map((c) => ({ ...c })))} className="btn-hud btn--ghost">
                {e.nombre}
              </button>
            ))}
          </div>

          {error && <p className="flow-error mt-3">{error}</p>}
          {result !== null && (
            <div className="eqb-result mt-3">
              <span className="op">=</span>
              <strong className="tabular-nums">{result}</strong>
            </div>
          )}
          {check && (
            <div className={`eqb-result mt-3 ${check.eq ? 'ok' : 'ko'}`}>
              <strong>{check.left}</strong>
              <span className="op">{check.eq ? '=' : '≠'}</span>
              <strong>{check.right}</strong>
              <span className={`ml-3 font-code text-[10px] uppercase tracking-[0.2em] ${check.eq ? 'text-[var(--cian)]' : 'text-[var(--rojo)]'}`}>
                {check.eq ? '✓ La igualdad se cumple' : '✗ La igualdad NO se cumple'}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ChipView({ chip, onChange }: { chip: Chip; onChange: (c: Chip) => void }) {
  if (chip.kind === 'atom') {
    return <span className={`eqb-chip${/[=+\-*/()]/.test(chip.text) ? ' op' : ''}`}>{OP_DISPLAY[chip.text] ?? chip.text}</span>;
  }
  if (chip.kind === 'frac') {
    return (
      <span className="eqb-frac">
        <input value={chip.num} onChange={(e) => onChange({ ...chip, num: e.target.value })} aria-label="Numerador" spellCheck={false} />
        <span className="bar" aria-hidden="true" />
        <input value={chip.den} onChange={(e) => onChange({ ...chip, den: e.target.value })} aria-label="Denominador" spellCheck={false} />
      </span>
    );
  }
  if (chip.kind === 'sqrt') {
    return (
      <span className="eqb-sqrt">
        <svg viewBox="0 0 14 20" className="eqb-radical" aria-hidden="true">
          <path d="M1 12 L5 18 L13 2" fill="none" stroke="var(--cian)" strokeWidth="1.6" />
        </svg>
        <input value={chip.of} onChange={(e) => onChange({ ...chip, of: e.target.value })} aria-label="Contenido de la raíz" spellCheck={false} />
      </span>
    );
  }
  return (
    <span className="eqb-pow">
      <input value={chip.base} onChange={(e) => onChange({ ...chip, base: e.target.value })} aria-label="Base" spellCheck={false} />
      <sup>
        <input value={chip.exp} onChange={(e) => onChange({ ...chip, exp: e.target.value })} aria-label="Exponente" spellCheck={false} />
      </sup>
    </span>
  );
}
