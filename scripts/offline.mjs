import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
const assets = {}
for (const name of readdirSync('dist', { recursive: true }).sort()) {
  if (
    !/^(index\.html|manifest\.webmanifest|icon-[\w-]+\.png|assets\/.+|rig\/.+\.glb(?:\.bin)?|world\/.+\.(?:jpg|ktx2))$/.test(
      name,
    )
  )
    continue
  const bytes = readFileSync('dist/' + name)
  assets[name] = {
    size: bytes.length,
    hash: createHash('sha256').update(bytes).digest('hex'),
  }
}
const worker = readFileSync('scripts/worker.js', 'utf8')
writeFileSync(
  'dist/sw.js',
  'const files = ' + JSON.stringify(assets) + '\n' + worker,
)
