// Opt in via QUZ_BROWSER_PYTHON (Python with Playwright and Chromium installed).
// Run only in the web verifier's empty starter-bank sandbox.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import assert from 'node:assert/strict';
import next from 'next';

assert.match(path.basename(path.dirname(process.cwd())), /^\.verify-[a-f0-9]{32}$/);
const web = path.resolve(import.meta.dirname, '..');
for (const name of ['src', 'tsconfig.json', 'package.json', 'postcss.config.mjs'])
  fs.cpSync(path.join(web, name), name, { recursive: true });
fs.symlinkSync(path.join(web, 'node_modules'), 'node_modules', 'junction');
process.env.NEXT_TELEMETRY_DISABLED = '1';
let code = 1;
try {
  const app = next({ dev: true, dir: process.cwd(), conf: { devIndicators: false } });
  await app.prepare();
  const server = http.createServer(app.getRequestHandler());
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port;
  const { stdout } = await promisify(execFile)(process.env.QUZ_BROWSER_PYTHON,
    [path.join(import.meta.dirname, 'practice-browser.py'), url], { timeout: 95000 });
  console.log(stdout);
  code = 0;
} catch (error) {
  console.error(error);
} finally {
  fs.unlinkSync('node_modules');
}
process.exit(code);
