import { COLOURS } from './geometry.js'

// How each party game paints the dartboard: `skin` for Dial (dial.jsx).

// Crazy Golf's courses: the floor in two shades, and the rings and rim round it.
export const FLOORS = {
  pub: { ground: ['#287a4c', '#2f8a57'], rings: ['#33935e', '#257548'], rim: '#6d4326' },
  seaside: { ground: ['#e2c27c', '#ecd091'], rings: ['#f2dca6', '#d6b46c'], rim: '#2f7fa8', edge: '#174a66', wire: 'rgba(110,80,30,.28)' },
  haunted: { ground: ['#46395e', '#51436c'], rings: ['#5f5080', '#3c3052'], rim: '#241b36', edge: '#120d1d', wire: 'rgba(190,170,230,.22)' },
}
export const golfSkin = (theme) => {
  const f = FLOORS[theme] ?? FLOORS.pub
  return { paint: (n, i) => f.ground[i % 2], rings: (n, i) => f.rings[i % 2], rim: f.rim, bull: f.rings[0], bullseye: f.rings[1], ...(f.edge && { edge: f.edge, wire: f.wire }) }
}

const HEAT = { cold: '#3f78b5', warm: '#e39a2d', hot: '#d63a2f' }

// The dial of the safe, for each place of The Cellar Job.
const DIALS = {
  cellar: { plate: ['#7b868c', '#8f9a9f'], rings: ['#b28c38', '#c9a24a'], rim: '#59636a', edge: '#1b2124', bull: '#8f7434', bullseye: '#e0bd62' },
  ship: { plate: ['#7a4f2c', '#8b5d37'], rings: ['#b28c38', '#c9a24a'], rim: '#4a2e1c', edge: '#1d130b', bull: '#8f7434', bullseye: '#e0bd62' },
  tomb: { plate: ['#c2a468', '#cfb37b'], rings: ['#2f7f86', '#3a959c'], rim: '#8f7440', edge: '#3a2c12', bull: '#2f7f86', bullseye: '#e0bd62' },
  cave: { plate: ['#4b4550', '#57505d'], rings: ['#c9812c', '#dd9a3a'], rim: '#2c2731', edge: '#120f15', bull: '#a3541f', bullseye: '#f0c33c' },
}
export const safeSkin = (tries, place) => {
  const heat = Object.fromEntries(tries.map((t) => [t.n, HEAT[t.heat]])), d = DIALS[place] ?? DIALS.cellar
  return { paint: (n, i) => heat[n] ?? d.plate[i % 2], rings: (n, i) => (heat[n] ? 'rgba(255,255,255,.28)' : d.rings[i % 2]),
    wire: 'rgba(10,14,16,.6)', ink: '#fff', rim: d.rim, edge: d.edge, bull: d.bull, bullseye: d.bullseye }
}

export const BAY = ['#5c544d', '#6b625a']
export const cellarSkin = (tapped) => ({
  paint: (n, i) => (tapped[n] ? (i % 2 ? '#3a3f47' : '#343941') : BAY[i % 2]), rings: (n, i) => (i % 2 ? '#8b7f70' : '#7d7264'),
  numberOf: (n) => (tapped[n] ? '#9c998e' : '#f2e6c6'), wire: 'rgba(8,10,12,.75)', rim: '#3b3f45', edge: '#15181b', bull: '#8a5a33', bullseye: '#dd9a2b' })

// Woolly Jumpers: the ground in two shades for each field.
export const GRASS = ['#6fa651', '#7bb35b']
const FIELDS = {
  meadow: { ground: GRASS, rings: ['#649a48', '#86bd65'], rim: '#355c2a', edge: '#21401b' },
  bog: { ground: ['#7d8f4a', '#879a52'], rings: ['#72833f', '#92a65c'], rim: '#4d4a24', edge: '#2c2a14' },
  pond: { ground: ['#5fa15f', '#69ad69'], rings: ['#549454', '#77ba74'], rim: '#2b5a50', edge: '#183a33' },
  snow: { ground: ['#dfe9ee', '#edf4f7'], rings: ['#cfdde4', '#f8fcfd'], rim: '#7c98a6', edge: '#38505c', wire: 'rgba(70,100,120,.22)' },
}
export const groundOf = (land) => FIELDS[land] ?? FIELDS.meadow
export const fieldSkin = (land) => {
  const f = groundOf(land)
  return { bull: '#5b93b8', bullseye: '#7db4d6', wire: 'rgba(30,60,20,.22)', ...f, paint: (n, i) => f.ground[i % 2], rings: (n, i) => f.rings[i % 2] }
}

// Hot Potato: a dark kitchen, with the numbers that pass it on alight.
export const potatoSkin = (lit) => ({ paint: (n, i) => (lit.includes(n) ? '#f0a93a' : ['#3b3230', '#453a37'][i % 2]), rings: (n, i) => (lit.includes(n) ? '#ffd27a' : ['#524542', '#4a3e3b'][i % 2]),
  numberOf: (n) => (lit.includes(n) ? '#ffd27a' : '#9c918b'), rim: '#231c1a', edge: '#120e0d', bull: '#2f7f9a', bullseye: '#8fd0e8' })
// Splat the Rat: the pub's back yard.
export const YARD_SKIN = { paint: (n, i) => ['#6f6257', '#7a6c60'][i % 2], rings: (n, i) => ['#8b7c6e', '#63574d'][i % 2], wire: 'rgba(20,14,10,.55)', rim: '#3d342d', edge: '#1d1814', bull: '#2a211b', bullseye: '#3d3027' }
// A player's colour: their team's, where there are teams.
export const colourOf = (game, i) => (game.mode === 'Tug of War' ? TEAM[i % 2] : COLOURS[i])
export const TEAM = ['#d8433a', '#3f7fc4']
// Tug of War: grass and mud, with the throwing team's numbers in its colour.
export const tugSkin = (lit, team) => ({ paint: (n, i) => (lit.includes(n) ? TEAM[team] : ['#5b7a3c', '#658645'][i % 2]), rings: (n, i) => (lit.includes(n) ? 'rgba(255,255,255,.4)' : ['#506c34', '#73964f'][i % 2]),
  numberOf: (n) => (lit.includes(n) ? '#fff' : '#b8c79c'), rim: '#5a3d24', edge: '#2c1d10', bull: '#6b4728', bullseye: '#8a5f38' })
// Shove a Pint: the top of the bar.
export const BAR_SKIN = { paint: (n, i) => ['#8a5a33', '#93623a'][i % 2], rings: (n, i) => ['#93623a', '#8a5a33'][i % 2], wire: 'rgba(40,20,8,.28)', rim: '#4a2e1c', edge: '#1d120a', bull: '#8a5a33', bullseye: '#93623a' }
