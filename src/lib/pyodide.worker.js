/* Worker clásico: carga Pyodide desde los assets locales y ejecuta código Python.
   Protocolo de mensajes:
   <- { type: 'init', baseURL }                     -> { type: 'ready' } | { type: 'error', error }
   <- { type: 'run', id, code, clean }              -> { type: 'stdout'|'stderr', id, text }*
                                                       { type: 'done', id } | { type: 'error', id, error }
   clean=true restaura el intérprete a su estado inicial tras ejecutar (ejercicios);
   clean=false conserva las variables (terminal REPL).
*/

let pyodide = null;
let currentRunId = null;

function cleanGlobals() {
  pyodide.runPython(`
for _k in list(globals().keys()):
    if _k not in __codice_baseline__ and _k != '__codice_baseline__':
        del globals()[_k]
`);
}

self.onmessage = async (event) => {
  const msg = event.data;

  if (msg.type === 'init') {
    try {
      const mod = await import(/* @vite-ignore */ msg.baseURL + 'pyodide.mjs');
      pyodide = await mod.loadPyodide({ indexURL: msg.baseURL });
      pyodide.setStdout({
        batched: (text) => self.postMessage({ type: 'stdout', id: currentRunId, text: text + '\n' }),
      });
      pyodide.setStderr({
        batched: (text) => self.postMessage({ type: 'stderr', id: currentRunId, text: text + '\n' }),
      });
      pyodide.runPython('__codice_baseline__ = set(globals().keys())');
      self.postMessage({ type: 'ready' });
    } catch (err) {
      self.postMessage({ type: 'error', error: String(err && err.message ? err.message : err) });
    }
    return;
  }

  if (msg.type === 'run') {
    if (!pyodide) {
      self.postMessage({ type: 'error', id: msg.id, error: 'Pyodide no está inicializado' });
      return;
    }
    currentRunId = msg.id;
    try {
      await pyodide.runPythonAsync(msg.code);
      if (msg.clean) cleanGlobals();
      self.postMessage({ type: 'done', id: msg.id });
    } catch (err) {
      if (msg.clean) {
        try { cleanGlobals(); } catch (_) { /* noop */ }
      }
      // Recortar el traceback interno de Pyodide y quedarnos con lo útil para el estudiante
      let text = String(err && err.message ? err.message : err);
      const marker = text.lastIndexOf('File "<exec>"');
      if (marker !== -1) {
        text = text.slice(marker);
      }
      self.postMessage({ type: 'error', id: msg.id, error: text });
    }
  }
};
