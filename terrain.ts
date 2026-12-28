export const { sin, cos, hypot, abs, min, max, PI } = Math
export const clamp = (x: number, a = 0, b = 1) => max(a, min(b, x))
export const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x))
let seed = 846
export function rnd() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
  return seed / 4294967296
}
export const trail = (z: number) => 12 * sin(z * 0.046) + 4 * sin(z * 0.11)
function elevation(x: number, z: number) {
  let h =
    5 +
    2 * sin(x * 0.061 + z * 0.03) +
    1.6 * cos(z * 0.082) +
    0.65 * sin(0.14 * x - 0.1 * z) +
    0.28 * cos(x * 0.32 + z * 0.17)
  const mesa = (a: number, b: number, r: number, s: number, v: number) =>
    v *
    smooth((r - hypot(x - a, z - b) + 2 * sin(x * 0.12 + z * 0.09)) / s + 0.5)
  h +=
    mesa(0, 129, 47, 9, 29) +
    mesa(-39, 145, 37, 15, 18) +
    mesa(40, 157, 34, 12, 23)
  h -= mesa(-80, 3, 62, 42, 20) + mesa(162, 148, 64, 39, 17)
  h +=
    mesa(86, 16, 36, 11, 28) +
    mesa(100, 3, 24, 9, 19) +
    mesa(-136, -83, 60, 17, 28)
  h +=
    mesa(-74, -157, 47, 12, 37) +
    mesa(-75, -170, 31, 10, 31) +
    mesa(-68, -169, 18, 11, 21)
  h +=
    mesa(96, -191, 75, 28, 39) +
    mesa(120, -200, 48, 16, 32) +
    mesa(119, -202, 28, 15, 29)
  h +=
    mesa(257, 100, 78, 20, 50) +
    mesa(279, 99, 36, 11, 29) +
    mesa(-206, 166, 79, 34, 30)
  // Break up the tabletop silhouettes with eroded wave bands and talus.
  const erosion =
    3.6 * sin(x * 0.172 + z * 0.126) +
    3.1 * cos(z * 0.237 - x * 0.103) +
    1.56 * sin(x * 0.54 - z * 0.22) +
    0.78 * sin(z * 0.92 + x * 0.67)
  const alpine = smooth((-z - 66) / 63)
  h +=
    smooth((h - 9) / 22) *
    smooth(hypot(x, z - 90) / 39) *
    (erosion + alpine * (12 * sin(x * 0.074 + z * 0.069) + 7 * cos(z * 0.113)))
  h +=
    alpine *
    10 *
    smooth((-z - 167) / 78) *
    (1.1 + sin(x * 0.059 + z * 0.045) + 0.49 * cos(x * 0.127 - z * 0.096))
  h +=
    alpine *
    9 *
    smooth((-z - 212) / 113) *
    (1.1 + cos(0.081 * x - 0.03 * z) + 0.5 * sin(0.24 * x))
  h += (6 - h) * smooth((9 - hypot(x, z - 40)) / 4)
  const wild = smooth((hypot(x, z) - 161) / 90)
  h +=
    wild *
    (14 +
      10 * sin(0.047 * x) * cos(0.038 * z) +
      5 * sin(0.084 * z + 0.03 * x) +
      4 * sin(0.077 * x))
  if (z < -155)
    h -= wild * 25 * smooth((24 - abs(x - 27 * sin(z * 0.041))) / 12)
  h +=
    smooth((max(abs(x), abs(z)) - 353) / 45) *
    (55 + 18 * cos(0.086 * x + 0.07 * z))
  return h > 44 ? 44 + (h - 44) * 0.69 : h
}
const data = new Float32Array(401 * 401)
for (let i = 0; i < data.length; i++)
  data[i] = elevation((i % 401) * 2 - 400, Math.floor(i / 401) * 2 - 400)
export function ground(x: number, z: number) {
  const u = clamp(x * 0.5 + 200, 0, 399.999),
    v = clamp(z * 0.5 + 200, 0, 399.999),
    i = (u | 0) + 401 * (v | 0),
    a = u % 1,
    b = v % 1
  return a + b <= 1
    ? data[i] * (1 - a - b) + data[i + 1] * a + data[i + 401] * b
    : data[i + 402] * (a + b - 1) +
        data[i + 1] * (1 - b) +
        data[i + 401] * (1 - a)
}
export function slope(x: number, z: number) {
  return (
    hypot(
      ground(x + 1, z) - ground(x - 1, z),
      ground(x, z + 1) - ground(x, z - 1),
    ) * 0.5
  )
}
export const start = { x: 0, z: 84.95 }
