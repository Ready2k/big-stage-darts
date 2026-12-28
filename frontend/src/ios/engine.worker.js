// Runs the game itself: Python from src/, in a worker so that the page never
// stutters while the coach thinks. See ios/python/phone_game.py.
const HOME = '/data'     // the saved files, as src/ would have them in the repository

let game = null

async function start(saved) {
  const base = new URL('/pyodide/', self.location).href
  const [{ loadPyodide }, sources] = await Promise.all([
    import(/* @vite-ignore */ `${base}pyodide.mjs`),
    fetch('/game.json').then((r) => r.json()),
  ])
  const py = await loadPyodide({ indexURL: base, packageBaseUrl: base })
  // It came with the app, and the check needs a secure page, which ours isn't to iOS.
  await py.loadPackage('numpy', { checkIntegrity: false })
  const write = (path, text) => {
    py.FS.mkdirTree(path.slice(0, path.lastIndexOf('/')))
    py.FS.writeFile(path, text)
  }
  for (const [name, text] of Object.entries(sources)) write(`/game/${name}`, text)
  py.FS.mkdirTree(HOME)
  for (const [name, text] of Object.entries(saved)) write(`${HOME}/${name}`, text)
  py.runPython(`
import os, sys
os.chdir("${HOME}")
sys.path[:0] = ["/game/app/stand_ins", "/game/app", "/game/src"]
`)
  game = py.pyimport('phone_game')
  await game.start(
    (state) => self.postMessage({ state }),
    (main) => self.postMessage({ main }),
    (name, text) => self.postMessage({ save: name, text }),
  )
}

self.onmessage = async ({ data }) => {
  if (data.start) {
    try {
      await start(data.start)
      self.postMessage({ ready: true })
    } catch (e) {
      self.postMessage({ failed: String(e?.message ?? e) })
    }
    return
  }
  if (data.show) { game.show(data.show); return }
  self.postMessage({ id: data.id, answer: await game.ask(data.path, data.body) })
}
