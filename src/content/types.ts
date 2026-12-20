/** Modelo de contenido: el currículo son datos, no código. */

export type Block =
  | { kind: 'h'; text: string }
  | { kind: 'p'; text: string }
  | { kind: 'code'; code: string; caption?: string }
  | { kind: 'tip'; text: string }
  | { kind: 'nex'; text: string };

export interface QuizExercise {
  type: 'quiz';
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface CodeExercise {
  type: 'code';
  prompt: string;
  starterCode: string;
  /** Salida exacta esperada (se normaliza espacio final por línea). */
  expectedOutput: string;
  /** Pista única (formato clásico). Obligatoria si no se definen `hints`. */
  hint?: string;
  /** Tres niveles de ayuda progresiva: 1) idea, 2) dónde mirar, 3) paso a paso. */
  hints?: [string, string, string];
  /** Respuestas que la plataforma escribe cuando el programa llama a input(). */
  stdin?: string[];
}

export interface InputExercise {
  type: 'input';
  question: string;
  /** Respuestas aceptadas (normalizadas: minúsculas, sin espacios ni prefijos 0x/0b/#). */
  acceptedAnswers: string[];
  placeholder?: string;
  explanation: string;
}

export interface RestauradorPieza {
  id: string;
  nombre: string;
  formato: string;
  tamanoMb: number;
}

export interface RestauradorRanura {
  id: string;
  etiqueta: string;
  formato: string;
  capacidadMb: number;
}

export interface RestauradorExercise {
  type: 'restaurador';
  question: string;
  piezas: RestauradorPieza[];
  ranuras: RestauradorRanura[];
  /** Pista narrativa de NEX que se revela al colocar todas las piezas. */
  pista: string;
  explanation: string;
}

export type Exercise = QuizExercise | CodeExercise | InputExercise | RestauradorExercise;

export type TallerTab = 'conversor' | 'flujo' | 'ecuaciones' | 'guias';

export interface FragmentoMemoria {
  titulo: string;
  texto: string;
}

export interface BossConfig {
  /** Escudos iniciales del núcleo (intentos fallidos antes de la recarga de emergencia). */
  shields: number;
  /** Mensaje de NEX cuando los escudos llegan a 0 (recarga automática sin bloquear). */
  rechargeText: string;
  /** Mensaje de victoria al estabilizar el núcleo. */
  victoryText: string;
}

export interface Lesson {
  id: string;
  title: string;
  /** Minutos estimados realistas (teoría + todos los ejercicios). */
  minutes: number;
  xp: number;
  theory: Block[];
  /** Set de ejercicios: se superan en orden y la lección se completa al superar el último. */
  exercises: Exercise[];
  /** Si la lección practica con el Taller, pestaña que abre el botón «Ir al taller». */
  tallerTab?: TallerTab;
  /** Tarjeta que se desbloquea en Archivos → Memoria recuperada al superar la lección. */
  fragmento?: FragmentoMemoria;
  /** Si es un Jefe de Sector, configura la barra de escudos del combate. */
  boss?: BossConfig;
}

export type NexEstado = 'reposo' | 'habla' | 'alerta' | 'pensando' | 'exito';

export interface BriefingChoice {
  /** Réplica que elige el operador. */
  text: string;
  /** Respuesta de NEX a esa réplica. */
  reply: string;
  estado?: NexEstado;
}

export type BriefingLine =
  | { speaker: 'nex'; text: string; estado?: NexEstado }
  | { speaker: 'operador'; text: string; choices: BriefingChoice[] };

export interface Briefing {
  /** ID de escenario de zona (ver ZONE_SCENES) o ruta de imagen. */
  scene: string;
  kicker?: string;
  acceptLabel?: string;
  lines: BriefingLine[];
}

export interface Mission {
  id: string;
  title: string;
  description: string;
  icon: 'scroll' | 'flame' | 'key' | 'star';
  lessons: Lesson[];
  /** Cinemática de aceptación de misión con diálogo entre NEX y el operador. */
  briefing?: Briefing;
}

export interface Zone {
  id: string;
  title: string;
  /** Etiqueta del calendario, p. ej. "Semanas 1–4". */
  weeks?: string;
  missions: Mission[];
}

export interface World {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  zones: Zone[];
}

export function allLessons(world: World): { lesson: Lesson; mission: Mission }[] {
  const out: { lesson: Lesson; mission: Mission }[] = [];
  for (const zone of world.zones)
    for (const mission of zone.missions)
      for (const lesson of mission.lessons) out.push({ lesson, mission });
  return out;
}
