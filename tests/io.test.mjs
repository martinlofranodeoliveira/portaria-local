import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  PlanError, createProject, upsertParticipant, checkIn, voidEntry, summary,
} from '../src/model.mjs';
import {
  MAX_INPUT_BYTES, parseProject, serializeProject, parseParticipantsCsv,
  exportRosterTemplateCsv, exportAttendanceCsv, exportHistoryCsv,
} from '../src/io.mjs';
import { demoProject } from '../src/demo.mjs';

const empty = () => createProject('teste-io');
const at = '2026-01-15T12:00:00.000Z';
const errorCode = (code) => (error) => error instanceof PlanError && error.code === code;

function addPerson(project, id = 'p-1', name = 'Ana Vitória', group = '') {
  return upsertParticipant(project, { id, name, group });
}

// An independent reader for exported CSV: each output field must be quoted.
function exportedRows(text) {
  assert.ok(text.startsWith('\uFEFF'));
  assert.ok(text.endsWith('\r\n'));
  assert.equal(text.replaceAll('\r\n', '').includes('\n'), false);
  return text.slice(1, -2).split('\r\n').map((line) => {
    const row = [];
    const pattern = /"((?:[^"]|"")*)"(?:,|$)/gy;
    let position = 0;
    while (position < line.length) {
      pattern.lastIndex = position;
      const match = pattern.exec(line);
      assert.ok(match, 'cada campo deve estar entre aspas');
      row.push(match[1].replaceAll('""', '"'));
      position = pattern.lastIndex;
    }
    return row;
  });
}

test('JSON canônico mantém UTF-8, sequência, campos e bytes no roundtrip', () => {
  let project = addPerson(empty(), 'p-1', '  Iara 🪷 e "Nina"  ', 'Ação, Grupo Ipê');
  project = checkIn(project, 'p-1', at).project;
  const json = serializeProject(project);
  assert.ok(json.endsWith('\n'));
  assert.equal(json.includes('\r'), false);
  assert.deepEqual(JSON.parse(json), project);
  assert.equal(serializeProject(parseProject(json)), json);
  assert.ok(json.includes('  Iara 🪷 e \\"Nina\\"  '));
  assert.equal(json.indexOf('"version"') < json.indexOf('"event"'), true);
  assert.equal(json.indexOf('"participants"') < json.indexOf('"history"'), true);
  assert.equal(Object.isFrozen(parseProject(json).history[0]), true);
});

test('JSON usa a semântica padrão da última chave repetida, com validação final', () => {
  const project = JSON.parse(serializeProject(empty()));
  const text = `{"version":99,"version":1,"event":${JSON.stringify(project.event)},"participants":[],"history":[]}`;
  assert.deepEqual(parseProject(text), project);
  assert.throws(() => parseProject(text.replace('"version":1', '"version":2')), errorCode('E_SCHEMA'));
});

test('JSON e CSV não ecoam conteúdo adversarial em erros', () => {
  const secret = 'SEGREDO-NAO-ECOAR';
  for (const run of [
    () => parseProject(`{"${secret}":`),
    () => parseProject(JSON.stringify({ ...empty(), [secret]: '<script>' })),
    () => parseParticipantsCsv(`id,nome,${secret}\np-1,Ana,Grupo`, empty()),
  ]) {
    assert.throws(run, (error) => error instanceof PlanError &&
      /^E_[A-Z0-9_]+$/.test(error.code) && !error.message.includes(secret));
  }
});

test('entrada é texto UTF-8 e recusa surrogate isolado antes de haver perda', () => {
  for (const value of [null, 12, {}, new Uint8Array([123, 125])]) {
    assert.throws(() => parseProject(value), errorCode('E_INPUT'));
    assert.throws(() => parseParticipantsCsv(value, empty()), errorCode('E_INPUT'));
  }
  for (const unit of ['\ud800', '\udc00']) {
    assert.throws(() => parseProject(`{"name":"${unit}"}`), errorCode('E_INPUT'));
    assert.throws(() => parseParticipantsCsv(`id,nome,grupo\np-1,${unit},`, empty()), errorCode('E_INPUT'));
  }
  assert.throws(() => parseProject('not JSON'), errorCode('E_JSON'));
});

test('limite de 2 MiB conta bytes UTF-8, inclusive BOM e espaço do JSON', () => {
  const json = serializeProject(empty());
  const padding = MAX_INPUT_BYTES - Buffer.byteLength(json, 'utf8');
  const boundary = `${json}${' '.repeat(padding)}`;
  assert.equal(Buffer.byteLength(boundary, 'utf8'), MAX_INPUT_BYTES);
  assert.equal(serializeProject(parseProject(boundary)), json);
  assert.throws(() => parseProject(`${boundary} `), errorCode('E_LIMIT'));
  const multibyte = 'é'.repeat(MAX_INPUT_BYTES / 2 + 1);
  assert.ok(multibyte.length < MAX_INPUT_BYTES);
  assert.throws(() => parseProject(multibyte), errorCode('E_LIMIT'));
  assert.throws(() => parseParticipantsCsv(multibyte, empty()), errorCode('E_LIMIT'));
  assert.throws(() => parseParticipantsCsv(`\uFEFF${'a'.repeat(MAX_INPUT_BYTES - 2)}`, empty()), errorCode('E_LIMIT'));
});

test('CSV suporta BOM opcional, LF/CRLF, aspas duplicadas e vírgula nos campos', () => {
  const source = 'id,nome,grupo\np-1,"Álvaro, ""Léo""",Grupo Ipê\np-2,Alex Silva,\np-3,Alex Silva,"  Grupo A  "\n';
  for (const text of [source, `\uFEFF${source.replaceAll('\n', '\r\n')}`, source.slice(0, -1)]) {
    const project = parseParticipantsCsv(text, empty());
    assert.deepEqual(project.participants, [
      { id: 'p-1', name: 'Álvaro, "Léo"', group: 'Grupo Ipê' },
      { id: 'p-2', name: 'Alex Silva', group: '' },
      { id: 'p-3', name: 'Alex Silva', group: '  Grupo A  ' },
    ]);
    assert.equal(project.event.id, 'teste-io');
    assert.deepEqual(project.history, []);
  }
});

test('CSV exige cabeçalho exato e três campos, sem descarte silencioso', () => {
  const cases = [
    '', 'id;nome;grupo\np-1;Ana;A', 'ID,nome,grupo\np-1,Ana,A',
    'id, nome,grupo\np-1,Ana,A', 'nome,id,grupo\nAna,p-1,A',
    'id,nome,nome\np-1,Ana,A', 'id,nome,grupo,extra\np-1,Ana,A,',
    'id,nome,grupo\np-1,Ana', 'id,nome,grupo\np-1,Ana,A,',
    '\nid,nome,grupo\np-1,Ana,A', 'id,nome,grupo\np-1,Ana,A\n\n',
    '\uFEFF\uFEFFid,nome,grupo\np-1,Ana,A',
  ];
  for (const source of cases) {
    assert.throws(() => parseParticipantsCsv(source, empty()), errorCode('E_CSV'), source);
  }
});

test('CSV recusa aspas ambíguas, fechamento incompleto e CR sem LF', () => {
  const records = [
    'p-1,An"a,A', 'p-1,"Ana" x,A', 'p-1,"Ana" ,A', 'p-1,"Ana,A',
    'p-1,"Ana""",A"', 'p-1,Ana,A\rp-2,Bia,B',
  ];
  for (const record of records) {
    assert.throws(() => parseParticipantsCsv(`id,nome,grupo\n${record}`, empty()), errorCode('E_CSV'));
  }
  assert.throws(() => parseParticipantsCsv('id,nome,grupo\np-1,"Ana\nMaria",A', empty()), errorCode('E_SCHEMA'));
});

test('importação CSV é atômica, preserva evento e substitui lista inteira', () => {
  const old = addPerson(empty(), 'antiga', 'Pessoa antiga', 'Grupo antigo');
  const before = serializeProject(old);
  const result = parseParticipantsCsv('id,nome,grupo\nnova,Nova Pessoa,', old);
  assert.deepEqual(result.participants, [{ id: 'nova', name: 'Nova Pessoa', group: '' }]);
  assert.deepEqual(result.event, old.event);
  assert.equal(serializeProject(old), before);
  for (const source of [
    'id,nome,grupo\np-1,Ana,A\np-1,Bia,B',
    'id,nome,grupo\np-1,Ana,A\np-2,,B',
    'id,nome,grupo\np-1,Ana,A\np-2,Bia,   ',
  ]) {
    assert.throws(() => parseParticipantsCsv(source, old), PlanError);
    assert.equal(serializeProject(old), before);
  }
  assert.deepEqual(parseParticipantsCsv('id,nome,grupo\n', old).participants, []);
});

test('importação bloqueia histórico mesmo após anulação da única entrada', () => {
  let project = addPerson(empty());
  project = checkIn(project, 'p-1', at).project;
  project = voidEntry(project, 1, 'Cadastro conferido novamente.', '2026-01-15T12:01:00.000Z');
  assert.equal(summary(project).present, 0);
  const before = serializeProject(project);
  assert.throws(() => parseParticipantsCsv(exportRosterTemplateCsv(), project), errorCode('E_HISTORY'));
  assert.equal(serializeProject(project), before);
});

test('CSV aceita até 300 participantes, sem alterações parciais em 301', () => {
  const rows = Array.from({ length: 300 }, (_, index) => `p-${index},Pessoa ${index},`);
  const source = `id,nome,grupo\r\n${rows.join('\r\n')}\r\n`;
  const project = empty();
  assert.equal(parseParticipantsCsv(source, project).participants.length, 300);
  assert.throws(() => parseParticipantsCsv(`${source}p-300,Pessoa 300,\r\n`, project), errorCode('E_LIMIT'));
  assert.deepEqual(project.participants, []);
});

test('template importável contém duas pessoas fictícias, BOM, CRLF e aspas', () => {
  const text = exportRosterTemplateCsv();
  assert.equal(exportedRows(text).length, 3);
  const project = parseParticipantsCsv(text, empty());
  assert.equal(project.participants.length, 2);
  assert.equal(project.history.length, 0);
  assert.equal(project.participants[0].name, 'Lara Ventura');
});

test('CSV de presenças tem oito colunas em português e estados derivados', () => {
  const rows = exportedRows(exportAttendanceCsv(demoProject()));
  assert.deepEqual(rows[0], [
    'id', 'nome', 'grupo', 'situacao', 'entrada_ativa_utc',
    'primeira_entrada_utc', 'entradas_registradas', 'anulacoes',
  ]);
  assert.ok(rows.every((row) => row.length === 8));
  assert.equal(rows.length, 9);
  assert.equal(rows.filter((row) => row[3] === 'presente').length, 2);
  assert.equal(rows.filter((row) => row[3] === 'ausente').length, 6);
  assert.deepEqual(rows[2], [
    'pessoa-02', 'Alex Silva', 'Convidados', 'ausente', '',
    '2026-01-15T12:05:00.000Z', '1', '1',
  ]);
  assert.deepEqual(rows[4].slice(3), ['ausente', '', '', '0', '0']);
  assert.throws(() => parseParticipantsCsv(exportAttendanceCsv(demoProject()), empty()), errorCode('E_CSV'));
});

test('CSV histórico preserva sequência, anulação, alvo e nome atual por ID', () => {
  const renamed = upsertParticipant(demoProject(), { id: 'pessoa-02', name: 'Alex de Souza', group: 'Convidados' });
  const rows = exportedRows(exportHistoryCsv(renamed));
  assert.deepEqual(rows[0], ['seq', 'tipo', 'id', 'nome', 'at_utc', 'entrada_alvo', 'motivo']);
  assert.ok(rows.every((row) => row.length === 7));
  assert.deepEqual(rows.slice(1).map((row) => row[0]), ['1', '2', '3', '4']);
  assert.deepEqual(rows[2].slice(0, 6), ['2', 'check_in', 'pessoa-02', 'Alex de Souza', '2026-01-15T12:05:00.000Z', '']);
  assert.deepEqual(rows[3].slice(0, 6), ['3', 'void_entry', 'pessoa-02', 'Alex de Souza', '2026-01-15T12:06:00.000Z', '2']);
  assert.ok(rows[3][6].length > 0);
  assert.equal(rows[1][3], 'Alex Silva');
});

test('CSV protege fórmulas por apresentação e JSON conserva texto exato', () => {
  let project = addPerson(empty(), 'p-1', ' =1+2', '@Grupo, "A"');
  project = checkIn(project, 'p-1', at).project;
  project = voidEntry(project, 1, '\uFEFF+SOMA(1,2)', '2026-01-15T12:01:00.000Z');
  const before = serializeProject(project);
  const presence = exportedRows(exportAttendanceCsv(project));
  const history = exportedRows(exportHistoryCsv(project));
  assert.equal(presence[1][1], "' =1+2");
  assert.equal(presence[1][2], "'@Grupo, \"A\"");
  assert.equal(history[2][6], "'\uFEFF+SOMA(1,2)");
  assert.equal(JSON.parse(before).participants[0].name, ' =1+2');
  assert.equal(JSON.parse(before).history[1].note, '\uFEFF+SOMA(1,2)');
  assert.equal(serializeProject(project), before);
  for (const prefix of ['=', '+', '-', '@', ' \uFEFF=']) {
    const other = addPerson(empty(), 'p-2', `${prefix}texto`, '<script>"literal"</script>');
    const row = exportedRows(exportAttendanceCsv(other))[1];
    assert.equal(row[1], `'${prefix}texto`);
    assert.equal(row[2], '<script>"literal"</script>');
  }
});

test('demo e fixtures são originais, canônicos e coerentes com o ledger', async () => {
  const project = demoProject();
  assert.deepEqual(project.event, {
    id: 'oficina-demo-2026', name: 'Oficina Aberta — exemplo fictício', date: '2026-01-15',
  });
  assert.deepEqual(project.participants.map(({ id }) => id), Array.from({ length: 8 }, (_, index) => `pessoa-0${index + 1}`));
  assert.equal(project.participants.filter(({ name }) => name === 'Alex Silva').length, 2);
  assert.deepEqual(summary(project), {
    participants: 8, present: 2, absent: 6, checkIns: 3, corrections: 1,
    historyEvents: 4, clockReversals: [],
  });
  const json = await readFile(new URL('../fixtures/portaria-local-demo.json', import.meta.url), 'utf8');
  const csv = await readFile(new URL('../fixtures/demo-participantes.csv', import.meta.url), 'utf8');
  assert.equal(json, serializeProject(project));
  assert.equal(serializeProject(parseProject(json)), json);
  assert.deepEqual(parseParticipantsCsv(csv, empty()).participants, project.participants);
  assert.equal(exportedRows(csv).length, 9);
  assert.notEqual(demoProject(), project);
});


test('JSON compacto também respeita 2 MiB na representação canônica para permitir reabertura', () => {
  const value = {version:1,event:{id:'e',name:'E',date:''},participants:[{id:'p'.repeat(40),name:'Pessoa fictícia',group:''}],history:[]};
  for (let seq=1;seq<=5000;seq++) value.history.push({seq,kind:seq%2?'check_in':'void_entry',participantId:'p'.repeat(40),at:'2026-01-15T12:00:00.000Z',targetSeq:seq%2?null:seq-1,note:seq%2?'':'😀'.repeat(110)});
  const compact = JSON.stringify(value);
  assert(Buffer.byteLength(compact) < MAX_INPUT_BYTES);
  assert(Buffer.byteLength(JSON.stringify(value,null,2)+'\n') > MAX_INPUT_BYTES);
  const before = JSON.stringify(value);
  assert.throws(() => parseProject(compact), {code:'E_LIMIT'});
  assert.equal(JSON.stringify(value),before);
});
