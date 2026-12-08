import { useState } from 'react';

/**
 * Guías visuales del Taller: infografías vectoriales (SVG + CSS) de los
 * conceptos base del capítulo 1 de Joyanes. Nada de imágenes pesadas.
 */
export function Guias() {
  const [g, setG] = useState<'computadora' | 'memoria' | 'numeros' | 'simbolos'>('computadora');
  const guias = [
    { id: 'computadora' as const, label: '¿Qué es una computadora?' },
    { id: 'memoria' as const, label: 'Unidades de memoria' },
    { id: 'numeros' as const, label: 'Sistemas numéricos' },
    { id: 'simbolos' as const, label: 'Símbolos del flujograma' },
  ];

  return (
    <div className="guias">
      <nav className="taller-tabs mb-4" aria-label="Guías disponibles">
        {guias.map((x) => (
          <button key={x.id} onClick={() => setG(x.id)} className={`taller-tab${g === x.id ? ' active' : ''}`}>
            <span>{x.label}</span>
          </button>
        ))}
      </nav>
      {g === 'computadora' && <GuiaComputadora />}
      {g === 'memoria' && <GuiaMemoria />}
      {g === 'numeros' && <GuiaNumeros />}
      {g === 'simbolos' && <GuiaSimbolos />}
    </div>
  );
}

/* ---------- 1 · entrada → proceso → salida ---------- */
function GuiaComputadora() {
  return (
    <div className="hud-panel corners">
      <i className="cn" aria-hidden="true" />
      <div className="panel-head">
        <span className="led" aria-hidden="true" />
        <span className="kicker" style={{ fontSize: 10 }}>GUÍA · LA MÁQUINA QUE PROCESA INFORMACIÓN</span>
      </div>
      <div className="px-5 py-4">
        <svg viewBox="0 0 720 240" className="guia-svg" role="img" aria-label="Diagrama: datos de entrada entran en la computadora, un programa los procesa y salen resultados">
          <defs>
            <marker id="g-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0 1 L9 5 L0 9 z" fill="var(--cian)" />
            </marker>
          </defs>
          <rect x="230" y="30" width="260" height="180" rx="10" fill="rgba(0,217,245,0.06)" stroke="var(--linea)" strokeWidth="1.5" />
          <text x="360" y="55" textAnchor="middle" fill="var(--blanco)" fontSize="15" fontFamily="Orbitron" fontWeight="700">COMPUTADORA</text>
          <rect x="300" y="80" width="120" height="46" rx="6" fill="rgba(242,184,75,0.12)" stroke="var(--ambar)" strokeWidth="1.5" />
          <text x="360" y="108" textAnchor="middle" fill="var(--ambar)" fontSize="12" fontFamily="Orbitron">PROGRAMA</text>
          <text x="360" y="150" textAnchor="middle" fill="var(--muted)" fontSize="11">lista de instrucciones</text>
          <text x="360" y="168" textAnchor="middle" fill="var(--muted)" fontSize="11">que sigue al pie de la letra</text>

          <rect x="30" y="85" width="130" height="70" rx="8" fill="rgba(85,214,154,0.08)" stroke="var(--verde)" strokeWidth="1.5" />
          <text x="95" y="112" textAnchor="middle" fill="var(--verde)" fontSize="12" fontFamily="Orbitron" fontWeight="700">ENTRADA</text>
          <text x="95" y="132" textAnchor="middle" fill="var(--muted)" fontSize="10">teclado · ratón · micrófono</text>
          <text x="95" y="146" textAnchor="middle" fill="var(--muted)" fontSize="10">cámara · escáner</text>

          <rect x="560" y="85" width="130" height="70" rx="8" fill="rgba(0,217,245,0.08)" stroke="var(--cian)" strokeWidth="1.5" />
          <text x="625" y="112" textAnchor="middle" fill="var(--cian)" fontSize="12" fontFamily="Orbitron" fontWeight="700">SALIDA</text>
          <text x="625" y="132" textAnchor="middle" fill="var(--muted)" fontSize="10">pantalla · impresora</text>
          <text x="625" y="146" textAnchor="middle" fill="var(--muted)" fontSize="10">altavoces</text>

          <line x1="165" y1="120" x2="225" y2="120" stroke="var(--cian)" strokeWidth="2" markerEnd="url(#g-arrow)" />
          <line x1="495" y1="120" x2="555" y2="120" stroke="var(--cian)" strokeWidth="2" markerEnd="url(#g-arrow)" />
          <text x="195" y="105" textAnchor="middle" fill="var(--muted)" fontSize="10">datos</text>
          <text x="525" y="105" textAnchor="middle" fill="var(--muted)" fontSize="10">resultados</text>
        </svg>

        <div className="guia-grid mt-4">
          <div className="guia-card hw">
            <p className="kicker">HARDWARE</p>
            <p>Todo lo que puedes tocar: la carcasa, la pantalla, el teclado, los discos, la memoria. Es el cuerpo de la máquina.</p>
          </div>
          <div className="guia-card sw">
            <p className="kicker">SOFTWARE</p>
            <p>Los programas: instrucciones que dicen al hardware qué hacer. Sin software, la computadora es una caja inútil. Es su cerebro.</p>
          </div>
        </div>
        <p className="guia-note">
          Idea clave (Joyanes 1.1): la computadora no piensa — <strong>sigue instrucciones</strong> muy deprisa.
          Escribir esas instrucciones es programar.
        </p>
      </div>
    </div>
  );
}

/* ---------- 2 · unidades de memoria ---------- */
function GuiaMemoria() {
  const unidades = [
    { u: 'bit', desc: 'la unidad mínima: un 0 o un 1', ej: 'una luz encendida o apagada' },
    { u: 'byte', desc: '8 bits', ej: 'una letra del abecedario' },
    { u: 'KB', desc: '1.024 bytes', ej: 'un párrafo de texto' },
    { u: 'MB', desc: '1.024 KB', ej: 'una foto del móvil ≈ 2-4 MB' },
    { u: 'GB', desc: '1.024 MB', ej: 'una película ≈ 1-2 GB' },
    { u: 'TB', desc: '1.024 GB', ej: 'un disco duro entero' },
  ];
  return (
    <div className="hud-panel corners">
      <i className="cn" aria-hidden="true" />
      <div className="panel-head">
        <span className="led" aria-hidden="true" />
        <span className="kicker" style={{ fontSize: 10 }}>GUÍA · ¿CUÁNTO CABE EN LA MEMORIA?</span>
      </div>
      <div className="px-5 py-4">
        <div className="guia-ladder">
          {unidades.map((x, i) => (
            <div key={x.u} className="guia-rung" style={{ width: `${28 + i * 13}%` }}>
              <strong>{x.u}</strong>
              <span className="d">{x.desc}</span>
              <span className="e">{x.ej}</span>
              {i > 0 && <span className="x1024">× 1.024</span>}
            </div>
          ))}
        </div>
        <p className="guia-note">
          Idea clave (Joyanes 1.2.3): cada salto multiplica por <strong>1.024</strong> (2¹⁰), no por 1.000.
          «Mi pen drive es de 16 GB» significa 16 × 1.024 × 1.024 × 1.024 letras de texto.
        </p>
      </div>
    </div>
  );
}

/* ---------- 3 · sistemas numéricos ---------- */
function GuiaNumeros() {
  const rows = Array.from({ length: 16 }, (_, n) => ({
    dec: String(n),
    bin: n.toString(2).padStart(4, '0'),
    hex: n.toString(16).toUpperCase(),
    oct: n.toString(8),
  }));
  return (
    <div className="hud-panel corners">
      <i className="cn" aria-hidden="true" />
      <div className="panel-head">
        <span className="led" aria-hidden="true" />
        <span className="kicker" style={{ fontSize: 10 }}>GUÍA · LAS CUATRO BASES QUE USA LA MÁQUINA</span>
      </div>
      <div className="px-5 py-4">
        <p className="text-[13px] text-muted-foreground leading-relaxed">
          Los humanos contamos en <strong className="text-foreground">decimal</strong> (10 dígitos: tenemos 10 dedos).
          La máquina solo entiende <strong className="text-foreground">binario</strong> (2 dígitos: hay corriente o no la hay).
          Octal y hexadecimal son atajos para escribir binario sin marearse:
        </p>
        <div className="guia-numtable mt-3">
          <div className="row head">
            <span>Decimal</span><span>Binario</span><span>Octal</span><span>Hex</span>
          </div>
          {rows.map((r) => (
            <div key={r.dec} className={`row${r.dec === '10' || r.dec === '15' ? ' hl' : ''}`}>
              <span className="tabular-nums">{r.dec}</span>
              <span className="tabular-nums">{r.bin}</span>
              <span className="tabular-nums">{r.oct}</span>
              <span className="tabular-nums">{r.hex}</span>
            </div>
          ))}
        </div>
        <div className="guia-grid mt-4">
          <div className="guia-card hw">
            <p className="kicker">TRUCO HEX ↔ BIN</p>
            <p>Cada dígito hexadecimal son exactamente 4 bits. <strong>F₁₆ = 1111₂</strong>. Por eso los programadores adoran el hexadecimal.</p>
          </div>
          <div className="guia-card sw">
            <p className="kicker">¿POR QUÉ BINARIO?</p>
            <p>Dentro del chip hay millones de interruptores microscópicos. Encendido = 1, apagado = 0. Con eso basta para representarlo TODO.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- 4 · símbolos del flujograma ---------- */
function GuiaSimbolos() {
  return (
    <div className="hud-panel corners">
      <i className="cn" aria-hidden="true" />
      <div className="panel-head">
        <span className="led" aria-hidden="true" />
        <span className="kicker" style={{ fontSize: 10 }}>GUÍA · EL ALFABETO DE LOS FLUJOGRAMAS</span>
      </div>
      <div className="px-5 py-4">
        <p className="text-[13px] text-muted-foreground leading-relaxed">
          Un algoritmo es una receta: pasos claros, en orden, que siempre acaban.
          El flujograma la dibuja con figuras. Cada forma tiene un significado:
        </p>
        <div className="guia-symbols mt-4">
          <SymbolCard shape="oval" name="INICIO / FIN" desc="Óvalo. Por dónde arranca y dónde acaba. Todo flujograma tiene exactamente un inicio." />
          <SymbolCard shape="para" name="ENTRADA / SALIDA" desc="Paralelogramo. Datos que entran (leer) o resultados que salen (escribir)." />
          <SymbolCard shape="rect" name="PROCESO" desc="Rectángulo. Cálculos y cambios: total = total + 1." />
          <SymbolCard shape="diam" name="DECISIÓN" desc="Rombo. Una pregunta de sí/no: x > 10. De ella salen dos flechas." />
          <SymbolCard shape="arrow" name="FLECHA" desc="La dirección del flujo: qué bloque va después de qué bloque." />
        </div>
        <p className="guia-note">
          Pruébalo en la pestaña <strong>Flujogramas</strong>: arma uno y deja que el simulador lo ejecute paso a paso.
        </p>
      </div>
    </div>
  );
}

function SymbolCard({ shape, name, desc }: { shape: 'oval' | 'para' | 'rect' | 'diam' | 'arrow'; name: string; desc: string }) {
  return (
    <div className="guia-symbol">
      <svg viewBox="0 0 90 56" aria-hidden="true">
        {shape === 'oval' && <ellipse cx="45" cy="28" rx="40" ry="20" fill="none" stroke="var(--cian)" strokeWidth="2" />}
        {shape === 'para' && <polygon points="18,44 72,44 82,12 28,12" fill="none" stroke="var(--cian)" strokeWidth="2" />}
        {shape === 'rect' && <rect x="15" y="12" width="60" height="32" fill="none" stroke="var(--cian)" strokeWidth="2" />}
        {shape === 'diam' && <polygon points="45,4 84,28 45,52 6,28" fill="none" stroke="var(--cian)" strokeWidth="2" />}
        {shape === 'arrow' && (
          <>
            <line x1="10" y1="28" x2="66" y2="28" stroke="var(--cian)" strokeWidth="2" />
            <polygon points="66,20 82,28 66,36" fill="var(--cian)" />
          </>
        )}
      </svg>
      <p className="n">{name}</p>
      <p className="d">{desc}</p>
    </div>
  );
}
