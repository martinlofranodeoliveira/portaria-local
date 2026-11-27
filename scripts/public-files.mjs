/** Lista explícita: nenhum diretório de trabalho é publicado ou servido. */
export const PUBLIC_FILES = Object.freeze([
  'index.html',
  'styles.css',
  'logo.svg',
  'assets/credenciais.webp',
  'assets/lato-regular.ttf',
  'assets/lato-bold.ttf',
  'assets/LATO-LICENSE.txt',
  'LICENSE',
  'THIRD-PARTY-NOTICES.md',
  'fixtures/portaria-local-demo.json',
  'fixtures/demo-participantes.csv',
]);

export const BUNDLE_FILES = Object.freeze(['assets/app.js', 'assets/qr-worker.js']);
export const LEGAL_COMMENT_FILES = Object.freeze(BUNDLE_FILES.map((file) => `${file}.LEGAL.txt`));
export const GENERATED_FILES = Object.freeze([
  '.nojekyll', 'THIRD-PARTY-LICENSES.txt', 'bundle-metafile.json', 'build-manifest.json',
]);
export const ALLOWED_DIST_FILES = Object.freeze([
  ...PUBLIC_FILES, ...BUNDLE_FILES, ...LEGAL_COMMENT_FILES, ...GENERATED_FILES,
]);
