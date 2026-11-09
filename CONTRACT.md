# Contrato · Portaria Local

Aplicação estática local HTML/CSS/JS, português, MIT, GitHub Pages. Um encontro por projeto: participantes -> busca/código/imagem QR -> identificação -> confirmação de entrada -> repetição sem nova presença -> correção com motivo -> relatórios e backup. Finalidade distinta de Mapa de Mesas (distribuição), Encontro (template) e etiquetas. Sem servidor, contas, câmera obrigatória, mensagens, venda de ingressos ou acionamento de equipamentos. Códigos localizam cadastros copiáveis; não são autenticação, assinatura ou prova de identidade. Dados de demonstração originais e fictícios.

## Núcleo · src/model.mjs

PlanError(code,message) sanitizado e códigos estáveis E_*. Estados copiados e deep-frozen, sem getters/classes/protótipos ou coleções forjadas. Validar em toda API; não mutar entrada em sucesso/falha. Limites: 300 participantes; 5000 eventos de histórico; IDs ASCII `[A-Za-z0-9][A-Za-z0-9_-]{0,39}`; nomes até100 pontos Unicode; grupos até60 (vazio permitido, só espaços não); nome encontro até120; motivo de correção até200. Recusar controles C0/DEL e surrogate isolado nos textos de linha única. Preservar texto exato, sem normalizar identidade. Datas civis: vazia ou YYYY-MM-DD válida ano1..9999. Timestamps UTC canônicos com milissegundos `YYYY-MM-DDTHH:mm:ss.sssZ`; validar calendário real, sem rollover. Relógio externo explícito, nunca Date.now no núcleo.

Projeto v1 fechado:

`{version:1,event:{id,name,date},participants:[{id,name,group}],history:[{seq,kind,participantId,at,targetSeq,note}]}`.

Event.id pertence ao namespace do encontro. Interface gera UUID novo; o núcleo recebe explicitamente. Participants IDs únicos; homônimos permitidos. History seq contígua1..N, sem IDs pendentes, ordem do array é ordem do registro. `check_in` usa targetSeq:null e note:''; `void_entry` usa targetSeq apontando à entrada atualmente ativa da mesma pessoa e note obrigatório não vazio. Uma entrada ativa por pessoa. Histórico recusa check_in redundante enquanto presente, void de entrada que não está ativa, alvo de outra pessoa, alvo futuro/ausente, campos extras, tipos/ranges errados. Horários podem retroceder por relógio do dispositivo: não rejeitar nem reordenar, diagnosticar a inversão. Não alegar log inviolável: backup é editável por seu proprietário.

API:
- `createProject(eventId)` -> evento name:'Meu encontro', date:'', arrays vazios.
- `validateProject(value)` -> cópia válida deep-frozen.
- `setEvent(project,{name,date})`, sem alterar ID.
- `upsertParticipant(project,{id,name,group})`; renomear preserva vínculos por ID, histórico apresenta nomes atuais.
- `removeParticipant(project,id)` só sem qualquer histórico dessa pessoa.
- `replaceParticipants(project,participants)` só com histórico inteiramente vazio; substituição atômica.
- `checkIn(project,participantId,at)` -> `{project,outcome:'recorded'|'already_present',entrySeq}`. Repetir quando presente não acrescenta evento nem muda horário ou bytes canônicos do projeto. Validar at mesmo em duplicata.
- `voidEntry(project,entrySeq,note,at)` -> projeto; exige entrada atualmente ativa. Conserva check_in original, adiciona void_entry com motivo e vínculo. Depois pode registrar nova entrada da pessoa normalmente.
- `attendance(project)` -> array na ordem de participantes com `{id,name,group,status:'present'|'absent',activeEntrySeq,activeCheckInAt,firstCheckInAt,checkIns,corrections,lastChangeAt}`. Nulos para tempos/seq não observados. FirstCheckInAt é primeiro registro por sequência, não mínimo cronológico. CheckIns/corrections contam todos os eventos correspondentes.
- `summary(project)` -> `{participants,present,absent,checkIns,corrections,historyEvents,clockReversals}`; clockReversals array de `{seq,previousSeq,at,previousAt}` para inversão entre registros adjacentes. Eventos com mesmo instante válidos.
- `payloadFor(project,participantId)` -> ASCII exato `PORTARIA:1:<event.id>:<participant.id>`.
- `lookupPayload(project,payload)` -> participantId. Exigir formato inteiro e namespace conhecido; outro encontro/ID desconhecido/má-formação não modifica nada e não ecoa o payload no erro. Sem resolver URL ou executar conteúdo.

## IO e demonstração · src/io.mjs, src/demo.mjs

Entrada UTF8 até2MiB, 300registros CSV. JSON também deve caber em2MiB na serialização canônica; recusar antes de substituir. A interface aplica o mesmo orçamento antes de cada mudança, para que seu backup possa ser reaberto. `parseProject(text)` JSON.parse + validação; `serializeProject(project)` pretty2 determinístico LF final, ordem dos arrays preservada, roundtrip byte igual. Sem alegar detecção lexical de chaves repetidas além da semântica padrão JSON.parse.

`parseParticipantsCsv(text,project)` header exato `id,nome,grupo`, vírgula, BOM opcional, quoted fields/aspas duplicadas RFC4180, CRLF ou LF, sem inferência de delimitador/cabeçalhos extras/linhas vazias descartadas. Inteiro válido e history vazia antes de substituir. `exportRosterTemplateCsv()` duas pessoas fictícias sem histórico. Exportação não é formato de reimportação:

- `exportAttendanceCsv(project)`: `id,nome,grupo,situacao,entrada_ativa_utc,primeira_entrada_utc,entradas_registradas,anulacoes` (situacao presente/ausente).
- `exportHistoryCsv(project)`: `seq,tipo,id,nome,at_utc,entrada_alvo,motivo` (tipo check_in/void_entry).

CSV UTF8BOM, CRLF, todos campos quoted. Proteger prefixos de fórmula em textos com apóstrofo de apresentação; JSON conserva original. Erros sanitizados. Nomes em histórico são nomes atuais do cadastro; a pessoa é identificada por ID, não copiar snapshot de nome como fato histórico.

`demoProject()` -> encontro id:'oficina-demo-2026', name:'Oficina Aberta — exemplo fictício', date:'2026-01-15'; oito participantes IDs pessoa-01..08, nomes fictícios, grupos opcionais, dois Alex Silva com IDs distintos. History4: pessoa01check_in12:00Z; pessoa02check_in12:05Z; void entrada pessoa02 às12:06Z com motivo; pessoa03check_in12:08Z. Timestamps data2026-01-15 `.000Z`. Total2presentes6ausentes,3checkIns1correction4events. Fixture JSON exata via serializeProject e CSV importável correspondentes, sem dados do usuário.

## QR · src/qr.mjs, src/qr-worker.mjs

Dependências centrais maduras: qrcode1.5.4 (MIT) gera; jsqr1.4.0 (Apache2) lê. Não implementar encoder/decoder próprio. Esbuild0.28.2 bundle estático browser ES2022, QR worker separado. Interfaces:

- `renderQr(canvas,payload)` async preenche canvas320x320 usando qrcode, errorCorrectionLevel M, quiet zone4, preto sobre branco. Somente string ASCII <=200bytes neste perfil; trata falhas por PlanError sem eco.
- `inspectPng(bytes)` -> `{width,height}`. Bytes imutáveis? JS Uint8Array recebido; capturar/cobrir leitura sem mutação, aceitar Buffer comoUint8Array para testes; até2MiB; PNG estático magic/IHDR único13/contagem de chunks máxima4096/IDAT e IEND final; recusar animação. Lados<=2048; pixels<=1048576. Guard não substitui decoder nativo nem se declara validadorPNG completo. Não alocar canvas antes dos limites.
- `scanPng(file)` async -> string de payload ou null se nenhumQR. Usa PNG somente, native createImageBitmap/Canvas paraRGBA, fundo branco, sem redimensionamento inventado; worker jsQR lê um código. Não efetuar lookup/presença dentro do leitor. Uma imagem pode ter vários códigos e o decoder retornar um; interface precisa identificar o resultado e exigir confirmação. Encerrar bitmap e worker; timeout8s, um scan por vez, falha sem modelo alterado. Sem câmera/mic, cookies, rede ou endpoints ocultos. QR de URL é texto não navegável.

Worker entry code recebe RGBA/dimensões e devolve `{payload:string|null}` ou falha sanitizada. Bundle/render/worker não devem abrir portas/dispositivos. Estilos e fontes locais; preservar licenças completas/avisos dos pacotes efetivamente incluídos pelo metafile esbuild, além dos legal comments.

## Interface · root

Adotar família visual pública do Mapa de Mesas (Lato local, superfícies azul-cinza, petróleo, densidade Operate), com composição própria para recepção. Código/QR e busca disponíveis; pergunta de prioridade inicial é opcional. Uma pessoa selecionada mostra ID/grupo/estado, QR PNG e código; digitar/lerQR localiza e mostra confirmação antes de checkIn. Nunca registrar só por decoder. Repetição mostra já presente e horário da entrada ativa sem acrescentar história.

Correção exige motivo e confirmação concreta para a entrada ativa indicada. Mostrar histórico original e anulação, permitir nova entrada depois. Registrar o at UTC vindo do relógio deste dispositivo; exibir horários locais com indicação, sem prometer fonte de hora verificada. Mostrar totais presentes/ausentes e avisos se houver inversão observada de relógio. Filtro/busca só apresentação. Adicionar/editar participante; excluir só se sem histórico. Import CSV só antes de history; novo encontro gera novo namespace, substituir backup exige confirmação e preserves drafts quando cancelado. Edição inválida não desaparece por seleção/falha de importação. GuardarJSONantesdesair: sem autosave/storage implícito. Sem desfazer que apague história; anulação é correção explícita.

Downloads nomes fixos `portaria-local-projeto.json`, `portaria-local-presencas.csv`, `portaria-local-historico.csv`, `portaria-local-qr.png`; templateCSV nomefixo. Conteúdo recebido usa textContent/atributos seguros, não innerHTML ou URL de navegação. Import de arquivo picker UTF8 fatal/size bounded. Estado de scan não aceita ações concorrentes; limpeza de pending selection em substituição de encontro. Labels/foco/aria-live e teclado; nenhuma câmera obrigatória. Dados sempre locais, nenhum agendamento ou serviço instalado. Demo marcada fictícia.

## Verificação/distribuição

Testes Node22/24 de contrato, ledger/seq/proveniência/imutabilidade/limites/códigos/idempotência/correção e CSV. PNG guard tests; operação de scan real no Chrome via CUA, não browserautomation externa. ZXingCPP Python3.1.1 +Pillow13.0.0 externos emvenv: PNG realmente baixado noChrome→decoderC++ exatamentepayloadesperado; PNGgerado peloencoderZXing→filepickerChrome→jsQR identifica pessoa antesdeconfirmar. Capturas+acabamentoImpeccablelimitado+documentação DESIGN. Verificador Python independente reconstrói presenças pelo histórico em JSON e confere CSVs reais; roundtrip backup mantém bytes; código outro evento/desconhecido/imagem semQR não altera estado. Relógio na prova explicitamente identificado.

GitHub público MIT READMEPTBR, Pages e release source/staticZIP+exemploJSON+SHA256SUMS. Pacotes/fontes/avisos sem dados privados; assets baixados novamente e comparados. Perfil só PROJETOS-ABERTOS.md/EVIDENCIAS.md; README principal preservado. Não repetir o bloqueio anterior de navegação blob: downloads QR são verificados pelo arquivo salvo, sem tentar abrir URL blob por CUA. Reutilizar automações existentes apenas se pedido; este projeto não configura automação.
