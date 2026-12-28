// Takes the place of config/api.js in the app (vite.ios.config.js): the main screen
// asks the game on this device.
import { ask, getMain, onMain } from './engine'
import { IS_PHONE, turn } from './device'

export const API_URL = ''       // only for camera pictures, and there are none here
export const IN_APP = true
export const VERSION = __VERSION__        // from vite.ios.config.js
export const holdUpright = IS_PHONE ? () => turn('upright') : null

// Enough of a Response for what the pages do with one.
const answer = async (path, body) => {
  const { data, error } = await ask(path.slice(1), body)
  return { ok: error === undefined, json: async () => (error === undefined ? data : { detail: error }) }
}
export const get = (path) => answer(path)
export const post = (path, body) => answer(path, body ?? {})

export function listen(onState) {
  if (getMain()) onState(getMain())
  return onMain(() => onState(getMain()))
}
