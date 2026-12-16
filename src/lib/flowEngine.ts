import { evalExpr, displayValue, ExprError, type ExprValue, type Vars } from './expr';

/**
 * Motor de flujogramas del Taller: ejecuta el diagrama que el usuario
 * arma arrastrando y enlazando bloques. Es un generador: el componente
 * lo consume paso a paso (manual o animado) para visualizar el flujo.
 *
 * Convenciones de texto dentro de cada bloque:
 *   entrada:  «leer x» o simplemente «x»        → pide un valor
 *   salida:   «escribir "Hola", x»              → imprime en la consola
 *   proceso:  «x = 5» o «total = total + x»     → asignaciones (varias con ;)
 *   decision: «x > 10»                          → sigue la rama SÍ o NO
 */

export type FlowNodeType = 'inicio' | 'fin' | 'entrada' | 'salida' | 'proceso' | 'decision';

export interface FlowNode {
  id: string;
  type: FlowNodeType;
  x: number;
  y: number;
  text: string;
}

export interface FlowEdge {
  id: string;
  from: string;
  to: string;
  label?: 'si' | 'no';
}

export interface FlowChart {
  nodes: FlowNode[];
  edges: FlowEdge[];
}

export type FlowEvent =
  | { kind: 'enter'; nodeId: string }
  | { kind: 'output'; nodeId: string; line: string }
  | { kind: 'input'; nodeId: string; varName: string; value: ExprValue }
  | { kind: 'assign'; nodeId: string; varName: string; value: ExprValue }
  | { kind: 'decision'; nodeId: string; result: boolean }
  | { kind: 'error'; nodeId: string | null; message: string }
  | { kind: 'done'; outputLines: string[] };

export interface FlowProblem { nodeId: string | null; message: string }

const MAX_STEPS = 500;

/** Comprobaciones previas a la ejecución. Devuelve [] si todo va bien. */
export function validateFlow(chart: FlowChart): FlowProblem[] {
  const problems: FlowProblem[] = [];
  const { nodes, edges } = chart;
  const byId = new Map(nodes.map((n) => [n.id, n]));

  const inicios = nodes.filter((n) => n.type === 'inicio');
  if (inicios.length === 0) problems.push({ nodeId: null, message: 'Falta el bloque INICIO' });
  if (inicios.length > 1) problems.push({ nodeId: null, message: 'Solo puede haber un bloque INICIO' });

  for (const n of nodes) {
    const outs = edges.filter((e) => e.from === n.id);
    if (n.type === 'fin') {
      if (outs.length > 0) problems.push({ nodeId: n.id, message: 'El bloque FIN no puede tener flechas de salida' });
    } else if (n.type === 'decision') {
      const si = outs.filter((e) => e.label === 'si').length;
      const no = outs.filter((e) => e.label === 'no').length;
      if (si !== 1 || no !== 1) {
        problems.push({ nodeId: n.id, message: 'La decisión necesita una flecha SÍ y una flecha NO' });
      }
    } else if (outs.length === 0) {
      problems.push({ nodeId: n.id, message: `«${labelOf(n)}» no conecta con ningún bloque` });
    } else if (outs.length > 1) {
      problems.push({ nodeId: n.id, message: `«${labelOf(n)}» solo puede tener una flecha de salida` });
    }
    // textos requeridos
    if (n.type !== 'inicio' && n.type !== 'fin' && !n.text.trim()) {
      problems.push({ nodeId: n.id, message: `«${labelOf(n)}» está vacío: escribe su contenido` });
    }
  }

  // flechas hacia bloques inexistentes (imposible en la UI, pero por robustez)
  for (const e of edges) {
    if (!byId.has(e.from) || !byId.has(e.to)) {
      problems.push({ nodeId: null, message: 'Hay una flecha rota' });
    }
  }
  return problems;
}

export function labelOf(n: FlowNode): string {
  const names: Record<FlowNodeType, string> = {
    inicio: 'INICIO', fin: 'FIN', entrada: 'Entrada', salida: 'Salida',
    proceso: 'Proceso', decision: 'Decisión',
  };
  return names[n.type];
}

function parseAssignments(text: string): { varName: string; expr: string }[] {
  return text
    .split(/[;\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const eq = s.indexOf('=');
      if (eq === -1) throw new ExprError(`«${s}» no es una asignación (usa =, por ejemplo: x = 5)`);
      const varName = s.slice(0, eq).trim();
      if (!/^[A-Za-z_áéíóúñüÁÉÍÓÚÑÜ][\wáéíóúñüÁÉÍÓÚÑÜ]*$/.test(varName)) {
        throw new ExprError(`«${varName}» no es un nombre de variable válido`);
      }
      const expr = s.slice(eq + 1).trim();
      if (expr.startsWith('=')) throw new ExprError('Para asignar usa un solo = (el doble == compara)');
      return { varName, expr };
    });
}

function varOfEntrada(text: string): string {
  const clean = text.trim().replace(/^(leer|entrada|pedir)\s*:?\s*/i, '');
  if (!/^[A-Za-z_áéíóúñüÁÉÍÓÚÑÜ][\wáéíóúñüÁÉÍÓÚÑÜ]*$/.test(clean)) {
    throw new ExprError(`«${clean}» no es un nombre de variable válido`);
  }
  return clean;
}

/** Nombre de la variable que pide un bloque de entrada, o null si el texto aún no es válido. */
export function entradaVarName(text: string): string | null {
  try {
    return varOfEntrada(text);
  } catch {
    return null;
  }
}

function partesSalida(text: string): string[] {
  const clean = text.trim().replace(/^(escribir|mostrar|imprimir|salida)\s*:?\s*/i, '');
  // separa por comas respetando cadenas entre comillas
  const partes: string[] = [];
  let buf = '';
  let quote: string | null = null;
  for (const ch of clean) {
    if (quote) {
      buf += ch;
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      buf += ch; quote = ch;
    } else if (ch === ',') {
      partes.push(buf.trim()); buf = '';
    } else {
      buf += ch;
    }
  }
  if (buf.trim()) partes.push(buf.trim());
  if (partes.length === 0) throw new ExprError('Escribe qué quieres mostrar, por ejemplo: "Hola" o x');
  return partes;
}

/**
 * Ejecuta el flujograma. `inputQueue` son las respuestas que dará el
 * usuario cuando el flujo pida entradas (una por línea, en orden).
 */
export function* executeFlow(chart: FlowChart, inputQueue: string[]): Generator<FlowEvent> {
  const problems = validateFlow(chart);
  if (problems.length > 0) {
    for (const p of problems) yield { kind: 'error', nodeId: p.nodeId, message: p.message };
    return;
  }

  const byId = new Map(chart.nodes.map((n) => [n.id, n]));
  const outEdges = (id: string) => chart.edges.filter((e) => e.from === id);
  const vars: Vars = {};
  const output: string[] = [];
  const inputs = [...inputQueue];
  let steps = 0;

  let current: FlowNode | undefined = byId.get(chart.nodes.find((n) => n.type === 'inicio')!.id);

  try {
    while (current) {
      if (++steps > MAX_STEPS) {
        yield { kind: 'error', nodeId: current.id, message: `Se superaron ${MAX_STEPS} pasos: probablemente hay un bucle infinito` };
        return;
      }
      yield { kind: 'enter', nodeId: current.id };
      let next: string | null = null;

      switch (current.type) {
        case 'inicio':
          next = outEdges(current.id)[0].to;
          break;

        case 'fin':
          yield { kind: 'done', outputLines: output };
          return;

        case 'entrada': {
          const varName = varOfEntrada(current.text);
          if (inputs.length === 0) {
            yield { kind: 'error', nodeId: current.id, message: `El flujo pidió «${varName}» pero no quedaban entradas preparadas. Añade más valores en «Entradas preparadas» (una por línea) y vuelve a ejecutar.` };
            return;
          }
          const raw = inputs.shift()!;
          const n = parseFloat(raw);
          const value: ExprValue = raw.trim() !== '' && !isNaN(n) ? n : raw;
          vars[varName] = value;
          yield { kind: 'input', nodeId: current.id, varName, value };
          next = outEdges(current.id)[0].to;
          break;
        }

        case 'salida': {
          const valores = partesSalida(current.text).map((p) => displayValue(evalExpr(p, vars)));
          const line = valores.join('');
          output.push(line);
          yield { kind: 'output', nodeId: current.id, line };
          next = outEdges(current.id)[0].to;
          break;
        }

        case 'proceso': {
          for (const a of parseAssignments(current.text)) {
            vars[a.varName] = evalExpr(a.expr, vars);
            yield { kind: 'assign', nodeId: current.id, varName: a.varName, value: vars[a.varName] };
          }
          next = outEdges(current.id)[0].to;
          break;
        }

        case 'decision': {
          const r = evalExpr(current.text, vars);
          const result = typeof r === 'boolean' ? r : Boolean(r);
          yield { kind: 'decision', nodeId: current.id, result };
          const edge = outEdges(current.id).find((e) => e.label === (result ? 'si' : 'no'))!;
          next = edge.to;
          break;
        }
      }

      current = next ? byId.get(next) : undefined;
      if (next && !current) {
        yield { kind: 'error', nodeId: null, message: 'El flujo se perdió: flecha hacia un bloque inexistente' };
        return;
      }
    }
    yield { kind: 'error', nodeId: null, message: 'El flujo terminó sin llegar al bloque FIN' };
  } catch (e) {
    const message = e instanceof ExprError ? e.message : e instanceof Error ? e.message : 'Error desconocido';
    yield { kind: 'error', nodeId: current?.id ?? null, message };
  }
}

/* ---------- flujos de ejemplo ---------- */

let seq = 0;
export function flowId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${(seq++).toString(36)}`;
}

export const FLOW_EJEMPLOS: { nombre: string; descripcion: string; chart: FlowChart; inputs: string[] }[] = [
  {
    nombre: 'El mayor de dos números',
    descripcion: 'Lee dos números y dice cuál es mayor. Prueba con entradas: 8 y 3.',
    inputs: ['8', '3'],
    chart: {
      nodes: [
        { id: 'e1-i', type: 'inicio', x: 300, y: 20, text: '' },
        { id: 'e1-a', type: 'entrada', x: 300, y: 110, text: 'leer a' },
        { id: 'e1-b', type: 'entrada', x: 300, y: 200, text: 'leer b' },
        { id: 'e1-d', type: 'decision', x: 300, y: 290, text: 'a > b' },
        { id: 'e1-s1', type: 'salida', x: 170, y: 400, text: '"El mayor es ", a' },
        { id: 'e1-s2', type: 'salida', x: 430, y: 400, text: '"El mayor es ", b' },
        { id: 'e1-f', type: 'fin', x: 300, y: 500, text: '' },
      ],
      edges: [
        { id: 'e1-1', from: 'e1-i', to: 'e1-a' },
        { id: 'e1-2', from: 'e1-a', to: 'e1-b' },
        { id: 'e1-3', from: 'e1-b', to: 'e1-d' },
        { id: 'e1-4', from: 'e1-d', to: 'e1-s1', label: 'si' },
        { id: 'e1-5', from: 'e1-d', to: 'e1-s2', label: 'no' },
        { id: 'e1-6', from: 'e1-s1', to: 'e1-f' },
        { id: 'e1-7', from: 'e1-s2', to: 'e1-f' },
      ],
    },
  },
  {
    nombre: 'Contar del 1 al 5',
    descripcion: 'Un contador que sube hasta 5 y se despide. Mira cómo la flecha vuelve atrás.',
    inputs: [],
    chart: {
      nodes: [
        { id: 'e2-i', type: 'inicio', x: 300, y: 20, text: '' },
        { id: 'e2-p1', type: 'proceso', x: 300, y: 110, text: 'c = 1' },
        { id: 'e2-d', type: 'decision', x: 300, y: 210, text: 'c <= 5' },
        { id: 'e2-s', type: 'salida', x: 140, y: 320, text: '"Voy por el ", c' },
        { id: 'e2-p2', type: 'proceso', x: 140, y: 420, text: 'c = c + 1' },
        { id: 'e2-s2', type: 'salida', x: 460, y: 320, text: '"¡Ya terminé de contar!"' },
        { id: 'e2-f', type: 'fin', x: 460, y: 420, text: '' },
      ],
      edges: [
        { id: 'e2-1', from: 'e2-i', to: 'e2-p1' },
        { id: 'e2-2', from: 'e2-p1', to: 'e2-d' },
        { id: 'e2-3', from: 'e2-d', to: 'e2-s', label: 'si' },
        { id: 'e2-4', from: 'e2-d', to: 'e2-s2', label: 'no' },
        { id: 'e2-5', from: 'e2-s', to: 'e2-p2' },
        { id: 'e2-6', from: 'e2-p2', to: 'e2-d' },
        { id: 'e2-7', from: 'e2-s2', to: 'e2-f' },
      ],
    },
  },
];
