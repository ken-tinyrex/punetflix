import { Application, Container, Graphics, Rectangle, Sprite } from 'pixi.js';
import { byId, featured, films, rows, runtime, searchFilms } from './catalog.js';
import { continueWatching, getProgress, inList, myList, toggleList } from './store.js';
import { closePlayer, openPlayer } from './player.js';
import {
  button, C, cover, fadeTexture, gesture, GLOW_PAD, glowTexture, loadImage,
  logoTexture, onTap, reducedMotion, roundButton, roundedTexture, text,
} from './ui.js';

const HERO_SECONDS = 9;
const searchInput = document.querySelector('#search input');
const app = new Application();
const page = new Container();   // everything that scrolls
const header = new Container();
const overlay = new Container(); // film details

const tex = {};
let view = 'home';      // home | list | search
let L;                  // current layout measurements
let scroll = { y: 0, target: 0, max: 0 };
let strips = [];        // horizontally scrolling rows on this page
let hovered = new Set();
let hero = null;
let details = null;
let headerBg;

// ---------------------------------------------------------------- layout

function measure() {
  const w = app.screen.width;
  const h = app.screen.height;
  const pad = w < 700 ? 16 : w < 1200 ? 32 : 56;
  const gap = w < 700 ? 10 : 16;
  const across = w < 480 ? 1.6 : w < 700 ? 2.3 : w < 1000 ? 3.3 : w < 1500 ? 4.4 : 5.4;
  const cardW = Math.floor((w - pad - gap * Math.floor(across)) / across);
  document.documentElement.style.setProperty('--pad', `${pad}px`);
  const safeTop = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-top')) || 0;
  return { w, h, pad, gap, cardW, cardH: Math.round((cardW * 9) / 16), narrow: w < 700, top: safeTop + 72, safeTop };
}

function build() {
  L = measure();
  app.stage.hitArea = new Rectangle(0, 0, L.w, L.h);
  for (const c of page.removeChildren()) c.destroy({ children: true });
  strips = [];
  hovered.clear();
  hero = null;

  let bottom;
  if (view === 'home') bottom = buildHome();
  else if (view === 'list') {
    bottom = buildGrid('My List', myList(), 'Your list is empty.', 'Open any film and choose Add to My List to keep it here.');
  } else {
    const query = searchInput.value.trim();
    bottom = buildGrid(`Results for “${query}”`, searchFilms(query), `Nothing matches “${query}”.`, 'Try a title, a genre like horror, or a year.');
  }

  scroll.max = Math.max(0, bottom + 40 - L.h);
  scroll.target = clamp(scroll.target, 0, scroll.max);
  scroll.y = clamp(scroll.y, 0, scroll.max);
  buildHeader();
  if (details) showDetails(details);
}

function buildHeader() {
  for (const c of header.removeChildren()) c.destroy({ children: true });
  const soft = new Sprite(tex.headerSoft);
  headerBg = new Sprite(tex.headerSolid);
  for (const s of [soft, headerBg]) {
    s.width = L.w;
    s.height = L.top + 28;
    header.addChild(s);
  }

  const mid = L.safeTop + 36;
  const brand = new Container();
  const mark = new Sprite(tex.logo);
  mark.setSize(44);
  mark.y = mid - 22;
  brand.addChild(mark);
  let x = L.pad - 4;
  brand.x = x;
  // The narrowest phones keep the mark alone so the navigation still fits.
  if (L.w >= 420) {
    const word = text('Punetflix', L.narrow ? 16 : 20, { display: true, weight: '700' });
    word.anchor.set(0, 0.5);
    word.position.set(50, mid);
    brand.addChild(word);
  }
  // A positive index puts the header ahead of the films in tab order.
  onTap(brand, 'Punetflix home', () => go('/')).tabIndex = 1;
  header.addChild(brand);
  x += brand.width + (L.narrow ? 16 : 36);

  for (const [name, label, path] of [['home', 'Home', '/'], ['list', 'My List', '/list']]) {
    const link = new Container();
    const active = view === name;
    const t = text(label, 16, { weight: '600', color: active ? C.text : C.muted });
    t.anchor.set(0, 0.5);
    t.position.set(10, mid);
    link.addChild(t);
    if (active) link.addChild(new Graphics().roundRect(10, mid + 15, t.width - 8, 3, 1.5).fill(C.magenta));
    link.x = x;
    link.hitArea = new Rectangle(0, mid - 22, t.width + 12, 44);
    onTap(link, label, () => go(path)).tabIndex = 1;
    header.addChild(link);
    x += t.width + 16;
  }
}

function buildHome() {
  let y = buildHero();
  const saved = myList();
  const watching = continueWatching();
  const all = [
    ...(watching.length ? [{ title: 'Continue watching', films: watching }] : []),
    ...(saved.length ? [{ title: 'My List', films: saved }] : []),
    ...rows,
  ];
  for (const row of all) y = buildRow(row, y);

  const note = text('Films stream from the Internet Archive under open licences or the public domain. Credits are on each film’s page.',
    14, { color: C.muted, wrap: Math.min(620, L.w - L.pad * 2) });
  note.position.set(L.pad, y + 12);
  page.addChild(note);
  return y + 12 + note.height;
}

// ---------------------------------------------------------------- hero

function buildHero() {
  const h = L.narrow
    ? clamp(L.h * 0.78, 420, 640)
    : clamp(Math.min(L.h * 0.82, L.w * 0.56), 360, 900);
  const root = new Container();
  const pictures = new Container();
  const clip = new Graphics().rect(0, 0, L.w, h).fill(C.black);
  pictures.mask = clip;
  const pictureH = L.narrow ? h * 0.74 : h;
  const slides = featured.map((film, i) => {
    const s = new Sprite(tex.hero[film.id]);
    cover(s, L.w, pictureH, film.hero.focus, 0.35);
    s.base = { x: s.x, y: s.y, scale: s.scale.x };
    s.alpha = i === 0 ? 1 : 0;
    pictures.addChild(s);
    return s;
  });

  const bottomFade = new Sprite(tex.heroBottom);
  bottomFade.width = L.w;
  bottomFade.height = pictureH + 1;
  root.addChild(clip, pictures, bottomFade);
  if (!L.narrow) {
    const side = new Sprite(tex.heroSide);
    side.width = L.w * 0.7;
    side.height = h;
    root.addChild(side);
  }
  const copy = new Container();
  root.addChild(copy);
  page.addChild(root);

  hero = { root, slides, copy, h, index: -1, clock: 0, held: false };
  showSlide(0);
  // Overlap the first row with the fade so the page reads as one surface.
  return h + (L.narrow ? 24 : 8);
}

function showSlide(index) {
  const film = featured[index];
  hero.index = index;
  hero.clock = 0;
  for (const c of hero.copy.removeChildren()) c.destroy({ children: true });

  const width = Math.min(L.narrow ? L.w - L.pad * 2 : L.w * 0.46, 620);
  const size = L.narrow ? 32 : clamp(L.w * 0.04, 32, 60);
  const title = text(film.title, size, { display: true, weight: '800', wrap: width });
  const meta = text(`${film.year}   ${runtime(film.minutes)}   ${film.genre}`, 15, { weight: '600', color: C.bright });
  const blurb = text(film.blurb, L.narrow ? 16 : 18, { wrap: Math.min(width, 480) });
  const play = button('Play', 'play', { primary: true, onPress: () => go(`/watch/${film.id}`) });
  const more = button('Details', null, { onPress: () => go(`/film/${film.id}`) });

  let y = 0;
  for (const [item, after] of [[title, 12], [meta, 8], [blurb, 20]]) {
    item.y = y;
    y += item.height + after;
  }
  play.y = more.y = y;
  more.x = play.boxWidth + 12;
  hero.copy.addChild(title, meta, blurb, play, more);

  const dots = new Container();
  featured.forEach((f, i) => {
    const dot = new Graphics().roundRect(0, 20, 28, 4, 2).fill(i === index ? C.magenta : { color: C.text, alpha: 0.4 });
    dot.x = i * 36;
    dot.hitArea = new Rectangle(-4, 0, 36, 44);
    onTap(dot, `Show ${f.title}`, () => { hero.held = true; showSlide(i); });
    dots.addChild(dot);
  });
  hero.copy.addChild(dots);
  if (L.narrow) dots.y = y + 52;
  else dots.position.set(L.w - L.pad * 2 - (featured.length * 36 - 8), y + 2);

  hero.copy.position.set(L.pad, hero.h - y - 48 - (L.narrow ? 44 : 40));
}

function updateHero(dt) {
  if (!hero) return;
  const still = reducedMotion.matches;
  if (!still && !hero.held && !details && scroll.y < hero.h * 0.5) {
    hero.clock += dt;
    if (hero.clock > HERO_SECONDS) showSlide((hero.index + 1) % featured.length);
  }
  hero.slides.forEach((s, i) => {
    s.alpha = approach(s.alpha, i === hero.index ? 1 : 0, 4, dt);
    s.visible = s.alpha > 0.005;
  });
  // Picture drifts slower than the page as you scroll away.
  if (!still) hero.slides.forEach((s) => (s.y = s.base.y + scroll.y * 0.25));
}

// ---------------------------------------------------------------- cards

function buildCard(film, w, h) {
  const card = new Container();
  const lift = new Container();
  const glow = new Sprite(tex.glow);
  glow.width = w * (1 + GLOW_PAD * 2);
  glow.height = h * (1 + GLOW_PAD * 2);
  glow.position.set(-w * GLOW_PAD, -h * GLOW_PAD);
  glow.alpha = 0;
  const picture = new Sprite(tex.card[film.id]);
  picture.setSize(w, h);
  lift.addChild(glow, picture);

  const p = getProgress(film.id);
  if (p) {
    const track = new Graphics()
      .roundRect(10, h - 14, w - 20, 4, 2).fill({ color: 0x000000, alpha: 0.7 })
      .roundRect(10, h - 14, Math.max(4, (w - 20) * p.ratio), 4, 2).fill(C.magenta);
    lift.addChild(track);
  }
  lift.pivot.set(w / 2, h / 2);
  lift.position.set(w / 2, h / 2);

  const name = text(film.title, 15, { weight: '600' });
  fit(name, w);
  name.y = h + 8;
  const meta = text(`${film.year}  ${runtime(film.minutes)}`, 13, { color: C.muted });
  meta.y = h + 30;
  card.addChild(lift, name, meta);
  card.hitArea = new Rectangle(0, 0, w, h + 50);
  card.parts = { lift, glow, on: false };

  onTap(card, `${film.title}, ${film.year}`, () => go(`/film/${film.id}`));
  const set = (on) => () => {
    card.parts.on = on;
    card.zIndex = on ? 1 : 0;
    hovered.add(card);
  };
  card.on('pointerover', (e) => e.pointerType !== 'touch' && set(true)());
  card.on('pointerout', set(false));
  card.on('focusin', () => { set(true)(); reveal(card); });
  card.on('focusout', set(false));
  return card;
}

/** Shortens a one-line label until it fits. */
function fit(label, max) {
  let value = label.text;
  while (label.width - 8 > max && value.length > 4) {
    value = value.slice(0, -1).trimEnd();
    label.text = `${value}…`;
  }
}

function buildRow({ title, films: items }, y) {
  const heading = text(title, L.narrow ? 18 : 21, { weight: '700' });
  heading.position.set(L.pad, y);
  page.addChild(heading);

  const top = y + (L.narrow ? 36 : 44);
  const row = new Container();
  row.y = top;
  const strip = new Container();
  strip.sortableChildren = true;
  row.addChild(strip);
  page.addChild(row);

  items.forEach((film, i) => {
    const card = buildCard(film, L.cardW, L.cardH);
    card.x = L.pad + i * (L.cardW + L.gap);
    strip.addChild(card);
  });

  const content = L.pad * 2 + items.length * (L.cardW + L.gap) - L.gap;
  const s = { row, strip, top, bottom: top + L.cardH + 56, x: 0, target: 0, max: Math.max(0, content - L.w), velocity: 0 };
  if (s.max > 0 && matchMedia('(hover: hover)').matches) {
    const step = Math.max(1, Math.floor((L.w - L.pad * 2) / (L.cardW + L.gap))) * (L.cardW + L.gap);
    const move = (dir) => () => (s.target = clamp(s.target + dir * step, 0, s.max));
    s.prev = roundButton('left', `Scroll ${title} back`, move(-1));
    s.next = roundButton('right', `Scroll ${title} forward`, move(1));
    s.prev.position.set(Math.max(26, L.pad / 2), L.cardH / 2);
    s.next.position.set(L.w - Math.max(26, L.pad / 2), L.cardH / 2);
    row.addChild(s.prev, s.next);
  }
  strips.push(s);
  return s.bottom + (L.narrow ? 14 : 22);
}

function buildGrid(title, items, emptyTitle, emptyHint) {
  const top = L.top + 28;
  const width = L.w - L.pad * 2;
  if (!items.length) {
    const mark = new Sprite(tex.logo);
    mark.anchor.set(0.5);
    mark.setSize(120);
    mark.alpha = 0.5;
    mark.position.set(L.w / 2, Math.max(top + 60, L.h * 0.34));
    const a = text(emptyTitle, 22, { weight: '700', wrap: width });
    const b = text(emptyHint, 16, { color: C.muted, wrap: Math.min(width, 420) });
    a.style.align = b.style.align = 'center';
    a.anchor.set(0.5, 0);
    b.anchor.set(0.5, 0);
    a.position.set(L.w / 2, mark.y + 76);
    b.position.set(L.w / 2, a.y + a.height + 4);
    const browse = button('Browse films', null, { primary: true, onPress: () => { searchInput.value = ''; go('/'); } });
    browse.position.set((L.w - browse.boxWidth) / 2, b.y + b.height + 20);
    page.addChild(mark, a, b, browse);
    return browse.y + 48;
  }

  const heading = text(title, L.narrow ? 24 : 32, { display: true, weight: '700', wrap: width });
  heading.position.set(L.pad, top);
  const grid = new Container();
  grid.sortableChildren = true;
  page.addChild(heading, grid);

  const cols = Math.max(2, Math.floor((width + L.gap) / (230 + L.gap)));
  const w = Math.floor((width - L.gap * (cols - 1)) / cols);
  const h = Math.round((w * 9) / 16);
  const y0 = top + heading.height + 24;
  items.forEach((film, i) => {
    const card = buildCard(film, w, h);
    card.position.set(L.pad + (i % cols) * (w + L.gap), y0 + Math.floor(i / cols) * (h + 72));
    grid.addChild(card);
  });
  return y0 + Math.ceil(items.length / cols) * (h + 72);
}

/** Brings a keyboard-focused card on screen. */
function reveal(card) {
  const s = strips.find((r) => r.strip === card.parent);
  if (s) s.target = clamp(s.target, card.x + L.cardW + L.pad - L.w, card.x - L.pad);
  const top = s ? s.top - 50 : card.y - 20;
  const bottom = s ? s.bottom : card.y + card.hitArea.height + 20;
  scroll.target = clamp(clamp(scroll.target, bottom - L.h, top - L.top), 0, scroll.max);
}

// ---------------------------------------------------------------- details

function hideDetails() {
  details = null;
  document.body.classList.remove('details-open');
  for (const c of overlay.removeChildren()) c.destroy({ children: true });
  page.accessibleChildren = header.accessibleChildren = true;
}

function showDetails(film) {
  hideDetails();
  details = film;
  document.body.classList.add('details-open');
  page.accessibleChildren = header.accessibleChildren = false;
  const close = () => go(basePath());

  const shade = new Graphics().rect(0, 0, L.w, L.h).fill({ color: 0x000000, alpha: 0.78 });
  shade.eventMode = 'static';
  shade.on('pointertap', () => !gesture.moved && close());

  // Short, wide screens (phones on their side) put the picture beside the text.
  const sideways = L.h < 560 && L.w > L.h;
  const w = Math.min(L.w - (L.narrow ? 24 : 64), sideways ? 900 : 720);
  const picW = sideways ? Math.round(w * 0.42) : w;
  const inset = L.narrow || sideways ? 20 : 32;
  const textW = (sideways ? w - picW : w) - inset * 2;

  const body = new Container();
  const title = text(film.title, L.narrow || sideways ? 22 : 32, { display: true, weight: '700', wrap: textW - (sideways ? 40 : 0) });
  const p = getProgress(film.id);
  const meta = text(`${film.year}   ${runtime(film.minutes)}   ${film.genre}`, 15, { weight: '600', color: C.bright });
  const blurb = text(film.blurb, 17, { wrap: textW });
  const play = button(p ? 'Resume' : 'Play', 'play', { primary: true, onPress: () => go(`/watch/${film.id}`) });
  const credit = text(film.credit, 13, { color: C.muted, wrap: textW });
  const actions = new Container();
  const saved = inList(film.id);
  const save = button(saved ? 'In My List' : 'Add to My List', saved ? 'check' : 'plus', {
    onPress: () => { toggleList(film.id); build(); },
  });
  if (play.boxWidth + 12 + save.boxWidth <= textW) save.x = play.boxWidth + 12;
  else save.y = 58;
  actions.addChild(play, save);
  const actionsH = save.y + 48;

  let y = 0;
  for (const [item, height, after] of [
    [title, title.height, 8], [meta, meta.height, 8], [blurb, blurb.height, 20], [actions, actionsH, 16], [credit, credit.height, 0],
  ]) {
    item.y = y;
    y += height + after;
    body.addChild(item);
  }

  const picH = sideways
    ? Math.min(L.h - 24, y + inset * 2)
    : Math.round(Math.min((w * 9) / 16, Math.max(110, L.h - 32 - y - inset * 2)));
  const h = sideways ? picH : picH + y + inset * 2;

  const panel = new Container();
  const glow = new Sprite(tex.glow);
  glow.setSize(w * (1 + GLOW_PAD * 2), h * (1 + GLOW_PAD * 2));
  glow.position.set(-w * GLOW_PAD, -h * GLOW_PAD);
  glow.alpha = 0.55;
  const bg = new Graphics().roundRect(0, 0, w, h, 18).fill(C.panel);
  bg.eventMode = 'static';
  bg.on('pointertap', (e) => e.stopPropagation());
  const pictureBox = new Container();
  const picture = new Sprite(film.hero ? tex.hero[film.id] : tex.flat[film.id]);
  cover(picture, picW, picH, film.hero?.focus, 0.4);
  const mask = new Graphics().roundRect(0, 0, w, h, 18).fill(0xffffff);
  const edge = new Graphics().rect(0, 0, picW, picH).fill(0xffffff);
  picture.mask = edge;
  pictureBox.addChild(picture, edge);
  pictureBox.mask = mask;
  const x = roundButton('close', 'Close details', close);
  x.position.set(w - 34, 34);
  body.position.set(sideways ? picW + inset : inset, sideways ? inset : picH + inset);
  panel.addChild(glow, bg, pictureBox, mask, body, x);
  panel.position.set(Math.round((L.w - w) / 2), Math.round((L.h - h) / 2));
  overlay.addChild(shade, panel);
}

// ---------------------------------------------------------------- routes

const basePath = () => (view === 'list' ? '/list' : view === 'search' ? `/search/${encodeURIComponent(searchInput.value.trim())}` : '/');
const go = (path) => { location.hash = path; };

function setView(next) {
  if (next !== 'search') searchInput.value = '';
  const changed = next !== view;
  view = next;
  if (changed || next === 'search') scroll.y = scroll.target = 0;
}

function route() {
  const [, section = '', raw = ''] = location.hash.replace(/^#/, '').split('/');
  let arg = raw;
  try { arg = decodeURIComponent(raw); } catch { /* keep the raw text */ }
  const film = byId.get(arg);
  document.title = film ? `${film.title} · Punetflix` : 'Punetflix';

  if (section === 'watch' && film) {
    app.ticker.stop();
    openPlayer(film, () => go(basePath()));
    return;
  }
  closePlayer();
  app.ticker.start();
  hideDetails();
  if (section === 'film' && film) {
    build();
    showDetails(film);
    return;
  }
  if (section === 'list') setView('list');
  else if (section === 'search' && arg) {
    if (searchInput.value.trim() !== arg) searchInput.value = arg;
    setView('search');
  } else setView('home');
  build();
}

// ---------------------------------------------------------------- input

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** Frame-rate independent easing toward a target. */
const approach = (from, to, speed, dt) => (Math.abs(to - from) < 0.001 ? to : from + (to - from) * (1 - Math.exp(-speed * dt)));

const stripAt = (y) => strips.find((s) => y + scroll.y >= s.top && y + scroll.y <= s.bottom);

function setupInput() {
  const { stage, canvas } = app;
  stage.eventMode = 'static';
  let drag = null;

  stage.on('pointerdown', (e) => {
    gesture.moved = false;
    if (details) return;
    const strip = stripAt(e.global.y);
    drag = { x: e.global.x, y: e.global.y, fromY: scroll.y, strip, fromX: strip?.x, axis: null, vx: 0, vy: 0, t: performance.now() };
    // Touching a moving page stops it.
    scroll.target = scroll.y;
    if (strip) strip.target = strip.x;
  });
  stage.on('globalpointermove', (e) => {
    if (!drag) return;
    const dx = e.global.x - drag.x;
    const dy = e.global.y - drag.y;
    if (!drag.axis) {
      if (Math.hypot(dx, dy) < 8) return;
      gesture.moved = true;
      drag.axis = Math.abs(dx) > Math.abs(dy) && drag.strip ? 'x' : 'y';
    }
    const now = performance.now();
    const dt = Math.max(1, now - drag.t) / 1000;
    drag.t = now;
    if (drag.axis === 'x') {
      const next = clamp(drag.fromX - dx, 0, drag.strip.max);
      drag.vx = drag.vx * 0.6 + ((next - drag.strip.x) / dt) * 0.4;
      drag.strip.x = drag.strip.target = next;
    } else {
      const next = clamp(drag.fromY - dy, 0, scroll.max);
      drag.vy = drag.vy * 0.6 + ((next - scroll.y) / dt) * 0.4;
      scroll.y = scroll.target = next;
    }
  });
  const end = () => {
    if (drag && performance.now() - drag.t < 80) {
      if (drag.axis === 'x') drag.strip.target = clamp(drag.strip.x + drag.vx * 0.3, 0, drag.strip.max);
      if (drag.axis === 'y') scroll.target = clamp(scroll.y + drag.vy * 0.35, 0, scroll.max);
    }
    drag = null;
  };
  stage.on('pointerup', end).on('pointerupoutside', end).on('pointercancel', end);

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (details) return;
    const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? L.h : 1;
    const sideways = e.shiftKey ? e.deltaY || e.deltaX : e.deltaX;
    if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      const s = stripAt(e.offsetY);
      if (s) s.target = clamp(s.target + sideways * unit, 0, s.max);
    } else scroll.target = clamp(scroll.target + e.deltaY * unit, 0, scroll.max);
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (document.querySelector('#player').open || e.target === searchInput) return;
    if (e.key === 'Escape' && details) return go(basePath());
    if (e.key === '/' && !details) { e.preventDefault(); searchInput.focus(); return; }
    if (details) return;
    const jump = { ArrowDown: 120, ArrowUp: -120, PageDown: L.h * 0.85, PageUp: -L.h * 0.85, Home: -Infinity, End: Infinity }[e.key];
    if (jump) { e.preventDefault(); scroll.target = clamp(scroll.target + jump, 0, scroll.max); }
  });

  searchInput.addEventListener('input', () => {
    const q = searchInput.value.trim();
    // Typing replaces the entry so Back leaves search in one step.
    const path = q ? `#/search/${encodeURIComponent(q)}` : '#/';
    if (view === 'search') history.replaceState(null, '', path);
    else history.pushState(null, '', path);
    route();
  });
  searchInput.form.addEventListener('submit', (e) => { e.preventDefault(); searchInput.blur(); });
  window.addEventListener('hashchange', route);
}

function tick({ deltaMS }) {
  const dt = Math.min(deltaMS, 50) / 1000;
  const ease = reducedMotion.matches ? 1000 : 14;
  scroll.y = approach(scroll.y, scroll.target, ease, dt);
  page.y = -scroll.y;
  headerBg.alpha = clamp(scroll.y / 160, 0, 1);

  for (const s of strips) {
    s.x = approach(s.x, s.target, ease, dt);
    s.strip.x = -s.x;
    s.row.visible = s.bottom > scroll.y - 100 && s.top < scroll.y + L.h + 100;
    if (s.prev) {
      s.prev.visible = s.target > 1;
      s.next.visible = s.target < s.max - 1;
    }
  }
  for (const card of hovered) {
    const { lift, glow, on } = card.parts;
    glow.alpha = approach(glow.alpha, on ? 0.9 : 0, 12, dt);
    const s = approach(lift.scale.x, on && !reducedMotion.matches ? 1.05 : 1, 12, dt);
    lift.scale.set(s);
    if (!on && glow.alpha === 0 && s === 1) hovered.delete(card);
  }
  updateHero(dt);
}

// ---------------------------------------------------------------- start

async function start() {
  const splash = document.querySelector('#splash');
  const holder = document.querySelector('#stage');
  await app.init({
    resizeTo: holder,
    background: C.black,
    antialias: true,
    autoDensity: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    preference: 'webgl',
  });
  holder.append(app.canvas);

  const [logo, cards, heroes] = await Promise.all([
    loadImage(`${import.meta.env.BASE_URL}logo.svg`),
    Promise.all(films.map((f) => loadImage(f.card))),
    Promise.all(featured.map((f) => loadImage(f.hero.image))),
    // Pixi draws text once, so the fonts must be ready first.
    ...['700 20px "Unbounded Variable"', '500 16px "Figtree Variable"'].map((f) => document.fonts.load(f)),
  ]);
  tex.logo = logoTexture(logo);
  tex.card = Object.fromEntries(films.map((f, i) => [f.id, roundedTexture(cards[i])]));
  tex.flat = Object.fromEntries(films.map((f, i) => [f.id, Sprite.from(cards[i]).texture]));
  tex.hero = Object.fromEntries(featured.map((f, i) => [f.id, Sprite.from(heroes[i]).texture]));
  tex.glow = glowTexture();
  tex.headerSoft = fadeTexture([[0, 0.7], [0.5, 0.4], [1, 0]]);
  tex.headerSolid = fadeTexture([[0, 1], [0.7, 0.97], [1, 0]]);
  tex.heroBottom = fadeTexture([[0, 0], [0.45, 0], [0.8, 0.75], [1, 1]]);
  tex.heroSide = fadeTexture([[0, 0.9], [0.4, 0.65], [1, 0]], true);

  app.stage.addChild(page, header, overlay);
  setupInput();
  route();
  app.renderer.on('resize', build);
  app.ticker.add(tick);
  document.body.classList.add('ready');
  splash.classList.add('done');
}

start().catch((err) => {
  console.error(err);
  const splash = document.querySelector('#splash');
  splash.setAttribute('role', 'alert');
  splash.textContent = 'Punetflix couldn’t start. Check that WebGL is on in your browser, then reload the page.';
});
