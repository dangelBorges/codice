import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play, StepForward, Square, Trash2, FilePlus2, FolderOpen, MousePointer2, Wand2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  executeFlow, entradaVarName, flowId, validateFlow, FLOW_EJEMPLOS,
  type FlowChart, type FlowNode, type FlowNodeType, type FlowEvent,
} from '@/lib/flowEngine';
import { displayValue, type ExprValue } from '@/lib/expr';
import { playSound } from '@/lib/sound';

const LS_KEY = 'codice-taller-flow';

const NODE_STYLE: Record<FlowNodeType, { w: number; h: number; label: string; hint: string }> = {
  inicio: { w: 120, h: 44, label: 'INICIO', hint: 'Óvalo: marca dónde arranca el algoritmo.' },
  fin: { w: 120, h: 44, label: 'FIN', hint: 'Óvalo: marca dónde termina.' },
  entrada: { w: 150, h: 52, label: 'Entrada', hint: 'Paralelogramo: pide un dato. Ej.: leer x' },
  salida: { w: 150, h: 52, label: 'Salida', hint: 'Paralelogramo: muestra un resultado. Ej.: escribir "Hola", x' },
  proceso: { w: 150, h: 52, label: 'Proceso', hint: 'Rectángulo: cálculos y asignaciones. Ej.: total = total + 1' },
  decision: { w: 120, h: 96, label: 'Decisión', hint: 'Rombo: pregunta de sí/no. Ej.: x > 10. Necesita una flecha SÍ y una NO.' },
};

interface RunState {
  status: 'idle' | 'running' | 'paused' | 'done';
  current: string | null;
  prev: string | null;
  decision: { nodeId: string; result: boolean } | null;
  vars: Record<string, ExprValue>;
  output: string[];
  error: { nodeId: string | null; message: string } | null;
}

const IDLE_RUN: RunState = {
  status: 'idle', current: null, prev: null, decision: null, vars: {}, output: [], error: null,
};

function loadSaved(): FlowChart {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const c = JSON.parse(raw) as FlowChart;
      if (Array.isArray(c.nodes) && Array.isArray(c.edges)) return c;
    }
  } catch { /* corrupto → ejemplo */ }
  return structuredClone(FLOW_EJEMPLOS[0].chart);
}

function matchEjemplo(chart: FlowChart) {
  return FLOW_EJEMPLOS.find(
    (e) =>
      e.chart.nodes.length === chart.nodes.length &&
      e.chart.nodes.every((en) => chart.nodes.some((n) => n.type === en.type && n.text === en.text))
  );
}

export function FlowBuilder() {
  const [chart, setChart] = useState<FlowChart>(() => loadSaved());
  const [selected, setSelected] = useState<string | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<string | null>(null);
  const [connecting, setConnecting] = useState<{ from: string; label?: 'si' | 'no' } | null>(null);
  const [inputs, setInputs] = useState(() => matchEjemplo(chart)?.inputs.join('\n') ?? '');
  const [run, setRun] = useState<RunState>(IDLE_RUN);
  const genRef = useRef<Generator<FlowEvent> | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: string; dx: number; dy: number } | null>(null);

  /* ---------- persistencia ---------- */
  useEffect(() => {
    const t = setTimeout(() => {
      try { localStorage.setItem(LS_KEY, JSON.stringify(chart)); } catch { /* sin espacio */ }
    }, 400);
    return () => clearTimeout(t);
  }, [chart]);

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  /* ---------- edición ---------- */
  const addNode = (type: FlowNodeType) => {
    const st = NODE_STYLE[type];
    const n: FlowNode = {
      id: flowId('n'),
      type,
      x: 40 + (chart.nodes.length % 4) * 130,
      y: 30 + (chart.nodes.length % 5) * 80,
      text: type === 'inicio' || type === 'fin' ? '' : '',
    };
    void st;
    setChart((c) => ({ ...c, nodes: [...c.nodes, n] }));
    setSelected(n.id);
    setSelectedEdge(null);
    playSound('blip');
  };

  const deleteNode = (id: string) => {
    setChart((c) => ({
      nodes: c.nodes.filter((n) => n.id !== id),
      edges: c.edges.filter((e) => e.from !== id && e.to !== id),
    }));
    setSelected(null);
    playSound('click');
  };

  const deleteEdge = (id: string) => {
    setChart((c) => ({ ...c, edges: c.edges.filter((e) => e.id !== id) }));
    setSelectedEdge(null);
    playSound('click');
  };

  const updateText = (id: string, text: string) => {
    setChart((c) => ({ ...c, nodes: c.nodes.map((n) => (n.id === id ? { ...n, text } : n)) }));
  };

  const startConnect = (from: string, label?: 'si' | 'no') => {
    setConnecting({ from, label });
    setSelected(null);
    setSelectedEdge(null);
    playSound('blip');
  };

  const finishConnect = (to: string) => {
    if (!connecting) return;
    if (connecting.from !== to) {
      setChart((c) => ({
        ...c,
        edges: [...c.edges, { id: flowId('e'), from: connecting.from, to, label: connecting.label }],
      }));
      playSound('success');
    }
    setConnecting(null);
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConnecting(null);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  /* ---------- arrastre ---------- */
  const onNodePointerDown = (e: React.PointerEvent, id: string) => {
    if (connecting) { finishConnect(id); return; }
    if (midRun) return;
    const node = chart.nodes.find((n) => n.id === id)!;
    dragRef.current = { id, dx: e.clientX - node.x, dy: e.clientY - node.y };
    setSelected(id);
    setSelectedEdge(null);
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const nx = Math.max(0, Math.min(e.clientX - d.dx, 900));
    const ny = Math.max(0, Math.min(e.clientY - d.dy, 2000));
    setChart((c) => ({ ...c, nodes: c.nodes.map((n) => (n.id === d.id ? { ...n, x: nx, y: ny } : n)) }));
  };

  const onPointerUp = () => { dragRef.current = null; };

  /* ---------- ejecución ---------- */
  const stopTimer = () => { if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; } };

  const resetRun = useCallback(() => {
    stopTimer();
    genRef.current = null;
    setRun(IDLE_RUN);
  }, []);

  const stepOnce = useCallback((): boolean => {
    if (!genRef.current) return false;
    // consume eventos hasta el siguiente 'enter' (incluido) o fin
    let entered: string | null = null;
    const res = { done: false };
    const accumulated: FlowEvent[] = [];
    while (true) {
      const it = genRef.current.next();
      if (it.done) { res.done = true; break; }
      const ev = it.value;
      accumulated.push(ev);
      if (ev.kind === 'enter') { entered = ev.nodeId; break; }
      if (ev.kind === 'error' || ev.kind === 'done') { res.done = true; break; }
    }
    setRun((r) => {
      const next: RunState = { ...r, vars: { ...r.vars }, output: [...r.output] };
      for (const ev of accumulated) {
        if (ev.kind === 'output') next.output.push(ev.line);
        if (ev.kind === 'assign') next.vars[ev.varName] = ev.value;
        if (ev.kind === 'input') next.vars[ev.varName] = ev.value;
        if (ev.kind === 'decision') next.decision = { nodeId: ev.nodeId, result: ev.result };
        if (ev.kind === 'error') next.error = { nodeId: ev.nodeId, message: ev.message };
      }
      if (entered) {
        next.prev = r.current;
        next.current = entered;
      }
      if (res.done) next.status = 'done';
      return next;
    });
    return !res.done;
  }, []);

  const startRun = (auto: boolean) => {
    const problems = validateFlow(chart);
    if (problems.length > 0) {
      const msgs = problems.map((p) => p.message).join(' · ');
      toast.error('El flujograma aún no se puede ejecutar', { description: msgs });
      setRun({ ...IDLE_RUN, error: { nodeId: problems[0].nodeId, message: msgs } });
      return;
    }
    resetRun();
    const queue = inputs.split('\n').map((s) => s.trim()).filter(Boolean);
    genRef.current = executeFlow(chart, queue);
    setRun({ ...IDLE_RUN, status: auto ? 'running' : 'paused' });
    playSound('click');
    if (auto) {
      timerRef.current = setInterval(() => {
        const more = stepOnce();
        if (!more) {
          stopTimer();
          playSound('success');
        }
      }, 750);
    } else {
      stepOnce();
    }
  };

  const stepManual = () => {
    if (!genRef.current) { startRun(false); return; }
    setRun((r) => ({ ...r, status: 'paused' }));
    const more = stepOnce();
    if (!more) playSound('success');
  };

  /* Centra el diagrama en pantallas estrechas (los ejemplos están en x≈300) */
  const centerCanvas = () => {
    requestAnimationFrame(() => {
      const c = canvasRef.current;
      if (c && c.scrollWidth > c.clientWidth) {
        c.scrollLeft = (c.scrollWidth - c.clientWidth) / 2;
      }
    });
  };

  /* Centrado inicial (diagrama de ejemplo cargado por defecto) */
  useEffect(() => { centerCanvas(); }, []);

  /* Durante la ejecución, el lienzo sigue al bloque activo sin mover la página */
  const currentNodeId = run.current;
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !currentNodeId) return;
    const node = chart.nodes.find((n) => n.id === currentNodeId);
    if (!node) return;
    const st = NODE_STYLE[node.type];
    const pad = 28;
    if (node.x < c.scrollLeft + pad) {
      c.scrollTo({ left: Math.max(0, node.x - pad), behavior: 'smooth' });
    } else if (node.x + st.w > c.scrollLeft + c.clientWidth - pad) {
      c.scrollTo({ left: node.x + st.w - c.clientWidth + pad, behavior: 'smooth' });
    }
    if (node.y < c.scrollTop + pad) {
      c.scrollTo({ top: Math.max(0, node.y - pad), behavior: 'smooth' });
    } else if (node.y + st.h > c.scrollTop + c.clientHeight - pad) {
      c.scrollTo({ top: node.y + st.h - c.clientHeight + pad, behavior: 'smooth' });
    }
  }, [currentNodeId, chart.nodes]);

  const loadExample = (i: number) => {
    resetRun();
    setChart(structuredClone(FLOW_EJEMPLOS[i].chart));
    setInputs(FLOW_EJEMPLOS[i].inputs.join('\n'));
    setSelected(null);
    playSound('click');
    centerCanvas();
  };

  const newChart = () => {
    resetRun();
    setChart({ nodes: [], edges: [] });
    setSelected(null);
    setSelectedEdge(null);
    playSound('click');
  };

  /* ---------- render ---------- */
  const nodeById = new Map(chart.nodes.map((n) => [n.id, n]));
  const midRun = run.status === 'running' || run.status === 'paused';
  const selNode = selected ? nodeById.get(selected) : null;
  const selEdge = selectedEdge ? chart.edges.find((e) => e.id === selectedEdge) : null;

  const inputNodes = useMemo(() => chart.nodes.filter((n) => n.type === 'entrada'), [chart.nodes]);
  const inputVars = useMemo(() => inputNodes.map((n) => entradaVarName(n.text) ?? 'valor'), [inputNodes]);
  const ejemploInputs = useMemo(
    () => inputVars.map((_, i) => (i === 0 ? '8' : i === 1 ? '3' : String(i + 1))),
    [inputVars]
  );
  const ejemploDelDiagrama = useMemo(() => {
    const ej = matchEjemplo(chart);
    return ej && ej.inputs.length > 0 ? ej.inputs : null;
  }, [chart]);
  const valoresEjemplo = ejemploDelDiagrama ?? ejemploInputs;

  // Flechas recorridas: la última decisión (SÍ/NO) o el paso anterior → actual
  const activeEdges = new Set<string>();
  if (run.status !== 'idle') {
    for (const e of chart.edges) {
      if (run.decision && e.from === run.decision.nodeId && e.label === (run.decision.result ? 'si' : 'no')) {
        activeEdges.add(e.id);
      } else if (run.prev && run.current && e.from === run.prev && e.to === run.current && e.from !== run.decision?.nodeId) {
        activeEdges.add(e.id);
      }
    }
  }
  const currentNode = run.current ? nodeById.get(run.current) : null;
  const decisionNode = run.decision ? nodeById.get(run.decision.nodeId) : null;

  return (
    <div className="flow">
      <div className="flow-toolbar">
        <span className="kicker" style={{ fontSize: 10 }}>AÑADIR BLOQUE:</span>
        {(Object.keys(NODE_STYLE) as FlowNodeType[]).map((t) => (
          <button key={t} onClick={() => addNode(t)} disabled={midRun} className={`flow-add t-${t}`}>
            {NODE_STYLE[t].label}
          </button>
        ))}
        <span className="ml-auto flex gap-2">
          <button onClick={newChart} className="btn-hud btn--ghost !py-1.5" disabled={midRun}>
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" /> Nuevo
          </button>
          {FLOW_EJEMPLOS.map((e, i) => (
            <button key={e.nombre} onClick={() => loadExample(i)} className="btn-hud btn--ghost !py-1.5" title={e.descripcion} disabled={midRun}>
              <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" /> {e.nombre}
            </button>
          ))}
        </span>
      </div>

      {connecting && (
        <div className="flow-connect-hint">
          <MousePointer2 className="h-3.5 w-3.5" aria-hidden="true" />
          Haz clic en el bloque de destino{connecting.label ? ` (flecha ${connecting.label === 'si' ? 'SÍ' : 'NO'})` : ''} · ESC para cancelar
        </div>
      )}

      <div className="flow-layout">
        <div
          ref={canvasRef}
          className={`flow-canvas${connecting ? ' connecting' : ''}`}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
        >
          <svg className="flow-svg" aria-hidden="true">
            <defs>
              <marker id="flow-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M 0 1 L 9 5 L 0 9 z" fill="var(--cian)" />
              </marker>
              <marker id="flow-arrow-active" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M 0 1 L 9 5 L 0 9 z" fill="var(--ambar)" />
              </marker>
            </defs>
            {chart.edges.map((e) => {
              const a = nodeById.get(e.from)!;
              const b = nodeById.get(e.to)!;
              const sa = NODE_STYLE[a.type];
              const sb = NODE_STYLE[b.type];
              const x1 = a.x + sa.w / 2;
              const y1 = a.y + sa.h;
              const x2 = b.x + sb.w / 2;
              const y2 = b.y;
              const my = (y1 + y2) / 2;
              const color = e.label === 'si' ? 'var(--verde, #55D69A)' : e.label === 'no' ? 'var(--rojo, #F15D65)' : 'var(--cian)';
              const active = selectedEdge === e.id;
              const traversed = activeEdges.has(e.id);
              return (
                <g key={e.id} onClick={() => { setSelectedEdge(e.id); setSelected(null); }} style={{ cursor: 'pointer' }}>
                  <path
                    d={`M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`}
                    fill="none"
                    stroke={traversed ? 'var(--ambar)' : color}
                    strokeWidth={active || traversed ? 3 : 1.6}
                    markerEnd={traversed ? 'url(#flow-arrow-active)' : 'url(#flow-arrow)'}
                    opacity={active || traversed ? 1 : 0.75}
                    className={traversed ? 'flow-edge-active' : undefined}
                  />
                  {e.label && (
                    <text x={(x1 + x2) / 2 + 8} y={my} fill={traversed ? 'var(--ambar)' : color} fontSize="11" fontFamily="Orbitron" fontWeight="700">
                      {e.label === 'si' ? 'SÍ' : 'NO'}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {chart.nodes.map((n) => {
            const st = NODE_STYLE[n.type];
            const isCurrent = run.current === n.id;
            const isError = run.error?.nodeId === n.id;
            return (
              <div
                key={n.id}
                className={`flow-node t-${n.type}${selected === n.id ? ' selected' : ''}${isCurrent ? ' current' : ''}${isError ? ' error' : ''}`}
                style={{ left: n.x, top: n.y, width: st.w, height: st.h }}
                onPointerDown={(e) => onNodePointerDown(e, n.id)}
                role="button"
                tabIndex={0}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={`Bloque ${st.label}: ${n.text || '(vacío)'}`}
              >
                <div className="flow-node-shape">
                  <div className="flow-node-text">
                    {n.type === 'inicio' || n.type === 'fin' ? NODE_STYLE[n.type].label : (n.text || <em>{st.label}</em>)}
                  </div>
                </div>
                {/* puertos de conexión */}
                {n.type !== 'fin' && n.type !== 'decision' && (
                  <button
                    className="flow-port"
                    title="Crear flecha desde aquí"
                    aria-label={`Crear flecha desde ${st.label}`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => { e.stopPropagation(); startConnect(n.id); }}
                    disabled={midRun}
                  />
                )}
                {n.type === 'decision' && (
                  <div className="flow-ports-d">
                    <button
                      className="flow-port si"
                      title="Flecha SÍ"
                      aria-label="Crear flecha SÍ"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => { e.stopPropagation(); startConnect(n.id, 'si'); }}
                      disabled={midRun}
                    />
                    <button
                      className="flow-port no"
                      title="Flecha NO"
                      aria-label="Crear flecha NO"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => { e.stopPropagation(); startConnect(n.id, 'no'); }}
                      disabled={midRun}
                    />
                  </div>
                )}
              </div>
            );
          })}
          {chart.nodes.length === 0 && (
            <p className="flow-empty">Añade bloques con la barra de arriba y enlázalos con los puntos de abajo de cada bloque.</p>
          )}
        </div>

        {/* ---------- inspector + ejecución ---------- */}
        <div className="flow-side">
          {selNode && (
            <div className="flow-inspector hud-panel corners">
              <i className="cn" aria-hidden="true" />
              <div className="panel-head">
                <span className="led" aria-hidden="true" />
                <span className="kicker" style={{ fontSize: 10 }}>{NODE_STYLE[selNode.type].label.toUpperCase()}</span>
                <button onClick={() => deleteNode(selNode.id)} className="ml-auto text-muted-foreground hover:text-[var(--rojo)] cursor-pointer" aria-label="Eliminar bloque" disabled={midRun}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="px-4 py-3">
                {selNode.type !== 'inicio' && selNode.type !== 'fin' ? (
                  <>
                    <textarea
                      value={selNode.text}
                      onChange={(e) => updateText(selNode.id, e.target.value)}
                      rows={2}
                      spellCheck={false}
                      disabled={midRun}
                      aria-label="Contenido del bloque"
                      className="flow-ins-text"
                    />
                    <p className="mt-1.5 text-[11px] text-muted-foreground leading-snug">{NODE_STYLE[selNode.type].hint}</p>
                  </>
                ) : (
                  <p className="text-[11px] text-muted-foreground leading-snug">{NODE_STYLE[selNode.type].hint}</p>
                )}
              </div>
            </div>
          )}

          {selEdge && (
            <div className="flow-inspector hud-panel corners">
              <i className="cn" aria-hidden="true" />
              <div className="px-4 py-3 flex items-center gap-3">
                <p className="text-[12px] text-muted-foreground">Flecha seleccionada{selEdge.label ? ` (${selEdge.label === 'si' ? 'SÍ' : 'NO'})` : ''}</p>
                <button onClick={() => deleteEdge(selEdge.id)} className="btn-hud btn--ghost !py-1 ml-auto" disabled={midRun}>
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Eliminar
                </button>
              </div>
            </div>
          )}

          <div className="hud-panel corners">
            <i className="cn" aria-hidden="true" />
            <div className="panel-head">
              <span className="led" aria-hidden="true" />
              <span className="kicker" style={{ fontSize: 10 }}>SIMULADOR</span>
            </div>
            <div className="px-4 py-3">
              <div className="flow-stdin-head">
                <p className="flow-stdin-title">Entradas preparadas</p>
                {inputVars.length === 0 ? (
                  <p className="flow-stdin-help">
                    Este flujograma no tiene bloques de entrada: no necesitas escribir nada, pulsa <strong>Ejecutar</strong> o <strong>Paso a paso</strong>.
                  </p>
                ) : (
                  <>
                    <p className="flow-stdin-help">
                      Introduce <strong>{inputVars.length} {inputVars.length === 1 ? 'entrada' : 'entradas'}</strong>, <strong>una por línea</strong> y en este orden:
                    </p>
                    <ol className="flow-stdin-list">
                      {inputVars.map((v, i) => (
                        <li key={inputNodes[i].id}>
                          Línea {i + 1} → <code>{v}</code> <span>(ej.: {valoresEjemplo[i]})</span>
                        </li>
                      ))}
                    </ol>
                    <button
                      type="button"
                      className="flow-stdin-fill"
                      onClick={() => { setInputs(valoresEjemplo.join('\n')); playSound('blip'); }}
                      disabled={midRun}
                    >
                      <Wand2 className="h-3 w-3" aria-hidden="true" />
                      Rellenar ejemplo ({valoresEjemplo.join(' y ')})
                    </button>
                  </>
                )}
                <textarea
                  value={inputs}
                  onChange={(e) => setInputs(e.target.value)}
                  rows={Math.max(2, Math.min(inputVars.length, 5))}
                  spellCheck={false}
                  disabled={midRun}
                  placeholder={inputVars.length > 0 ? valoresEjemplo.join('\n') : 'Sin entradas necesarias'}
                  aria-label="Entradas para el flujo, una por línea y en orden"
                  className="flow-ins-text mt-1.5"
                />
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {run.status === 'idle' || run.status === 'done' ? (
                  <>
                    <button onClick={() => startRun(true)} className="btn-hud btn--primary !py-1.5">
                      <Play className="h-3.5 w-3.5" aria-hidden="true" /> Ejecutar
                    </button>
                    <button onClick={() => startRun(false)} className="btn-hud btn--ghost !py-1.5">
                      <StepForward className="h-3.5 w-3.5" aria-hidden="true" /> Paso a paso
                    </button>
                  </>
                ) : (
                  <>
                    <button onClick={stepManual} className="btn-hud btn--primary !py-1.5">
                      <StepForward className="h-3.5 w-3.5" aria-hidden="true" /> Siguiente paso
                    </button>
                    <button onClick={resetRun} className="btn-hud btn--ghost !py-1.5">
                      <Square className="h-3.5 w-3.5" aria-hidden="true" /> Detener
                    </button>
                  </>
                )}
              </div>

              {currentNode && run.status !== 'idle' && (
                <p className="flow-current-hint mt-3">
                  ▸ Paso actual: <strong>{currentNode.type === 'inicio' || currentNode.type === 'fin' ? NODE_STYLE[currentNode.type].label : currentNode.text}</strong>
                </p>
              )}

              {decisionNode && run.decision && (
                <p className="flow-decision mt-2">
                  Rombo «{decisionNode.text}» → <strong className={run.decision.result ? 'si' : 'no'}>{run.decision.result ? 'SÍ' : 'NO'}</strong>
                </p>
              )}

              {Object.keys(run.vars).length > 0 && (
                <div className="flow-vars mt-3">
                  <p className="kicker" style={{ fontSize: 9 }}>VARIABLES</p>
                  {Object.entries(run.vars).map(([k, v]) => (
                    <div key={k} className="flow-var">
                      <span>{k}</span>
                      <strong className="tabular-nums">{displayValue(v)}</strong>
                    </div>
                  ))}
                </div>
              )}

              {run.error && (
                <p className="flow-error mt-3">{run.error.message}</p>
              )}

              {run.output.length > 0 && (
                <div className="flow-console mt-3">
                  <p className="kicker" style={{ fontSize: 9 }}>CONSOLA</p>
                  {run.output.map((l, i) => (
                    <p key={i} className="flow-console-line">{l}</p>
                  ))}
                </div>
              )}
              {run.status === 'done' && !run.error && (
                <p className="mt-2 font-code text-[10px] tracking-[0.15em] text-[var(--cian)] uppercase">✓ Ejecución terminada</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
