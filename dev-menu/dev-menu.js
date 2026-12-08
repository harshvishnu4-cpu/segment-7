// DEV MENU — for testing only. A hamburger button in the top left corner that lists every
// page of the module, marks the page you are on, and jumps to any page.
//
// Everything it needs is in this folder (this file and dev-menu.css).
// TO REMOVE IT: delete the "dev-menu" folder and the one line in index.html that loads this file.
//
// It talks to the app only through window.__seg7 (stages, where(), jump()) and the
// "seg7:place" event, which the app sends whenever the page changes.

// Short names for the pages of each stage. A page with no name here shows as "Screen N".
const PAGES = {
  '7.1': ['Stop 1 (narrator)', 'Stop 2', 'Stop 3', 'Teaching card', 'Full run'],
  '7.2': ['Intro', 'Scene A: ask', 'Scene A: answer', 'Teaching card', 'Scenes B, C, D'],
  '7.3': ['Intro', 'Call A, gap 1', 'Call A, gap 2', 'Teaching card', 'Call B', 'Call C'],
  '7.4': ['Sentence 1', 'Teaching pop-up', 'Sentence 2', 'Sentence 3', 'Sentence 4', 'Sentence 5', 'Word cards'],
  '7.5': ['Part A: delivery call', 'Checklist', 'Part B: charger', 'Part C: auto driver'],
  '7.6': ['Sana’s call', 'Teaching pop-up', 'Answer 1', 'Answer 2', 'Answer 3', 'End of call'],
  '7.7': ['Reply 1', 'Reply 2', 'Reply 3', 'Reply 4', 'End card'],
};

const el = (tag, attrs = {}, ...kids) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v === true) node.setAttribute(k, ''); else if (v !== false && v != null) node.setAttribute(k, v); }
  node.append(...kids.flat().filter((k) => k != null));
  return node;
};

/** The app starts a moment after this file is read: wait until it is there. */
function appReady() {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    (function look() {
      const app = window.__seg7;
      if (app?.jump && app?.where && app?.stages) return resolve(app);
      if (Date.now() - started > 15000) return reject(new Error('dev menu: the app did not start'));
      setTimeout(look, 40);
    })();
  });
}

function mount(app) {
  // this folder's own stylesheet
  document.head.append(el('link', { rel: 'stylesheet', href: new URL('./dev-menu.css', import.meta.url).href }));
  document.documentElement.classList.add('has-dev-menu'); // makes room for the button in the top bar

  const pages = app.stages.flatMap((s) => Array.from({ length: s.screens }, (_, k) => ({ stage: s.id, screen: k })));
  const same = (a, b) => (!a && !b) || (!!a && !!b && a.stage === b.stage && a.screen === b.screen);
  let open = false;

  // ----- the button -----
  const toggle = el('button', { type: 'button', class: 'dev-menu-button', 'aria-label': 'Dev menu: go to a page', 'aria-expanded': 'false', 'aria-controls': 'dev-menu-panel', title: 'Dev menu (testing only)' },
    el('span', { class: 'dev-menu-bars', 'aria-hidden': 'true' }, el('i'), el('i'), el('i')));

  // ----- the list of pages -----
  const item = (label, place, no = null) => {
    const b = el('button', { type: 'button', class: 'dev-menu-item' }, no ? el('span', { class: 'dev-menu-no', 'aria-hidden': 'true' }, no) : null, el('span', { class: 'dev-menu-label' }, label));
    b._place = place;
    b.addEventListener('click', () => { go(place); close(); });
    return b;
  };
  const home = item('Learning path', null);
  home.classList.add('dev-menu-home');
  const groups = app.stages.map((s) => el('section', { class: 'dev-menu-stage', 'data-stage': s.id },
    el('h3', { class: 'dev-menu-stage-name' }, el('span', { class: 'dev-menu-id' }, s.id), ' ', s.title),
    Array.from({ length: s.screens }, (_, k) => {
      const b = item(PAGES[s.id]?.[k] || `Screen ${k + 1}`, { stage: s.id, screen: k }, String(k + 1));
      b.setAttribute('aria-label', `${s.id}, page ${k + 1}: ${PAGES[s.id]?.[k] || 'Screen ' + (k + 1)}`);
      return b;
    })));

  // ----- switches that reload the page with a URL switch on or off -----
  const flags = app.flags || {};
  const check = (label, on, name, value) => {
    const box = el('input', { type: 'checkbox' });
    box.checked = on;
    box.addEventListener('change', () => {
      const url = new URL(location.href);
      if (box.checked) url.searchParams.set(name, value); else url.searchParams.delete(name);
      location.href = url.href;
    });
    return el('label', { class: 'dev-menu-check' }, box, ' ', label);
  };
  const panel = el('nav', { class: 'dev-menu-panel', id: 'dev-menu-panel', 'aria-label': 'Dev menu: pages', hidden: true },
    el('p', { class: 'dev-menu-title' }, 'Go to a page', el('span', { class: 'dev-menu-tag' }, 'testing only')),
    home, groups,
    el('div', { class: 'dev-menu-foot' },
      check('Fast (no audio or waits)', !!flags.fast, 'fast', '1'),
      check('Type instead of mic', flags.speech === 'typed', 'speech', 'typed'),
      el('p', { class: 'dev-menu-note' }, 'Alt + ← or → moves one page.')));
  const root = el('div', { class: 'dev-menu' }, toggle, panel);
  document.body.append(root);

  // ----- behaviour -----
  function go(place) {
    if (place) app.jump(place.stage, place.screen);
    else location.hash = '#/';
  }
  /** Marks the page you are on. */
  function mark() {
    const at = app.where();
    for (const b of panel.querySelectorAll('.dev-menu-item')) {
      const on = same(b._place, at);
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
    for (const g of groups) g.classList.toggle('active', !!at && g.dataset.stage === at.stage);
  }
  function show() {
    if (open) return;
    open = true;
    panel.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    root.classList.add('open');
    mark();
    panel.querySelector('.dev-menu-item.active')?.scrollIntoView({ block: 'center' });
  }
  function close({ focus = false } = {}) {
    if (!open) return;
    open = false;
    panel.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    root.classList.remove('open');
    if (focus) toggle.focus();
  }
  function step(by) {
    const at = app.where();
    const i = at ? pages.findIndex((p) => same(p, at)) : (by > 0 ? -1 : pages.length);
    if (pages[i + by]) go(pages[i + by]);
  }

  toggle.addEventListener('click', () => (open ? close() : show()));
  // a click or tap anywhere outside the menu closes it
  document.addEventListener('pointerdown', (e) => { if (open && !root.contains(e.target)) close(); }, true);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && open) { e.preventDefault(); close({ focus: true }); return; }
    if (!e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  });
  window.addEventListener('seg7:place', mark);
  window.addEventListener('hashchange', mark);
  mark();
}

appReady().then(mount).catch((err) => console.warn(String(err.message || err)));
