import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The iPhone and iPad app: the main screen and the phone pages, plus everything needed to run the Python game
// inside them. Xcode packs ios/web into the app, so nothing is downloaded later.
const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.dirname(HERE)
const OUT = path.join(ROOT, 'ios', 'web')
const PYODIDE = path.join(HERE, 'node_modules', 'pyodide')
const KEPT = path.join(HERE, 'node_modules', '.cache', 'pyodide')

// The Python files, as { "src/game.py": text }.
function pythonFiles() {
  const files = {}
  const add = (folder, as) => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const from = path.join(folder, entry.name)
      if (entry.isDirectory() && entry.name !== '__pycache__') add(from, `${as}/${entry.name}`)
      else if (entry.name.endsWith('.py')) files[`${as}/${entry.name}`] = fs.readFileSync(from, 'utf8')
    }
  }
  add(path.join(ROOT, 'src'), 'src')
  add(path.join(ROOT, 'ios', 'python'), 'app')
  return files
}

// Which version this is, such as "9eac9ea, 28 Dec 2026", to see in the app whether an update arrived.
function version() {
  try {
    return execFileSync('git', ['log', '-1', '--date=format:%d %b %Y', '--format=%h, %cd'], { cwd: ROOT, encoding: 'utf8' }).trim()
  } catch { return 'unknown' }
}

// numpy isn't in Pyodide's npm package. The lock file there says which one fits.
async function numpy() {
  const { version } = JSON.parse(fs.readFileSync(path.join(PYODIDE, 'package.json')))
  const { file_name: name, sha256 } = JSON.parse(fs.readFileSync(path.join(PYODIDE, 'pyodide-lock.json'))).packages.numpy
  const kept = path.join(KEPT, name)
  const good = (data) => createHash('sha256').update(data).digest('hex') === sha256
  if (!fs.existsSync(kept) || !good(fs.readFileSync(kept))) {
    const url = `https://cdn.jsdelivr.net/pyodide/v${version}/full/${name}`
    const res = await fetch(url)
    if (!res.ok) throw new Error(`Could not download ${url}: ${res.status}`)
    const data = new Uint8Array(await res.arrayBuffer())
    if (!good(data)) throw new Error(`${url} is not the file it should be`)
    fs.mkdirSync(KEPT, { recursive: true })
    fs.writeFileSync(kept, data)
  }
  return kept
}

// The pages ask the game on the device, not a server, and there is no voice model.
const onDevice = {
  name: 'on-device',
  enforce: 'pre',
  resolveId: (id) => (/\/config\/api(\.js)?$/.test(id) ? path.join(HERE, 'src', 'ios', 'api.js') : null),
}
const noVoiceModel = { name: 'no-voice-model', load: (id) => (id.includes('kokoro.worker') ? 'export {}' : null) }

const packGame = {
  name: 'pack-game',
  async closeBundle() {
    const to = path.join(OUT, 'pyodide')
    fs.mkdirSync(to, { recursive: true })
    const wheel = await numpy()
    fs.copyFileSync(wheel, path.join(to, path.basename(wheel)))
    for (const name of ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']) {
      fs.copyFileSync(path.join(PYODIDE, name), path.join(to, name))
    }
    for (const name of ['fonts', 'hall', 'voices']) fs.cpSync(path.join(HERE, 'public', name), path.join(OUT, name), { recursive: true })
    fs.cpSync(path.join(ROOT, 'ios', 'voices'), path.join(OUT, 'voices'), { recursive: true })
    fs.writeFileSync(path.join(OUT, 'game.json'), JSON.stringify(pythonFiles()))
  },
}

export default defineConfig({
  plugins: [onDevice, react(), packGame],
  define: { __VERSION__: JSON.stringify(version()) },
  publicDir: false,
  worker: { format: 'es', plugins: () => [noVoiceModel] },
  build: { outDir: OUT, emptyOutDir: true, target: 'safari17', rolldownOptions: { input: 'ios.html' } },
})
