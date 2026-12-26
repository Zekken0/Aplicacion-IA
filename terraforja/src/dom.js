export function h(tag, props = {}, ...kids) {
  const [t, ...cls] = tag.split('.'), e = document.createElement(t || 'div');
  if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className += ` ${v}`; else if (k === 'style') e.style.cssText = v;
    else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(3).filter((c) => c !== null && c !== undefined && c !== false));
  return e;
}
const ICONS = {
  select: 'M5 3l14 8-6 2-3 6z', sculpt: 'M2 19l6-10 4 6 3-4 7 8z', paint: 'M4 20c0-4 2-5 4-5s3 1 3 3-2 3-7 2zM10 14L19 4l2 2-9 10z', grass: 'M5 20c0-6-1-9-3-11M9 20c0-8 1-12 4-15M13 20c0-5 1-8 4-10M18 20c0-4 1-6 3-7M2 20h20', scatter: 'M7 14L3.5 14 7 8l3.500 6zM7 14v4M16 16h-5l5-10 5 10zM16 16v4', fx: 'M4 6h9M17 6h3M15 4v4M4 12h3M11 12h9M9 10v4M4 18h7M15 18h5M13 16v4', water: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM9 15a3 3 0 0 0 3 3',
  horizon: 'M2 18h20M2 18l5-8 3 4 5-9 7 13M2 21h20', path: 'M8 21c-3-6 9-7 5-12-2-2-3-3-1-6M15 21c-2-5 8-7 4-12-2-2-3-3-2-6', terrain: 'M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4', env: 'M12 7a5 5 0 100 10 5 5 0 000-10zM12 1.500v2M12 20.500v2M1.500 12h2M20.500 12h2M4.600 4.600L6 6M18 18l1.400 1.400M4.600 19.400L6 18M18 6l1.400-1.400',
  undo: 'M8 5L3 10l5 5M3 10h11a6 6 0 010 12h-3', redo: 'M16 5l5 5-5 5M21 10H10a6 6 0 000 12h3', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z', off: 'M3 3l18 18M6 7c-3 2-4 5-4 5s4 7 10 7c2 0 4-1 5-2M10 5c8-1 12 7 12 7l-2 3', lock: 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3', unlock: 'M6 11h12v9H6zM8 11V8a4 4 0 017-2.500', x: 'M5 5l14 14M19 5L5 19', play: 'M7 4l13 8-13 8z', help: 'M9 9a3 3 0 116 0c0 2-3 2-3 5M12 18v.1', dice: 'M4 4h16v16H4zM8.500 8.500v.1M15.500 15.500v.1M12 12v.1',
};
export const icon = (n, cls = 'icon') => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', ICONS[n]); s.append(p); return s; };

const clampN = (v, a, b) => Math.min(b, Math.max(a, v));
// Deslizador con número editable. `curve` reparte mejor los rangos grandes.
export function slider(label, value, { min, max, step = 0.01, curve = 1, unit = '' }, onchange) {
  const dec = step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step))), show = (v) => Number(v).toFixed(dec), to = (v) => ((clampN(v, min, max) - min) / (max - min)) ** (1 / curve), from = (p) => Math.round((min + (max - min) * p ** curve) / step) * step;
  const n = h('input', { type: 'number', min, max, step, value: show(value), 'aria-label': label }), r = h('input', { type: 'range', min: 0, max: 1, step: 0.001, value: to(value), 'aria-label': label });
  r.addEventListener('input', () => { const v = clampN(from(+r.value), min, max); n.value = show(v); onchange(v); });
  n.addEventListener('change', () => { const v = clampN(+n.value || 0, min, max); n.value = show(v); r.value = to(v); onchange(v); });
  const e = h('.field', {}, h('.lab', {}, h('span', {}, label, unit && h('span.note', {}, ` (${unit})`)), n), r);
  e.set = (v) => { n.value = show(v); r.value = to(v); }; return e;
}
export const check = (label, value, f) => h('label.check', {}, h('input', { type: 'checkbox', checked: value, onchange: (e) => f(e.target.checked) }), label);
export const color = (label, value, f) => h('label.lab', { style: 'display:flex;justify-content:space-between;align-items:center' }, label, h('input', { type: 'color', value, oninput: (e) => f(e.target.value) }));
export const select = (options, value, f, props = {}) => h('select', { ...props, onchange: (e) => f(e.target.value) }, Object.entries(options).map(([v, t]) => h('option', { value: v, selected: String(v) === String(value) }, t)));
export const seg = (options, value, f) => { const e = h('.seg', { role: 'group' }); for (const [v, t] of Object.entries(options)) e.append(h('button', { type: 'button', class: v === value ? 'on' : '', onclick: (ev) => { [...e.children].forEach((b) => b.classList.toggle('on', b === ev.currentTarget)); f(v); } }, t)); return e; };
export function dialog(title, body, { width, footer, onclose } = {}) {
  const d = h('dialog', { style: width ? `--w:${width}px` : '' }, h('header', {}, h('h2', {}, title), h('button.quiet', { title: 'Cerrar', 'aria-label': 'Cerrar', onclick: () => d.close() }, icon('x'))), h('.body', { tabIndex: -1, autofocus: true }, body), footer && h('footer', {}, footer));
  d.addEventListener('close', () => { d.remove(); onclose?.(); }); d.addEventListener('keydown', (e) => e.stopPropagation());
  document.body.append(d); d.showModal(); return d;
}
export const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
export async function busy(text, fn) {
  const e = h('.busy', { role: 'status' }, h('', {}, text)); document.body.append(e);
  document.querySelectorAll('dialog[open]').forEach((d) => d.append(e));
  await nextFrame(); await nextFrame();
  try { return await fn((t) => { e.firstChild.textContent = t; return nextFrame(); }); } finally { e.remove(); }
}
