import { readFile, writeFile, readdir, mkdir, rm, rename, mkdtemp } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname, relative, isAbsolute, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, version as esbuildVersion } from 'esbuild';
import { PUBLIC_FILES, BUNDLE_FILES, LEGAL_COMMENT_FILES } from './public-files.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = resolve(root, 'dist');
const slash = (path) => path.split(sep).join('/');

function publicPath(path, base = root) {
  const result = slash(relative(base, resolve(root, path)));
  if (!result || isAbsolute(result) || result.split('/').includes('..')) {
    throw new Error('O build recebeu um caminho fora do projeto.');
  }
  return result;
}

function cleanMetadata(meta) {
  const inputs = {};
  for (const [name, input] of Object.entries(meta.inputs)) {
    inputs[publicPath(name)] = {
      ...input,
      imports: input.imports.map((item) => ({ ...item, path: publicPath(item.path) })),
    };
  }
  const outputs = {};
  for (const [name, item] of Object.entries(meta.outputs)) {
    if (item.imports.some((dependency) => dependency.external)) {
      throw new Error('O bundle contém uma dependência externa de execução.');
    }
    outputs[publicPath(name, output)] = {
      ...item,
      ...(item.entryPoint ? { entryPoint: publicPath(item.entryPoint) } : {}),
      inputs: Object.fromEntries(Object.entries(item.inputs).map(([path, input]) => [publicPath(path), input])),
      imports: item.imports.map((dependency) => ({ ...dependency, path: publicPath(dependency.path, output) })),
    };
  }
  return { inputs, outputs };
}

function packageRoot(input) {
  const parts = input.split('/');
  const index = parts.lastIndexOf('node_modules');
  if (index === -1) return null;
  const count = parts[index + 1]?.startsWith('@') ? 3 : 2;
  return parts.slice(0, index + count).join('/');
}

async function bundledLicenses(metafiles) {
  const directories = [...new Set(metafiles.flatMap((meta) => Object.keys(meta.inputs).map(packageRoot)).filter(Boolean))].sort();
  const packages = [];
  const texts = ['Portaria Local — licenças integrais de terceiros\n\nPacotes presentes nos bundles, identificados pelo metafile do esbuild.\n'];
  for (const directory of directories) {
    const info = JSON.parse(await readFile(resolve(root, directory, 'package.json'), 'utf8'));
    const files = (await readdir(resolve(root, directory), { withFileTypes: true }))
      .filter((entry) => entry.isFile() && /^(?:licen[cs]e|notice|copying|copyright)(?:$|[._-])/iu.test(entry.name))
      .map((entry) => `${directory}/${entry.name}`).sort();
    if (!files.some((file) => /(?:^|\/)licen[cs]e(?:$|[._-])/iu.test(file))) {
      throw new Error(`Licença integral ausente para o pacote ${info.name}.`);
    }
    packages.push({ name: info.name, version: info.version, license: info.license, files });
    texts.push(`\n${'='.repeat(72)}\n${info.name} ${info.version} — ${info.license}\n${'='.repeat(72)}\n`);
    for (const file of files) texts.push(`\n--- ${file} ---\n${await readFile(resolve(root, file), 'utf8')}\n`);
  }
  texts.push(`\n${'='.repeat(72)}\nLato Regular / Bold — SIL Open Font License 1.1\n${'='.repeat(72)}\n\n${await readFile(resolve(root, 'assets/LATO-LICENSE.txt'), 'utf8')}\n`);
  return { packages, text: texts.join('') };
}

// Leitura e compilação completas antes de substituir uma distribuição anterior.
const copied = await Promise.all(PUBLIC_FILES.map(async (file) => [file, await readFile(resolve(root, file))]));
const results = await Promise.all([
  ['src/app.mjs', 'assets/app.js'], ['src/qr-worker.mjs', 'assets/qr-worker.js'],
].map(([entry, outfile]) => build({
  absWorkingDir: root,
  entryPoints: [entry],
  outfile: `dist/${outfile}`,
  bundle: true,
  write: false,
  platform: 'browser',
  format: 'esm',
  target: 'es2022',
  charset: 'utf8',
  minify: true,
  legalComments: 'external',
  metafile: true,
  sourcemap: false,
  logLevel: 'warning',
})));

const metas = results.map((result) => cleanMetadata(result.metafile));
const licenses = await bundledLicenses(metas);
const files = new Map(copied);
for (const result of results) {
  for (const file of result.outputFiles) {
    const name = publicPath(file.path, output);
    if (![...BUNDLE_FILES, ...LEGAL_COMMENT_FILES].includes(name)) {
      throw new Error('O compilador produziu um arquivo fora da lista pública.');
    }
    if (files.has(name)) throw new Error('O build produziu um arquivo repetido.');
    files.set(name, Buffer.from(file.contents));
  }
}
for (const name of BUNDLE_FILES) if (!files.has(name)) throw new Error('Um bundle obrigatório não foi produzido.');
files.set('.nojekyll', Buffer.alloc(0));
files.set('THIRD-PARTY-LICENSES.txt', Buffer.from(licenses.text, 'utf8'));
files.set('bundle-metafile.json', Buffer.from(JSON.stringify({
  version: 1,
  esbuild: esbuildVersion,
  bundles: Object.fromEntries(BUNDLE_FILES.map((file, index) => [file, metas[index]])),
  packages: licenses.packages,
}, null, 2) + '\n'));
const manifest = Object.fromEntries([...files].sort(([a], [b]) => a.localeCompare(b, 'en')).map(([file, bytes]) => [file, {
  size_bytes: bytes.length,
  sha256: createHash('sha256').update(bytes).digest('hex'),
}]));
files.set('build-manifest.json', Buffer.from(JSON.stringify({
  version: 1, algorithm: 'SHA-256', selfExcluded: 'build-manifest.json', files: manifest,
}, null, 2) + '\n'));

const staging = await mkdtemp(resolve(root, '.dist-build-'));
try {
  for (const [file, bytes] of files) {
    await mkdir(dirname(resolve(staging, file)), { recursive: true });
    await writeFile(resolve(staging, file), bytes);
  }
  await rm(output, { recursive: true, force: true });
  await rename(staging, output);
} finally {
  await rm(staging, { recursive: true, force: true });
}
console.log(`Build estático: ${files.size} arquivos; ${licenses.packages.length} pacotes com licenças integrais; manifesto SHA-256.`);
