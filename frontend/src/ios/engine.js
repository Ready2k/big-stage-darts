// The page's side of the game in engine.worker.js.
import { loadFiles, saveFile } from './files'

let worker = null
let asked = 0
const waiting = new Map()       // question number → its answer's resolve()

// What the game last said, and who wants to hear when that changes.
function feed() {
  const listeners = new Set()
  let latest = null
  return {
    now: () => latest,
    on: (fn) => { listeners.add(fn); return () => listeners.delete(fn) },
    push: (text) => { latest = JSON.parse(text); listeners.forEach((tell) => tell()) },
  }
}
const phone = feed(), main = feed()
export const getState = phone.now, onState = phone.on     // see Party.phone_state()
export const getMain = main.now, onMain = main.on         // see server.current_state()

// Resolves when the game can be asked things.
export async function startEngine() {
  const files = await loadFiles()
  worker = new Worker(new URL('./engine.worker.js', import.meta.url), { type: 'module' })
  return new Promise((resolve, reject) => {
    worker.onerror = (e) => reject(new Error(e.message || 'The game could not be loaded.'))
    worker.onmessage = ({ data }) => {
      if (data.ready) resolve()
      else if (data.failed) reject(new Error(data.failed))
      else if (data.save) saveFile(data.save, data.text)
      else if (data.state) phone.push(data.state)
      else if (data.main) main.push(data.main)
      else if (waiting.has(data.id)) {
        waiting.get(data.id)(JSON.parse(data.answer))
        waiting.delete(data.id)
      }
    }
    worker.postMessage({ start: files })
  })
}

// Like ask() in usePhone: resolves to { data } or { error: text to show }.
export function ask(path, body) {
  return new Promise((resolve) => {
    asked += 1
    waiting.set(asked, resolve)
    worker.postMessage({ id: asked, path, body: body === undefined ? undefined : JSON.stringify(body) })
  })
}

// Which pages are on the screen: 'phone' or 'main'.
export const showing = (which) => worker.postMessage({ show: which })
