import { validateProject } from './model.mjs';

// All people and groups below are fictional; IDs distinguish the two Alex Silva.
export function demoProject() {
  return validateProject({
    version: 1,
    event: {
      id: 'oficina-demo-2026',
      name: 'Oficina Aberta — exemplo fictício',
      date: '2026-01-15',
    },
    participants: [
      { id: 'pessoa-01', name: 'Alex Silva', group: 'Oficina da manhã' },
      { id: 'pessoa-02', name: 'Alex Silva', group: 'Convidados' },
      { id: 'pessoa-03', name: 'Joana Serafim', group: 'Oficina da manhã' },
      { id: 'pessoa-04', name: 'Davi Candeia', group: 'Grupo Ipê' },
      { id: 'pessoa-05', name: 'Lia Moreira', group: 'Grupo Ipê' },
      { id: 'pessoa-06', name: 'Nuno Tavares', group: '' },
      { id: 'pessoa-07', name: 'Bruna Valença', group: 'Grupo Horizonte' },
      { id: 'pessoa-08', name: 'Ivo Avelar', group: 'Grupo Horizonte' },
    ],
    history: [
      {
        seq: 1, kind: 'check_in', participantId: 'pessoa-01',
        at: '2026-01-15T12:00:00.000Z', targetSeq: null, note: '',
      },
      {
        seq: 2, kind: 'check_in', participantId: 'pessoa-02',
        at: '2026-01-15T12:05:00.000Z', targetSeq: null, note: '',
      },
      {
        seq: 3, kind: 'void_entry', participantId: 'pessoa-02',
        at: '2026-01-15T12:06:00.000Z', targetSeq: 2,
        note: 'Entrada atribuída ao cadastro homônimo; identificação conferida e corrigida.',
      },
      {
        seq: 4, kind: 'check_in', participantId: 'pessoa-03',
        at: '2026-01-15T12:08:00.000Z', targetSeq: null, note: '',
      },
    ],
  });
}
