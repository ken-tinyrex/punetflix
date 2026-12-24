// Small drawing helpers shared by every part of the Pixi interface.
import { CanvasSource, Container, FillGradient, Graphics, Text, Texture } from 'pixi.js';

export const C = {
  black: 0x000000,
  panel: 0x0d0817,
  text: 0xf4efff,
  muted: 0xaa9fc4,
  violet: 0x7a00ff,
  bright: 0xc79bff,
  magenta: 0xea12ff,
};
const DISPLAY = '"Unbounded Variable", sans-serif';
const BODY = '"Figtree Variable", system-ui, sans-serif';

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

export function text(value, size, { display = false, weight = '500', color = C.text, wrap, lineHeight } = {}) {
  return new Text({
    text: value,
    style: {
      fontFamily: display ? DISPLAY : BODY,
      fontSize: size,
      fontWeight: weight,
      fill: color,
      lineHeight: lineHeight ?? size * (display ? 1.15 : 1.45),
      wordWrap: Boolean(wrap),
      wordWrapWidth: wrap ?? 100,
      padding: 4,
    },
  });
}

function canvasTexture(w, h, draw, mipmaps = false) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'));
  return new Texture({ source: new CanvasSource({ resource: canvas, autoGenerateMipmaps: mipmaps }) });
}

/** Black that fades out: stops are [offset, alpha]. */
export function fadeTexture(stops, horizontal = false) {
  const n = 256;
  return canvasTexture(horizontal ? n : 1, horizontal ? 1 : n, (g) => {
    const grad = g.createLinearGradient(0, 0, horizontal ? n : 0, horizontal ? 0 : n);
    for (const [at, alpha] of stops) grad.addColorStop(at, `rgba(0,0,0,${alpha})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, n, n);
  });
}

/** Blurred violet-to-magenta slab: the light the logo throws, reused behind the focused card. */
export const GLOW_PAD = 0.2;
export function glowTexture() {
  const w = 480, h = 270, px = w * GLOW_PAD, py = h * GLOW_PAD;
  return canvasTexture(w + px * 2, h + py * 2, (g) => {
    const grad = g.createLinearGradient(px, h, px + w, 0);
    grad.addColorStop(0, '#5a00ff');
    grad.addColorStop(0.55, '#8a00ff');
    grad.addColorStop(1, '#ea12ff');
    // Shadow blur works in every browser, unlike canvas filters; draw off-canvas and keep only the shadow.
    for (const [blur, color] of [[50, '#7a00ff'], [22, '#a010ff']]) {
      g.shadowBlur = blur;
      g.shadowColor = color;
      g.fillStyle = grad;
      g.beginPath();
      g.roundRect(px, py, w, h, 14);
      g.fill();
    }
  });
}

/** Bakes rounded corners into the picture, so a wall of cards needs no masks. */
export function roundedTexture(image) {
  const w = 800, h = 450;
  return canvasTexture(w, h, (g) => {
    g.beginPath();
    g.roundRect(0, 0, w, h, 26);
    g.clip();
    g.drawImage(image, 0, 0, w, h);
  }, true);
}

export const logoTexture = (image) => canvasTexture(256, 256, (g) => g.drawImage(image, 0, 0, 256, 256), true);

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

/** Scales a sprite to cover a box, choosing which part survives the crop. */
export function cover(sprite, w, h, focusX = 0.5, focusY = 0.5) {
  const { width: tw, height: th } = sprite.texture;
  const s = Math.max(w / tw, h / th);
  sprite.scale.set(s);
  // Centre the focal point, then clamp so no edge shows.
  sprite.x = Math.min(0, Math.max(w - tw * s, w / 2 - tw * s * focusX));
  sprite.y = (h - th * s) * focusY;
}

// Set by the scroller while a finger or mouse is dragging, so a drag never counts as a tap.
export const gesture = { moved: false };

export function onTap(target, label, fn) {
  target.eventMode = 'static';
  target.cursor = 'pointer';
  target.accessible = true;
  target.accessibleType = 'button';
  target.accessibleTitle = label;
  target.on('pointertap', (e) => {
    e.stopPropagation();
    if (!gesture.moved) fn(e);
  });
  return target;
}

const icons = {
  play: (g, c) => g.moveTo(-5, -8).lineTo(9, 0).lineTo(-5, 8).closePath()
    .fill(c).stroke({ color: c, width: 2, join: 'round' }),
  plus: (g, c) => g.moveTo(0, -7).lineTo(0, 7).moveTo(-7, 0).lineTo(7, 0).stroke({ color: c, width: 2.4, cap: 'round' }),
  check: (g, c) => g.moveTo(-7, 0).lineTo(-2, 5).lineTo(7, -5).stroke({ color: c, width: 2.4, cap: 'round', join: 'round' }),
  close: (g, c) => g.moveTo(-6, -6).lineTo(6, 6).moveTo(6, -6).lineTo(-6, 6).stroke({ color: c, width: 2.4, cap: 'round' }),
  left: (g, c) => g.moveTo(4, -8).lineTo(-4, 0).lineTo(4, 8).stroke({ color: c, width: 2.6, cap: 'round', join: 'round' }),
  right: (g, c) => g.moveTo(-4, -8).lineTo(4, 0).lineTo(-4, 8).stroke({ color: c, width: 2.6, cap: 'round', join: 'round' }),
};
export const icon = (name, color = C.text) => icons[name](new Graphics(), color);

const primaryFill = new FillGradient({
  type: 'linear', start: { x: 0, y: 0 }, end: { x: 1, y: 0 }, textureSpace: 'local',
  colorStops: [{ offset: 0, color: 0x6a00f0 }, { offset: 1, color: 0xa400f5 }],
});

export function button(label, iconName, { primary = false, onPress }) {
  const box = new Container();
  const bg = new Graphics();
  const caption = text(label, 16, { weight: '700' });
  const glyph = iconName && icon(iconName);
  const w = Math.ceil(caption.width) + (glyph ? 62 : 44);
  bg.roundRect(0, 0, w, 48, 24).fill(primary ? primaryFill : { color: 0x2a1d42, alpha: 0.85 });
  if (glyph) glyph.position.set(27, 24);
  caption.anchor.set(0, 0.5);
  caption.position.set(glyph ? 42 : 22, 24);
  box.addChild(bg, caption);
  if (glyph) box.addChild(glyph);
  box.boxWidth = w;
  onTap(box, label, onPress);
  const lit = (on) => () => { bg.tint = on && !primary ? 0xffc8ff : 0xffffff; bg.alpha = on && primary ? 0.85 : 1; };
  box.on('pointerover', lit(true)).on('pointerout', lit(false));
  return box;
}

export function roundButton(iconName, label, onPress, r = 22) {
  const box = new Container();
  box.addChild(new Graphics().circle(0, 0, r).fill({ color: 0x140a24, alpha: 0.92 }), icon(iconName));
  return onTap(box, label, onPress);
}
