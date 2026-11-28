// ومضة — مصنع محرر الكود (CodeMirror) المشترك
import { EditorView, basicSetup } from 'codemirror';
import { Compartment } from '@codemirror/state';
import { keymap } from '@codemirror/view';
import { cpp } from '@codemirror/lang-cpp';
import { python } from '@codemirror/lang-python';
import { oneDark } from '@codemirror/theme-one-dark';

export type Lang = 'cpp' | 'python';
export interface CodeEditor {
  view: EditorView;
  get(): string;
  set(code: string): void;
  setLang(l: Lang): void;
}

const langExt = (l: Lang) => (l === 'cpp' ? cpp() : python());

export function createEditor(parent: HTMLElement, opts: { lang: Lang; doc?: string; onChange?: (code: string) => void; onRun?: () => void; fill?: boolean }): CodeEditor {
  const lc = new Compartment();
  const view = new EditorView({
    parent,
    doc: opts.doc ?? '',
    extensions: [
      basicSetup, lc.of(langExt(opts.lang)), oneDark,
      keymap.of([{ key: 'Mod-Enter', run: () => { opts.onRun?.(); return true; } }]),
      EditorView.updateListener.of((u) => { if (u.docChanged) opts.onChange?.(u.state.doc.toString()); }),
      ...(opts.fill ? [EditorView.theme({ '&': { height: '100%', fontSize: '13px' }, '.cm-scroller': { fontFamily: '"JetBrains Mono", monospace' } })] : []),
    ],
  });
  view.dom.setAttribute('dir', 'ltr');
  return {
    view,
    get: () => view.state.doc.toString(),
    set: (code) => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: code ?? '' } }),
    setLang: (l) => view.dispatch({ effects: lc.reconfigure(langExt(l)) }),
  };
}
