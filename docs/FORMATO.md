# Formato dos projetos e relatórios

Cada projeto representa um encontro. O backup JSON conserva o cadastro e o histórico necessários para reconstruir as presenças; os relatórios CSV apresentam os resultados dessa reconstrução.

## Limites comuns

Arquivos JSON e CSV de entrada devem ser UTF-8 válido, com no máximo 2.097.152 bytes (2 MiB). Esse limite conta bytes, incluindo BOM e espaços do arquivo. UTF-8 inválido é recusado na leitura de arquivo; as APIs de texto também recusam substitutos Unicode isolados.

| Campo ou coleção | Regra |
| --- | --- |
| Participantes | Até 300, com IDs únicos. |
| Histórico | Até 5.000 registros, em sequência contínua. |
| IDs | 1–40 caracteres ASCII: `[A-Za-z0-9][A-Za-z0-9_-]{0,39}`. |
| Nome do encontro | Até 120 pontos Unicode; obrigatório. |
| Nome de participante | Até 100 pontos Unicode; obrigatório. |
| Grupo | Até 60 pontos Unicode; vazio permitido. |
| Motivo da anulação | Até 200 pontos Unicode; obrigatório. |

Textos de uma linha recusam controles C0, DEL e substitutos Unicode isolados. Um texto obrigatório não pode ser apenas espaços; o grupo pode ser `""`, mas não apenas espaços. Os textos aceitos são preservados exatamente: o modelo não normaliza acentos, não remove espaços e não transforma nomes em identificadores.

O teto do modelo e o teto de arquivo são limites diferentes. Um histórico muito grande com motivos extensos pode produzir um JSON acima de 2 MiB; arquivos acima desse tamanho não podem ser reabertos por este perfil de importação.

## Backup JSON v1

O esquema é fechado: campos extras, ausentes ou de tipo incorreto são recusados. Exemplo mínimo com uma entrada:

```json
{
  "version": 1,
  "event": {
    "id": "encontro-exemplo",
    "name": "Encontro fictício",
    "date": "2026-01-15"
  },
  "participants": [
    {
      "id": "pessoa-01",
      "name": "Alex Silva",
      "group": ""
    }
  ],
  "history": [
    {
      "seq": 1,
      "kind": "check_in",
      "participantId": "pessoa-01",
      "at": "2026-01-15T12:00:00.000Z",
      "targetSeq": null,
      "note": ""
    }
  ]
}
```

`event.id` identifica o encontro e integra seus códigos locais. A interface cria um novo ID ao iniciar um novo encontro; editar o nome ou a data não troca esse ID. `event.date` é uma data civil válida `YYYY-MM-DD`, entre os anos 0001 e 9999, ou `""` quando não informada.

`participants` conserva a ordem do cadastro. Cada `id` é estável e único dentro do projeto; nomes iguais são permitidos. Alterar nome ou grupo mantém os vínculos do histórico. O histórico e seus relatórios apresentam o nome atual, sem tratar esse nome como uma cópia do que constava no momento da entrada.

O serializador escreve UTF-8 sem BOM, dois espaços de indentação e uma quebra LF final. A ordem dos campos é `version`, `event`, `participants`, `history`; a ordem dos arrays é preservada. Serializar, ler e serializar novamente um backup canônico dentro dos limites conserva seus bytes. Um JSON escrito com outra formatação é reserializado no formato canônico.

A leitura usa a semântica de `JSON.parse`: se houver chaves repetidas, prevalece a última ocorrência antes da validação do objeto resultante. Não existe detecção lexical adicional de chaves duplicadas.

O backup é um arquivo editável pelo proprietário. Validação estrutural não fornece assinatura, prova de autoria ou garantia contra alterações feitas fora da aplicação.

## Entradas, anulações e horários

`history` usa `seq` consecutiva de 1 a N. Sua ordem representa a ordem de registro; o array não é reordenado pelo horário.

| Tipo | Campos específicos | Efeito |
| --- | --- | --- |
| `check_in` | `targetSeq: null`, `note: ""` | Cria uma entrada ativa para `participantId`. |
| `void_entry` | `targetSeq` aponta à entrada ativa anterior da mesma pessoa; `note` contém o motivo | Anula aquela entrada e mantém o registro original. |

Existe no máximo uma entrada ativa por pessoa. Repetir a confirmação enquanto ela está presente não acrescenta evento nem modifica o horário. Uma anulação só pode apontar para uma entrada existente, anterior, da mesma pessoa e ainda ativa. Depois dela, uma nova entrada é permitida. Um participante com qualquer registro no histórico não pode ser removido.

`at` é um instante UTC canônico com milissegundos, no formato `YYYY-MM-DDTHH:mm:ss.sssZ`. Datas impossíveis e horários com rollover são recusados. A interface obtém esse instante do relógio do dispositivo e mostra os horários no fuso local do navegador.

Horários podem retroceder. O projeto mantém esses registros e informa inversões entre eventos adjacentes; a sequência continua sendo a referência. “Primeira entrada” significa o primeiro `check_in` pela sequência, mesmo se outro registro tiver um horário anterior.

A situação atual é derivada do histórico: quem tem entrada ativa está `presente`; os demais estão `ausente`. As contagens de entradas e anulações incluem todos os registros correspondentes, inclusive entradas posteriormente anuladas.

## Lista CSV para importação

O cabeçalho precisa ser exatamente:

```csv
id,nome,grupo
```

Exemplo fictício:

```csv
id,nome,grupo
pessoa-01,Alex Silva,Oficina da manhã
pessoa-02,"Lia, ""Lili"" Moreira",
```

O importador aceita BOM UTF-8 opcional, vírgula como separador, quebras LF ou CRLF, campos entre aspas e aspas duplicadas segundo o mecanismo de quoting do RFC 4180. Nomes e grupos continuam sendo textos de uma única linha; quebras dentro de campos são recusadas pela validação do modelo.

São permitidos até 300 registros de dados, além do cabeçalho. Não há inferência de delimitador, tradução de cabeçalhos, descarte de linhas vazias ou aceitação de colunas extras. Uma quebra final de registro é permitida; uma linha vazia adicional é dado inválido. IDs repetidos invalidam o arquivo inteiro.

A importação substitui a lista completa de participantes e conserva os dados do encontro. Só é permitida enquanto `history` estiver inteiramente vazio. Anular todas as entradas não esvazia o histórico nem libera a importação. Um erro não aplica uma parte da importação.

O modelo CSV oferecido pela aplicação contém duas pessoas fictícias. A [lista da demonstração](../fixtures/demo-participantes.csv) contém oito pessoas e não inclui histórico. Para carregar a demonstração completa, use seu [backup JSON](../fixtures/portaria-local-demo.json).

## CSV de presenças

Arquivo: `portaria-local-presencas.csv`. Oito colunas, na ordem:

```csv
id,nome,grupo,situacao,entrada_ativa_utc,primeira_entrada_utc,entradas_registradas,anulacoes
```

`situacao` usa `presente` ou `ausente`. `entrada_ativa_utc` fica vazia para ausentes; `primeira_entrada_utc` fica vazia para quem nunca teve uma entrada. As duas contagens usam números inteiros. As linhas seguem a ordem dos participantes.

## CSV de histórico

Arquivo: `portaria-local-historico.csv`. Sete colunas, na ordem:

```csv
seq,tipo,id,nome,at_utc,entrada_alvo,motivo
```

`tipo` conserva `check_in` e `void_entry`. `entrada_alvo` e `motivo` ficam vazios para entradas. Anulações mantêm a sequência da entrada alvo e o motivo. `nome` é o nome atual do cadastro, associado por `id`. As linhas seguem a sequência do histórico.

Ambos os relatórios usam UTF-8 com BOM, CRLF, quebra final e todos os campos entre aspas. Aspas internas são duplicadas. Nos campos de texto, um prefixo de fórmula (`=`, `+`, `-` ou `@`, inclusive após espaços ou BOM) recebe um apóstrofo de apresentação. Por exemplo, `=1+2` aparece como `'=1+2` no campo CSV. O JSON conserva o texto original.

Esses relatórios não são formatos de importação ou restauração: possuem cabeçalhos próprios e podem conter o apóstrofo de apresentação. Use o backup JSON para continuar o trabalho.

## Código e imagem QR

O payload é ASCII exato, sem espaços adicionais:

```text
PORTARIA:1:<event.id>:<participant.id>
```

Exemplo da demonstração: `PORTARIA:1:oficina-demo-2026:pessoa-04`. Só é localizado um ID conhecido no encontro atual. Uma URL lida de um QR permanece texto e não é aberta como navegação. O código não contém o nome ou grupo, mas é copiável e pode ser associado à pessoa por quem tem o cadastro.

O PNG gerado tem 320 × 320 px, correção de erro M e margem de quatro módulos. A leitura aceita apenas PNG estático de até 2 MiB, lados de até 2.048 px e área de até 1.048.576 pixels. Animações são recusadas; a leitura tem limite de oito segundos e processa uma imagem por vez. O guard de cabeçalhos e dimensões não substitui a decodificação nativa completa do PNG.

Uma imagem pode conter vários códigos, e o leitor pode devolver um deles. Identificar um código não registra presença: a pessoa precisa ser conferida e a entrada confirmada na interface.

## Orçamento do arquivo portátil

O JSON precisa caber em 2 MiB tanto na entrada quanto na representação canônica com indentação de dois espaços e LF final. Um arquivo compacto que excederia esse limite ao salvar é recusado antes da substituição. Alterações na interface também são atômicas diante desse limite. Os limites de 300 participantes e 5.000 eventos são máximos estruturais; textos longos podem atingir o orçamento de bytes antes disso.
