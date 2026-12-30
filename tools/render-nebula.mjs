// Offline art pass. Run node tools/render-nebula.mjs with FFmpeg + libwebp.
// This stores only the optically thin dust. Individual stars are drawn at runtime.
// Pass "entry" to reproduce the feathered sign-in background.
import { spawnSync } from 'node:child_process'

// Pass "veil" for the stationary deep-space layer shown between the stars.
const entry = process.argv[2] === 'entry'
const channels = entry ? 4 : 3
const veil = process.argv[2] === 'veil'
const side = entry || veil ? 1280 : Number(process.argv[2] || 1792)
const output =
  process.argv[3] ||
  (entry
    ? 'apps/web/src/owner/spiral.webp'
    : 'apps/web/src/features/society/' + (veil ? 'veil' : 'interstellar') + '.webp')
const pixels = Buffer.alloc(side * side * channels)
const { sin, cos, exp, pow, sqrt, log, max, min, abs, floor } = Math
const table = new Float64Array(512 * 512)
let seed = 0xa25035
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
for (let i = 0; i < table.length; i++) table[i] = 2 * random() - 1
const lerp = (a, b, t) => a + (b - a) * t
const ease = (t) => t * t * (3 - 2 * t)
const clip = (t) => min(1, max(0, t))
const sq = (t) => t * t
const gaussian = (t) => exp(-sq(t))
function noise(x, y) {
  const xi = floor(x),
    yi = floor(y)
  const a = xi & 511,
    b = (xi + 1) & 511,
    c = (yi & 511) << 9,
    d = ((yi + 1) & 511) << 9
  const tx = ease(x - xi)
  return lerp(lerp(table[c + a], table[c + b], tx), lerp(table[d + a], table[d + b], tx), ease(y - yi))
}
function fbm(x, y, n, decay = 0.61) {
  let v = 0,
    amp = 0.78
  for (let i = 0; i < n; i++) {
    v += noise(x, y) * amp
    amp *= decay
    const u = x * 1.73 + y * 1.12 + 72.4
    y = y * 1.73 - x * 1.12 - 41.7
    x = u
  }
  return v
}
function encode(light) {
  return Math.round(255 * (1 - exp(-max(0, light))))
}
for (let j = 0; j < side; j++) {
  const y = (2 * j + 1) / side - 1
  for (let i = 0; i < side; i++) {
    const x = (2 * i + 1) / side - 1
    if (veil) {
      const spiral = fbm(2.6 * x + 127, 2.7 * y - 118, 7, 0.55)
      const wave = fbm(3.4 * x - 40, 3.4 * y + 72, 5)
      const u = x + spiral * 0.089,
        v = y + wave * 0.103
      const cold = clip(0.48 + 0.33 * wave - 0.53 * u + 0.18 * v)
      const crease = fbm(21 * u + 92, 21 * v - 72, 7, 0.72)
      const flow = fbm(6.8 * u + crease * 0.15 + 69, 3.5 * v + crease * 0.28 + 31, 8, 0.63)
      const fine = fbm(133 * x + flow * 3, 133 * y - spiral * 5, 4)
      const halo =
        1.38 * gaussian((v + 0.59 * u - 0.15 * wave - 0.12) / 0.43) +
        0.83 * gaussian((v + 0.38 * u + u * u * 0.16 + 0.585) / 0.275)
      const bands = gaussian((v + 0.59 * u - 0.23 * wave - 0.12 + 0.04 * flow + 0.012 * crease) / 0.076)
      const cloud =
        exp(0.83 * flow + 0.42 * spiral + 0.26 * crease + 0.14 * fine) *
        (0.028 + 0.52 * halo + 0.61 * bands)
      const offset = (j * side + i) * channels
      const mag = (0.016 + 0.21 * min(cloud * 0.49, 2.3)) * (0.97 + random() * 0.05)
      pixels[offset] = encode((0.82 - 0.58 * cold) * mag + 0.005)
      pixels[offset + 1] = encode((0.29 + 0.22 * cold) * mag + 0.006)
      pixels[offset + 2] = encode((0.91 + 0.61 * cold) * mag + 0.026)
      continue
    }
    const r = sqrt(x * x + y * y)
    if (r > 1) continue
    const haze = fbm(x * 5 + 18, y * 5 - 7, 7)
    const eddy = fbm(x * 8 + 90, y * 8 - 31, 9, 0.7)
    const phi = Math.atan2(y, x)
    const turn = 4.65 * log(1 + 3 * r)
    const spiral = phi - turn + 0.22 * eddy + 0.13 * haze
    const spiralNoise = fbm(3 * cos(spiral) + r * 9, 3 * sin(spiral) - r * 6, 8, 0.68)
    const ridge = 1 - cos(spiral * 3)
    const arm = exp(-ridge * 3.65)
    const ribbons = exp(-(1 - cos(spiral * 6 - 0.88)) * 4)
    const streak = fbm(
      (x * cos(turn) + y * sin(turn)) * 27,
      (-x * sin(turn) + y * cos(turn)) * 27,
      7,
      0.7,
    )
    const sediment = fbm(x * 68 + eddy * 1.6, y * 68 + haze * 1.6, 5, 0.73)
    const grain = lerp(0.89, 1.11, random())
    const falloff = ease(clip((1 - r) / 0.54)) * grain
    const density = exp(0.53 * spiralNoise + 0.51 * haze + 0.36 * streak + 0.3 * sediment)
    const dust = exp(
      -1.48 *
        ease(clip(r / 0.155)) *
        exp(-(1 - cos(spiral * 3 - 0.66)) * 8) *
        max(0.05, 0.8 + 0.95 * eddy + 0.52 * sediment),
    )
    const clouds = (0.14 + 0.73 * arm + 0.175 * ribbons) * density * dust * falloff
    const blue = clip(0.46 + 0.35 * sin(2 * phi + 0.65) + 0.45 * haze)
    const lilac = clip(0.53 + 0.48 * cos(3.5 * r + 2 * phi) + 0.31 * eddy)
    const pink =
      exp(-abs(1 - cos(3 * spiral + 0.55)) * 4) *
      pow(max(0, 0.39 + streak * 0.63 + sediment * 0.4), 3) *
      density *
      falloff
    const scattered = (0.068 + 0.04 * arm) * gaussian(r / 0.61) * exp(0.52 * haze) * falloff
    const warm = gaussian(r / 0.265) * (0.35 + 0.46 * arm + 0.1 * ribbons) * pow(density, 0.78) * dust
    const core =
      (1.17 * gaussian(r / 0.124) + 2.4 * gaussian(r / 0.043) + 6 * gaussian(r / 0.013)) *
      exp(0.18 * sediment + 0.05 * streak) *
      (0.25 + 0.75 * dust)
    const dustBand = 1 - 0.24 * clip(0.5 + 0.92 * eddy - 0.34 * streak)
    const mag = clouds * dustBand
    const offset = (j * side + i) * channels
    pixels[offset] = encode(
      0.78 * scattered +
        mag * (0.127 + 0.195 * lilac - 0.08 * blue) +
        0.33 * pink +
        1.02 * warm +
        1.4 * core,
    )
    pixels[offset + 1] = encode(
      0.79 * scattered + mag * (0.118 + 0.33 * blue) + 0.066 * pink + 0.51 * warm + 0.94 * core,
    )
    pixels[offset + 2] = encode(
      2.32 * scattered + mag * (0.65 + 0.24 * blue) + 0.26 * pink + 0.31 * warm + 0.69 * core,
    )
    if (entry) {
      // The sign-in sky has a fixed backdrop. Expose the dust against that
      // color once, then feather its edge so only source-over is needed.
      pixels[offset] = 18 + Math.round(pixels[offset] * (237 / 255))
      pixels[offset + 1] = 26 + Math.round(pixels[offset + 1] * (229 / 255))
      pixels[offset + 2] = 58 + Math.round(pixels[offset + 2] * (197 / 255))
      pixels[offset + 3] = Math.round(255 * ease(clip((1 - r) / 0.38)))
    }
  }
}
const run = spawnSync(
  'ffmpeg',
  [
    '-loglevel',
    'error',
    '-f',
    'rawvideo',
    '-pix_fmt',
    entry ? 'rgba' : 'rgb24',
    '-s',
    side + 'x' + side,
    '-i',
    '-',
    '-frames:v',
    '1',
    '-c:v',
    'libwebp',
    '-quality',
    entry ? '92' : '94',
    '-compression_level',
    '6',
    '-y',
    output,
  ],
  { input: pixels },
)
if (run.status !== 0) throw Error(run.stderr.toString())
