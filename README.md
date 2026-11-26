# Portaria Local

Receba participantes de um pequeno encontro com busca, código copiável ou imagem QR. Confira a pessoa e confirme sua entrada; repetições mostram a presença existente, e correções ficam registradas com motivo.

[Explorar o caso de controle de entrada na Lofrano Tecnologia](https://lofranotecnologia.com.br/aplicacoes/portaria-local.html)

Uma aplicação estática em português, com dados na memória da aba e arquivos explícitos para guardar o trabalho. Feita por [LOFRANO TECNOLOGIA](https://lofranotecnologia.com.br/), sob a [licença MIT](LICENSE).

[Abrir demonstração](https://martinlofranodeoliveira.github.io/portaria-local/) · [Baixar uma versão](https://github.com/martinlofranodeoliveira/portaria-local/releases) · [Conferir a validação](docs/VALIDACAO.md)

![Interface da Portaria Local com dados fictícios](docs/preview.jpg)

## Da lista à entrada confirmada

1. Crie um encontro e cadastre participantes, ou importe uma lista CSV antes do primeiro registro.
2. Busque pelo nome ou ID, cole um código local ou escolha uma imagem PNG com QR.
3. Confira o nome, o ID, o grupo e a situação apresentados. O código apenas localiza o cadastro; a entrada exige sua confirmação.
4. Se a pessoa já estiver presente, consulte o horário da entrada ativa. Repetir a confirmação conserva a mesma entrada e o mesmo horário.
5. Para corrigir uma entrada ativa, informe o motivo e confirme qual registro será anulado. A entrada original permanece no histórico; depois é possível registrar uma nova entrada.
6. Baixe os relatórios e salve o projeto JSON para continuar depois.

Homônimos são permitidos e têm IDs diferentes. Renomear alguém mantém seus vínculos pelo ID; relatórios do histórico usam o nome atual do cadastro. Participantes com qualquer histórico não podem ser excluídos, mesmo que a entrada tenha sido anulada.

**Salve o JSON antes de fechar ou recarregar a aba.** Não há autosave, armazenamento automático, conta nem sincronização entre dispositivos. O CSV de presenças e o CSV de histórico são relatórios; o JSON é o arquivo para reabrir o trabalho.

## Experimente com dados fictícios

A demonstração “Oficina Aberta — exemplo fictício”, de 15/01/2026, reúne oito pessoas, incluindo dois Alex Silva com IDs distintos. Ela contém três entradas e uma anulação: **2 presentes, 6 ausentes e 4 registros no histórico**.

- [Projeto JSON de demonstração](fixtures/portaria-local-demo.json), com o histórico completo.
- [Lista CSV dos oito participantes](fixtures/demo-participantes.csv), para importar em um encontro sem histórico.

Os nomes, grupos, horários e imagens de teste do projeto são fictícios. Nenhuma lista de participantes reais acompanha o repositório.

## Começo rápido

Requer Node.js 22 ou 24 e npm. Na pasta do projeto:

```sh
npm ci --ignore-scripts
npm test
npm run build
npm run dev
```

Abra o endereço local informado pelo servidor. O build produz os arquivos estáticos em `dist/`; essa pasta pode ser servida por um host estático. O servidor de desenvolvimento é uma ferramenta local e não recebe nem armazena as listas editadas na aplicação.

O navegador precisa oferecer módulos JavaScript, Canvas, `createImageBitmap` e Web Workers para a leitura de PNG QR. A busca e o código digitado continuam sendo caminhos de identificação disponíveis na interface. Não é necessário usar câmera ou microfone.

## Arquivos de entrada e saída

| Arquivo | Para que serve |
| --- | --- |
| Projeto JSON | Guardar e reabrir encontro, participantes e histórico. |
| Lista CSV `id,nome,grupo` | Substituir a lista inteira, somente antes do primeiro registro. |
| `portaria-local-presencas.csv` | Consultar a situação atual, os horários e as contagens por pessoa. |
| `portaria-local-historico.csv` | Consultar entradas e anulações na ordem em que foram registradas. |
| `portaria-local-qr.png` | Compartilhar o localizador de um cadastro deste encontro. |

JSON e CSV de entrada devem estar em UTF-8 e ter até **2 MiB**. No JSON, esse limite também vale para a representação canônica com indentação; a interface recusa alterações que produziriam um backup acima dele. A lista aceita até **300 participantes**, cabeçalho exato, vírgula, campos entre aspas quando necessário e quebras LF ou CRLF. A validação é integral: um arquivo inválido não substitui parte da lista. O modelo CSV disponível na aplicação contém duas pessoas fictícias.

Relatórios CSV saem com BOM UTF-8, CRLF e todos os campos entre aspas. Textos com prefixo de fórmula (`=`, `+`, `-` ou `@`, inclusive após espaços ou BOM) recebem um apóstrofo de apresentação. O JSON conserva o texto original. Os cabeçalhos dos relatórios são diferentes do formato de importação.

Veja o [formato dos arquivos e as regras do histórico](docs/FORMATO.md).

## O que o registro significa

O QR contém um código como `PORTARIA:1:oficina-demo-2026:pessoa-04`. Ele pode ser copiado e não autentica a pessoa, não é ingresso e não comprova identidade ou autorização de acesso. Códigos de outro encontro e IDs desconhecidos não geram presença. Uma imagem pode conter vários códigos; confira sempre o cadastro que foi identificado.

Os horários vêm do **relógio deste dispositivo**. O JSON e os relatórios guardam UTC; a interface apresenta o horário no fuso local do navegador. Se o relógio retroceder, a aplicação mantém a ordem dos registros e indica a inversão observada. Não há verificação externa da hora.

O backup é editável por quem possui o arquivo. As regras de validação verificam a estrutura e a coerência do histórico carregado; não tornam o registro inviolável nem provam sua autoria.

O limite é de 300 participantes e 5.000 registros de histórico por encontro. A leitura de QR aceita somente PNG estático de até 2 MiB, lados de até 2.048 px e até 1.048.576 pixels. A leitura tem limite de oito segundos e não registra presença por conta própria.

## Dados e desenvolvimento

A aplicação processa os arquivos no navegador e usa fontes e bibliotecas incluídas na distribuição. Não possui backend de participantes, telemetria, envio de mensagens, venda de ingressos nem integração com equipamentos de acesso. O host que entrega a página ainda recebe a navegação normal do navegador; leia os detalhes em [Privacidade](docs/PRIVACIDADE.md).

O núcleo em [`src/model.mjs`](src/model.mjs) recebe o horário explicitamente, valida os dados e devolve estados copiados e congelados. [`src/io.mjs`](src/io.mjs) trata JSON e CSV. A geração de QR usa `qrcode` 1.5.4; a leitura usa `jsQR` 1.4.0 em worker; `esbuild` 0.28.2 prepara a distribuição estática.

Para mudanças, consulte [CONTRIBUTING.md](CONTRIBUTING.md), o [contrato](CONTRACT.md) e a [definição do produto](PRODUCT.md). Para relatar problemas de segurança, consulte [SECURITY.md](SECURITY.md).
