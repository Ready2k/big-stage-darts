// localStorage that never throws (private mode, storage blocked, bad JSON).
export function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
}

// The iPhone app also keeps these in a file, since iOS may clear localStorage.
let onStored = null
export const watchStored = (fn) => { onStored = fn }

export function store(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage blocked */ }
  onStored?.()
}
