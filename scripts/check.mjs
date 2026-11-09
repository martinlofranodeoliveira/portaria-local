import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PUBLIC_FILES, BUNDLE_FILES, LEGAL_COMMENT_FILES, ALLOWED_DIST_FILES } from './public-files.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const sourceOnly = process.argv.slice(2).includes('--sources-only');

async function walk(directory, prefix = '') {
  const result = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    assert(!entry.isSymbolicLink(), 'A distribuição não deve conter links simbólicos.');
    const name = `${prefix}${entry.name}`;
    if (entry.isDirectory()) result.push(...await walk(resolve(directory, entry.name), `${name}/`));
    else {
      assert(entry.isFile(), 'A distribuição deve conter somente arquivos regulares.');
      result.push(name);
    }
  }
  return result;
}

function safePath(path) {
  assert.equal(typeof path, 'string');
  assert(!isAbsolute(path) && !/^[A-Za-z]:/u.test(path) && !path.includes('\\') && !path.split('/').includes('..'), 'Caminho privado ou externo no metafile.');
}

const sources = (await readdir(resolve(root, 'src'))).filter((file) => file.endsWith('.mjs'));
for (const file of sources) {
  const text = await readFile(resolve(root, 'src', file), 'utf8');
  assert(!/\binnerHTML\b|\beval\s*\(|\bnew\s+Function\s*\(/u.test(text), `Operação de HTML ou código dinâmico em ${file}.`);
  assert(!/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource)\b|\b(?:localStorage|sessionStorage)\b|\bgetUserMedia\b|\bdocument\.cookie\b/u.test(text), `Efeito externo ou armazenamento implícito em ${file}.`);
}
if (sourceOnly) {
  console.log(`Fontes locais conferidas (${sources.length} módulos). Distribuição será conferida após npm run build.`);
} else {
  const actualFiles = (await walk(dist)).sort();
  assert(actualFiles.every((file) => ALLOWED_DIST_FILES.includes(file)), 'Arquivo fora da lista pública.');
  const requiredFiles = ALLOWED_DIST_FILES.filter((file) => !LEGAL_COMMENT_FILES.includes(file));
  for (const file of requiredFiles) assert(actualFiles.includes(file), `Arquivo público ausente: ${file}.`);
  const manifest = JSON.parse(await readFile(resolve(dist, 'build-manifest.json'), 'utf8'));
  assert.equal(manifest.version, 1);
  assert.equal(manifest.algorithm, 'SHA-256');
  assert.equal(manifest.selfExcluded, 'build-manifest.json');
  assert.deepEqual(Object.keys(manifest.files).sort(), actualFiles.filter((file) => file !== 'build-manifest.json'));
  for (const [file, item] of Object.entries(manifest.files)) {
    const bytes = await readFile(resolve(dist, file));
    assert.equal(item.size_bytes, bytes.length, `Tamanho divergente: ${file}.`);
    assert.equal(item.sha256, hash(bytes), `SHA-256 divergente: ${file}.`);
  }
  for (const file of PUBLIC_FILES) assert.deepEqual(await readFile(resolve(dist, file)), await readFile(resolve(root, file)), `Cópia divergente: ${file}.`);
  const meta = JSON.parse(await readFile(resolve(dist, 'bundle-metafile.json'), 'utf8'));
  assert.equal(meta.version, 1);
  assert.equal(meta.esbuild, '0.28.2');
  assert.deepEqual(Object.keys(meta.bundles), BUNDLE_FILES);
  const bundledPackages = new Set();
  for (const bundle of Object.values(meta.bundles)) {
    for (const [file, input] of Object.entries(bundle.inputs)) {
      safePath(file);
      for (const item of input.imports) safePath(item.path);
      if (file.startsWith('node_modules/')) {
        const parts = file.split('/');
        const start = parts.lastIndexOf('node_modules') + 1;
        bundledPackages.add(parts[start].startsWith('@') ? parts.slice(start, start + 2).join('/') : parts[start]);
      }
    }
    for (const [file, item] of Object.entries(bundle.outputs)) {
      safePath(file);
      assert(actualFiles.includes(file));
      if (item.entryPoint) safePath(item.entryPoint);
      for (const input of Object.keys(item.inputs)) safePath(input);
      assert(item.imports.every((dependency) => !dependency.external));
    }
  }
  assert.deepEqual(meta.packages.map((item) => item.name).sort(), [...bundledPackages].sort());
  assert(bundledPackages.has('qrcode') && bundledPackages.has('jsqr'), 'Os pacotes centrais devem estar nos bundles.');
  const licenseText = await readFile(resolve(dist, 'THIRD-PARTY-LICENSES.txt'), 'utf8');
  for (const item of meta.packages) {
    assert(licenseText.includes(`${item.name} ${item.version} — ${item.license}`));
    assert(item.files.length > 0);
    for (const file of item.files) {
      safePath(file);
      assert(licenseText.includes(await readFile(resolve(root, file), 'utf8')), `Aviso integral ausente: ${file}.`);
    }
  }
  assert(licenseText.includes(await readFile(resolve(root, 'assets/LATO-LICENSE.txt'), 'utf8')));
  const html = await readFile(resolve(dist, 'index.html'), 'utf8');
  assert(/\blang=["']pt-BR["']/u.test(html));
  assert(html.includes('assets/app.js'), 'O HTML deve carregar o bundle público.');
  const app = await readFile(resolve(dist, 'assets/app.js'), 'utf8');
  assert(app.includes('import.meta.url') && app.includes('./qr-worker.js'), 'A URL relativa do worker deve ser preservada.');
  assert.equal((await readFile(resolve(dist, '.nojekyll'))).length, 0);
  console.log(`Distribuição conferida: ${actualFiles.length} arquivos públicos, bundles locais, licenças integrais e SHA-256.`);
}
