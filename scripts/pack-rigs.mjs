// Pages serves GLBs without transport compression. Keep raw files as fallbacks.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
for (const name of readdirSync('dist/rig')) {
  if (!name.endsWith('.glb')) continue
  const path = 'dist/rig/' + name
  writeFileSync(path + '.bin', gzipSync(readFileSync(path), { level: 9 }))
}
