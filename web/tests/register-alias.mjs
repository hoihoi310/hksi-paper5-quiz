import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

const loaderCode = `
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const srcRoot = ${JSON.stringify(new URL('../src', import.meta.url).href)};
const srcDirPath = fileURLToPath(srcRoot);

function tryResolveTsFile(candidatePath) {
  for (const ext of ['', '.ts', '.tsx', '.js', '.mjs', '/index.ts', '/index.js']) {
    const full = candidatePath + ext;
    if (fs.existsSync(full) && fs.statSync(full).isFile()) {
      return pathToFileURL(full).href;
    }
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@/')) {
    const target = path.join(srcDirPath, specifier.slice(2));
    const hit = tryResolveTsFile(target);
    if (hit) return { url: hit, shortCircuit: true };
  }

  if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file:')) {
    const parentDir = path.dirname(fileURLToPath(context.parentURL));
    const target = path.resolve(parentDir, specifier);
    const hit = tryResolveTsFile(target);
    if (hit) return { url: hit, shortCircuit: true };
  }

  if (specifier === 'next/server') {
    const nextSrv = path.resolve(srcDirPath, '..', 'node_modules', 'next', 'server.js');
    if (fs.existsSync(nextSrv)) {
      return { url: pathToFileURL(nextSrv).href, shortCircuit: true };
    }
  }

  if (specifier === 'next/headers') {
    const nextHdr = path.resolve(srcDirPath, '..', 'node_modules', 'next', 'headers.js');
    if (fs.existsSync(nextHdr)) {
      return { url: pathToFileURL(nextHdr).href, shortCircuit: true };
    }
  }

  return nextResolve(specifier, context);
}
`;

register(`data:text/javascript;base64,${Buffer.from(loaderCode, 'utf8').toString('base64')}`, pathToFileURL('./'));
