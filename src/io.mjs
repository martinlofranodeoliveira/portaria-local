import { PlanError, validateProject, replaceParticipants, attendance } from './model.mjs';

export const MAX_INPUT_BYTES = 2 * 1024 * 1024;
export const MAX_CSV_DATA_ROWS = 300;

const encoder = new TextEncoder();
const importHeaders = ['id', 'nome', 'grupo'];
const attendanceHeaders = [
  'id', 'nome', 'grupo', 'situacao', 'entrada_ativa_utc',
  'primeira_entrada_utc', 'entradas_registradas', 'anulacoes',
];
const historyHeaders = ['seq', 'tipo', 'id', 'nome', 'at_utc', 'entrada_alvo', 'motivo'];
const formulaPrefix = /^[\s\uFEFF]*[=+\-@]/u;

function checkText(text) {
  if (typeof text !== 'string') {
    throw new PlanError('E_INPUT', 'A entrada deve ser texto UTF-8.');
  }
  if (text.length > MAX_INPUT_BYTES || encoder.encode(text).byteLength > MAX_INPUT_BYTES) {
    throw new PlanError('E_LIMIT', 'O arquivo excede o limite de 2 MiB em UTF-8.');
  }
  // A lone surrogate cannot be encoded as UTF-8 without replacing data.
  for (let index = 0; index < text.length; index += 1) {
    const unit = text.charCodeAt(index);
    if (unit >= 0xd800 && unit <= 0xdbff) {
      const next = text.charCodeAt(index + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) {
        throw new PlanError('E_INPUT', 'A entrada deve ser texto UTF-8 válido.');
      }
      index += 1;
    } else if (unit >= 0xdc00 && unit <= 0xdfff) {
      throw new PlanError('E_INPUT', 'A entrada deve ser texto UTF-8 válido.');
    }
  }
}

function csvError() {
  return new PlanError('E_CSV', 'CSV inválido. Use o cabeçalho id,nome,grupo e três campos por linha.');
}

export function parseProject(text) {
  checkText(text);
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw new PlanError('E_JSON', 'JSON inválido. Selecione um arquivo de projeto válido.');
  }
  const valid = validateProject(value);
  if (encoder.encode(serializeProject(valid)).byteLength > MAX_INPUT_BYTES) {
    throw new PlanError('E_LIMIT', 'O projeto excede 2 MiB na representação canônica. Nenhum dado foi substituído.');
  }
  return valid;
}

export function serializeProject(project) {
  const valid = validateProject(project);
  const data = {
    version: 1,
    event: { id: valid.event.id, name: valid.event.name, date: valid.event.date },
    participants: valid.participants.map(({ id, name, group }) => ({ id, name, group })),
    history: valid.history.map(({ seq, kind, participantId, at, targetSeq, note }) => ({
      seq, kind, participantId, at, targetSeq, note,
    })),
  };
  return `${JSON.stringify(data, null, 2)}\n`;
}

// RFC 4180 field quoting with LF or CRLF record separators. One final separator
// is allowed; any further blank record remains data and is rejected below.
function readCsv(text) {
  const source = text.startsWith('\uFEFF') ? text.slice(1) : text;
  const records = [];
  let row = [];
  let field = '';
  let mode = 'start';
  let terminated = false;

  const endField = () => {
    row.push(field);
    field = '';
    mode = 'start';
  };
  const endRecord = () => {
    endField();
    records.push(row);
    row = [];
    if (records.length > MAX_CSV_DATA_ROWS + 1) {
      throw new PlanError('E_LIMIT', 'O CSV excede o limite de 300 participantes.');
    }
  };

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    terminated = false;
    if (mode === 'quoted') {
      if (char === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          mode = 'closed';
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === ',') {
      endField();
      continue;
    }
    if (char === '\r' || char === '\n') {
      if (char === '\r') {
        if (source[index + 1] !== '\n') throw csvError();
        index += 1;
      }
      endRecord();
      terminated = true;
      continue;
    }
    if (mode === 'closed') throw csvError();
    if (char === '"') {
      if (mode !== 'start') throw csvError();
      mode = 'quoted';
    } else {
      mode = 'plain';
      field += char;
    }
  }
  if (mode === 'quoted') throw csvError();
  if (!terminated) endRecord();
  return records;
}

export function parseParticipantsCsv(text, project) {
  checkText(text);
  const valid = validateProject(project);
  if (valid.history.length !== 0) {
    throw new PlanError('E_HISTORY', 'A lista CSV só pode substituir participantes antes do primeiro registro de entrada.');
  }
  const [headers, ...data] = readCsv(text);
  if (!headers || headers.length !== importHeaders.length ||
      headers.some((header, index) => header !== importHeaders[index])) {
    throw csvError();
  }
  if (data.some((row) => row.length !== importHeaders.length)) throw csvError();
  const participants = data.map(([id, name, group]) => ({ id, name, group }));
  return replaceParticipants(valid, participants);
}

function quoteCsv(value) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

function presentationText(value) {
  return formulaPrefix.test(value) ? `'${value}` : value;
}

function csvDocument(rows) {
  return `\uFEFF${rows.map((row) => row.map(quoteCsv).join(',')).join('\r\n')}\r\n`;
}

export function exportRosterTemplateCsv() {
  return csvDocument([
    importHeaders,
    ['exemplo-01', 'Lara Ventura', 'Grupo Girassol'],
    ['exemplo-02', 'Rui Paiva', ''],
  ]);
}

export function exportAttendanceCsv(project) {
  const rows = [attendanceHeaders];
  for (const person of attendance(project)) {
    rows.push([
      person.id,
      presentationText(person.name),
      presentationText(person.group),
      person.status === 'present' ? 'presente' : 'ausente',
      person.activeCheckInAt ?? '',
      person.firstCheckInAt ?? '',
      person.checkIns,
      person.corrections,
    ]);
  }
  return csvDocument(rows);
}

export function exportHistoryCsv(project) {
  const valid = validateProject(project);
  const names = new Map(valid.participants.map(({ id, name }) => [id, name]));
  const rows = [historyHeaders];
  for (const entry of valid.history) {
    rows.push([
      entry.seq,
      entry.kind,
      entry.participantId,
      presentationText(names.get(entry.participantId)),
      entry.at,
      entry.targetSeq ?? '',
      presentationText(entry.note),
    ]);
  }
  return csvDocument(rows);
}
