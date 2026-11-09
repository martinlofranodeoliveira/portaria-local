/** Presenças locais por histórico: dados copiados, relógio explícito, sem efeitos externos. */

export const MAX_PARTICIPANTS = 300;
export const MAX_HISTORY_EVENTS = 5000;
export const MAX_PARTICIPANT_NAME_LENGTH = 100;
export const MAX_GROUP_LENGTH = 60;
export const MAX_EVENT_NAME_LENGTH = 120;
export const MAX_CORRECTION_NOTE_LENGTH = 200;

export const LIMITS = Object.freeze({
  MAX_PARTICIPANTS,
  MAX_HISTORY_EVENTS,
  MAX_PARTICIPANT_NAME_LENGTH,
  MAX_GROUP_LENGTH,
  MAX_EVENT_NAME_LENGTH,
  MAX_CORRECTION_NOTE_LENGTH,
});

export class PlanError extends Error {
  constructor(code, message) {
    const safeMessage = typeof message === 'string'
      ? Array.from(message.replace(/[\u0000-\u001f\u007f]/gu, ' ')
        .replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/gu, '�'))
        .slice(0, 240).join('')
      : 'Não foi possível concluir a operação.';
    super(safeMessage);
    this.name = 'PlanError';
    this.code = typeof code === 'string' && /^E_[A-Z0-9_]{1,38}$/u.test(code)
      ? code : 'E_INPUT';
  }
}

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/u;
const PROJECT_KEYS = ['version', 'event', 'participants', 'history'];
const EVENT_KEYS = ['id', 'name', 'date'];
const PARTICIPANT_KEYS = ['id', 'name', 'group'];
const HISTORY_KEYS = ['seq', 'kind', 'participantId', 'at', 'targetSeq', 'note'];
const modelErrors = new WeakSet();

function fail(code, message) {
  const error = new PlanError(code, message);
  modelErrors.add(error);
  throw error;
}

function safely(operation) {
  try {
    return operation();
  } catch (error) {
    if (modelErrors.has(error)) throw error;
    // Inclui proxies revogados/hostis, sem copiar mensagens ou conteúdo recebido.
    fail('E_SCHEMA', 'Não foi possível ler a estrutura dos dados.');
  }
}

function deepFreeze(value) {
  if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

/** Lê descritores, nunca getters; somente registros de dados com campos exatos. */
function record(value, keys) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    fail('E_SCHEMA', 'A estrutura dos dados é inválida.');
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    fail('E_SCHEMA', 'A estrutura dos dados é inválida.');
  }
  const ownKeys = Reflect.ownKeys(value);
  if (ownKeys.length !== keys.length || ownKeys.some((key) => !keys.includes(key))) {
    fail('E_SCHEMA', 'Os campos dos dados são inválidos.');
  }
  const result = {};
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) {
      fail('E_SCHEMA', 'Os campos devem conter somente dados.');
    }
    result[key] = descriptor.value;
  }
  return result;
}

/** Faz um snapshot por descritores, sem iteradores, métodos ou acesso a itens externos. */
function list(value, maximum) {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) {
    fail('E_SCHEMA', 'As coleções devem ser listas.');
  }
  const length = Object.getOwnPropertyDescriptor(value, 'length')?.value;
  if (!Number.isSafeInteger(length) || length < 0) fail('E_SCHEMA', 'Uma lista é inválida.');
  if (length > maximum) fail('E_LIMIT', 'O limite de itens foi excedido.');
  if (Reflect.ownKeys(value).length !== length + 1) {
    fail('E_SCHEMA', 'As listas devem conter somente itens consecutivos.');
  }
  const result = [];
  for (let index = 0; index < length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) {
      fail('E_SCHEMA', 'As listas devem conter somente dados consecutivos.');
    }
    result.push(descriptor.value);
  }
  return result;
}

function text(value, maximum, emptyAllowed = false) {
  if (typeof value !== 'string') fail('E_SCHEMA', 'Um campo de texto é inválido.');
  if ((!emptyAllowed || value !== '') && value.trim() === '') {
    fail('E_SCHEMA', 'Preencha os campos de texto obrigatórios.');
  }
  let length = 0;
  for (let index = 0; index < value.length; index += 1) {
    const unit = value.charCodeAt(index);
    if (unit <= 0x1f || unit === 0x7f) {
      fail('E_SCHEMA', 'Os textos devem ocupar uma única linha.');
    }
    if (unit >= 0xd800 && unit <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) {
        fail('E_SCHEMA', 'Um campo de texto contém Unicode inválido.');
      }
      index += 1;
    } else if (unit >= 0xdc00 && unit <= 0xdfff) {
      fail('E_SCHEMA', 'Um campo de texto contém Unicode inválido.');
    }
    length += 1;
    if (length > maximum) fail('E_LIMIT', 'O limite de tamanho de texto foi excedido.');
  }
  return value;
}

function id(value) {
  if (typeof value !== 'string' || !ID_PATTERN.test(value)) {
    fail('E_SCHEMA', 'Um identificador é inválido.');
  }
  return value;
}

function validCalendarDate(value) {
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return year >= 1 && month >= 1 && month <= 12 && day >= 1 && day <= days[month - 1];
}

function civilDate(value) {
  if (value === '') return value;
  if (typeof value !== 'string' || value.length !== 10
    || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/u.test(value) || !validCalendarDate(value)) {
    fail('E_SCHEMA', 'Use uma data civil válida no formato AAAA-MM-DD.');
  }
  return value;
}

function timestamp(value) {
  if (typeof value !== 'string' || value.length !== 24
    || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z$/u.test(value)
    || !validCalendarDate(value.slice(0, 10))
    || Number(value.slice(11, 13)) > 23
    || Number(value.slice(14, 16)) > 59
    || Number(value.slice(17, 19)) > 59) {
    fail('E_SCHEMA', 'Use um instante UTC válido com milissegundos.');
  }
  return value;
}

function readParticipant(value) {
  const data = record(value, PARTICIPANT_KEYS);
  return {
    id: id(data.id),
    name: text(data.name, MAX_PARTICIPANT_NAME_LENGTH),
    group: text(data.group, MAX_GROUP_LENGTH, true),
  };
}

function readParticipants(value) {
  const participants = list(value, MAX_PARTICIPANTS).map(readParticipant);
  const ids = new Set();
  for (const participant of participants) {
    if (ids.has(participant.id)) fail('E_SCHEMA', 'Os identificadores de participante devem ser únicos.');
    ids.add(participant.id);
  }
  return participants;
}

function readHistory(value) {
  const data = record(value, HISTORY_KEYS);
  if (!Number.isSafeInteger(data.seq) || data.seq < 1 || data.seq > MAX_HISTORY_EVENTS) {
    fail('E_SCHEMA', 'A sequência do histórico é inválida.');
  }
  if (data.kind !== 'check_in' && data.kind !== 'void_entry') {
    fail('E_SCHEMA', 'O tipo de registro do histórico é inválido.');
  }
  if (data.kind === 'check_in' && (data.targetSeq !== null || data.note !== '')) {
    fail('E_SCHEMA', 'Uma entrada não deve conter alvo ou motivo de correção.');
  }
  if (data.kind === 'void_entry'
    && (!Number.isSafeInteger(data.targetSeq) || data.targetSeq < 1 || data.targetSeq > MAX_HISTORY_EVENTS)) {
    fail('E_SCHEMA', 'A entrada alvo da correção é inválida.');
  }
  return {
    seq: data.seq,
    kind: data.kind,
    participantId: id(data.participantId),
    at: timestamp(data.at),
    targetSeq: data.targetSeq,
    note: data.kind === 'check_in' ? '' : text(data.note, MAX_CORRECTION_NOTE_LENGTH),
  };
}

/** Reconstrói a entrada ativa pela sequência; tempo de parede não ordena registros. */
function activeEntries(project) {
  const active = new Map();
  for (const entry of project.history) {
    if (entry.kind === 'check_in') active.set(entry.participantId, entry);
    else active.delete(entry.participantId);
  }
  return active;
}

function copyProject(value) {
  const data = record(value, PROJECT_KEYS);
  if (data.version !== 1) fail('E_SCHEMA', 'A versão do projeto não é compatível.');
  const event = record(data.event, EVENT_KEYS);
  const result = {
    version: 1,
    event: { id: id(event.id), name: text(event.name, MAX_EVENT_NAME_LENGTH), date: civilDate(event.date) },
    participants: readParticipants(data.participants),
    history: list(data.history, MAX_HISTORY_EVENTS).map(readHistory),
  };
  const ids = new Set(result.participants.map((participant) => participant.id));
  const active = new Map();
  for (let index = 0; index < result.history.length; index += 1) {
    const entry = result.history[index];
    if (entry.seq !== index + 1) fail('E_HISTORY', 'A sequência do histórico deve ser contínua.');
    if (!ids.has(entry.participantId)) fail('E_REFERENCE', 'Um registro aponta para um participante inexistente.');
    if (entry.kind === 'check_in') {
      if (active.has(entry.participantId)) fail('E_HISTORY', 'O histórico contém uma entrada redundante.');
      active.set(entry.participantId, entry.seq);
    } else {
      const target = result.history[entry.targetSeq - 1];
      if (entry.targetSeq >= entry.seq || !target || target.kind !== 'check_in'
        || target.participantId !== entry.participantId) {
        fail('E_REFERENCE', 'A correção não aponta para uma entrada anterior da mesma pessoa.');
      }
      if (active.get(entry.participantId) !== entry.targetSeq) {
        fail('E_ACTIVE_ENTRY', 'A correção deve indicar a entrada atualmente ativa.');
      }
      active.delete(entry.participantId);
    }
  }
  return result;
}

export function createProject(eventId) {
  return validateProject({
    version: 1, event: { id: eventId, name: 'Meu encontro', date: '' }, participants: [], history: [],
  });
}

export function validateProject(value) {
  return safely(() => deepFreeze(copyProject(value)));
}

export function setEvent(project, event) {
  return safely(() => {
    const draft = copyProject(project);
    const next = record(event, ['name', 'date']);
    draft.event.name = text(next.name, MAX_EVENT_NAME_LENGTH);
    draft.event.date = civilDate(next.date);
    return deepFreeze(draft);
  });
}

export function upsertParticipant(project, participant) {
  return safely(() => {
    const draft = copyProject(project);
    const next = readParticipant(participant);
    const index = draft.participants.findIndex((entry) => entry.id === next.id);
    if (index === -1) {
      if (draft.participants.length === MAX_PARTICIPANTS) fail('E_LIMIT', 'O limite de participantes foi excedido.');
      draft.participants.push(next);
    } else draft.participants[index] = next;
    return deepFreeze(draft);
  });
}

export function removeParticipant(project, participantId) {
  return safely(() => {
    const draft = copyProject(project);
    id(participantId);
    if (!draft.participants.some((participant) => participant.id === participantId)) {
      fail('E_NOT_FOUND', 'O participante não foi encontrado.');
    }
    if (draft.history.some((entry) => entry.participantId === participantId)) {
      fail('E_HISTORY', 'Não é possível excluir um participante com histórico.');
    }
    draft.participants = draft.participants.filter((participant) => participant.id !== participantId);
    return deepFreeze(draft);
  });
}

export function replaceParticipants(project, participants) {
  return safely(() => {
    const draft = copyProject(project);
    if (draft.history.length !== 0) fail('E_HISTORY', 'Substitua o cadastro somente antes do primeiro registro.');
    draft.participants = readParticipants(participants);
    return deepFreeze(draft);
  });
}

function requireParticipant(project, participantId) {
  id(participantId);
  if (!project.participants.some((participant) => participant.id === participantId)) {
    fail('E_NOT_FOUND', 'O participante não foi encontrado.');
  }
}

function requireHistorySpace(project) {
  if (project.history.length === MAX_HISTORY_EVENTS) fail('E_LIMIT', 'O limite de registros do histórico foi excedido.');
}

export function checkIn(project, participantId, at) {
  return safely(() => {
    const draft = copyProject(project);
    requireParticipant(draft, participantId);
    timestamp(at);
    const active = activeEntries(draft).get(participantId);
    if (active) return deepFreeze({ project: draft, outcome: 'already_present', entrySeq: active.seq });
    requireHistorySpace(draft);
    const entrySeq = draft.history.length + 1;
    draft.history.push({ seq: entrySeq, kind: 'check_in', participantId, at, targetSeq: null, note: '' });
    return deepFreeze({ project: draft, outcome: 'recorded', entrySeq });
  });
}

export function voidEntry(project, entrySeq, note, at) {
  return safely(() => {
    const draft = copyProject(project);
    if (!Number.isSafeInteger(entrySeq) || entrySeq < 1) fail('E_SCHEMA', 'A entrada alvo da correção é inválida.');
    text(note, MAX_CORRECTION_NOTE_LENGTH);
    timestamp(at);
    const target = draft.history[entrySeq - 1];
    if (!target || target.kind !== 'check_in' || activeEntries(draft).get(target.participantId)?.seq !== entrySeq) {
      fail('E_ACTIVE_ENTRY', 'A correção deve indicar a entrada atualmente ativa.');
    }
    requireHistorySpace(draft);
    draft.history.push({
      seq: draft.history.length + 1, kind: 'void_entry', participantId: target.participantId,
      at, targetSeq: entrySeq, note,
    });
    return deepFreeze(draft);
  });
}

function attendanceRows(project) {
  const rows = project.participants.map((participant) => ({
    ...participant, status: 'absent', activeEntrySeq: null, activeCheckInAt: null,
    firstCheckInAt: null, checkIns: 0, corrections: 0, lastChangeAt: null,
  }));
  const byId = new Map(rows.map((row) => [row.id, row]));
  for (const entry of project.history) {
    const row = byId.get(entry.participantId);
    row.lastChangeAt = entry.at;
    if (entry.kind === 'check_in') {
      row.status = 'present';
      row.activeEntrySeq = entry.seq;
      row.activeCheckInAt = entry.at;
      row.firstCheckInAt ??= entry.at;
      row.checkIns += 1;
    } else {
      row.status = 'absent';
      row.activeEntrySeq = null;
      row.activeCheckInAt = null;
      row.corrections += 1;
    }
  }
  return rows;
}

export function attendance(project) {
  return safely(() => deepFreeze(attendanceRows(copyProject(project))));
}

export function summary(project) {
  return safely(() => {
    const state = copyProject(project);
    const rows = attendanceRows(state);
    const present = rows.filter((row) => row.status === 'present').length;
    const clockReversals = [];
    for (let index = 1; index < state.history.length; index += 1) {
      const previous = state.history[index - 1];
      const current = state.history[index];
      if (current.at < previous.at) clockReversals.push({
        seq: current.seq, previousSeq: previous.seq, at: current.at, previousAt: previous.at,
      });
    }
    return deepFreeze({
      participants: rows.length, present, absent: rows.length - present,
      checkIns: rows.reduce((count, row) => count + row.checkIns, 0),
      corrections: rows.reduce((count, row) => count + row.corrections, 0),
      historyEvents: state.history.length, clockReversals,
    });
  });
}

export function payloadFor(project, participantId) {
  return safely(() => {
    const state = copyProject(project);
    requireParticipant(state, participantId);
    return `PORTARIA:1:${state.event.id}:${participantId}`;
  });
}

export function lookupPayload(project, payload) {
  return safely(() => {
    const state = copyProject(project);
    if (typeof payload !== 'string' || payload.length > 91) fail('E_PAYLOAD', 'O código local não é válido para este encontro.');
    const match = /^PORTARIA:1:([A-Za-z0-9][A-Za-z0-9_-]{0,39}):([A-Za-z0-9][A-Za-z0-9_-]{0,39})$/u.exec(payload);
    if (!match || match[0] !== payload || match[1] !== state.event.id
      || !state.participants.some((participant) => participant.id === match[2])) {
      fail('E_PAYLOAD', 'O código local não é válido para este encontro.');
    }
    return match[2];
  });
}
