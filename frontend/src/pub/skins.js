// How each party game paints the dartboard: `skin` for Dial (dial.jsx).

export const GREENS = ['#287a4c', '#2f8a57']
export const GOLF_SKIN = { paint: (n, i) => GREENS[i % 2], rings: (n, i) => (i % 2 ? '#257548' : '#33935e'), rim: '#6d4326', bull: '#33935e', bullseye: '#257548' }

const HEAT = { cold: '#3f78b5', warm: '#e39a2d', hot: '#d63a2f' }

export const safeSkin = (tries) => {
  const heat = Object.fromEntries(tries.map((t) => [t.n, HEAT[t.heat]]))
  return { paint: (n, i) => heat[n] ?? (i % 2 ? '#8f9a9f' : '#7b868c'), rings: (n, i) => (heat[n] ? 'rgba(255,255,255,.28)' : i % 2 ? '#c9a24a' : '#b28c38'),
    wire: 'rgba(10,14,16,.6)', rim: '#59636a', edge: '#1b2124', ink: '#fff', bull: '#8f7434', bullseye: '#e0bd62' }
}

export const BAY = ['#5c544d', '#6b625a']
export const cellarSkin = (tapped) => ({
  paint: (n, i) => (tapped[n] ? (i % 2 ? '#3a3f47' : '#343941') : BAY[i % 2]), rings: (n, i) => (i % 2 ? '#8b7f70' : '#7d7264'),
  numberOf: (n) => (tapped[n] ? '#9c998e' : '#f2e6c6'), wire: 'rgba(8,10,12,.75)', rim: '#3b3f45', edge: '#15181b', bull: '#8a5a33', bullseye: '#dd9a2b' })

export const GRASS = ['#6fa651', '#7bb35b']
export const FIELD_SKIN = { paint: (n, i) => GRASS[i % 2], rings: (n, i) => (i % 2 ? '#86bd65' : '#649a48'), wire: 'rgba(30,60,20,.22)', rim: '#355c2a', edge: '#21401b', bull: '#5b93b8', bullseye: '#7db4d6' }
