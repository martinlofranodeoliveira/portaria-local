/** Fixture de interoperabilidade em Node; não representa operação nem download do Chrome. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir, readdir, mkdtemp } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { demoProject } from '../src/demo.mjs';
import { parseProject, serializeProject, exportAttendanceCsv, exportHistoryCsv } from '../src/io.mjs';

const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
assert(args.length === 0 || (args.length === 2 && args[0] === '--out' && args[1]), 'Use node tools/qa-fixture.mjs [--out diretorio-vazio].');
const qrcodeVersion = require('qrcode/package.json').version;
assert.equal(qrcodeVersion, '1.5.4', 'A fixture exige qrcode 1.5.4.');

// Vetor manual: não derivar o resultado esperado por payloadFor ou lookupPayload.
const expected = Object.freeze({
  namespace: 'oficina-demo-2026',
  participantId: 'pessoa-04',
  payload: 'PORTARIA:1:oficina-demo-2026:pessoa-04',
});
const knownVector = JSON.parse(await readFile(resolve(root, 'fixtures/qr/external-person04.json'), 'utf8'));
assert.deepEqual(knownVector, expected, 'O vetor externo deve conservar o payload manual da pessoa04.');
const demo = demoProject();
assert.equal(demo.event.id, expected.namespace);
assert(demo.participants.some((person) => person.id === expected.participantId));
const backup = serializeProject(demo);
assert.equal(backup, await readFile(resolve(root, 'fixtures/portaria-local-demo.json'), 'utf8'));
const roundtrip = serializeProject(parseProject(backup));
assert.equal(roundtrip, backup, 'O roundtrip Node deve preservar os bytes canônicos.');

const png = await QRCode.toBuffer(expected.payload, {
  type: 'png',
  width: 320,
  margin: 4,
  errorCorrectionLevel: 'M',
  color: { dark: '#000000', light: '#ffffff' },
});
const artifacts = new Map([
  ['portaria-local-qr.png', png],
  ['portaria-local-projeto.json', Buffer.from(backup, 'utf8')],
  ['portaria-local-projeto-roundtrip.json', Buffer.from(roundtrip, 'utf8')],
  ['portaria-local-presencas.csv', Buffer.from(exportAttendanceCsv(demo), 'utf8')],
  ['portaria-local-historico.csv', Buffer.from(exportHistoryCsv(demo), 'utf8')],
]);
const provenance = {
  version: 1,
  provenance: 'Fixture gerada em Node.js; não é operação nem download do Chrome.',
  generator: `qrcode ${qrcodeVersion}`,
  node: process.version,
  expected,
  clockSource: 'Instantes UTC fixos da demonstração fictícia; sem fonte de horário verificada.',
  files: Object.fromEntries([...artifacts].map(([file, bytes]) => [file, {
    size_bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  }])),
};
artifacts.set('fixture-provenance.json', Buffer.from(`${JSON.stringify(provenance, null, 2)}\n`, 'utf8'));

const output = args.length ? resolve(args[1]) : await mkdtemp(join(tmpdir(), 'portaria-local-qa-'));
await mkdir(output, { recursive: true });
assert.equal((await readdir(output)).length, 0, 'O diretório de saída deve estar vazio; nenhum arquivo será substituído.');
for (const [file, bytes] of artifacts) await writeFile(resolve(output, file), bytes, { flag: 'wx' });
console.log(`Fixture Node (não Chrome): ${artifacts.size} arquivos em ${output}`);
