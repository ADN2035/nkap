/* Petits outils d'interface : création d'éléments, icônes, feuilles modales, toasts, animations.
   Le texte venant de l'utilisateur passe toujours par textContent (jamais innerHTML). */
import { L } from './i18n.js';

const PROPS = new Set(['value', 'checked', 'disabled', 'hidden', 'selected', 'type']);

function appendChildren(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

/** h('button', { class: 'btn', onclick: fn }, 'Texte', autreNoeud) */
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  let deferredValue;
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'style' && typeof v === 'object') {
      // Les variables CSS (« --jar ») passent par setProperty.
      for (const [name, value] of Object.entries(v)) {
        if (name.startsWith('--')) el.style.setProperty(name, value);
        else el.style[name] = value;
      }
    }
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'value') deferredValue = v;
    else if (PROPS.has(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  appendChildren(el, children);
  if (deferredValue !== undefined) el.value = deferredValue; // après les <option>
  return el;
}

export function mount(node) {
  document.getElementById('app').replaceChildren(node);
  window.scrollTo(0, 0);
}

/* ---------- Icônes (tracés statiques) ---------- */

const ICONS = {
  today: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
  history: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="3.5" cy="6" r="1" fill="currentColor"/><circle cx="3.5" cy="12" r="1" fill="currentColor"/><circle cx="3.5" cy="18" r="1" fill="currentColor"/>',
  goals: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  settings: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  arrowUp: '<path d="M12 19V5M5.5 11.5L12 5l6.5 6.5"/>',
  chevronRight: '<path d="M9 5.5l6.5 6.5L9 18.5"/>',
  chevronLeft: '<path d="M15 5.5L8.5 12l6.5 6.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  sparkle: '<path fill="currentColor" stroke="none" d="M12 2.5c.6 4.9 3.6 8 8.5 9.5-4.9 1.5-7.9 4.6-8.5 9.5-.6-4.9-3.6-8-8.5-9.5 4.9-1.5 7.9-4.6 8.5-9.5z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  cloud: '<path d="M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 9.5a4.5 4.5 0 0 0 0 9z"/>',
  device: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  jars: '<rect x="3.5" y="8.5" width="7.5" height="12" rx="2.2"/><rect x="13" y="5" width="7.5" height="15.5" rx="2.2"/><path d="M5 5.5h4.5M14.5 2h4.5"/>',
  doc: '<path d="M7 2.8h7l4.5 4.5v12.4a1.5 1.5 0 0 1-1.5 1.5H7a1.5 1.5 0 0 1-1.5-1.5V4.3A1.5 1.5 0 0 1 7 2.8z"/><path d="M13.5 3v4.8h4.8M9 13h6M9 16.5h6"/>',
  repeat: '<path d="M4 11V9.5A3.5 3.5 0 0 1 7.5 6H19M16 3l3 3-3 3M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H5M8 21l-3-3 3-3"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  move: '<path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/>',
};

export function icon(name, className = 'icon') {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  return t.content.firstElementChild;
}

/** Le logo : un anneau presque fermé, comme une jauge. */
/** Six pots, remplis à des niveaux différents. */
export function logo(className = 'logo') {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="${className}" viewBox="0 0 64 64" aria-hidden="true"><rect x="6.5" y="15" width="6" height="34" rx="3" fill="#fff" fill-opacity=".14"/><rect class="pot" x="6.5" y="22.48" width="6" height="26.52" rx="3" fill="#0A84FF"/><rect x="15.5" y="15" width="6" height="34" rx="3" fill="#fff" fill-opacity=".14"/><rect class="pot" x="15.5" y="31.32" width="6" height="17.68" rx="3" fill="#34C759"/><rect x="24.5" y="15" width="6" height="34" rx="3" fill="#fff" fill-opacity=".14"/><rect class="pot" x="24.5" y="27.24" width="6" height="21.76" rx="3" fill="#AF52DE"/><rect x="33.5" y="15" width="6" height="34" rx="3" fill="#fff" fill-opacity=".14"/><rect class="pot" x="33.5" y="34.72" width="6" height="14.28" rx="3" fill="#00C7BE"/><rect x="42.5" y="15" width="6" height="34" rx="3" fill="#fff" fill-opacity=".14"/><rect class="pot" x="42.5" y="25.2" width="6" height="23.8" rx="3" fill="#FF9500"/><rect x="51.5" y="15" width="6" height="34" rx="3" fill="#fff" fill-opacity=".14"/><rect class="pot" x="51.5" y="37.44" width="6" height="11.56" rx="3" fill="#FF2D55"/></svg>`;
  return t.content.firstElementChild;
}

/* ---------- Feuilles modales ---------- */

/** Ouvre une feuille. `build(close)` renvoie son contenu. Renvoie la fonction de fermeture.
    `locked()` vrai : ni le fond ni le geste « retour » ne la ferment (seul `close()` le fait). */
export function openSheet(build, { onClose, locked = () => false } = {}) {
  const dialog = h('dialog', { class: 'sheet' });
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    dialog.classList.add('closing');
    setTimeout(() => {
      dialog.close();
      dialog.remove();
      onClose?.();
    }, reducedMotion() ? 0 : 220);
  };
  dialog.append(h('div', { class: 'sheet-inner' }, h('div', { class: 'grabber', 'aria-hidden': 'true' }), build(close)));
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog && !locked()) close();
  });
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (!locked()) close();
  });
  // Android ferme quand même la feuille au deuxième « retour », sans passer par close().
  dialog.addEventListener('close', () => {
    if (closed) return;
    if (locked()) return dialog.showModal();
    closed = true;
    dialog.remove();
    onClose?.();
  });
  document.body.append(dialog);
  dialog.showModal();
  return close;
}

export function confirmSheet({ title, message, confirmLabel = L('Confirmer', 'Confirm'), destructive = false }) {
  return new Promise((resolve) => {
    let answer = false;
    openSheet(
      (close) =>
        h(
          'div',
          { class: 'sheet-body' },
          h('h2', { class: 'sheet-title', text: title }),
          message && h('p', { class: 'sheet-text', text: message }),
          h('div', { class: 'stack' },
            h('button', { class: `btn ${destructive ? 'btn-destructive' : 'btn-primary'}`, type: 'button', onclick: () => { answer = true; close(); } }, confirmLabel),
            h('button', { class: 'btn btn-plain', type: 'button', onclick: close }, L('Annuler', 'Cancel'))
          )
        ),
      { onClose: () => resolve(answer) }
    );
  });
}

/* ---------- Retours visuels ---------- */

export function toast(message) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = h('div', { class: 'toast', role: 'status' });
    document.body.append(el);
  }
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.remove('show'), 2600);
}

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Fait défiler un nombre jusqu'à sa valeur. */
export function countUp(el, from, to, format, duration = 700) {
  if (reducedMotion() || from === to) {
    el.textContent = format(to);
    return;
  }
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = format(from + (to - from) * eased);
    if (t < 1 && el.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Enregistre un fichier dans les téléchargements. L'adresse reste valable une minute : certains
    navigateurs Android la lisent après le clic. */
export function saveFile(blob, name) {
  const href = URL.createObjectURL(blob);
  const a = h('a', { href, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 60_000);
}

/** Met un bouton en attente (« Chiffrement… ») ; renvoie la fonction qui le rétablit. */
export function busy(button, label) {
  const previous = [...button.childNodes];
  button.disabled = true;
  button.replaceChildren(h('span', { class: 'shimmer-light', text: label }));
  return () => {
    button.disabled = false;
    button.replaceChildren(...previous);
  };
}
