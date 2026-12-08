import { useMemo, useState } from 'react';
import { playSound } from '@/lib/sound';
import {
  BASES, BASE_LABEL, byteInfo, digitLabel, divisionSteps, group4,
  parseBase, positionalParts, toBase, type Base,
} from '@/lib/numsys';

/**
 * Conversor de sistemas numéricos + laboratorio de bits.
 * Enseña el método de las divisiones sucesivas (Joyanes 1.4.1) paso a paso.
 */
export function Conversor() {
  const [base, setBase] = useState<Base>(10);
  const [raw, setRaw] = useState('156');

  const parsed = useMemo<{ n?: number; error?: string }>(() => {
    try {
      const n = parseBase(raw, base);
      if (n < 0 || !Number.isSafeInteger(n)) return { error: 'Demasiado grande' };
      return { n };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'Número no válido' };
    }
  }, [raw, base]);

  const n = parsed.n ?? null;

  return (
    <div className="conv">
      <div className="conv-panel hud-panel corners">
        <i className="cn" aria-hidden="true" />
        <div className="panel-head">
          <span className="led" aria-hidden="true" />
          <span className="kicker" style={{ fontSize: 10 }}>CONVERSOR DE SISTEMAS NUMÉRICOS</span>
        </div>
        <div className="px-5 py-4">
          <div className="conv-input-row">
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Base del número">
              {BASES.map((b) => (
                <button
                  key={b}
                  role="radio"
                  aria-checked={base === b}
                  onClick={() => { setBase(b); playSound('blip'); }}
                  className={`conv-base${base === b ? ' active' : ''}`}
                >
                  {BASE_LABEL[b]}
                  <small>{digitLabel(b)}</small>
                </button>
              ))}
            </div>
            <input
              value={raw}
              onChange={(e) => setRaw(e.target.value.toUpperCase())}
              placeholder={base === 16 ? 'Ej.: 2AF' : base === 2 ? 'Ej.: 10011100' : 'Ej.: 156'}
              spellCheck={false}
              autoComplete="off"
              aria-label="Número a convertir"
              className="conv-input"
            />
          </div>

          {'error' in parsed ? (
            <p className="conv-error">{parsed.error}</p>
          ) : (
            <div className="conv-results">
              {BASES.filter((b) => b !== base).map((b) => (
                <div key={b} className="conv-result">
                  <p className="conv-result-label">{BASE_LABEL[b]} (base {b})</p>
                  <p className="conv-result-value">{toBase(n!, b)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {n !== null && base === 10 && <DivisionesPanel n={n} />}
      {n !== null && base !== 10 && <DescomposicionPanel s={raw.trim()} base={base} />}
      {n !== null && <BitsPanel n={n} />}
      <BitLab />
    </div>
  );
}

/** Divisiones sucesivas: 156 → binario/octal/hex, paso a paso. */
function DivisionesPanel({ n }: { n: number }) {
  const [base, setBase] = useState<2 | 8 | 16>(2);
  const steps = divisionSteps(n, base);
  const result = n === 0 ? '0' : steps.map((s) => s.remainder).reverse().join('');

  return (
    <div className="hud-panel corners mt-4">
      <i className="cn" aria-hidden="true" />
      <div className="panel-head">
        <span className="led" aria-hidden="true" />
        <span className="kicker" style={{ fontSize: 10 }}>CÓMO SE CONVIERTE · DIVISIONES SUCESIVAS</span>
      </div>
      <div className="px-5 py-4">
        <p className="text-[13px] text-muted-foreground leading-relaxed">
          Para pasar de decimal a otra base divide entre la base una y otra vez y anota los
          <strong className="text-foreground"> restos</strong>. El resultado se lee <strong className="text-foreground">de abajo arriba</strong>:
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {([2, 8, 16] as const).map((b) => (
            <button key={b} onClick={() => setBase(b)} className={`conv-base sm${base === b ? ' active' : ''}`}>
              a {BASE_LABEL[b].toLowerCase()}
            </button>
          ))}
        </div>
        {n === 0 ? (
          <p className="conv-steps-result mt-4">El 0 es 0 en cualquier base.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="conv-table">
              <thead>
                <tr>
                  <th>Dividendo</th><th>÷ base</th><th>Cociente</th>
                  <th className="!text-[var(--ambar)]">Resto</th>
                </tr>
              </thead>
              <tbody>
                {steps.map((s, i) => (
                  <tr key={i} className={i === steps.length - 1 ? 'last' : ''}>
                    <td className="tabular-nums">{s.dividend}</td>
                    <td className="tabular-nums">÷ {s.divisor}</td>
                    <td className="tabular-nums">{s.quotient}</td>
                    <td className="resto tabular-nums">{s.remainder}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="conv-steps-result">
              Restos de abajo arriba: <strong>{result}</strong> → {n} = <strong>{result}</strong><sub>{base}</sub>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/** Descomposición posicional: 2AF₁₆ = 2·16² + A·16¹ + F·16⁰ = 687. */
function DescomposicionPanel({ s, base }: { s: string; base: Base }) {
  const parts = positionalParts(s, base);
  const total = parts.reduce((acc, p) => acc + p.value, 0);
  return (
    <div className="hud-panel corners mt-4">
      <i className="cn" aria-hidden="true" />
      <div className="panel-head">
        <span className="led" aria-hidden="true" />
        <span className="kicker" style={{ fontSize: 10 }}>CÓMO SE CONVIERTE · VALOR POSICIONAL</span>
      </div>
      <div className="px-5 py-4">
        <p className="text-[13px] text-muted-foreground leading-relaxed">
          Cada dígito vale según su posición: se multiplica por la base elevada a su posición
          (de derecha a izquierda: 0, 1, 2…) y todo se suma.
        </p>
        <div className="conv-posparts mt-4">
          {parts.map((p, i) => (
            <div key={i} className="conv-pospart">
              <span className="d">{p.digit}</span>
              <span className="op">×</span>
              <span className="b">{base}<sup>{p.power}</sup></span>
              <span className="op">=</span>
              <span className="v tabular-nums">{p.value}</span>
            </div>
          ))}
        </div>
        <p className="conv-steps-result">
          Suma: {parts.map((p) => p.value).join(' + ')} = <strong>{total}</strong> en decimal
        </p>
      </div>
    </div>
  );
}

/** Binario ↔ hex: agrupa de 4 en 4. */
function BitsPanel({ n }: { n: number }) {
  const bits = toBase(n, 2);
  const groups = group4(bits);
  return (
    <div className="hud-panel corners mt-4">
      <i className="cn" aria-hidden="true" />
      <div className="panel-head">
        <span className="led" aria-hidden="true" />
        <span className="kicker" style={{ fontSize: 10 }}>TRUCO BINARIO ↔ HEXADECIMAL</span>
      </div>
      <div className="px-5 py-4">
        <p className="text-[13px] text-muted-foreground leading-relaxed">
          Cada dígito hexadecimal equivale exactamente a <strong className="text-foreground">4 bits</strong>.
          Agrupa el binario de 4 en 4 (desde la derecha) y convierte cada grupo:
        </p>
        <div className="conv-groups mt-3">
          {groups.map((g, i) => (
            <div key={i} className="conv-group">
              <span className="bits">{g}</span>
              <span className="arrow" aria-hidden="true">↓</span>
              <span className="hex">{parseInt(g, 2).toString(16).toUpperCase()}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Laboratorio de bits: 8 interruptores = 1 byte. */
function BitLab() {
  const [bits, setBits] = useState('01000001');
  const info = byteInfo(bits);

  const toggle = (i: number) => {
    setBits((b) => b.slice(0, i) + (b[i] === '1' ? '0' : '1') + b.slice(i + 1));
    playSound('blip');
  };

  return (
    <div className="hud-panel corners mt-4">
      <i className="cn" aria-hidden="true" />
      <div className="panel-head">
        <span className="led" aria-hidden="true" />
        <span className="kicker" style={{ fontSize: 10 }}>LABORATORIO DE BITS · CONSTRUYE UN BYTE</span>
      </div>
      <div className="px-5 py-4">
        <p className="text-[13px] text-muted-foreground leading-relaxed">
          Un <strong className="text-foreground">byte</strong> son 8 bits. Cada interruptor vale el doble
          que el de su derecha: 128, 64, 32… Enciende los que necesites y mira qué construyes:
        </p>
        <div className="bitlab mt-4" role="group" aria-label="Interruptores de bits">
          {bits.split('').map((b, i) => (
            <button
              key={i}
              onClick={() => toggle(i)}
              className={`bitlab-bit${b === '1' ? ' on' : ''}`}
              aria-pressed={b === '1'}
              aria-label={`Bit ${7 - i} (vale ${2 ** (7 - i)}): ${b}`}
            >
              <span className="w tabular-nums">{2 ** (7 - i)}</span>
              <span className="l">{b}</span>
            </button>
          ))}
        </div>
        <div className="bitlab-read mt-4">
          <div><span>Decimal</span><strong className="tabular-nums">{info.decimal}</strong></div>
          <div><span>Hexadecimal</span><strong className="tabular-nums">{info.hex}</strong></div>
          <div><span>Carácter ASCII</span><strong>{info.ascii}</strong></div>
        </div>
        <p className="mt-3 font-code text-[10px] tracking-[0.15em] text-muted-foreground uppercase">
          Pista: el 65 es la letra A. ¿Puedes escribir tu inicial?
        </p>
      </div>
    </div>
  );
}
