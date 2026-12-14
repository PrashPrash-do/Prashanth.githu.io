// Runs the project's own Python file in the browser with Pyodide. Nothing typed here is uploaded.
const BASE = 'https://cdn.jsdelivr.net/pyodide/v0.29.5/full/';
let ready;
export function python(file) {
  ready ??= (async () => {
    const { loadPyodide } = await import(BASE + 'pyodide.mjs');
    const py = await loadPyodide({ indexURL: BASE });
    const src = await (await fetch(file)).text();
    py.FS.writeFile(file, src);
    py.runPython(`import sys; sys.path.insert(0, '.')`);
    return py;
  })().catch((e) => { ready = undefined; throw e; });
  return ready;
}
export const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text ?? '', className: cls ?? '' });
