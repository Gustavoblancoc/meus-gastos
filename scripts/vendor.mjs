// Copia as bibliotecas do leitor de nota para a pasta vendor/, que vai junto com o site.
// Rode depois de atualizar as bibliotecas: npm run vendor
import { cp, mkdir, rm, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const raiz = path.resolve(import.meta.dirname, '..');
const destino = path.join(raiz, 'vendor');
const pasta = (pkg) => path.dirname(require.resolve(`${pkg}/package.json`));

const arquivos = [
  ['tesseract.js', 'dist/tesseract.esm.min.js', 'tesseract/tesseract.esm.min.js'],
  ['tesseract.js', 'dist/worker.min.js', 'tesseract/worker.min.js'],
  ['tesseract.js', 'LICENSE.md', 'tesseract/LICENSE.md'],
  ['tesseract.js-core', 'tesseract-core-lstm.wasm.js', 'tesseract-core/tesseract-core-lstm.wasm.js'],
  ['tesseract.js-core', 'tesseract-core-simd-lstm.wasm.js', 'tesseract-core/tesseract-core-simd-lstm.wasm.js'],
  ['tesseract.js-core', 'tesseract-core-relaxedsimd-lstm.wasm.js', 'tesseract-core/tesseract-core-relaxedsimd-lstm.wasm.js'],
  ['tesseract.js-core', 'LICENSE', 'tesseract-core/LICENSE'],
  ['@tesseract.js-data/por', '4.0.0_best_int/por.traineddata.gz', 'lang/por.traineddata.gz'],
  ['jsqr', 'dist/jsQR.js', 'jsqr/jsQR.js'],
  ['jsqr', 'LICENSE', 'jsqr/LICENSE'],
];

await rm(destino, { recursive: true, force: true });
const versoes = {};
for (const [pkg, de, para] of arquivos) {
  const alvo = path.join(destino, para);
  await mkdir(path.dirname(alvo), { recursive: true });
  await cp(path.join(pasta(pkg), de), alvo);
  versoes[pkg] = JSON.parse(await readFile(path.join(pasta(pkg), 'package.json'), 'utf8')).version;
}
console.log('Bibliotecas copiadas para vendor/:', versoes);
