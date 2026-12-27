// The saved files (matches, careers, characters), kept by the app itself in
// GameView.swift. In an ordinary browser, for trying things out, localStorage does.
const native = window.webkit?.messageHandlers?.files
const KEY = 'savedFiles'
const SETTINGS = 'settings.json'    // what the pages keep in localStorage
const MINE = [KEY, SETTINGS]

const local = () => JSON.parse(localStorage.getItem(KEY) ?? '{}')

// Every saved file, as { name: text }. Puts back settings that iOS has cleared.
export async function loadFiles() {
  const { [SETTINGS]: settings, ...files } = native ? await native.postMessage({ do: 'load' }) : local()
  for (const [key, value] of Object.entries(JSON.parse(settings ?? '{}'))) {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, value)
  }
  return files
}

export function saveFile(name, text) {
  if (native) native.postMessage({ do: 'save', name, text }).catch((e) => console.error(`Could not save ${name}: ${e}`))
  else localStorage.setItem(KEY, JSON.stringify({ ...local(), [name]: text }))
}

export function saveSettings() {
  saveFile(SETTINGS, JSON.stringify(Object.fromEntries(
    Object.entries(localStorage).filter(([key]) => !MINE.includes(key)))))
}
