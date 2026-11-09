# Fontes e dependências

O código e os dados fictícios originais da Portaria Local são distribuídos sob MIT, conforme `LICENSE`. Alguns padrões de validação e distribuição foram adaptados do projeto aberto Mapa de Mesas, do mesmo autor, também sob MIT. A composição visual da recepção e o histórico de presenças pertencem à Portaria Local.

Lato Regular e Bold, de Łukasz Dziedzic, são distribuídas sob SIL Open Font License 1.1, com o nome reservado Lato. Os arquivos locais foram preservados da distribuição utilizada pelo projeto aberto Mapa de Mesas. A licença e os avisos integrais estão em `assets/LATO-LICENSE.txt`; as fontes não foram modificadas. Projeto: <https://www.latofonts.com/>.

A geração de QR utiliza `qrcode` 1.5.4 (MIT); a leitura utiliza `jsqr` 1.4.0 (Apache-2.0). O bundle de geração também pode incluir `dijkstrajs` (MIT), conforme a árvore instalada. O build identifica os pacotes efetivamente incorporados aos dois bundles pelo metafile do esbuild e inclui todos os arquivos de licença e aviso encontrados na raiz desses pacotes, sem truncá-los, em `dist/THIRD-PARTY-LICENSES.txt`. Os comentários legais extraídos pelo esbuild acompanham os bundles quando presentes. `dist/bundle-metafile.json` documenta os arquivos incorporados, versões e origens das licenças por caminhos relativos ao projeto.

Node e esbuild 0.28.2 (MIT) são ferramentas de desenvolvimento e build; os executáveis não fazem parte da distribuição estática. PNGJS, Yargs e demais dependências de caminhos Node do pacote `qrcode` não são automaticamente consideradas código do navegador: a relação real é conferida pelo metafile. O build não carrega código remoto na aplicação.

ZXing-C++ e Pillow, quando utilizados pela prova externa, são ferramentas instaladas separadamente e não são redistribuídas no ZIP estático. As licenças de dependências do aplicativo continuam pertencendo aos respectivos autores.

`dist/build-manifest.json` contém tamanho e SHA-256 de cada arquivo da distribuição, inclusive licenças, metadados e `.nojekyll`, exceto o próprio manifesto, explicitamente indicado por `selfExcluded`. O build não inclui data de geração, caminhos absolutos ou arquivos locais do usuário.
