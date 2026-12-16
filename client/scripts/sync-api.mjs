// Loads the OpenAPI document and regenerates src/api/openapi.d.ts.
//   npm run api:sync                               uses docs/openapi-spec.json
//   npm run api:sync -- http://localhost:3000      downloads it from a running backend first
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const spec = 'docs/openapi-spec.json'
const server = process.argv[2]
if (server) {
  const res = await fetch(`${server.replace(/\/+$/, '')}/api/docs-json`)
  if (!res.ok) throw new Error(`GET /api/docs-json answered ${res.status}. It is off when NODE_ENV=production.`)
  writeFileSync(spec, JSON.stringify(await res.json()))
  console.log(`Saved ${spec}`)
}
execFileSync('npx', ['-y', 'openapi-typescript@7', spec, '-o', 'src/api/openapi.d.ts'], { stdio: 'inherit' })
