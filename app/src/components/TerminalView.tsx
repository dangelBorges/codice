import { useEffect, useRef, useState } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import { Loader2 } from 'lucide-react';
import { runner } from '@/lib/pyodideRunner';

/**
 * Terminal Python (REPL) ejecutada por Pyodide, 100% local.
 * El estado del intérprete se conserva entre líneas: es un REPL de verdad.
 */
export function TerminalView() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const small = window.innerWidth < 480;
    const term = new Terminal({
      fontFamily: "'JetBrains Mono', Consolas, Menlo, monospace",
      fontSize: small ? 12 : 14,
      lineHeight: 1.3,
      cursorBlink: true,
      theme: {
        background: '#050E15',
        foreground: '#DCEAF0',
        cursor: '#00D9F5',
        selectionBackground: '#16303F',
        green: '#55D69A',
        yellow: '#F2B84B',
        red: '#F15D65',
      },
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(containerRef.current!);
    fit.fit();

    const onResize = () => fit.fit();
    window.addEventListener('resize', onResize);

    const gold = (s: string) => `\x1b[33m${s}\x1b[0m`;
    const red = (s: string) => `\x1b[31m${s}\x1b[0m`;
    const dim = (s: string) => `\x1b[90m${s}\x1b[0m`;

    if (small) {
      term.writeln(gold('  ╔═══════════════════════╗'));
      term.writeln(gold('  ║  Terminal del Códice  ║'));
      term.writeln(gold('  ║     Python · REPL     ║'));
      term.writeln(gold('  ╚═══════════════════════╝'));
    } else {
      term.writeln(gold('  ╔═══════════════════════════════════════╗'));
      term.writeln(gold('  ║   Terminal del Códice · Python REPL   ║'));
      term.writeln(gold('  ╚═══════════════════════════════════════╝'));
    }
    term.writeln('');
    term.writeln(dim('  Escribe Python y pulsa Enter.'));
    term.writeln(dim('  Las variables se conservan.'));
    term.writeln(dim(small ? '  Ej: 2 + 2 · print("Hola")' : '  Ejemplos: 2 + 2 · nombre = "Aria" · print(f"Hola {nombre}")'));
    term.writeln('');

    let line = '';
    let busy = true;

    const prompt = () => term.write('\x1b[33m>>> \x1b[0m');
    term.writeln(dim('  Despertando al intérprete…'));
    runner
      .init()
      .then(() => {
        setStatus('ready');
        busy = false;
        term.writeln(dim('  Intérprete listo.\r\n'));
        prompt();
      })
      .catch(() => {
        setStatus('error');
        term.writeln(red('  No se pudo cargar el intérprete.'));
      });

    const writeResult = (text: string, isErr = false) => {
      const t = text.endsWith('\n') ? text.slice(0, -1) : text;
      t.split('\n').forEach((l) => term.writeln(isErr ? red(l) : l));
    };

    const runLine = async (src: string) => {
      busy = true;
      term.write('\r\n');
      // Intentar evaluar como expresión para mostrar su valor; si no, ejecutar como sentencia
      const wrapped =
        `try:\n` +
        `    __r = eval(${JSON.stringify(src)})\n` +
        `except SyntaxError:\n` +
        `    exec(${JSON.stringify(src)})\n` +
        `else:\n` +
        `    if __r is not None:\n` +
        `        print(repr(__r))`;
      const result = await runner.run(wrapped, {}, false);
      if (result.output) writeResult(result.output);
      if (result.error) writeResult(result.error, true);
      busy = false;
      prompt();
    };

    const disposable = term.onData((data) => {
      if (busy) return;
      for (const ch of data) {
        if (ch === '\r') {
          const src = line.trim();
          line = '';
          if (src) void runLine(src);
          else {
            term.write('\r\n');
            prompt();
          }
        } else if (ch === '\x7f') {
          if (line.length > 0) {
            line = line.slice(0, -1);
            term.write('\b \b');
          }
        } else if (ch >= ' ') {
          line += ch;
          term.write(ch);
        }
      }
    });

    return () => {
      window.removeEventListener('resize', onResize);
      disposable.dispose();
      term.dispose();
    };
  }, []);

  return (
    <main className="mx-auto flex h-[calc(100dvh-3.5rem-var(--tabbar-h,0px))] max-w-5xl flex-col px-3 py-3 sm:px-4 sm:py-4">
      <div className="flex items-center gap-3 pb-3">
        <h1 className="font-display text-xl">Terminal</h1>
        {status === 'loading' && (
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Cargando intérprete…
          </span>
        )}
      </div>
      <div
        ref={containerRef}
        className="min-h-0 flex-1 overflow-hidden border border-[var(--linea)] bg-[#050E15] px-3 py-3"
        aria-label="Terminal interactiva de Python"
      />
      <p className="pt-3 text-xs text-muted-foreground">
        Aquí experimentas libremente: nada se evalúa y nada se rompe. La terminal del escritorio
        (con archivos y comandos del sistema) llegará con la versión instalable.
      </p>
    </main>
  );
}
