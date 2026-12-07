// Coloca uma "etiqueta de versão" (?v=...) nos arquivos do app.
// Quando o código muda, a etiqueta muda, e o celular baixa a versão nova em vez de usar a guardada.
// Rode depois de mudar CSS ou JS: npm run versao
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

const raiz = path.resolve(import.meta.dirname, '..');
const arquivos = ['css/estilo.css', 'js/app.js', 'js/nucleo.js', 'js/nota.js', 'js/leitor.js', 'js/armazenamento.js'];
const semEtiqueta = (t) => t.replace(/\?v=[0-9a-f]{10}/g, '');

const hash = createHash('sha256');
for (const a of arquivos) hash.update(semEtiqueta(await readFile(path.join(raiz, a), 'utf8')));
const v = hash.digest('hex').slice(0, 10);

const etiquetar = (t, re) => semEtiqueta(t).replace(re, (m, nome) => m.replace(nome, `${nome}?v=${v}`));
const html = path.join(raiz, 'index.html');
await writeFile(html, etiquetar(await readFile(html, 'utf8'), /(?:href|src)="((?:css|js)\/[\w-]+\.(?:css|js))"/g));
for (const a of arquivos.filter((x) => x.endsWith('.js'))) {
  const f = path.join(raiz, a);
  await writeFile(f, etiquetar(await readFile(f, 'utf8'), /(?:from |import\()'(\.\/[\w-]+\.js)'/g));
}
console.log('Versão dos arquivos:', v);
