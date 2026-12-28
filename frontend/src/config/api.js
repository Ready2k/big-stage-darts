// The main screen's way to the server. The iPhone and iPad app has another file in
// its place (ios/api.js), with the same exports, so ask for everything through this.
export const API_URL = 'http://localhost:8000/api'
const WS_URL = 'ws://localhost:8000/ws/game'

export const IN_APP = false     // true in the iPhone and iPad app

export const VERSION = null      // the app says which one it is

export const holdUpright = null  // there it goes back to an iPhone's upright pages

export const get = (path) => fetch(`${API_URL}${path}`)

// Fire a POST at the backend. Resolves to the Response, or null if the server
// could not be reached; game changes come back through listen().
export const post = (path, body) =>
  fetch(`${API_URL}${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}),
  }).catch(() => null)

// Live game state pushed over the WebSocket, reconnecting when it drops.
// Returns what stops it.
export function listen(onState) {
  let stopped = false
  let ws
  let retry

  const connect = () => {
    ws = new WebSocket(WS_URL)
    ws.onmessage = (e) => {
      let data
      try { data = JSON.parse(e.data) } catch { return }
      onState(data)
    }
    ws.onclose = () => { if (!stopped) retry = setTimeout(connect, 1000) }
    ws.onerror = () => ws.close()
  }
  connect()

  return () => { stopped = true; clearTimeout(retry); ws.close() }
}
