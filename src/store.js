// My List and watch progress, kept in this browser only.
import { byId } from './catalog.js';

function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be blocked or full; the site still works for this visit.
  }
}

let list = load('punetflix:list', []);
const progress = load('punetflix:progress', {});

export const inList = (id) => list.includes(id);
export function toggleList(id) {
  list = inList(id) ? list.filter((x) => x !== id) : [id, ...list];
  save('punetflix:list', list);
}
export const myList = () => list.map((id) => byId.get(id)).filter(Boolean);

export const getProgress = (id) => progress[id];
export function setProgress(id, time, duration) {
  if (!duration) return;
  // Barely started or nearly finished films don't belong in Continue watching.
  if (time < 5 || time / duration > 0.95) delete progress[id];
  else progress[id] = { time, ratio: time / duration, at: Date.now() };
  save('punetflix:progress', progress);
}
export const continueWatching = () =>
  Object.entries(progress)
    .sort((a, b) => b[1].at - a[1].at)
    .map(([id]) => byId.get(id))
    .filter(Boolean);
