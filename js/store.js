// Everything saved on the iPad: progress and settings in localStorage,
// voice recordings in IndexedDB (they're too big for localStorage).

const KEY = 'nuha-phonics-v1';

const DEFAULTS = {
  settings: { music: 0.5, wordsUnlocked: false },
  progress: null,      // see lessons.js
  samples: {},         // letter -> [strokes, ...] her own handwriting
};

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...structuredClone(DEFAULTS), ...JSON.parse(raw) };
  } catch (e) { console.warn('could not read saved data', e); }
  return structuredClone(DEFAULTS);
}

export function save(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { console.warn('could not save', e); }
}

// ---- recordings (IndexedDB) ----
let dbPromise = null;
function db() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in globalThis)) return reject(new Error('no IndexedDB'));
      const req = indexedDB.open('nuha-phonics', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('recordings');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx(mode, fn) {
  return db().then(d => new Promise((resolve, reject) => {
    const t = d.transaction('recordings', mode);
    const r = fn(t.objectStore('recordings'));
    t.oncomplete = () => resolve(r && r.result);
    t.onerror = () => reject(t.error);
  }));
}

export const getRecording = id => tx('readonly', s => s.get(id)).catch(() => null);
export const putRecording = (id, blob) => tx('readwrite', s => s.put(blob, id));
export const deleteRecording = id => tx('readwrite', s => s.delete(id));
export const listRecordings = () => tx('readonly', s => s.getAllKeys()).catch(() => []);
