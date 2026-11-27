import {PlanError, createProject, setEvent, upsertParticipant, removeParticipant, checkIn, voidEntry, attendance, summary, payloadFor, lookupPayload} from './model.mjs';
import {MAX_INPUT_BYTES, parseProject, serializeProject, parseParticipantsCsv, exportRosterTemplateCsv, exportAttendanceCsv, exportHistoryCsv} from './io.mjs';
import {demoProject} from './demo.mjs';
import {renderQr, scanPng} from './qr.mjs';

const $ = (id) => document.getElementById(id);
const text = (id, value) => { $(id).textContent = value; };
const encoder = new TextEncoder();
const localTime = new Intl.DateTimeFormat('pt-BR', {dateStyle:'short', timeStyle:'medium'});
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const formatTime = (value) => value ? localTime.format(new Date(value)) : 'Sem entrada ativa';
const now = () => new Date().toISOString();
let project = demoProject();
let selectedId = 'pessoa-04';
let selectionOrigin = 'Selecionado na lista de exemplo.';
let unsaved = false;
let demo = true;
let busy = false;
let qrReadyPayload = null;
let qrGeneration = 0;
let lastAdded = null;
let editorId = null;
let editorBaseline = null;
let eventBaseline = null;

function message(value, kind = '') { text('status', value); $('status').className = `status ${kind}`; }
function showError(error, target) {
  const value = error instanceof PlanError ? error.message : 'Não foi possível concluir. Tente novamente e confira o arquivo ou os campos.';
  if (target) text(target, value);
  message(value, 'error');
}
function run(operation, target) { return async (event) => { event?.preventDefault(); if (busy) return; try { await operation(event); } catch (error) { showError(error, target); } }; }
function on(id, action, event = 'click', target) { $(id).addEventListener(event, run(action, target)); }
function node(tag, value, className) { const result = document.createElement(tag); if (value !== undefined) result.textContent = value; if (className) result.className = className; return result; }
function dateLabel(value) { if (!value) return 'Data não definida'; const [y,m,d] = value.split('-'); return `${d}/${m}/${y}`; }
function editorValues() { return {id:$('participant-id').value, name:$('participant-name').value, group:$('participant-group').value}; }
function editorDirty() { return !$('editor').hidden && JSON.stringify(editorValues()) !== editorBaseline; }
function eventDirty() { return !$('event-form').hidden && JSON.stringify({name:$('event-name').value,date:$('event-date').value}) !== eventBaseline; }
function anyDraft() { return editorDirty() || eventDirty(); }
function commit(next) {
  // Every state created in the interface must fit its own portable input profile.
  if (encoder.encode(serializeProject(next)).byteLength > MAX_INPUT_BYTES) throw new PlanError('E_LIMIT', 'O projeto atingiu 2 MiB. Salve o backup e use outro encontro; nenhuma alteração foi aplicada.');
  project = next;
  unsaved = true;
}
function closeEditors() { $('editor').hidden = true; $('event-form').hidden = true; editorBaseline = null; eventBaseline = null; }
function resetProject(next, isDemo) {
  project = next; selectedId = null; selectionOrigin = ''; demo = isDemo; unsaved = false; lastAdded = null;
  closeEditors(); $('lookup-code').value = ''; $('correction-note').value = ''; $('search').value = ''; $('state-filter').value = 'all';
  qrReadyPayload = null; qrGeneration += 1; render();
}
function confirmAction(title, description, accept = 'Confirmar') {
  const dialog = $('confirm-dialog');
  text('dialog-title', title); text('dialog-description', description); text('dialog-accept', accept);
  return new Promise((resolve) => {
    const finish = (value) => { dialog.removeEventListener('cancel', cancel); $('dialog-cancel').removeEventListener('click', decline); $('dialog-accept').removeEventListener('click', approve); dialog.close(); resolve(value); };
    const cancel = (event) => { event.preventDefault(); finish(false); };
    const decline = () => finish(false); const approve = () => finish(true);
    dialog.addEventListener('cancel', cancel); $('dialog-cancel').addEventListener('click', decline); $('dialog-accept').addEventListener('click', approve);
    dialog.showModal(); $('dialog-cancel').focus();
  });
}
function draftWarning() { return anyDraft() ? ' Os rascunhos ainda não salvos também serão descartados.' : ''; }
async function replaceWith(next, isDemo, title, description) {
  if (!(await confirmAction(title, `${description} O projeto atual permanece apenas na memória até você baixar o JSON.${draftWarning()}`, 'Substituir projeto'))) { message('Substituição cancelada. Projeto e rascunhos preservados.'); return false; }
  resetProject(next, isDemo); return true;
}
function setBusy(value) {
  busy = value;
  document.body.setAttribute('aria-busy', String(value));
  for (const el of document.querySelectorAll('button,input,select')) {
    if (value) { el.dataset.wasDisabled = String(el.disabled); el.disabled = true; }
    else { el.disabled = el.dataset.wasDisabled === 'true'; delete el.dataset.wasDisabled; }
  }
}
function download(data, type, filename) {
  const blob = data instanceof Blob ? data : new Blob([data], {type});
  const url = URL.createObjectURL(blob); const link = document.createElement('a');
  link.href = url; link.download = filename; document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
async function readTextFile(file) {
  if (file.size > MAX_INPUT_BYTES) throw new PlanError('E_LIMIT', 'O arquivo deve ter no máximo 2 MiB.');
  const bytes = await file.arrayBuffer();
  try { return new TextDecoder('utf-8', {fatal:true}).decode(bytes); }
  catch { throw new PlanError('E_INPUT', 'O arquivo deve conter texto UTF-8 válido.'); }
}
function selectPerson(id, origin, focus = true) {
  selectedId = id; selectionOrigin = origin; $('correction-note').value = ''; renderSelection(); renderRoster();
  if (focus) $('check-in').focus();
}
function locate(payload, origin) {
  const id = lookupPayload(project, payload);
  selectPerson(id, origin);
  const person = project.participants.find((p) => p.id === id);
  message(`${person.name} · ${id} localizado. Confira a pessoa antes de confirmar a entrada.`);
}
function renderTotals() {
  const counts = summary(project);
  const progress = $('attendance-progress');
  progress.max = Math.max(1, counts.participants);
  progress.value = counts.present;
  progress.setAttribute('aria-valuetext', `${counts.present} de ${counts.participants} participantes presentes`);
  text('present-count', counts.present); text('absent-count', counts.absent); text('total-count', counts.participants);
  text('records-count', counts.checkIns); text('corrections-count', counts.corrections); text('history-count', `${counts.historyEvents} registros`);
  $('clock-warning').hidden = !counts.clockReversals.length;
  text('clock-warning', `O relógio retrocedeu entre ${counts.clockReversals.length} pares de registros. A sequência foi preservada; confira os horários do dispositivo.`);
}
function renderEvent() {
  text('event-title', project.event.name); text('event-meta', `${dateLabel(project.event.date)} · ${unsaved ? 'Alterações na memória — salve o projeto' : 'Projeto na memória do navegador'}`);
  $('demo-label').hidden = !demo;
}
function renderRoster() {
  const query = $('search').value.toLocaleLowerCase('pt-BR'); const filter = $('state-filter').value;
  const rows = attendance(project).filter((p) => (filter === 'all' || p.status === filter) && [p.name,p.id,p.group].some((value) => value.toLocaleLowerCase('pt-BR').includes(query)));
  const fragment = document.createDocumentFragment();
  for (const person of rows) {
    const row = node('tr', undefined, person.id === selectedId ? 'selected' : '');
    const identity = node('td'); identity.append(node('strong', person.name), node('small', person.id));
    row.append(identity, node('td', person.group || 'Sem grupo'));
    const state = node('td'); state.append(node('span', person.status === 'present' ? 'Presente' : 'Ausente', `state-label ${person.status}`)); row.append(state);
    const timing = node('td'); const time = node('time', formatTime(person.activeCheckInAt)); if (person.activeCheckInAt) time.dateTime = person.activeCheckInAt; timing.append(time); row.append(timing);
    const action = node('td'); const button = node('button', 'Conferir'); button.type = 'button'; button.setAttribute('aria-label', `Conferir ${person.name}, ${person.id}`); button.setAttribute('aria-pressed', String(person.id === selectedId)); button.addEventListener('click', run(() => selectPerson(person.id, 'Selecionado na lista de participantes.'))); action.append(button); row.append(action); fragment.append(row);
  }
  $('roster-body').replaceChildren(fragment); text('roster-count', `${rows.length} de ${project.participants.length}`);
  $('roster-empty').hidden = rows.length > 0;
  text('roster-empty', project.participants.length ? 'Nenhum cadastro corresponde à busca e ao filtro. Tente outro nome, ID ou grupo.' : 'A lista está vazia. Adicione participantes ou importe uma lista CSV antes de iniciar as entradas.');
}
function renderHistory() {
  const names = new Map(project.participants.map((p) => [p.id, p.name]));
  const voided = new Set(project.history.filter((e) => e.kind === 'void_entry').map((e) => e.targetSeq));
  const fragment = document.createDocumentFragment();
  for (const entry of project.history.toReversed()) {
    const item = node('li', undefined, `history-item${entry.kind === 'void_entry' ? ' void' : ''}${entry.seq === lastAdded ? ' just-added' : ''}`);
    item.append(node('span', String(entry.seq).padStart(2, '0'), 'seq'));
    const content = node('div'); content.append(node('h3', names.get(entry.participantId)));
    content.append(node('p', entry.kind === 'check_in' ? `Entrada${voided.has(entry.seq) ? ' · anulada depois' : ''}` : `Anulação da entrada #${entry.targetSeq}`, 'history-kind'));
    const meta = node('p'); meta.append(document.createTextNode(`${entry.participantId} · `)); const time = node('time', formatTime(entry.at)); time.dateTime = entry.at; meta.append(time); content.append(meta);
    if (entry.note) content.append(node('p', entry.note)); item.append(content); fragment.append(item);
  }
  if (!project.history.length) fragment.append(node('li', 'Nenhuma entrada registrada. Identifique uma pessoa e confirme a entrada.', 'empty-copy'));
  $('history-list').replaceChildren(fragment);
}
async function updateQr(payload) {
  if (qrReadyPayload === payload) return;
  const generation = ++qrGeneration; $('save-qr').disabled = true; qrReadyPayload = null;
  const canvas = $('person-qr'); const context = canvas.getContext('2d'); context.clearRect(0,0,canvas.width,canvas.height);
  try {
    const temporary = document.createElement('canvas'); await renderQr(temporary, payload);
    if (generation !== qrGeneration) return;
    context.drawImage(temporary, 0, 0); temporary.width = 0; temporary.height = 0;
    qrReadyPayload = payload; $('save-qr').disabled = busy;
  } catch (error) { if (generation === qrGeneration) showError(error); }
}
function renderSelection() {
  const person = attendance(project).find((p) => p.id === selectedId);
  $('selected-person').hidden = !person; $('no-selection').hidden = !!person;
  if (!person) { qrGeneration += 1; qrReadyPayload = null; return; }
  text('person-name', person.name); text('person-status', person.status === 'present' ? 'Presente' : 'Ausente'); $('person-status').className = `state-label ${person.status}`;
  text('person-meta', `${person.id} · ${person.group || 'Sem grupo'}`);
  text('person-timing', person.status === 'present' ? `Entrada ativa #${person.activeEntrySeq} · ${formatTime(person.activeCheckInAt)}` : person.checkIns ? 'A entrada anterior foi anulada. Uma nova entrada pode ser confirmada.' : 'Nenhuma entrada registrada para este cadastro.');
  text('person-origin', selectionOrigin); text('check-in', person.status === 'present' ? 'Confirmar novamente' : 'Confirmar entrada');
  const payload = payloadFor(project, person.id); $('person-code').value = payload;
  const hasHistory = person.checkIns > 0 || person.corrections > 0;
  $('remove-person').disabled = hasHistory;
  text('remove-note', hasHistory ? 'Cadastros com histórico não podem ser removidos. Você pode corrigir o nome e o grupo.' : 'Remover este cadastro não afeta os outros participantes.');
  $('correction-form').hidden = person.status !== 'present';
  text('correction-title', `Corrigir a entrada ativa #${person.activeEntrySeq ?? ''}`);
  updateQr(payload);
}
function render() { renderEvent(); renderTotals(); renderRoster(); renderHistory(); renderSelection(); $('import-csv').disabled = project.history.length > 0; }
async function openEditor(id) {
  if (editorDirty() && !(await confirmAction('Trocar o cadastro em edição?', 'O rascunho atual será descartado. A seleção na recepção não altera esse rascunho.', 'Descartar rascunho'))) return;
  const person = id ? project.participants.find((p) => p.id === id) : {id:'',name:'',group:''};
  if (!person) throw new PlanError('E_NOT_FOUND', 'Selecione um participante existente.');
  editorId = id; $('participant-id').value = person.id; $('participant-id').readOnly = !!id; $('participant-name').value = person.name; $('participant-group').value = person.group;
  editorBaseline = JSON.stringify(editorValues()); text('participant-error', ''); text('editor-context', id ? `Editando ${id}. A seleção na recepção pode mudar sem substituir estes campos.` : 'Novo cadastro. Use um ID exclusivo neste encontro.');
  $('editor').hidden = false; (id ? $('participant-name') : $('participant-id')).focus();
}

on('lookup-form', () => locate($('lookup-code').value, 'Localizado pelo código informado.'), 'submit');
on('check-in', () => {
  if (!selectedId) throw new PlanError('E_NOT_FOUND', 'Selecione um cadastro antes de confirmar.');
  const result = checkIn(project, selectedId, now());
  if (result.outcome === 'already_present') {
    const entry = result.project.history.find((e) => e.seq === result.entrySeq);
    message(`Já presente desde ${formatTime(entry.at)}. Entrada #${entry.seq} preservada; nenhum novo registro.`, 'success'); return;
  }
  commit(result.project); lastAdded = result.entrySeq; render();
  message(`Entrada #${result.entrySeq} confirmada para ${project.participants.find((p) => p.id === selectedId).name}. Salve o projeto.`, 'success');
});
on('correction-form', async () => {
  const person = attendance(project).find((p) => p.id === selectedId);
  if (!person || person.activeEntrySeq === null) throw new PlanError('E_HISTORY', 'Não há entrada ativa para anular.');
  const note = $('correction-note').value;
  // Validate the whole prospective transition before presenting a concrete confirmation.
  voidEntry(project, person.activeEntrySeq, note, now());
  if (!(await confirmAction(`Anular a entrada #${person.activeEntrySeq}?`, `${person.name} · ${person.id}. Motivo: ${note}. O registro original ficará no histórico e a pessoa ficará ausente.`, 'Anular entrada'))) { message('Anulação cancelada. Entrada e motivo preservados.'); return; }
  const next = voidEntry(project, person.activeEntrySeq, note, now());
  commit(next); lastAdded = next.history.length; $('correction-note').value = ''; render(); message(`Entrada #${person.activeEntrySeq} anulada. Motivo preservado no registro #${lastAdded}.`, 'success');
}, 'submit');
on('search', renderRoster, 'input'); on('state-filter', renderRoster, 'change');
on('add-person', () => openEditor(null)); on('edit-person', () => openEditor(selectedId));
on('cancel-person', async () => { if (editorDirty() && !(await confirmAction('Descartar o rascunho?', 'Os campos ainda não salvos deste cadastro serão descartados.', 'Descartar rascunho'))) return; $('editor').hidden = true; editorBaseline = null; message('Edição de cadastro encerrada.'); });
on('participant-form', () => {
  const values = editorValues();
  if (!editorId && project.participants.some((p) => p.id === values.id)) throw new PlanError('E_SCHEMA', 'Este ID já existe. Use outro ID ou edite o cadastro existente.');
  if (editorId && values.id !== editorId) throw new PlanError('E_SCHEMA', 'O ID de um cadastro existente não pode mudar.');
  commit(upsertParticipant(project, values)); editorBaseline = null; $('editor').hidden = true; text('participant-error',''); selectedId = values.id; selectionOrigin = 'Cadastro salvo nesta sessão.'; render(); message(`Cadastro ${values.id} salvo. Salve também o projeto JSON.`, 'success');
}, 'submit', 'participant-error');
on('remove-person', async () => {
  if (!selectedId) return;
  const person = project.participants.find((p) => p.id === selectedId); const next = removeParticipant(project, selectedId);
  const clearsDraft = !$('editor').hidden && editorId === selectedId;
  if (!(await confirmAction('Remover este cadastro?', `${person.name} · ${person.id} será removido. Não há registros de presença para ele.${clearsDraft && editorDirty() ? ' O rascunho desse cadastro também será descartado.' : ''}`, 'Remover cadastro'))) return;
  if (clearsDraft) { $('editor').hidden = true; editorBaseline = null; }
  commit(next); selectedId = null; render(); message('Cadastro removido. Salve o projeto.', 'success');
});
on('edit-event', () => {
  if ($('event-form').hidden) { $('event-name').value = project.event.name; $('event-date').value = project.event.date; eventBaseline = JSON.stringify({name:project.event.name,date:project.event.date}); text('event-error',''); $('event-form').hidden = false; }
  $('event-name').focus();
});
on('event-form', () => { commit(setEvent(project,{name:$('event-name').value,date:$('event-date').value})); $('event-form').hidden = true; eventBaseline = null; renderEvent(); message('Encontro atualizado. O identificador e os códigos foram preservados.', 'success'); }, 'submit', 'event-error');
on('cancel-event', async () => { if (eventDirty() && !(await confirmAction('Descartar as alterações do encontro?', 'Nome e data ainda não salvos serão descartados.', 'Descartar rascunho'))) return; $('event-form').hidden = true; eventBaseline = null; });
on('new-project', async () => {
  const next = createProject(crypto.randomUUID());
  if (await replaceWith(next,false,'Iniciar um encontro vazio?','Um novo identificador será criado. Códigos do encontro anterior não serão aceitos.')) { unsaved = true; renderEvent(); message('Novo encontro vazio. Adicione pessoas ou importe uma lista CSV.', 'success'); }
});
on('load-demo', async () => { if (await replaceWith(demoProject(),true,'Carregar o exemplo fictício?','Serão carregados oito cadastros e quatro registros de demonstração.')) message('Exemplo fictício carregado: 2 presentes, 6 ausentes e 4 registros.', 'success'); });
on('save-project', () => { download(serializeProject(project),'application/json;charset=utf-8','portaria-local-projeto.json'); unsaved = false; renderEvent(); message(`Download do projeto solicitado.${anyDraft() ? ' Há rascunhos de formulário que ainda não fazem parte do arquivo.' : ' Guarde o JSON para continuar depois.'}`, 'success'); });
on('attendance-csv', () => { download(exportAttendanceCsv(project),'text/csv;charset=utf-8','portaria-local-presencas.csv'); message('Download do relatório de presenças CSV solicitado.', 'success'); });
on('history-csv', () => { download(exportHistoryCsv(project),'text/csv;charset=utf-8','portaria-local-historico.csv'); message('Download do histórico CSV solicitado.', 'success'); });
on('template-csv', () => { download(exportRosterTemplateCsv(),'text/csv;charset=utf-8','portaria-local-modelo.csv'); message('Modelo CSV com duas pessoas fictícias disponível no download.', 'success'); });
on('save-qr', async () => {
  if (!selectedId || qrReadyPayload !== payloadFor(project, selectedId)) throw new PlanError('E_QR_RENDER', 'Aguarde a geração do QR antes de baixar.');
  setBusy(true);
  try { const blob = await new Promise((resolve) => $('person-qr').toBlob(resolve,'image/png')); if (!blob) throw new PlanError('E_QR_RENDER', 'Não foi possível gerar o PNG.'); download(blob,'image/png','portaria-local-qr.png'); message('Download do QR localizador solicitado. Confira também o ID do participante.', 'success'); }
  finally { setBusy(false); }
});
on('open-project', () => $('project-file').click()); on('import-csv', () => { if (project.history.length) throw new PlanError('E_HISTORY', 'A lista só pode ser substituída antes do primeiro registro.'); $('csv-file').click(); }); on('scan-png', () => $('qr-file').click());
for (const kind of ['project','csv','qr']) {
  const input = $(`${kind}-file`);
  input.addEventListener('change', run(async () => {
    const file = input.files?.[0]; if (!file) return;
    let value;
    setBusy(true); message(kind === 'qr' ? 'Lendo a imagem QR neste dispositivo…' : 'Validando o arquivo local…');
    try { value = kind === 'qr' ? await scanPng(file) : await readTextFile(file); }
    finally { input.value = ''; setBusy(false); }
    if (kind === 'qr') { if (value === null) throw new PlanError('E_QR_EMPTY','Nenhum QR foi encontrado. Escolha um PNG nítido ou use o código.'); locate(value,'Localizado na imagem QR. Nenhuma presença foi registrada pela leitura.'); return; }
    if (kind === 'project') {
      const next = parseProject(value);
      if (await replaceWith(next,false,'Abrir este projeto?',`${next.event.name}: ${next.participants.length} participantes e ${next.history.length} registros substituirão o encontro atual.`)) message('Projeto aberto. Cadastros e histórico validados; nenhuma nova entrada registrada.', 'success');
    } else {
      const next = parseParticipantsCsv(value,project);
      if (!(await confirmAction('Substituir a lista de participantes?', `${next.participants.length} cadastros substituirão a lista atual. O encontro e seu identificador serão mantidos.${draftWarning()}`, 'Substituir lista'))) { message('Importação cancelada. Projeto e rascunhos preservados.'); return; }
      commit(next); selectedId = null; closeEditors(); $('correction-note').value = ''; render(); message('Lista CSV importada. Nenhuma presença foi registrada.', 'success');
    }
  }));
}
window.addEventListener('beforeunload', (event) => { if (unsaved || anyDraft()) { event.preventDefault(); event.returnValue = ''; } });
text('timezone-label', `Horários locais · ${zone} · relógio deste dispositivo`);
render();
