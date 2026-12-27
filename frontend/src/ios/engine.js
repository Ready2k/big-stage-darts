// The page's side of the game in engine.worker.js.
import { loadFiles, saveFile } from './files'

let worker = null
let asked = 0
const waiting = new Map()       // question number → its answer's resolve()
const listeners = new Set()
let latest = null               // what the game last said, see Party.phone_state()

export const getState = () => latest
export const onState = (fn) => { listeners.add(fn); return () => listeners.delete(fn) }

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
      else if (data.state) {
        latest = JSON.parse(data.state)
        listeners.forEach((tell) => tell())
      } else if (waiting.has(data.id)) {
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
