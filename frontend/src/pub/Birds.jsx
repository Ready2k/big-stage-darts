// The goose of Crazy Golf and Woolly Jumpers, the ducks, and the ship's parrot.
import { INK } from './geometry'

const line = { stroke: INK, strokeWidth: 1.7, strokeLinejoin: 'round', strokeLinecap: 'round' }

// From the side, looking right. `ball` is the colour of the golf ball in its beak; `flying` beats its wings.
export function Goose({ left, ball, flying, honk }) {
  return (
    <g transform={left ? 'scale(-1 1)' : undefined} {...line}>
      <ellipse cx="0" cy="17" rx="16" ry="4.5" fill="rgba(0,0,0,.28)" stroke="none" />
      <g className={flying ? 'pub-bound' : undefined}>
        {!flying && <path d="M-3,9V16h5M4,9V16h5" fill="none" stroke="#e58a22" strokeWidth="2.6" />}
        <path d="M-22,-3C-16,-2 -12,-7 -4,-8C4,-9 10,-6 12,-1C13,6 8,11 0,11C-10,11 -17,6 -22,-3Z" fill="#fbf6e8" />
        <path d="M5,-4C9,-8 6,-16 7,-21C8,-27 17,-28 19,-22C20,-18 15,-16 14,-12C13,-7 15,-2 12,2C10,3 6,1 5,-4Z" fill="#fbf6e8" />
        <path d={honk ? 'M18,-25L30,-27L19,-22ZM18,-21L28,-16L16,-18Z' : 'M18,-25L30,-20L18,-19Z'} fill="#e58a22" />
        <circle cx="14.5" cy="-22.5" r="1.5" fill={INK} stroke="none" /><path d="M11,-26l6,1.4" strokeWidth="2" />
        <g className={flying ? 'pub-flap' : undefined} style={{ transformOrigin: '-4px -3px' }}><path d={flying ? 'M-10,-3C-14,-18 -10,-28 -2,-31C2,-22 6,-10 4,-2Z' : 'M-14,-3C-8,-7 2,-6 6,-1C2,6 -8,6 -14,-3Z'} fill="#dcd3bb" /></g>
        {ball && <g><circle cx="29" cy="-14" r="7.5" fill="#fff" stroke={ball} strokeWidth="3.4" /><circle cx="29" cy="-14" r="9.3" fill="none" strokeWidth="1.2" /></g>}
      </g>
    </g>
  )
}

export const Duck = () => (
  <g {...line} strokeWidth="1.5">
    <path d="M-15,1C-10,-2 -5,-1 1,-2C1,-9 11,-11 12,-4C12,-1 9,1 9,4C7,11 -10,11 -15,1Z" fill="#e0bd62" />
    <path d="M1,-3C0,-11 12,-12 12,-4C12,-1 5,1 1,-3Z" fill="#2c7a4a" /><path d="M11.5,-6L19,-4L11.5,-2Z" fill="#e58a22" />
    <circle cx="7.5" cy="-6" r="1.3" fill="#fff" stroke="none" /><path d="M-9,2C-5,-1 1,1 3,4" fill="none" />
  </g>
)

export const Parrot = () => (
  <g {...line} strokeWidth="1.8">
    <path d="M-4,8L-9,26L0,22L4,8Z" fill="#2a5fa0" /><path d="M-9,-6C-10,-18 8,-20 9,-8C12,2 8,14 0,15C-8,13 -9,4 -9,-6Z" fill="#d63a2f" />
    <path d="M-8,-1C-2,-3 3,3 1,12C-6,11 -9,6 -8,-1Z" fill="#e0bd62" /><path d="M7,-13C14,-13 14,-6 10,-2C9,-5 7,-7 5,-7Z" fill="#20272b" />
    <circle cx="2" cy="-10" r="3.6" fill="#fff" /><circle cx="3" cy="-10" r="1.4" fill={INK} stroke="none" />
  </g>
)
