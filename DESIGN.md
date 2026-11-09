---
name: "Portaria Local"
description: "Recepção em superfícies azul-cinza, fichas brancas e confirmação em petróleo."
colors:
  ink: "#172b3b"
  muted: "#4c5e68"
  ground: "#edf1f3"
  paper: "#fff"
  line: "#c9d3d9"
  accent: "#126b73"
  accent-hover: "#0b535a"
  error: "#9e3028"
  focus: "#b45611"
  botao-borda: "#b9c7cf"
  botao-hover: "#e4edf0"
  botao-ativo: "#d7e4e8"
  campo-borda: "#aebfc8"
  campo-somente-leitura: "#f0f5f6"
  ausente-fundo: "#e6ecef"
  ausente-texto: "#3e5664"
  presente-fundo: "#d7ebe5"
  presente-texto: "#175849"
  lista-fundo: "#f8fafb"
  lista-cabecalho: "#e4ecef"
  lista-selecao: "#dfeef0"
typography:
  display:
    fontFamily: "Lato, 'Segoe UI', sans-serif"
    fontSize: "25px"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-.025em"
  headline:
    fontFamily: "Lato, 'Segoe UI', sans-serif"
    fontSize: "23px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-.02em"
  title:
    fontFamily: "Lato, 'Segoe UI', sans-serif"
    fontSize: "18px"
    fontWeight: 700
    letterSpacing: "-.01em"
  body:
    fontFamily: "Lato, 'Segoe UI', sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Lato, 'Segoe UI', sans-serif"
    fontSize: "12px"
    fontWeight: 700
  metadata:
    fontFamily: "Lato, 'Segoe UI', sans-serif"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: 1.6
rounded:
  reto: "0"
  campo: "4px"
  botao: "5px"
  dialogo: "10px"
spacing:
  rotulo: "7px"
  controle: "8px"
  campo: "10px"
  compacto: "12px"
  secao: "15px"
  ficha: "16px"
  margem-movel: "18px"
  superficie: "20px"
  trabalho: "26px"
  margem-desktop: "28px"
  trabalho-largo: "32px"
components:
  botao-neutro:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.botao}"
    padding: "9px 12px"
  botao-petroleo:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.paper}"
    rounded: "{rounded.botao}"
    padding: "9px 12px"
  botao-petroleo-hover:
    backgroundColor: "{colors.accent-hover}"
    textColor: "{colors.paper}"
  botao-texto:
    textColor: "{colors.accent}"
    rounded: "{rounded.reto}"
    padding: "4px 0"
  botao-perigo:
    textColor: "{colors.error}"
    rounded: "{rounded.botao}"
    padding: "9px 12px"
  campo:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.campo}"
    padding: "{spacing.campo}"
  etiqueta-ausente:
    backgroundColor: "{colors.ausente-fundo}"
    textColor: "{colors.ausente-texto}"
    rounded: "{rounded.reto}"
    padding: "4px 7px"
  etiqueta-presente:
    backgroundColor: "{colors.presente-fundo}"
    textColor: "{colors.presente-texto}"
    rounded: "{rounded.reto}"
    padding: "4px 7px"
  ficha-conferencia:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.reto}"
    padding: "21px 20px 0"
  linha-participante:
    backgroundColor: "{colors.lista-fundo}"
    textColor: "{colors.ink}"
    rounded: "{rounded.reto}"
    padding: "12px 14px"
  linha-participante-selecionada:
    backgroundColor: "{colors.lista-selecao}"
    textColor: "{colors.ink}"
  registro-historico:
    textColor: "{colors.ink}"
    rounded: "{rounded.reto}"
    padding: "14px 0"
  dialogo-confirmacao:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.dialogo}"
    padding: "26px"
---

# Design System: Portaria Local

## Overview

**Creative North Star: "Caderno da recepção"**

Uma superfície contínua azul-cinza sustenta fichas brancas de conferência e registros separados por linhas finas. A tinta azul mantém a leitura; o petróleo marca localizar, confirmar e abrir opções. A interface tem densidade de ferramenta: identidade, estado e ação permanecem próximos, com texto explícito em cada mudança de presença.

A família visual vem do Mapa de Mesas, fixada em `docs/FAMILIA-VISUAL.md`: Lato local, petróleo e superfícies frias. Este documento registra a implementação própria da Portaria Local em `index.html`, `styles.css` e `src/app.mjs`, conferida nas quatro capturas reais em `.impeccable/review/`. O nome do norte criativo é uma síntese descritiva desta documentação. A construção em código segue preferência previamente confirmada; a composição em faixas permanece uma hipótese após a pergunta opcional sem resposta, conforme o brief da superfície. Nenhuma aprovação dessa composição é alegada.

**Key Characteristics:**

- Superfícies planas, retangulares e separadas por divisórias finas.
- Ficha branca para conferir uma pessoa; histórico com sequência visível.
- Lato local regular e negrito para títulos, dados e ações.
- Petróleo nas ações; estado de presença sempre escrito por extenso.
- Atualização breve no histórico, suprimida com movimento reduzido.

## Colors

Neutros frios formam a área de trabalho; o petróleo é o acento de ação. As cores de presença, erro e foco têm funções explícitas. Os valores normativos estão no frontmatter; os nomes `ink` a `focus` correspondem às propriedades de mesmo nome em `styles.css`.

### Primary

- **Petróleo de ação** (`accent`): localizar código, confirmar entrada, links e resumos expansíveis.
- **Petróleo profundo** (`accent-hover`): escurecimento da ação preenchida no hover.
- **Petróleo diluído da seleção** (`lista-selecao`): fundo da linha do cadastro selecionado; conserva a identidade e o estado visíveis.

### Neutral

- **Tinta azul** (`ink`): texto principal, títulos e cabeçalho escuro.
- **Ardósia de leitura** (`muted`): ajuda, ID, horário, contagem e sequência do histórico.
- **Papel azul-cinza** (`ground`): fundo contínuo da página.
- **Ficha branca** (`paper`): conferência, campos, editores e diálogo.
- **Divisória fria** (`line`): limites de seções, resumo, histórico e lista.
- **Superfícies de lista** (`lista-fundo`, `lista-cabecalho`): corpo quase branco e cabeçalho azul-cinza, sem sombras.
- **Controle neutro** (`botao-borda`, `botao-hover`, `botao-ativo`): limite e resposta de ponteiro dos botões auxiliares.
- **Campo delimitado** (`campo-borda`, `campo-somente-leitura`): entrada editável com borda visível; fundo frio no código somente para leitura.
- **Ausência escrita** (`ausente-fundo`, `ausente-texto`): etiqueta cinza com o rótulo Ausente.
- **Presença escrita** (`presente-fundo`, `presente-texto`): etiqueta verde suave com o rótulo Presente.
- **Terracota de erro** (`error`): falha textual, remoção e anulação. A cor acompanha uma consequência nomeada.
- **Âmbar de foco** (`focus`): contorno externo dos controles e links operados por teclado.

### Named Rules

**The Estado por Extenso Rule.** Presente, ausente, entrada e anulação permanecem escritos; a cor reforça o significado.

## Typography

**Display Font:** Lato (with Segoe UI, sans-serif)

**Body Font:** Lato (with Segoe UI, sans-serif)

**Character:** Uma família de trabalho, com arquivos regular e negrito em `assets/`. A hierarquia vem de peso, escala e posição; códigos e horários não introduzem outra família. Tempos, contagens e sequência usam algarismos tabulares.

### Hierarchy

- **Display:** nome do aplicativo no cabeçalho. No intervalo até 1000px passa a 23px; no móvel volta ao tamanho do token.
- **Headline:** nome da pessoa em conferência. Passa a 21px até 1000px e 22px no móvel. O nome do encontro usa uma variante de 21px, entrelinha 1.3 e tracking de -.015em; reduz a 19px até 1000px.
- **Title:** títulos das três áreas de trabalho. Arquivos do encontro usa 17px; o diálogo usa 22px com entrelinha 1.3.
- **Body:** instruções, horários e estado global. Nomes na lista usam 13px, peso 700 e entrelinha 1.4; nomes do histórico usam 14px e entrelinha 1.45.
- **Label:** rótulos acima dos campos. Botões comuns usam 13px, peso 700 e entrelinha 1.3.
- **Metadata:** ID, ajuda e histórico compacto. No móvel, texto dos registros e legenda de fuso passam a 12px. Busca, filtro e campos de edição passam a 16px no móvel.

A ajuda de conferência limita a linha a 52ch; notas locais a 70ch e explicação de arquivos a 58ch. São limites de leitura desses elementos, não uma coluna editorial global.

### Named Rules

**The Uma Família de Trabalho Rule.** A identidade tipográfica permanece em Lato regular e negrito; títulos e ações ganham hierarquia por escala e posição.

## Layout

O cabeçalho atravessa a janela. Conteúdo e rodapé ficam centralizados, com largura máxima de 1480px incluindo margens internas de 28px. O resumo de presença é uma faixa factual delimitada por linhas; o estado da operação aparece logo abaixo.

Na composição atual, recepção e histórico dividem uma grade de 1.3fr e 1fr, com intervalo de 26px. Participantes ocupa ambas as colunas abaixo. A partir de 1450px o intervalo sobe para 32px e o padding da ficha aumenta para 25px por 24px. Até 1000px, a margem lateral cai a 20px, o intervalo a 20px e as proporções passam a 1.2fr e 1fr. A ficha reduz o QR de 122px para 90px e ajusta seus espaços internos.

Até 720px, a sequência visual é recepção, participantes e histórico, com margens laterais de 18px e intervalo de 25px. A ordem no DOM continua recepção, histórico e participantes. As quatro ações de projeto formam duas colunas. A identidade da pessoa ocupa toda a largura da ficha; expansão do código e QR ficam abaixo, com QR de 84px. Os formulários de edição empilham campos e ações.

A lista tem rolagem interna com máximo de 380px na base e 360px no móvel. No desktop é uma tabela com cabeçalho fixo; no móvel cada linha vira um registro em duas colunas, com nome, ID, grupo e horário à esquerda, estado e Conferir à direita. O histórico também tem rolagem própria: máximo de 436px na base, 445px no largo e 390px no móvel. Nomes, códigos e motivos podem quebrar dentro das colunas.

Esta disposição pertence ao brief de `index.html`; os tokens visuais podem ser reutilizados sem transformar a composição provisória em regra para toda futura superfície.

## Elevation & Depth

A área de trabalho usa diferenças tonais, bordas e divisórias, sem sombras em ficha, lista, histórico ou editores. O cabeçalho escuro cria uma faixa de orientação. O relevo pertence ao diálogo de confirmação, que interrompe uma ação concreta.

### Shadow Vocabulary

- **Diálogo de confirmação** (`box-shadow: 0 16px 60px #172b3b38`): separa a decisão modal do trabalho. O backdrop usa `#12273770`.

### Named Rules

**The Trabalho Plano Rule.** Fichas, registros e formulários permanecem planos; a sombra distingue a confirmação modal.

## Shapes

Painéis, etiquetas e linhas têm cantos retos. Campos suavizam a borda com o raio `campo`; botões usam `botao` e o diálogo usa `dialogo`. Divisórias de um pixel organizam o conteúdo. O foco de teclado tem contorno externo de 3px e afastamento de 3px. A marca de prédio no cabeçalho é um SVG de traço simples; não há ilustrações decorativas.

## Components

### Buttons

Ações curtas, com texto em negrito e consequência nomeada.

- **Primary:** petróleo e texto branco, preenchido. Localizar acompanha o campo; Confirmar entrada ocupa a largura da área textual da ficha. No móvel a confirmação tem mínimo de 44px.
- **Neutral:** branco com borda fria, mínimo de 38px e padding de 9px por 12px. Hover e active mudam o tom da superfície.
- **Text:** petróleo sublinhado, sem moldura, mínimo de 30px; usado em editar encontro, baixar QR e modelo CSV.
- **Danger:** texto terracota sobre fundo transparente com a borda do botão comum. Hover usa fundo terracota muito claro. Remover cadastro e Anular a entrada ativa conservam rótulos distintos.
- **Focus / Disabled:** foco âmbar externo; controles desabilitados têm opacidade de metade e cursor de indisponibilidade. Durante leitura de arquivos, botões, inputs e selects ficam temporariamente desabilitados e o corpo recebe `aria-busy`.

### Inputs / Fields

Campos brancos, rotulados acima e delimitados por borda fria.

- **Style:** raio `campo`, padding de 10px, fonte de 14px e mínimo de 41px. O código copiável tem fundo somente para leitura.
- **Focus:** contorno âmbar e caret petróleo.
- **Error:** mensagens específicas do formulário e estado global usam texto terracota. O CSS prevê borda por `aria-invalid`, mas o JavaScript atual não aplica esse atributo nem associa as mensagens a cada campo; não se afirma validação acessível completa.

### Navigation

A navegação de projeto é uma barra de quatro botões sobre tinta azul: Novo encontro, Abrir projeto, Salvar projeto e Exemplo. Salvar recebe preenchimento claro; os demais têm fundo transparente e borda. No móvel a barra ocupa duas colunas. Links de busca e rodapé são sublinhados; a marca no rodapé tem peso negrito e não recebe sublinhado. O link inicial de salto aparece ao receber foco.

### Etiquetas de presença

Rótulos retangulares compactos, com padding de 4px por 7px, fonte de 11px e peso 700. Presente recebe verde suave; Ausente usa cinza frio. São indicadores informativos, sem interação de filtro própria.

### Ficha de conferência

Superfície branca com borda fria, nome em destaque, estado, ID, grupo, horário e confirmação explícita. O QR aparece ao lado no desktop. O código e as opções de cadastro ficam em um `details` nativo; a correção da entrada ativa aparece em uma seção separada quando a pessoa está presente. Localizar por código, imagem ou lista apenas seleciona. A seleção leva o foco à confirmação; repetir a confirmação conserva a entrada e o horário existentes.

### Lista de participantes

Tabela plana com busca, filtro de presença, contagem e ação Conferir em cada cadastro. A linha selecionada recebe fundo frio de petróleo, e seu botão expõe `aria-pressed`. Nome e ID ficam juntos; homônimos não são fundidos. O estado vazio orienta busca ou importação. No móvel a tabela se reorganiza conforme Layout, preservando conteúdo e ação.

### Registro do histórico

O componente de assinatura reúne sequência de dois dígitos, nome, tipo, ID e horário local. A sequência usa `muted`, como os demais metadados legíveis. A lista exibe os registros mais recentes primeiro. Uma anulação nomeia a entrada alvo e mostra o motivo; o original continua visível como anulado depois.

Uma linha recém-criada recebe contorno que se desfaz em 180ms com `cubic-bezier(.16,1,.3,1)`, sem ocultar conteúdo ou deslocar a estrutura. `prefers-reduced-motion` elimina a animação. Não há animação ornamental na entrada da página.

### Diálogo de confirmação

Superfície branca com raio `dialogo`, padding de 26px e largura máxima de 440px, limitada à janela com margem de 18px. Título, consequência e ações permanecem juntos. Cancelar recebe foco inicial; Escape cancela. Correções nomeiam pessoa, ID, sequência e motivo antes da ação. O código não implementa restauração manual de foco após o fechamento.

## Do's and Don'ts

### Do:

- **Do** manter nome, ID e estado próximos da ação de conferir a pessoa.
- **Do** usar petróleo para ações e texto explícito para estados e consequências.
- **Do** preservar fichas planas, divisórias finas e a base azul-cinza.
- **Do** conservar metadados pequenos em `muted`, incluindo a sequência do histórico.
- **Do** manter foco visível e suprimir a animação do registro com movimento reduzido.

### Don't:

- **Don't** usar apenas cor para comunicar presença, seleção ou anulação.
- **Don't** ocultar a entrada original quando uma correção é acrescentada ao histórico.
- **Don't** aplicar sombra aos painéis comuns; o relevo pertence ao diálogo.
- **Don't** transportar números de mesas, compartimentos ou atribuição de lugares da referência herdada para esta recepção.
- **Don't** apresentar a composição provisória como decisão aprovada pelo usuário.
