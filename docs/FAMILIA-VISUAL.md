---
name: "Mapa de Mesas"
description: "Escaninhos numerados, fichas claras e seleção em petróleo para distribuir convidados."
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
  soft: "#e1eeef"
typography:
  display:
    fontFamily: "Lato, 'Segoe UI', sans-serif"
    fontSize: "25px"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-.025em"
  headline:
    fontFamily: "Lato, 'Segoe UI', sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-.015em"
  title:
    fontFamily: "Lato, 'Segoe UI', sans-serif"
    fontSize: "17px"
    fontWeight: 700
    letterSpacing: "-.01em"
  body:
    fontFamily: "Lato, 'Segoe UI', sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Lato, 'Segoe UI', sans-serif"
    fontSize: "12px"
    fontWeight: 700
  table-number:
    fontFamily: "Lato, 'Segoe UI', sans-serif"
    fontSize: "28px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-.025em"
rounded:
  square: "0"
  slip: "1px"
  field: "4px"
  button: "5px"
spacing:
  compact: "7px"
  control: "8px"
  field: "10px"
  compartment: "12px"
  mobile-gutter: "18px"
  workspace: "20px"
components:
  button-neutral:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
    padding: "9px 12px"
  button-accent:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.paper}"
    rounded: "{rounded.button}"
    padding: "9px 12px"
  button-accent-hover:
    backgroundColor: "{colors.accent-hover}"
    textColor: "{colors.paper}"
  button-dark:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.button}"
    padding: "9px 12px"
  button-text:
    textColor: "{colors.accent}"
    rounded: "{rounded.square}"
    padding: "4px 0"
  button-danger:
    textColor: "{colors.error}"
    padding: "7px 0"
  field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "{spacing.field}"
  guest-row:
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    padding: "11px 10px"
  guest-row-selected:
    backgroundColor: "{colors.soft}"
    textColor: "{colors.ink}"
  compartment:
    rounded: "{rounded.square}"
    padding: "0 12px 12px"
  inspector:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    padding: "20px 18px 0"
  group-chip:
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
    padding: "6px 8px"
---

# Design System: Mapa de Mesas

## Overview

**Creative North Star: "Escaninhos da recepção"**

Um quadro contínuo azul-cinza recebe fichas brancas em compartimentos numerados. A interface tem a calma de uma recepção organizada: nomes e vagas ficam próximos, os números dão endereço aos destinos e o petróleo identifica a escolha em andamento. O material é plano, com divisórias finas e cantos predominantemente retos.

A densidade é de ferramenta de trabalho. Uma única família tipográfica acompanha títulos, formulários e fichas; a hierarquia vem do tamanho, do peso e da posição. No desktop, fila, quadro e atribuição convivem; no celular, fila e atribuição precedem o quadro. A marca LOFRANO TECNOLOGIA aparece no rodapé, subordinada à tarefa.

Este registro descreve o código e as capturas revisadas, sem comp de referência. O nome do mundo vem do candidato 5, seed 04d84045, adotado como hipótese de trabalho após duas esperas sem resposta; não representa aprovação do usuário.

**Key Characteristics:**

- Quadro contínuo com compartimentos numerados e divisórias de um pixel.
- Fichas brancas e seleção em petróleo sobre fundos azul-cinza.
- Lato local, pesos regular e negrito, sem família ornamental.
- Controles explícitos para escolher pessoa, destino e atribuição.
- Movimento breve de colocação, suprimido quando há preferência por menos animação.

## Colors

A paleta combina neutros frios com um único acento petróleo; erro e foco têm cores funcionais próprias. Os valores do frontmatter correspondem às propriedades de mesmo nome em `styles.css`.

### Primary

- **Petróleo de seleção** (`accent`): ação de atribuir, links, resumos expansíveis e contorno da pessoa selecionada. Também colore o número da mesa escolhida.
- **Petróleo profundo** (`accent-hover`): escurecimento da ação principal ao passar o ponteiro.
- **Petróleo diluído** (`soft`): fundo da pessoa selecionada na fila; mantém nome, grupo e ID legíveis.

### Neutral

- **Tinta azul** (`ink`): texto principal, cabeçalho contínuo e botão escuro de confirmação.
- **Ardósia de leitura** (`muted`): metadados, ajuda, vagas e avisos informativos.
- **Papel azul-cinza** (`ground`): fundo geral da área de trabalho.
- **Ficha branca** (`paper`): nomes atribuídos, campos e painel de edição.
- **Divisória fria** (`line`): separação da fila e das seções inferiores.
- **Terracota de erro** (`error`): falhas e remoção. A mensagem textual acompanha a cor.
- **Âmbar de foco** (`focus`): contorno de teclado em controles e links.

### Named Rules

**The Selection Address Rule.** A seleção conserva a geometria e usa petróleo no contorno, no texto ou no fundo claro; o endereço numérico da mesa permanece visível.

## Typography

**Display Font:** Lato (with Segoe UI, sans-serif)

**Body Font:** Lato (with Segoe UI, sans-serif)

**Character:** A mesma família de trabalho une todas as camadas. Os arquivos regular e negrito são locais em `assets/`; os fallbacks são contingência de carregamento, não a identidade de exibição.

### Hierarchy

- **Display** (700, 25px, line-height 1.1): nome do aplicativo no cabeçalho; usa leve aproximação entre letras.
- **Headline** (700, 20px, line-height 1.3): encontro atual e pessoa em edição; o encontro desce para 18px no desktop estreito e 19px no celular.
- **Title** (700, 17px): títulos de fila e quadro; o título da área de arquivos usa 16px.
- **Body** (400, 13px, line-height 1.6): resumos e mensagens; nomes da fila usam 13px em negrito, fichas do quadro usam 12px.
- **Label** (700, 12px): rótulos de formulário; controles neutros usam 13px em negrito. No celular, rótulos passam a 13px e campos do painel a 16px.
- **Table number** (700, 28px, line-height 1): endereços com dois dígitos e algarismos tabulares. Usa 24px no desktop estreito e 26px no celular.

Metadados compactos usam 10–11px na superfície atual. Não ampliar essa faixa para texto principal nem usar os números grandes como modelo de contraste para texto pequeno.

### Named Rules

**The One Working Family Rule.** Títulos, nomes e ações usam Lato regular ou negrito; a hierarquia se faz por escala, peso e posição.

## Layout

O conteúdo principal e o rodapé ficam centralizados, com largura máxima de 1580px incluindo margens internas de 28px. O cabeçalho atravessa a janela. A área de trabalho parte de três colunas: fila com 230px, quadro flexível e painel com 280px, separadas por 20px. A partir de 1450px, as laterais passam a 260px e 300px e o intervalo a 26px. O quadro mantém duas colunas encostadas, separadas por um pixel, sem espaço de cartão entre mesas.

Até 1100px, as margens caem para 20px e as colunas para 205px, flexível e 255px, com intervalo de 14px. Entre 721px e 900px, o painel desce para baixo da fila e o quadro ocupa a coluna direita. A lista tem rolagem própria: máximo de 416px na base, 480px na tela larga e 245px nessa faixa intermediária.

Até 720px, há uma sequência vertical com margem lateral de 18px e intervalo de 22px: fila, painel de atribuição, quadro. A fila vira duas colunas, com altura máxima de 174px e rolagem; o quadro conserva duas colunas. Ações de arquivo viram uma grade de duas colunas, e as quatro ações do cabeçalho ficam em uma linha de grade. Campos do painel e atribuição principal têm altura mínima de 44px no celular.

A ocupação de cada mesa define a altura de sua linha no quadro; a célula tem mínimo de 205px. Os nomes podem quebrar sem ampliar a largura das colunas. Abaixo do trabalho, estado, grupos para conferir e arquivos seguem divisórias horizontais. Esses agrupamentos retratam distribuição, sem coordenadas de salão.

## Elevation & Depth

A superfície de trabalho usa diferenças tonais e linhas, sem sombras em filas, mesas ou painel. O cabeçalho escuro estabelece a camada superior; o painel branco dá suporte à edição. O único relevo persistente está no diálogo de confirmação, acompanhado de fundo escurecido.

### Shadow Vocabulary

- **Diálogo de confirmação** (`box-shadow: 0 16px 60px #172b3b38`): distingue a decisão modal do trabalho ao fundo. O backdrop usa `#12273770`.

### Named Rules

**The Flat Work Rule.** Filas, fichas, mesas e painel ficam planos; a sombra pertence ao diálogo de confirmação.

## Shapes

A forma principal é retangular: quadro, compartimentos, fila e painel usam recortes retos. Fichas atribuídas têm raio quase imperceptível de 1px; campos têm 4px e botões comuns 5px. Controles de texto mantêm cantos retos e sublinhado. O diálogo é a exceção mais macia, com raio de 10px. Divisórias de um pixel organizam a densidade; o foco de teclado usa um contorno externo de 3px com afastamento de 3px.

## Components

### Buttons

Ações curtas, de ferramenta, com texto em negrito e altura suficiente para operar.

- **Shape:** cantos levemente suavizados; botão comum com raio de 5px, padding de 9px por 12px e mínimo de 38px de altura.
- **Primary:** petróleo com texto branco na atribuição. O botão ocupa a largura do painel; tem mínimo de 40px no desktop e 44px no celular.
- **Secondary:** branco, tinta azul e borda azul-cinza para mover grupo e operações auxiliares. Hover clareia para azul-cinza; active usa um tom mais denso.
- **Dark:** tinta azul com texto branco para confirmações. No cabeçalho, Salvar projeto tem variante clara sobre fundo escuro.
- **Text:** petróleo sublinhado, sem moldura, para editar e adicionar. Remover usa terracota e texto menor, sem fundo preenchido.
- **Focus / Disabled:** foco âmbar externo; disabled reduz opacidade para metade e preserva o rótulo.

### Inputs / Fields

Campos simples, brancos e delimitados, com rótulos acima ou rótulos acessíveis na busca e no filtro.

- **Style:** borda azul-cinza, raio de 4px, padding de 10px e altura mínima de 41px. Busca e filtro da fila são mais compactos no desktop.
- **Focus:** contorno âmbar de teclado; caret em petróleo.
- **Error / Disabled:** erros aparecem na linha de estado com texto e terracota; o código não desenha um estado de erro específico no campo. Operações de arquivo podem desabilitar controles temporariamente.

### Fila de convidados

Uma lista selecionável, com identidade e destino na mesma ficha.

- **Shape:** linhas planas com divisor inferior; padding de 11px por 10px e altura mínima de 61px no desktop.
- **Content:** nome em negrito, seguido de grupo, destino e ID menores. Nomes longos quebram.
- **Selected / Hover:** seleção com fundo petróleo diluído e contorno interno de um pixel; hover azul-cinza. A seleção também está em `aria-pressed`.
- **Mobile:** duas colunas e altura mínima de 66px por pessoa, preservando a rolagem interna.

### Compartimento numerado

O componente de assinatura é uma mesa no quadro contínuo, com endereço fixo e fichas internas.

- **Shape:** célula retangular, fundo quase branco frio e divisórias compartilhadas; cabeçalho de destino com mínimo de 65px.
- **Content:** número grande com dois dígitos, nome, ocupação sobre capacidade, nomes atribuídos e vagas no rodapé. Editar mesa é uma ação de texto.
- **Selected:** fundo petróleo muito claro e número em petróleo; no desktop largo aparece também o rótulo Destino. Não depende de esse rótulo caber no celular.
- **Fichas:** brancas, raio de 1px, padding de 8px, selecionáveis por botão. A pessoa selecionada recebe contorno interno e nome em petróleo.
- **Placement:** a ficha recém-atribuída ganha contorno que recolhe e deslocamento vertical de 3px que se resolve em 180ms, com `cubic-bezier(.16,1,.3,1)`. A preferência reduced-motion remove a animação.

### Painel de atribuição

Um formulário branco delimitado mantém pessoa, destino e ação próximos.

- **Shape:** retângulo sem sombra; borda fria e padding de 20px por 18px no desktop.
- **Hierarchy:** nome em destaque, ID e grupo abaixo, destino rotulado, atribuição e movimento integral de grupo. Edição fica em uma expansão separada por linha.
- **Footer:** nota tonal no pé informa que os dados ficam na aba e orienta salvar JSON.
- **Variants:** reutilizado para convidado, mesa e encontro; campos e ações conservam a mesma gramática.

### Chips de conferência

Etiquetas acionáveis e discretas, sem forma de pílula.

- **Style:** fundo azul-cinza, texto em tinta azul, raio de 5px, padding de 6px por 8px e peso regular.
- **State:** apresentam grupos distribuídos em mais de um destino e selecionam uma pessoa do grupo. Não indicam filtro ativo nem severidade de erro.
- **Mobile:** sob o título da seção, com mínimo de 36px de altura.

### Diálogo de confirmação

Uma interrupção curta, com consequência explícita e cancelamento visível.

- **Shape:** superfície branca, raio de 10px, padding de 26px e largura máxima de 440px, limitada à janela com margem de 18px.
- **Hierarchy:** título de 22px, explicação de 14px com entrelinha de 1.65 e ações à direita.
- **Focus:** cancelamento recebe foco inicial; ao fechar, o código devolve foco ao controle anterior quando disponível.

## Do's and Don'ts

### Do:

- **Do** manter número, nome, ocupação e vagas juntos em cada compartimento.
- **Do** combinar cor e contorno ou texto para tornar a seleção identificável.
- **Do** usar fichas brancas e divisórias finas sobre a base azul-cinza.
- **Do** preservar a ordem fila, atribuição e quadro no celular e o foco âmbar visível.
- **Do** suprimir a animação de colocação quando reduced-motion estiver ativo.

### Don't:

- **Don't** transformar cada mesa em um cartão flutuante com sombra e intervalos largos.
- **Don't** usar os compartimentos como mapa em escala ou indicar posição física por sua ordenação visual.
- **Don't** reservar a atribuição a arrastar e soltar; o fluxo construído usa controles rotulados.
- **Don't** usar o contraste dos números grandes como referência para textos pequenos.
- **Don't** esconder pendências e capacidade atrás de decoração ou indicadores sem rótulo.

## Referência desta entrega

Referência pública herdada de Mapa de Mesas, commit db3b68f968083f2b59f6724e0d7dec6b5769b63a (MIT). Esta cópia fixa a família visual de origem; disposição, dados e fluxos de atribuição de mesas não se aplicam à Portaria Local. A composição da recepção é própria. O DESIGN.md da raiz será registrado a partir da interface construída.
