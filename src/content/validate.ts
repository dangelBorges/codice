import type { Block, Exercise, Lesson, Mission, World, Zone } from './types';

/**
 * Validador estricto de packs de contenido descargados.
 * Si cualquier campo no cuadra con el modelo de datos, el pack se descarta
 * y la app arranca con el contenido integrado. Nunca lanza: devuelve bool.
 */

const BLOCK_KINDS = new Set(['h', 'p', 'code', 'tip', 'nex']);
const MISSION_ICONS = new Set(['scroll', 'flame', 'key', 'star']);
const TALLER_TABS = new Set(['conversor', 'flujo', 'ecuaciones', 'guias']);
const NEX_ESTADOS = new Set(['reposo', 'habla', 'alerta', 'pensando', 'exito']);

const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isArr = Array.isArray;

function validBlock(b: unknown): b is Block {
  if (typeof b !== 'object' || b === null) return false;
  const o = b as Record<string, unknown>;
  if (!isStr(o.kind) || !BLOCK_KINDS.has(o.kind)) return false;
  if (o.kind === 'code') {
    if (typeof o.code !== 'string') return false;
    if (o.caption !== undefined && typeof o.caption !== 'string') return false;
    return true;
  }
  return isStr(o.text);
}

function validExercise(e: unknown): e is Exercise {
  if (typeof e !== 'object' || e === null) return false;
  const o = e as Record<string, unknown>;
  switch (o.type) {
    case 'quiz':
      return (
        isStr(o.question) &&
        isArr(o.options) &&
        o.options.length >= 2 &&
        o.options.every((x) => typeof x === 'string') &&
        isNum(o.correctIndex) &&
        o.correctIndex >= 0 &&
        o.correctIndex < o.options.length &&
        isStr(o.explanation)
      );
    case 'code':
      return (
        isStr(o.prompt) &&
        typeof o.starterCode === 'string' &&
        isStr(o.expectedOutput) &&
        (isStr(o.hint) ||
          (isArr(o.hints) && o.hints.length === 3 && o.hints.every((x) => typeof x === 'string'))) &&
        (o.stdin === undefined || (isArr(o.stdin) && o.stdin.every((x) => typeof x === 'string')))
      );
    case 'input':
      return (
        isStr(o.question) &&
        isArr(o.acceptedAnswers) &&
        o.acceptedAnswers.length >= 1 &&
        o.acceptedAnswers.every((x) => typeof x === 'string') &&
        (o.placeholder === undefined || typeof o.placeholder === 'string') &&
        isStr(o.explanation)
      );
    case 'restaurador':
      return (
        isStr(o.question) &&
        isArr(o.piezas) &&
        o.piezas.length >= 2 &&
        o.piezas.every(
          (p) =>
            typeof p === 'object' &&
            p !== null &&
            isStr((p as Record<string, unknown>).id) &&
            isStr((p as Record<string, unknown>).nombre) &&
            isStr((p as Record<string, unknown>).formato) &&
            isNum((p as Record<string, unknown>).tamanoMb) &&
            ((p as Record<string, unknown>).tamanoMb as number) > 0
        ) &&
        isArr(o.ranuras) &&
        o.ranuras.length === o.piezas.length &&
        o.ranuras.every(
          (r) =>
            typeof r === 'object' &&
            r !== null &&
            isStr((r as Record<string, unknown>).id) &&
            isStr((r as Record<string, unknown>).etiqueta) &&
            isStr((r as Record<string, unknown>).formato) &&
            isNum((r as Record<string, unknown>).capacidadMb) &&
            ((r as Record<string, unknown>).capacidadMb as number) > 0
        ) &&
        isStr(o.pista) &&
        isStr(o.explanation)
      );
    default:
      return false;
  }
}

function validFragmento(f: unknown): boolean {
  if (typeof f !== 'object' || f === null) return false;
  const o = f as Record<string, unknown>;
  return isStr(o.titulo) && isStr(o.texto);
}

function validBoss(b: unknown): boolean {
  if (typeof b !== 'object' || b === null) return false;
  const o = b as Record<string, unknown>;
  return isNum(o.shields) && o.shields >= 1 && isStr(o.rechargeText) && isStr(o.victoryText);
}

function validLesson(l: unknown): l is Lesson {
  if (typeof l !== 'object' || l === null) return false;
  const o = l as Record<string, unknown>;
  return (
    isStr(o.id) &&
    isStr(o.title) &&
    isNum(o.minutes) &&
    isNum(o.xp) &&
    isArr(o.theory) &&
    o.theory.every(validBlock) &&
    isArr(o.exercises) &&
    o.exercises.length > 0 &&
    o.exercises.every(validExercise) &&
    (o.tallerTab === undefined || (isStr(o.tallerTab) && TALLER_TABS.has(o.tallerTab))) &&
    (o.fragmento === undefined || validFragmento(o.fragmento)) &&
    (o.boss === undefined || validBoss(o.boss))
  );
}

function validBriefing(b: unknown): boolean {
  if (typeof b !== 'object' || b === null) return false;
  const o = b as Record<string, unknown>;
  if (!isStr(o.scene) || !isArr(o.lines) || o.lines.length === 0) return false;
  if (o.kicker !== undefined && !isStr(o.kicker)) return false;
  if (o.acceptLabel !== undefined && !isStr(o.acceptLabel)) return false;
  return o.lines.every((l) => {
    if (typeof l !== 'object' || l === null) return false;
    const line = l as Record<string, unknown>;
    if (!isStr(line.text)) return false;
    if (line.estado !== undefined && (typeof line.estado !== 'string' || !NEX_ESTADOS.has(line.estado))) return false;
    if (line.speaker === 'nex') return true;
    if (line.speaker === 'operador') {
      return (
        isArr(line.choices) &&
        line.choices.length >= 2 &&
        line.choices.every((c) => {
          if (typeof c !== 'object' || c === null) return false;
          const ch = c as Record<string, unknown>;
          return (
            isStr(ch.text) &&
            isStr(ch.reply) &&
            (ch.estado === undefined || (typeof ch.estado === 'string' && NEX_ESTADOS.has(ch.estado)))
          );
        })
      );
    }
    return false;
  });
}

function validMission(m: unknown): m is Mission {
  if (typeof m !== 'object' || m === null) return false;
  const o = m as Record<string, unknown>;
  return (
    isStr(o.id) &&
    isStr(o.title) &&
    isStr(o.description) &&
    isStr(o.icon) &&
    MISSION_ICONS.has(o.icon) &&
    isArr(o.lessons) &&
    o.lessons.every(validLesson) &&
    (o.briefing === undefined || validBriefing(o.briefing))
  );
}

function validZone(z: unknown): z is Zone {
  if (typeof z !== 'object' || z === null) return false;
  const o = z as Record<string, unknown>;
  return (
    isStr(o.id) &&
    isStr(o.title) &&
    (o.weeks === undefined || typeof o.weeks === 'string') &&
    isArr(o.missions) &&
    o.missions.every(validMission)
  );
}

export function validWorld(w: unknown): w is World {
  if (typeof w !== 'object' || w === null) return false;
  const o = w as Record<string, unknown>;
  return (
    isStr(o.id) && isNum(o.number) && isStr(o.title) && isStr(o.subtitle) && isArr(o.zones) && o.zones.length > 0 && o.zones.every(validZone)
  );
}

/** Formato del pack: { version: number, world: World } */
export interface ContentPack {
  version: number;
  world: World;
}

export function parseContentPack(raw: unknown): ContentPack | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const o = raw as Record<string, unknown>;
  if (!isNum(o.version) || o.version < 1) return null;
  if (!validWorld(o.world)) return null;
  return { version: o.version, world: o.world };
}
