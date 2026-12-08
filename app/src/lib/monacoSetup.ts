/**
 * Configura Monaco para trabajar 100% local (sin CDN) y define el tema "códice".
 */
import * as monaco from 'monaco-editor';
// El exports-map de monaco-editor reescribe "./*" → "./esm/vs/*.js"
import editorWorker from 'monaco-editor/editor/editor.worker?worker';
import { loader } from '@monaco-editor/react';

(self as unknown as { MonacoEnvironment: unknown }).MonacoEnvironment = {
  getWorker: () => new editorWorker(),
};

monaco.editor.defineTheme('codice-dark', {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'keyword', foreground: '00d9f5' },
    { token: 'keyword.control', foreground: '00d9f5' },
    { token: 'string', foreground: 'f2b84b' },
    { token: 'string.escape', foreground: 'e09a3a' },
    { token: 'number', foreground: '55d69a' },
    { token: 'comment', foreground: '5e8296' },
    { token: 'identifier', foreground: 'dceaf0' },
    { token: 'delimiter', foreground: '7fa3b5' },
  ],
  colors: {
    'editor.background': '#071018',
    'editor.foreground': '#DCEAF0',
    'editor.lineHighlightBackground': '#0B1E2A',
    'editorLineNumber.foreground': '#3A5A6C',
    'editorLineNumber.activeForeground': '#00D9F5',
    'editorCursor.foreground': '#00D9F5',
    'editor.selectionBackground': '#16303F',
    'editor.inactiveSelectionBackground': '#102A38',
    'editorIndentGuide.background1': '#102A38',
    'editorWidget.background': '#0A1B27',
    'editorWidget.border': '#1D3D4F',
  },
});

loader.config({ monaco });
