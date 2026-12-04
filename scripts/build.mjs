import { build } from 'esbuild';
import * as fs from 'node:fs';
await build({entryPoints:['src/index.ts'], bundle:true, platform:'node', format:'esm', outfile:'build/index.js', packages:'external'});
fs.cpSync('src/scripts', 'build/scripts', {recursive:true});
const parts = ['parse-json.jsx', 'workflows.jsx', 'core-workflows.jsx', 'mcp-bridge-auto.jsx'];
fs.writeFileSync('build/scripts/mcp-bridge-auto.jsx', parts.map(p => fs.readFileSync('src/scripts/' + p, 'utf8')).join('\n'));
