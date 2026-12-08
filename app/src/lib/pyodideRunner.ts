/**
 * Gestor del worker de Pyodide: cola de ejecuciones, streaming de salida,
 * y protección contra bucles infinitos (reinicia el worker si se excede el tiempo).
 */

export interface RunResult {
  ok: boolean;
  output: string;      // stdout completo
  error: string | null;
  timedOut: boolean;
}

export interface RunCallbacks {
  onStdout?: (text: string) => void;
  onStderr?: (text: string) => void;
}

const RUN_TIMEOUT_MS = 12_000;

type PendingRun = {
  id: number;
  resolve: (r: RunResult) => void;
  callbacks: RunCallbacks;
  stdout: string;
  timer: ReturnType<typeof setTimeout>;
};

class PyodideRunner {
  private worker: Worker | null = null;
  private readyPromise: Promise<void> | null = null;
  private pending: PendingRun | null = null;
  private queue: Array<() => void> = [];
  private nextId = 1;
  private statusListeners = new Set<(s: string) => void>();

  onStatus(listener: (s: string) => void) {
    this.statusListeners.add(listener);
    return () => { this.statusListeners.delete(listener); };
  }

  private emitStatus(s: string) {
    this.statusListeners.forEach((l) => l(s));
  }

  private pyodideBaseURL(): string {
    return new URL('pyodide/', window.location.href).toString();
  }

  private spawnWorker() {
    this.worker = new Worker(new URL('./pyodide.worker.js', import.meta.url), { type: 'module' });
    this.worker.onmessage = (event) => this.handleMessage(event.data);
    this.worker.postMessage({ type: 'init', baseURL: this.pyodideBaseURL() });
  }

  /** Inicializa el runtime (idempotente). */
  init(): Promise<void> {
    if (this.readyPromise) return this.readyPromise;
    this.emitStatus('loading');
    this.spawnWorker();
    this.readyPromise = new Promise<void>((resolve, reject) => {
      const handler = (event: MessageEvent) => {
        const msg = event.data;
        if (msg.type === 'ready') {
          this.emitStatus('ready');
          this.worker?.removeEventListener('message', handler);
          resolve();
        } else if (msg.type === 'error' && msg.id === undefined) {
          this.emitStatus('error');
          this.worker?.removeEventListener('message', handler);
          reject(new Error(msg.error));
        }
      };
      this.worker!.addEventListener('message', handler);
    });
    return this.readyPromise;
  }

  private handleMessage(msg: any) {
    if (!this.pending || msg.id !== this.pending.id) return;
    const p = this.pending;
    if (msg.type === 'stdout') {
      p.stdout += msg.text;
      p.callbacks.onStdout?.(msg.text);
    } else if (msg.type === 'stderr') {
      p.callbacks.onStderr?.(msg.text);
    } else if (msg.type === 'done') {
      clearTimeout(p.timer);
      this.pending = null;
      p.resolve({ ok: true, output: p.stdout, error: null, timedOut: false });
      this.dequeue();
    } else if (msg.type === 'error') {
      clearTimeout(p.timer);
      this.pending = null;
      p.resolve({ ok: false, output: p.stdout, error: msg.error, timedOut: false });
      this.dequeue();
    }
  }

  private dequeue() {
    const next = this.queue.shift();
    if (next) next();
  }

  /** Mata el worker actual y lo recrea limpio (anti bucle infinito). */
  private async hardRestart() {
    this.worker?.terminate();

    this.readyPromise = null;
    await this.init();
  }

  /**
   * Ejecuta código Python. Las llamadas se encolan: nunca hay dos ejecuciones
   * simultáneas sobre el mismo intérprete.
   * clean=true restaura las variables globales al terminar (ejercicios);
   * clean=false conserva el estado (terminal REPL).
   */
  async run(code: string, callbacks: RunCallbacks = {}, clean = true): Promise<RunResult> {
    await this.init();
    if (this.pending) {
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }
    return new Promise<RunResult>((resolve) => {
      const id = this.nextId++;
      const timer = setTimeout(async () => {
        const p = this.pending;
        this.pending = null;
        p?.resolve({
          ok: false,
          output: p.stdout,
          error: 'Tiempo agotado. ¿Tu programa tiene un bucle infinito?',
          timedOut: true,
        });
        await this.hardRestart();
        this.dequeue();
      }, RUN_TIMEOUT_MS);
      this.pending = { id, resolve, callbacks, stdout: '', timer };
      this.worker!.postMessage({ type: 'run', id, code, clean });
    });
  }
}

export const runner = new PyodideRunner();
