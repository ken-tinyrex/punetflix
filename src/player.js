// The player is a native <dialog> + <video>: it brings captions, fullscreen, casting and keyboard control.
import { getProgress, setProgress } from './store.js';

const dialog = document.querySelector('#player');
const video = dialog.querySelector('video');
const title = dialog.querySelector('h1');
const error = dialog.querySelector('#player-error');

let film = null;
let onClose = () => {};
let idleTimer;
let lastSave = 0;

function record() {
  if (film && video.readyState > 0) setProgress(film.id, video.currentTime, video.duration);
}

function wake() {
  dialog.classList.remove('idle');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => !video.paused && dialog.classList.add('idle'), 2500);
}

function start() {
  error.hidden = true;
  video.src = film.src;
  const resumeAt = getProgress(film.id)?.time;
  if (resumeAt) video.addEventListener('loadedmetadata', () => (video.currentTime = resumeAt), { once: true });
  // Browsers may block autoplay on a direct link; the native play button is still there.
  video.play().catch(() => {});
}

export function openPlayer(next, closed) {
  if (film === next) return;
  film = next;
  onClose = closed;
  title.textContent = film.title;
  if (!dialog.open) dialog.showModal();
  start();
  wake();
}

export function closePlayer() {
  if (!film) return;
  record();
  film = null;
  clearTimeout(idleTimer);
  video.pause();
  video.removeAttribute('src');
  video.load();
  if (dialog.open) dialog.close();
}

video.addEventListener('timeupdate', () => {
  if (Date.now() - lastSave < 5000) return;
  lastSave = Date.now();
  record();
});
video.addEventListener('pause', () => { record(); wake(); });
video.addEventListener('ended', () => onClose());
video.addEventListener('error', () => { if (film) error.hidden = false; });
window.addEventListener('pagehide', record);
dialog.addEventListener('pointermove', wake);
dialog.addEventListener('keydown', wake);
dialog.addEventListener('cancel', (e) => { e.preventDefault(); onClose(); });
dialog.querySelector('#player-back').addEventListener('click', () => onClose());
dialog.querySelector('#player-retry').addEventListener('click', start);
