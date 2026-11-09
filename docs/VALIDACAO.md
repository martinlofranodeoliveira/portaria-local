# Validação da versão 1.0.0

Conferência local em 09/11/2026. Todos os participantes, grupos e motivos usados são fictícios. As verificações abaixo têm alcances distintos; testes de módulo não substituem operação no navegador.

## Contrato e arquivos

- 52 testes Node cobrem esquema fechado, IDs e homônimos, calendário, imutabilidade, histórico coerente, repetição idempotente, anulações, limites, JSON/CSV e QR.
- Sete testes Python verificam os verificadores independentes de QR e de relatórios.
- Build estático e lista pública conferidos por SHA-256. Pacotes incluídos identificados pelo metafile; textos integrais das licenças acompanham a distribuição.
- Um caso de regressão impede abrir JSON compacto abaixo de 2 MiB cuja exportação canônica excederia esse limite. O arquivo é recusado antes de substituir qualquer dado.

```sh
npm ci --ignore-scripts
npm test
npm run build
npm run check
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-qa.txt
.venv/bin/python -m unittest discover -s tests/python -p 'test_*.py'
```

A CI verifica Node 22/24; o job independente gera arquivos de teste em Node e os confere em Python. A CI não é uma sessão Chrome.

## Operação real no Chrome

O QR PNG foi efetivamente baixado pelo botão da aplicação, sem navegar por URL blob. ZXing-C++ 3.1.1 e Pillow 13.0.0 detectaram exatamente um QR, com texto e bytes iguais ao vetor conhecido `PORTARIA:1:oficina-demo-2026:pessoa-04`.

No sentido inverso, `fixtures/qr/external-person04.png`, gerado pelo encoder ZXing-C++, foi escolhido pelo seletor de arquivos do Chrome. O worker jsQR identificou Davi Candeia/pessoa-04, mantendo **2 presentes, 6 ausentes e 4 registros** até a confirmação humana.

Foi observado o fluxo:

1. Confirmar entrada: 3 presentes e registro #5.
2. Confirmar novamente: mesmos totais, registro e horário da entrada ativa.
3. Anular #5 com motivo e confirmação: 2 presentes, registro #6 de anulação e entrada original conservada.
4. Confirmar nova entrada: 3 presentes e registro #7.
5. Baixar JSON e os dois CSVs: replay independente em Python reconstruiu 8 pessoas, 3 presentes, 5 ausentes, 5 entradas históricas e 2 anulações.
6. Abrir o JSON pelo seletor e exportar novamente: bytes idênticos.

Resultados dos downloads dessa prova:

| Arquivo | Bytes | SHA-256 |
| --- | ---: | --- |
| QR PNG | 4911 | `e4bf48392802bdd56793ab19e6e743872cbda16ada428ba7e9df8e9a63b31a62` |
| Projeto JSON | 2313 | `d750c4a8241099498d519b366a3ac2896ee2fe3066cb483c7658702a0a60898d` |
| Presenças CSV | 814 | `1b6582c9e56571bc4a3cc20aeb646e1f4a208f2c4c6baa97f880a451b2d90d60` |
| Histórico CSV | 733 | `798fd9746bbc1989c664a3b9c6a11c343907baa54f8ba06267a24d2e0bfa159a` |

Os horários dessa prova vieram do dispositivo. O exemplo distribuído conserva seus quatro registros originais, e não incorpora a sessão de teste.

Também foram conferidos: código de outro encontro, ID desconhecido e PNG sem QR preservando o projeto; rascunho inválido conservado após seleção de outra pessoa, importação inválida e cancelamento de substituição; novo encontro com namespace distinto; importação dos oito cadastros CSV sem presença; inclusão e remoção de um nono cadastro sem histórico.

## Interface e limites da prova

Capturas completas da demonstração foram inspecionadas em larguras de viewport 390, 1055, 1280 e 1920 px, sem rolagem horizontal de página. As listas de participantes e histórico possuem rolagem própria. A composição móvel prioriza recepção, lista e histórico. As fontes locais carregaram nessas capturas. A revisão visual independente pediu uma correção de contraste nas sequências do histórico; após a mudança e novas capturas, o revisor classificou o achado como resolvido e retornou `ship` no escopo dessa lista de correções.

Não foi feita certificação formal de acessibilidade, teste em todos os navegadores, avaliação com listas reais ou integração com equipamentos físicos. QR é localizador copiável; backup é editável. A hora é a do dispositivo e pode estar incorreta. Esses limites fazem parte do produto, não são resolvidos pelo resultado dos testes.
