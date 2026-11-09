# QR: interoperabilidade e limites

O QR contém apenas `PORTARIA:1:<namespace>:<id>`. É um localizador copiável de cadastro, sem autenticação, assinatura ou prova de identidade. Ler uma imagem devolve texto; a interface procura o participante no encontro atual e exige confirmação para registrar sua entrada. URLs lidas permanecem texto e não são abertas.

## Implementação

`qrcode` 1.5.4 gera o PNG por Canvas, com saída de 320 × 320 pixels, correção M, quiet zone de quatro módulos, preto opaco sobre branco. O perfil de geração aceita entre 1 e 200 caracteres ASCII. `jsqr` 1.4.0 lê RGBA em um Worker local separado, `assets/qr-worker.js`, ao lado de `app.js`. O pacote de leitura não recebe projeto, participante ou histórico.

Antes de chamar o decoder de imagem do navegador ou criar Canvas, `inspectPng` verifica assinatura PNG, primeiro IHDR único de 13 bytes, limites de 2 MiB / 2048 por lado / 1.048.576 pixels, no máximo 4096 chunks, presença de IDAT e IEND vazio final. Recusa chunks de animação APNG, comprimentos que extrapolam o arquivo e tipos de chunk malformados. Aceita `Uint8Array` e `Buffer`, inclusive subviews, e não modifica os bytes; recusa memória compartilhada. Este preflight é uma guarda de recursos, não um validador PNG completo: o decoder nativo continua responsável por CRCs, compressão e pixels.

`scanPng` lê os bytes do Blob uma única vez, faz o preflight e usa `createImageBitmap` + Canvas nas dimensões originais, com composição sobre branco. Transfere os pixels ao Worker jsQR. Há uma leitura por vez e limite de oito segundos para a operação inteira. Ao concluir/falhar, encerra Worker e bitmap e libera o Canvas; um bitmap que chega após o timeout também é fechado. O leitor devolve uma string ou `null`; nunca registra presença. Uma imagem pode conter vários QR e o jsQR devolver um deles, por isso a pessoa identificada precisa ser conferida na interface.

## Vetor conhecido e prova independente

O arquivo `fixtures/qr/external-person04.json` foi escrito manualmente, sem importar o código da aplicação:

```json
{
  "namespace": "oficina-demo-2026",
  "participantId": "pessoa-04",
  "payload": "PORTARIA:1:oficina-demo-2026:pessoa-04"
}
```

O encoder e decoder externos são ZXing-C++ 3.1.1, acessados pelo wrapper Python, com Pillow 13.0.0. Não são incluídos na aplicação web. Os scripts usam exclusivamente o vetor conhecido e a imagem fornecida. A verificação exige exatamente um QR válido, texto e bytes ASCII idênticos ao payload esperado; símbolo ausente, símbolo extra ou payload diferente fazem o processo terminar com código 1.

Na raiz do repositório, com essas dependências instaladas no ambiente Python:

```sh
python tools/make_external_qr.py --report fixtures/qr/external-person04-report.json --blank-output fixtures/qr/no-qr.png
python tools/check_qr.py /caminho/do/portaria-local-qr.png --report /caminho/do/qr-chrome-report.json
```

O primeiro comando gera `fixtures/qr/external-person04.png` diretamente com o encoder C++ e também o verifica. Esse PNG é usado na prova reversa: selecionar o arquivo na interface real → decoder jsQR do Worker → localizar `pessoa-04` → conferir identificação → confirmar a entrada separadamente. O PNG branco opcional permite conferir o resultado sem QR.

O segundo comando deve receber o PNG efetivamente salvo pelo download do Chrome após selecionar `pessoa-04` na demonstração. O relatório traz SHA-256, tamanho, dimensões, decoder e igualdade exata. O script não pode estabelecer sozinho a procedência do arquivo: a evidência de que veio do Chrome é registrada separadamente durante a operação pela interface. Não abrir a URL `blob:` do download; verificar o arquivo salvo no disco.

Um teste encoder Node → ZXing-C++ é útil para a integração, mas não comprova a operação no Chrome. Da mesma forma, geração/decodificação pelo próprio ZXing-C++ só prepara o PNG externo. As duas direções do teste real de navegador devem ser registradas separadamente em evidências de execução, sem confundir mocks Node de Canvas/Worker com APIs nativas.

`requirements-qa.txt` fixa apenas `zxing-cpp==3.1.1` e `Pillow==13.0.0`. Não é necessário NumPy. O decoder C++ expõe os bytes de cada símbolo; o encoder expõe uma imagem grayscale pelo protocolo de buffer do Python, que é convertida diretamente para PNG com Pillow.

## Backups e CSVs reais

`tools/check_downloads.py` usa só a biblioteca padrão Python, sem carregar módulos da aplicação. Valida o esquema fechado do backup e reconstrói entradas/anulações pela sequência, distinguindo IDs homônimos. Confere o vínculo de cada anulação com a entrada ativa, os totais, primeira entrada pela sequência e inversões do relógio. Depois compara os bytes completos dos CSVs de presenças e histórico com a reconstrução, incluindo nomes atuais, proteção contra fórmulas, todas as aspas, BOM UTF-8 e CRLF. Confere também a serialização JSON canônica; opcionalmente exige igualdade byte a byte com um segundo backup baixado após reimportar o primeiro sem alterações.

```sh
python tools/check_downloads.py /caminho/projeto.json /caminho/presencas.csv /caminho/historico.csv --roundtrip /caminho/projeto-reexportado.json --report /caminho/downloads-report.json
python -m unittest discover -s tests/python -v
```

Os relatórios identificam os arquivos por nome, tamanho e SHA-256. A procedência dos downloads pela interface e o relógio do dispositivo usado na interação são registrados na evidência da sessão; o verificador não presume uma fonte de tempo verificada nem um histórico inviolável.

## Testes automatizados

`node --test tests/qr.test.mjs` cobre formatos/truncamentos de PNG, APNG, chunks e todos os limites de recursos; bytes preservados; geração por qrcode e leitura de pixels por jsQR; imagem branca; dimensões/RGBA inválidos; recusa antes de alocar Bitmap/Canvas/Worker; resultado texto, incluindo URL sem navegação; cleanup, exclusão de leitura concorrente e timeout com bitmap tardio. Esses testes Node usam superfícies simuladas apenas para o ciclo de vida do navegador.

## Fontes primárias e licenças

Consultadas em 2026-11-09:

- [node-qrcode: API e opções de Canvas](https://github.com/soldair/node-qrcode): encoder `qrcode` 1.5.4, MIT; licença integral em `node_modules/qrcode/license`.
- [jsQR: entrada RGBA e retorno de um código](https://github.com/cozmo/jsQR): decoder `jsqr` 1.4.0, Apache-2.0; licença integral em `node_modules/jsqr/LICENSE`. O pacote instalado não contém um arquivo NOTICE separado.
- [ZXing-C++ 3.1.1: wrapper Python](https://github.com/zxing-cpp/zxing-cpp/blob/v3.1.1/wrappers/python/README.md) e [definição das APIs C++/Python](https://github.com/zxing-cpp/zxing-cpp/blob/v3.1.1/wrappers/python/zxing.cpp): APIs independentes de leitura e geração usadas pelos scripts.

O código browser do encoder usa `dijkstrajs` 1.0.3 (MIT), cuja licença integral está em `node_modules/dijkstrajs/LICENSE.md`. A distribuição deve preservar esses três textos e os comentários legais emitidos por esbuild. O metafile de cada build determina quais pacotes foram efetivamente incluídos; não presumir que todas as dependências Node do `qrcode` foram empacotadas. PNGJS/Yargs pertencem ao caminho servidor/CLI e não são necessários ao código browser quando o bundle resolve o campo `browser` do pacote.
