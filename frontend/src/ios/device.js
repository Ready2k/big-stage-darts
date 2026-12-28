// An iPad always has the main screen. An iPhone has it while it is held sideways,
// and the phone pages while it is upright.
// The app says which it is (GameView.swift); a browser can only go by its size.
export const IS_PHONE = window.DEVICE ? window.DEVICE !== 'iPad' : Math.min(window.screen.width, window.screen.height) < 600

const SIDEWAYS = window.matchMedia('(orientation: landscape)')
export const sideways = () => SIDEWAYS.matches
export const onTurn = (fn) => { SIDEWAYS.addEventListener('change', fn); return () => SIDEWAYS.removeEventListener('change', fn) }

// Turn the picture, also on a phone that is set not to: 'sideways' or 'upright'.
export const turn = (which) => window.webkit?.messageHandlers?.turn?.postMessage(which)

// The main screen is laid out for a laptop. On an iPhone's side it gets the width of a
// small one and is shown smaller.
const LAPTOP = 1040     // css pixels
export function fitPage(main) {
  document.querySelector('meta[name=viewport]').content = `width=${main && IS_PHONE ? LAPTOP : 'device-width'}, viewport-fit=cover, `
    + (main && IS_PHONE ? 'user-scalable=no' : 'initial-scale=1, maximum-scale=1')
}
