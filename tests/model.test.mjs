import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PlanError, LIMITS, MAX_PARTICIPANTS, MAX_HISTORY_EVENTS,
  createProject, validateProject, setEvent, upsertParticipant, removeParticipant,
  replaceParticipants, checkIn, voidEntry, attendance, summary, payloadFor, lookupPayload,
} from '../src/model.mjs';

const T0 = '2026-01-15T12:00:00.000Z';
const T1 = '2026-01-15T12:05:00.000Z';
const T2 = '2026-01-15T12:06:00.000Z';
const T3 = '2026-01-15T12:08:00.000Z';
const clone = (value) => JSON.parse(JSON.stringify(value));
const person = (id, name = 'Alex Silva', group = '') => ({ id, name, group });
const project = () => replaceParticipants(createProject('evento-local'), [
  person('pessoa-01'), person('pessoa-02'), person('pessoa-03', 'Bia do Vale', 'Oficina'),
]);
const entry = (seq, participantId, at = T0) => ({ seq, kind: 'check_in', participantId, at, targetSeq: null, note: '' });
const correction = (seq, participantId, targetSeq, at = T2, note = 'Registro duplicado por engano') => ({
  seq, kind: 'void_entry', participantId, at, targetSeq, note,
});

function rejects(operation, code = undefined) {
  assert.throws(operation, (error) => {
    assert.ok(error instanceof PlanError);
    assert.match(error.code, /^E_[A-Z0-9_]+$/u);
    if (code) assert.equal(error.code, code);
    assert.doesNotMatch(error.message, /[\u0000-\u001f\u007f]/u);
    return true;
  });
}

function frozen(value) {
  if (value === null || typeof value !== 'object') return;
  assert.ok(Object.isFrozen(value));
  for (const child of Object.values(value)) frozen(child);
}

test('projeto v1 tem namespace explícito, campos fechados e cópia integral congelada', () => {
  const empty = createProject('evento-local');
  assert.deepEqual(empty, {
    version: 1, event: { id: 'evento-local', name: 'Meu encontro', date: '' }, participants: [], history: [],
  });
  const input = clone(project());
  const result = validateProject(input);
  assert.deepEqual(result, input);
  assert.notEqual(result, input);
  assert.notEqual(result.event, input.event);
  assert.notEqual(result.participants, input.participants);
  assert.notEqual(result.participants[0], input.participants[0]);
  frozen(result);
  input.participants[0].name = 'Outro nome';
  assert.equal(result.participants[0].name, 'Alex Silva');
  assert.throws(() => { result.event.name = 'Alterado'; }, TypeError);
  rejects(() => createProject());
  assert.ok(Object.isFrozen(LIMITS));
});

test('homônimos têm presença independente e relatório segue a ordem do cadastro', () => {
  const initial = project();
  const registered = checkIn(initial, 'pessoa-02', T1);
  assert.equal(registered.outcome, 'recorded');
  assert.equal(registered.entrySeq, 1);
  assert.deepEqual(attendance(registered.project), [
    { ...person('pessoa-01'), status: 'absent', activeEntrySeq: null, activeCheckInAt: null, firstCheckInAt: null, checkIns: 0, corrections: 0, lastChangeAt: null },
    { ...person('pessoa-02'), status: 'present', activeEntrySeq: 1, activeCheckInAt: T1, firstCheckInAt: T1, checkIns: 1, corrections: 0, lastChangeAt: T1 },
    { ...person('pessoa-03', 'Bia do Vale', 'Oficina'), status: 'absent', activeEntrySeq: null, activeCheckInAt: null, firstCheckInAt: null, checkIns: 0, corrections: 0, lastChangeAt: null },
  ]);
  assert.deepEqual(summary(registered.project), {
    participants: 3, present: 1, absent: 2, checkIns: 1, corrections: 0, historyEvents: 1, clockReversals: [],
  });
  assert.equal(initial.history.length, 0);
  frozen(registered);
  frozen(attendance(registered.project));
  frozen(summary(registered.project));
});

test('repetição preserva contagem, sequência, horário e todos os bytes canônicos', () => {
  const first = checkIn(project(), 'pessoa-01', T1);
  const before = JSON.stringify(first.project);
  const repeat = checkIn(first.project, 'pessoa-01', T3);
  assert.equal(repeat.outcome, 'already_present');
  assert.equal(repeat.entrySeq, first.entrySeq);
  assert.equal(JSON.stringify(repeat.project), before);
  assert.equal(repeat.project.history[0].at, T1);
  assert.deepEqual(summary(repeat.project), summary(first.project));
  rejects(() => checkIn(first.project, 'pessoa-01', '2026-02-30T12:00:00.000Z'), 'E_SCHEMA');
  assert.equal(JSON.stringify(first.project), before);
});

test('correção conserva entrada original, exige motivo e permite nova entrada da mesma pessoa', () => {
  const first = checkIn(project(), 'pessoa-01', T0).project;
  rejects(() => voidEntry(first, 1, '', T2));
  rejects(() => voidEntry(first, 1, '   ', T2));
  const corrected = voidEntry(first, 1, 'Entrada atribuída à pessoa errada', T2);
  assert.deepEqual(corrected.history[0], first.history[0]);
  assert.deepEqual(corrected.history[1], correction(2, 'pessoa-01', 1, T2, 'Entrada atribuída à pessoa errada'));
  assert.deepEqual(attendance(corrected)[0], {
    ...person('pessoa-01'), status: 'absent', activeEntrySeq: null, activeCheckInAt: null,
    firstCheckInAt: T0, checkIns: 1, corrections: 1, lastChangeAt: T2,
  });
  rejects(() => voidEntry(corrected, 1, 'Outra correção', T3), 'E_ACTIVE_ENTRY');
  rejects(() => voidEntry(corrected, 2, 'Correção de correção', T3), 'E_ACTIVE_ENTRY');
  const again = checkIn(corrected, 'pessoa-01', T3);
  assert.equal(again.outcome, 'recorded');
  assert.equal(again.entrySeq, 3);
  assert.equal(attendance(again.project)[0].activeEntrySeq, 3);
  assert.equal(attendance(again.project)[0].firstCheckInAt, T0);
  assert.equal(attendance(again.project)[0].checkIns, 2);
  rejects(() => voidEntry(again.project, 1, 'Alvo antigo', T3), 'E_ACTIVE_ENTRY');
  assert.equal(first.history.length, 1);
  frozen(corrected);
});

test('horário externo pode retroceder; sequência governa primeira entrada e última mudança', () => {
  const first = checkIn(project(), 'pessoa-01', T3).project;
  const corrected = voidEntry(first, 1, 'Horário deste dispositivo recuou', T1);
  const again = checkIn(corrected, 'pessoa-01', T0).project;
  const equalTime = checkIn(again, 'pessoa-02', T0).project;
  assert.deepEqual(equalTime.history.map((item) => item.seq), [1, 2, 3, 4]);
  assert.equal(attendance(equalTime)[0].firstCheckInAt, T3);
  assert.equal(attendance(equalTime)[0].lastChangeAt, T0);
  assert.equal(attendance(equalTime)[0].activeCheckInAt, T0);
  assert.deepEqual(summary(equalTime).clockReversals, [
    { seq: 2, previousSeq: 1, at: T1, previousAt: T3 },
    { seq: 3, previousSeq: 2, at: T0, previousAt: T1 },
  ]);
  assert.deepEqual(validateProject(clone(equalTime)), equalTime);
});

test('núcleo nunca consulta Date.now e requer instante explícito inclusive em duplicatas', () => {
  const originalNow = Date.now;
  Date.now = () => { throw new Error('Relógio implícito proibido'); };
  try {
    const state = checkIn(project(), 'pessoa-01', T0).project;
    rejects(() => checkIn(state, 'pessoa-01'));
    rejects(() => voidEntry(state, 1, 'Motivo'));
    assert.equal(summary(voidEntry(state, 1, 'Motivo', T2)).present, 0);
  } finally {
    Date.now = originalNow;
  }
});

test('renomear preserva vínculos; nenhuma pessoa com histórico pode ser excluída ou substituída', () => {
  const original = checkIn(project(), 'pessoa-01', T0).project;
  const changed = upsertParticipant(original, person('pessoa-01', 'Nome atual', 'Grupo atual'));
  assert.deepEqual(changed.history, original.history);
  assert.equal(attendance(changed)[0].name, 'Nome atual');
  assert.equal(attendance(changed)[0].group, 'Grupo atual');
  assert.equal(lookupPayload(changed, payloadFor(original, 'pessoa-01')), 'pessoa-01');
  rejects(() => removeParticipant(changed, 'pessoa-01'), 'E_HISTORY');
  const corrected = voidEntry(changed, 1, 'Erro corrigido', T2);
  rejects(() => removeParticipant(corrected, 'pessoa-01'), 'E_HISTORY');
  rejects(() => replaceParticipants(corrected, corrected.participants), 'E_HISTORY');
  const removed = removeParticipant(changed, 'pessoa-02');
  assert.deepEqual(removed.participants.map((item) => item.id), ['pessoa-01', 'pessoa-03']);
  rejects(() => removeParticipant(changed, 'nao-cadastrado'), 'E_NOT_FOUND');
});

test('substituição de participantes é atômica, só antes do histórico', () => {
  const initial = clone(project());
  const before = JSON.stringify(initial);
  rejects(() => replaceParticipants(initial, [person('novo'), person('novo')]), 'E_SCHEMA');
  assert.equal(JSON.stringify(initial), before);
  const replacement = replaceParticipants(initial, [person('novo', 'Novo nome')]);
  assert.deepEqual(replacement.participants, [person('novo', 'Novo nome')]);
  assert.equal(replacement.event.id, initial.event.id);
  assert.equal(JSON.stringify(initial), before);
  assert.deepEqual(replaceParticipants(initial, []).participants, []);
});

test('editar encontro não permite trocar namespace e conserva texto exato', () => {
  const initial = project();
  const changed = setEvent(initial, { name: '  Oficina Árvore  ', date: '2000-02-29' });
  assert.deepEqual(changed.event, { id: 'evento-local', name: '  Oficina Árvore  ', date: '2000-02-29' });
  rejects(() => setEvent(initial, { id: 'outro', name: 'Outro', date: '' }));
  assert.equal(initial.event.name, 'Meu encontro');
});

test('importação rejeita versão, campos extras, coleções falsas, tipos e IDs duplicados', () => {
  for (const mutate of [
    (p) => { p.version = 2; },
    (p) => { p.extra = true; },
    (p) => { p.event.extra = true; },
    (p) => { p.participants[0].extra = true; },
    (p) => { delete p.event.date; },
    (p) => { p.participants[1].id = 'pessoa-01'; },
    (p) => { p.participants = new Set(p.participants); },
    (p) => { p.history = { length: 0 }; },
    (p) => { p.participants[0].name = 1; },
    (p) => { p.participants[0].group = null; },
    (p) => { p.event.date = null; },
  ]) {
    const value = clone(project());
    mutate(value);
    rejects(() => validateProject(value), 'E_SCHEMA');
  }
  const acceptedNullPrototype = Object.assign(Object.create(null), clone(project()));
  assert.deepEqual(validateProject(acceptedNullPrototype), project());
});

test('importação rejeita sequência não contígua e check-in redundante forjado', () => {
  for (const history of [
    [entry(2, 'pessoa-01')],
    [entry(1, 'pessoa-01'), entry(1, 'pessoa-02')],
    [entry(1, 'pessoa-01'), entry(3, 'pessoa-02')],
    [entry(1, 'pessoa-01'), entry(2, 'pessoa-01', T1)],
    [entry(2, 'pessoa-01'), entry(1, 'pessoa-02')],
  ]) {
    rejects(() => validateProject({ ...clone(project()), history }), 'E_HISTORY');
  }
  for (const history of [
    [{ ...entry(1, 'pessoa-01'), seq: '1' }],
    [{ ...entry(1, 'pessoa-01'), seq: Infinity }],
    [{ ...entry(1, 'pessoa-01'), seq: 0 }],
    [{ ...entry(1, 'pessoa-01'), seq: 1.5 }],
    [{ ...entry(1, 'pessoa-01'), targetSeq: 0 }],
    [{ ...entry(1, 'pessoa-01'), note: 'Forjado' }],
    [{ ...entry(1, 'pessoa-01'), kind: 'entrada' }],
    [{ ...entry(1, 'pessoa-01'), extra: true }],
  ]) rejects(() => validateProject({ ...clone(project()), history }), 'E_SCHEMA');
});

test('importação rejeita pessoa pendente, correções cruzadas, futuras ou de anulação', () => {
  for (const history of [
    [entry(1, 'nao-cadastrado')],
    [entry(1, 'pessoa-01'), correction(2, 'pessoa-02', 1)],
    [correction(1, 'pessoa-01', 2), entry(2, 'pessoa-01')],
    [correction(1, 'pessoa-01', 1)],
    [entry(1, 'pessoa-01'), correction(2, 'pessoa-01', 7)],
    [entry(1, 'pessoa-01'), correction(2, 'pessoa-01', 1), correction(3, 'pessoa-01', 2)],
  ]) rejects(() => validateProject({ ...clone(project()), history }), 'E_REFERENCE');
  const stale = [entry(1, 'pessoa-01'), correction(2, 'pessoa-01', 1), entry(3, 'pessoa-01'), correction(4, 'pessoa-01', 1)];
  rejects(() => validateProject({ ...clone(project()), history: stale }), 'E_ACTIVE_ENTRY');
  rejects(() => validateProject({ ...clone(project()), history: [entry(1, 'pessoa-01'), correction(2, 'pessoa-01', 1), correction(3, 'pessoa-01', 1)] }), 'E_ACTIVE_ENTRY');
  for (const targetSeq of [null, '1', 0, -1, 1.5, NaN, Infinity]) {
    rejects(() => validateProject({ ...clone(project()), history: [entry(1, 'pessoa-01'), correction(2, 'pessoa-01', targetSeq)] }), 'E_SCHEMA');
  }
});

test('datas civis e UTC verificam calendário real, ano e formato canônico', () => {
  for (const date of ['0001-01-01', '2000-02-29', '2024-02-29', '9999-12-31', '']) {
    assert.equal(setEvent(project(), { name: 'Encontro', date }).event.date, date);
  }
  for (const date of ['0000-01-01', '1900-02-29', '2100-02-29', '2026-02-29', '2026-04-31', '2026-00-01', '2026-13-01', '2026-01-00', '2026-1-01', '2026-01-01\n', '+2026-01-01']) {
    rejects(() => setEvent(project(), { name: 'Encontro', date }), 'E_SCHEMA');
  }
  for (const at of ['0001-01-01T00:00:00.000Z', '2000-02-29T23:59:59.999Z', '9999-12-31T23:59:59.999Z']) {
    assert.equal(checkIn(project(), 'pessoa-01', at).project.history[0].at, at);
  }
  for (const at of [
    '', T0.slice(0, -1), '2026-01-15T12:00:00Z', '2026-01-15T12:00:00.000+00:00',
    '2026-01-15t12:00:00.000z', '2026-01-15T24:00:00.000Z', '2026-01-15T12:60:00.000Z',
    '2026-01-15T12:00:60.000Z', '0000-01-15T12:00:00.000Z', '1900-02-29T12:00:00.000Z',
    '2026-02-30T12:00:00.000Z', '2026-01-15T12:00:00.00Z', `${T0}\n`, new Date(T0),
  ]) rejects(() => checkIn(project(), 'pessoa-01', at), 'E_SCHEMA');
});

test('texto usa pontos Unicode, preserva identidade e recusa controles e surrogate isolado', () => {
  const emojiName = '🌱'.repeat(100);
  assert.equal(upsertParticipant(project(), person('emoji', emojiName)).participants.at(-1).name, emojiName);
  rejects(() => upsertParticipant(project(), person('emoji', `${emojiName}🌱`)), 'E_LIMIT');
  assert.equal(upsertParticipant(project(), person('grupo', 'Nome', '🌱'.repeat(60))).participants.at(-1).group.length, 120);
  rejects(() => upsertParticipant(project(), person('grupo', 'Nome', '🌱'.repeat(61))), 'E_LIMIT');
  assert.equal(setEvent(project(), { name: '🌱'.repeat(120), date: '' }).event.name.length, 240);
  rejects(() => setEvent(project(), { name: 'a'.repeat(121), date: '' }), 'E_LIMIT');
  const checked = checkIn(project(), 'pessoa-01', T0).project;
  assert.equal(voidEntry(checked, 1, '🌱'.repeat(200), T1).history[1].note.length, 400);
  rejects(() => voidEntry(checked, 1, 'a'.repeat(201), T1), 'E_LIMIT');
  for (const invalid of ['', ' \u00a0 ', 'A\u0000B', 'A\nB', 'A\tB', 'A\u007fB', '\ud800', '\udc00', 'A\ud800B']) {
    rejects(() => upsertParticipant(project(), person('invalid', invalid)));
  }
  rejects(() => upsertParticipant(project(), person('invalid', 'Nome', '   ')));
  assert.equal(upsertParticipant(project(), person('exact', '  Á  ', '')).participants.at(-1).name, '  Á  ');
  const names = replaceParticipants(project(), [person('n1', 'Á'), person('n2', 'Á')]).participants.map((p) => p.name);
  assert.notEqual(names[0], names[1]);
});

test('IDs são ASCII exatos de até40 caracteres, sem coerção ou normalização', () => {
  for (const valid of ['a', '0', 'A_z-9', `a${'b'.repeat(39)}`]) assert.equal(createProject(valid).event.id, valid);
  for (const invalid of ['', '-x', '_x', 'á', 'a b', 'a:b', 'a/b', 'a\n', 'a'.repeat(41), 1, {}, new String('a')]) {
    rejects(() => createProject(invalid), 'E_SCHEMA');
    rejects(() => upsertParticipant(project(), person(invalid)), 'E_SCHEMA');
  }
  const separate = replaceParticipants(project(), [person('A'), person('a')]);
  assert.equal(separate.participants.length, 2);
});

test('limites de300 participantes e5000 registros são inclusivos; duplicata não consome espaço', () => {
  const participants = Array.from({ length: MAX_PARTICIPANTS }, (_, index) => person(`p-${index}`));
  const fullRoster = replaceParticipants(project(), participants);
  assert.equal(fullRoster.participants.length, 300);
  assert.equal(upsertParticipant(fullRoster, person('p-0', 'Novo nome')).participants.length, 300);
  rejects(() => upsertParticipant(fullRoster, person('excedente')), 'E_LIMIT');
  rejects(() => replaceParticipants(project(), [...participants, person('excedente')]), 'E_LIMIT');
  const history = [entry(1, 'pessoa-01')];
  for (let seq = 2; seq <= MAX_HISTORY_EVENTS; seq += 1) {
    history.push(seq % 2 === 0 ? entry(seq, 'pessoa-02') : correction(seq, 'pessoa-02', seq - 1, T0));
  }
  const fullHistory = validateProject({ ...clone(project()), history });
  assert.equal(summary(fullHistory).historyEvents, 5000);
  assert.equal(checkIn(fullHistory, 'pessoa-01', T1).outcome, 'already_present');
  rejects(() => checkIn(fullHistory, 'pessoa-03', T1), 'E_LIMIT');
  rejects(() => voidEntry(fullHistory, 1, 'Motivo', T1), 'E_LIMIT');
  rejects(() => validateProject({ ...clone(fullHistory), history: [...history, entry(5001, 'pessoa-03')] }), 'E_LIMIT');
});

test('código exato localiza somente ID existente neste namespace sem alterar estado', () => {
  const state = project();
  const before = JSON.stringify(state);
  assert.equal(payloadFor(state, 'pessoa-01'), 'PORTARIA:1:evento-local:pessoa-01');
  assert.equal(lookupPayload(state, 'PORTARIA:1:evento-local:pessoa-01'), 'pessoa-01');
  for (const payload of [
    'PORTARIA:1:outro-evento:pessoa-01', 'PORTARIA:1:evento-local:nao-cadastrado',
    'PORTARIA:2:evento-local:pessoa-01', 'portaria:1:evento-local:pessoa-01',
    ' PORTARIA:1:evento-local:pessoa-01', 'PORTARIA:1:evento-local:pessoa-01\n',
    'PORTARIA:1:evento-local:pessoa-01:extra', 'https://exemplo.test/PORTARIA:1:evento-local:pessoa-01',
    'javascript:alert(1)', '<img src=x onerror=alert(1)>', 'PORTARIA:1:evento-local:pessoa-01\u0000',
    '', 'x'.repeat(10000), null, 1, new String('PORTARIA:1:evento-local:pessoa-01'),
  ]) {
    assert.throws(() => lookupPayload(state, payload), (error) => {
      assert.ok(error instanceof PlanError);
      assert.equal(error.code, 'E_PAYLOAD');
      assert.equal(error.message, 'O código local não é válido para este encontro.');
      return true;
    });
    assert.equal(JSON.stringify(state), before);
  }
  rejects(() => payloadFor(state, 'nao-cadastrado'), 'E_NOT_FOUND');
  rejects(() => checkIn(state, 'nao-cadastrado', T0), 'E_NOT_FOUND');
});

test('sucesso ou falha nunca mutam entrada nem guardam referência aos argumentos', () => {
  const input = clone(project());
  const participant = person('novo', 'Novo participante');
  const event = { name: 'Novo encontro', date: '2026-01-15' };
  const before = JSON.stringify(input);
  const afterPerson = upsertParticipant(input, participant);
  const afterEvent = setEvent(input, event);
  const checked = checkIn(input, 'pessoa-01', T0);
  participant.name = 'Mutado';
  event.name = 'Mutado';
  assert.equal(afterPerson.participants.at(-1).name, 'Novo participante');
  assert.equal(afterEvent.event.name, 'Novo encontro');
  rejects(() => upsertParticipant(input, person('invalido', '\n')));
  rejects(() => voidEntry(input, 1, 'Motivo', T1));
  rejects(() => lookupPayload(input, 'x'));
  attendance(input);
  summary(input);
  assert.equal(JSON.stringify(input), before);
  assert.equal(checked.project.history.length, 1);
});

test('getters, classes, listas esparsas, campos ocultos e símbolos não são executados ou aceitos', () => {
  let calls = 0;
  const accessor = clone(project());
  Object.defineProperty(accessor.event, 'name', { enumerable: true, get() { calls += 1; throw new Error('segredo'); } });
  rejects(() => validateProject(accessor), 'E_SCHEMA');
  assert.equal(calls, 0);
  const row = person('pessoa-04');
  Object.defineProperty(row, 'name', { enumerable: true, get() { calls += 1; return 'Nome'; } });
  rejects(() => upsertParticipant(project(), row), 'E_SCHEMA');
  const list = [person('pessoa-04')];
  Object.defineProperty(list, '0', { enumerable: true, get() { calls += 1; return row; } });
  rejects(() => replaceParticipants(project(), list), 'E_SCHEMA');
  assert.equal(calls, 0);
  for (const make of [
    () => { const p = clone(project()); p[Symbol('extra')] = true; return p; },
    () => { const p = clone(project()); Object.defineProperty(p.event, 'name', { value: 'Nome', enumerable: false }); return p; },
    () => { const p = clone(project()); Object.setPrototypeOf(p.event, { inherited: true }); return p; },
    () => { class Event {} const p = clone(project()); p.event = Object.assign(new Event(), p.event); return p; },
    () => { const p = clone(project()); p.participants = new Array(1); return p; },
    () => { const p = clone(project()); p.participants.extra = true; return p; },
    () => { const p = clone(project()); p.participants[Symbol.iterator] = () => [][Symbol.iterator](); return p; },
    () => { class Rows extends Array {} const p = clone(project()); p.participants = new Rows(); return p; },
    () => { const p = clone(project()); p.participants = Object.assign(Object.create(Array.prototype), { length: 0 }); return p; },
  ]) rejects(() => validateProject(make()), 'E_SCHEMA');
});

test('proxies hostis são erros sanitizados em toda fronteira, sem mensagem ou valor recebido', () => {
  const hostile = new Proxy({}, { getPrototypeOf() { throw new Error('SEGREDO:payload-do-usuario'); } });
  const revoked = Proxy.revocable([], {});
  revoked.revoke();
  const operations = [
    () => validateProject(hostile), () => setEvent(hostile, { name: 'Nome', date: '' }),
    () => upsertParticipant(hostile, person('novo')), () => removeParticipant(hostile, 'pessoa-01'),
    () => replaceParticipants(hostile, []), () => checkIn(hostile, 'pessoa-01', T0),
    () => voidEntry(hostile, 1, 'Motivo', T1), () => attendance(hostile), () => summary(hostile),
    () => payloadFor(hostile, 'pessoa-01'), () => lookupPayload(hostile, 'x'),
    () => setEvent(project(), hostile), () => upsertParticipant(project(), hostile),
    () => replaceParticipants(project(), revoked.proxy),
  ];
  for (const operation of operations) assert.throws(operation, (error) => {
    assert.ok(error instanceof PlanError);
    assert.equal(error.code, 'E_SCHEMA');
    assert.doesNotMatch(error.message, /SEGREDO|payload-do-usuario/u);
    return true;
  });
});

test('PlanError exportado conserva código estável e limita mensagem sem controles ou Unicode quebrado', () => {
  const error = new PlanError('E_TEST', 'A\nB\u0000C\u007fD\ud800E');
  assert.equal(error.name, 'PlanError');
  assert.equal(error.code, 'E_TEST');
  assert.equal(error.message, 'A B C D�E');
  assert.equal(new PlanError('INVALIDO', null).code, 'E_INPUT');
  assert.equal(new PlanError('E_OK', `${'a'.repeat(239)}🌱fim`).message, `${'a'.repeat(239)}🌱`);
});
