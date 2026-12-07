// Leitura da foto da nota: QR Code + texto (OCR). Tudo acontece no próprio aparelho.
// As bibliotecas (≈ 5 MB) só são baixadas na primeira vez que alguém usa a câmera.
import { lerQRNFCe } from './nota.js?v=4693c19396';

const BASE = new URL('../vendor/', import.meta.url).href;
const MAX_FOTO = 25 * 1024 * 1024; // 25 MB
const MAX_PIXELS = 60_000_000;      // 60 megapixels: mais que qualquer câmera de celular
const TEMPO_MAXIMO = 90_000;        // 90 s: se passar disso, algo deu errado
const LIBERAR_APOS = 120_000;       // desliga o leitor 2 min depois do último uso, para liberar memória
let timerLiberar = null;
let workerPromessa = null;
let jsQRPromessa = null;

export class ErroLeitura extends Error {
  name = 'ErroLeitura';
}

// Foto com resolução absurda (feita para travar o celular) é recusada antes de ser processada.
function conferirTamanho(img) {
  if (!img.width || !img.height || img.width * img.height > MAX_PIXELS) {
    img.close?.();
    throw new ErroLeitura('Essa foto tem resolução grande demais. Tente outra.');
  }
  return img;
}

async function carregarImagem(arquivo) {
  if (!arquivo || !/^image\//.test(arquivo.type)) throw new ErroLeitura('Escolha uma foto da nota.');
  if (arquivo.size > MAX_FOTO) throw new ErroLeitura('Essa foto é grande demais. Tente outra.');
  let bitmap = null;
  try {
    bitmap = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  } catch { /* tenta pelo outro jeito abaixo */ }
  if (bitmap) return conferirTamanho(bitmap);
  // Alguns navegadores não abrem HEIC ou formatos raros pelo createImageBitmap.
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return conferirTamanho(img);
  } catch (e) {
    if (e instanceof ErroLeitura) throw e;
    throw new ErroLeitura('Não consegui abrir essa foto. Tente tirar outra.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

function desenhar(img, larguraMax) {
  const escala = Math.min(1, larguraMax / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * escala));
  c.height = Math.max(1, Math.round(img.height * escala));
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/* ---------- preparo da foto ---------- */

const cinzaDe = (px, n) => {
  const g = new Float32Array(n);
  for (let i = 0, j = 0; j < n; i += 4, j++) g[j] = (px[i] * 299 + px[i + 1] * 587 + px[i + 2] * 114) / 1000;
  return g;
};

// Acha a nota na foto: papel é claro e sem cor; mesa, tecido e mãos têm cor ou são escuros.
// Devolve o retângulo da nota (com uma margem) ou null se não tiver certeza.
export function acharPapel(px, w, h) {
  // 1) Aprende a cor do fundo pelas bordas da foto (onde quase nunca está a nota).
  //    Usa a "cor pura" (proporção de vermelho, verde e azul), que não muda com sombra.
  const croma = (i) => {
    const soma = px[i] + px[i + 1] + px[i + 2] + 1;
    return [px[i] / soma, px[i + 1] / soma, px[i + 2] / soma];
  };
  const bordas = [];
  const passo = Math.max(1, Math.round(Math.min(w, h) / 60));
  for (let x = 0; x < w; x += passo) for (const y of [1, h - 2]) bordas.push(croma((y * w + x) * 4));
  for (let y = 0; y < h; y += passo) for (const x of [1, w - 2]) bordas.push(croma((y * w + x) * 4));
  const mediana = (k) => bordas.map((c) => c[k]).sort((a, b) => a - b)[bordas.length >> 1];
  const fundo = [mediana(0), mediana(1), mediana(2)];
  // Se o fundo já é cinza/branco como papel, não dá para separar pela cor: lê a foto inteira.
  const fundoNeutro = Math.max(...fundo) - Math.min(...fundo) < 0.06;
  if (fundoNeutro) return null;

  // 2) Papel = cor diferente do fundo e quase neutra (branco, creme ou cinza da sombra).
  const papel = new Uint8Array(w * h);
  for (let i = 0, j = 0; j < w * h; i += 4, j++) {
    if (Math.max(px[i], px[i + 1], px[i + 2]) < 35) continue; // escuro demais para saber a cor
    const [r, g, b] = croma(i);
    const distFundo = Math.hypot(r - fundo[0], g - fundo[1], b - fundo[2]);
    const neutro = Math.max(r, g, b) - Math.min(r, g, b) < 0.2;
    papel[j] = distFundo > 0.07 && neutro ? 1 : 0;
  }
  const col = new Float32Array(w), lin = new Float32Array(h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (papel[y * w + x]) { col[x]++; lin[y]++; }
  // Maior trecho contínuo de colunas/linhas com bastante papel.
  const faixa = (arr, total, corte) => {
    let melhor = [0, -1], ini = -1;
    for (let i = 0; i <= arr.length; i++) {
      const ok = i < arr.length && arr[i] / total > corte;
      if (ok && ini < 0) ini = i;
      if (!ok && ini >= 0) { if (i - 1 - ini > melhor[1] - melhor[0]) melhor = [ini, i - 1]; ini = -1; }
    }
    return melhor;
  };
  const [x0, x1] = faixa(col, h, 0.25);
  if (x1 - x0 < w * 0.12) return null;
  // Conta linhas só dentro das colunas da nota.
  const lin2 = new Float32Array(h);
  for (let y = 0; y < h; y++) for (let x = x0; x <= x1; x++) if (papel[y * w + x]) lin2[y]++;
  const [y0, y1] = faixa(lin2, x1 - x0 + 1, 0.4);
  if (y1 - y0 < h * 0.15) return null;
  const area = (x1 - x0) * (y1 - y0);
  if (area > w * h * 0.92) return null; // a nota já ocupa a foto toda
  const mx = Math.round((x1 - x0) * 0.04), my = Math.round((y1 - y0) * 0.02);

  // Contorno da nota linha a linha (onde o papel começa e termina), para apagar o fundo em volta.
  const esq = new Int16Array(h).fill(-1), dir = new Int16Array(h).fill(-1);
  for (let y = y0; y <= y1; y++) {
    let a = -1, b = -1;
    for (let x = x0; x <= x1; x++) if (papel[y * w + x]) { if (a < 0) a = x; b = x; }
    esq[y] = a; dir[y] = b;
  }
  // Suaviza o contorno (mediana das linhas vizinhas), para uma linha falhada não cortar texto.
  const suave = (arr) => {
    const out = new Int16Array(h).fill(-1);
    for (let y = y0; y <= y1; y++) {
      const viz = [];
      for (let k = Math.max(y0, y - 6); k <= Math.min(y1, y + 6); k++) if (arr[k] >= 0) viz.push(arr[k]);
      if (viz.length) out[y] = viz.sort((m, n) => m - n)[viz.length >> 1];
    }
    return out;
  };
  return {
    x: Math.max(0, x0 - mx), y: Math.max(0, y0 - my),
    w: Math.min(w, x1 + mx) - Math.max(0, x0 - mx), h: Math.min(h, y1 + my) - Math.max(0, y0 - my),
    esq: suave(esq), dir: suave(dir), larguraMini: w,
  };
}

// Tira a sombra: divide cada ponto pela iluminação da região em volta (média borrada).
// Assim o papel fica branco por igual e o texto preto, com ou sem sombra por cima.
export function tirarSombra(g, w, h, raio) {
  const W = w + 1;
  const integral = new Float64Array(W * (h + 1));
  for (let y = 1; y <= h; y++) {
    let linha = 0;
    for (let x = 1; x <= w; x++) {
      linha += g[(y - 1) * w + (x - 1)];
      integral[y * W + x] = integral[(y - 1) * W + x] + linha;
    }
  }
  const out = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++) {
    const ya = Math.max(0, y - raio), yb = Math.min(h, y + raio + 1);
    for (let x = 0; x < w; x++) {
      const xa = Math.max(0, x - raio), xb = Math.min(w, x + raio + 1);
      const soma = integral[yb * W + xb] - integral[ya * W + xb] - integral[yb * W + xa] + integral[ya * W + xa];
      const media = soma / ((yb - ya) * (xb - xa));
      // Texto = bem mais escuro que a média em volta. O resto vira papel branco.
      const v = (g[y * w + x] / Math.max(media, 1)) * 255;
      out[y * w + x] = v > 235 ? 255 : Math.max(0, (v - 70) * (255 / 165));
    }
  }
  return out;
}

function recortar(img) {
  // Procura a nota numa versão pequena da foto (rápido) e recorta na grande.
  const mini = desenhar(img, 500);
  const d = mini.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, mini.width, mini.height);
  const caixa = acharPapel(d.data, d.width, d.height);
  if (!caixa) return { sx: 0, sy: 0, sw: img.width, sh: img.height, contorno: null };
  const k = img.width / mini.width;
  return {
    sx: Math.round(caixa.x * k), sy: Math.round(caixa.y * k), sw: Math.round(caixa.w * k), sh: Math.round(caixa.h * k),
    contorno: { esq: caixa.esq, dir: caixa.dir, k },
  };
}

// Deixa a nota pronta para ler: recorta, aumenta letras pequenas e tira a sombra.
export function prepararParaTexto(img) {
  const { sx, sy, sw, sh, contorno } = recortar(img);
  // Nota com ~1500 px de largura: letras grandes o bastante para o leitor, sem pesar demais.
  const escala = Math.min(3, Math.max(0.3, 1500 / sw));
  const c = document.createElement('canvas');
  c.width = Math.round(sw * escala);
  c.height = Math.min(Math.round(sh * escala), 6000);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const dados = ctx.getImageData(0, 0, c.width, c.height);
  const n = c.width * c.height;
  const limpo = tirarSombra(cinzaDe(dados.data, n), c.width, c.height, Math.round(c.width / 30));
  if (contorno) {
    // Tudo o que fica fora do papel (mesa, tecido, mão) vira branco: o leitor não tenta "ler" a textura.
    const folga = 3; // em pixels da versão pequena: não corta letras encostadas na borda
    for (let y = 0; y < c.height; y++) {
      const ym = Math.min(contorno.esq.length - 1, Math.round((sy + y / escala) / contorno.k));
      const e = contorno.esq[ym], d = contorno.dir[ym];
      const xa = e < 0 ? c.width : Math.max(0, Math.round(((e - folga) * contorno.k - sx) * escala));
      const xb = d < 0 ? -1 : Math.min(c.width - 1, Math.round(((d + folga) * contorno.k - sx) * escala));
      for (let x = 0; x < c.width; x++) if (x < xa || x > xb) limpo[y * c.width + x] = 255;
    }
  }
  for (let i = 0, j = 0; j < n; i += 4, j++) dados.data[i] = dados.data[i + 1] = dados.data[i + 2] = limpo[j];
  ctx.putImageData(dados, 0, 0);
  return c;
}

async function carregarJsQR() {
  jsQRPromessa ??= new Promise((ok, falha) => {
    const s = document.createElement('script');
    s.src = BASE + 'jsqr/jsQR.js';
    s.onload = () => (typeof window.jsQR === 'function' ? ok(window.jsQR) : falha(new Error('jsQR')));
    s.onerror = () => { jsQRPromessa = null; falha(new Error('jsQR')); };
    document.head.append(s);
  });
  return jsQRPromessa;
}

async function procurarQR(img) {
  try {
    if ('BarcodeDetector' in window) {
      const det = new window.BarcodeDetector({ formats: ['qr_code'] });
      for (const cod of await det.detect(img)) {
        const qr = lerQRNFCe(cod.rawValue);
        if (qr) return qr;
      }
    }
  } catch { /* segue para o jsQR */ }
  try {
    const jsQR = await carregarJsQR();
    for (const largura of [1200, 800]) {
      const c = desenhar(img, largura);
      const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
      const achado = jsQR(d.data, d.width, d.height, { inversionAttempts: 'dontInvert' });
      const qr = achado && lerQRNFCe(achado.data);
      if (qr) return qr;
    }
  } catch { /* sem QR legível: tudo bem, ainda tem o texto */ }
  return null;
}

async function obterWorker(aoProgredir) {
  workerPromessa ??= (async () => {
    const modulo = await import(BASE + 'tesseract/tesseract.esm.min.js');
    const { createWorker } = modulo.default ?? modulo;
    return createWorker('por', 1, {
      workerPath: BASE + 'tesseract/worker.min.js',
      corePath: BASE + 'tesseract-core/',
      langPath: BASE + 'lang/',
      workerBlobURL: false,
      logger: (m) => {
        if (m.status === 'recognizing text') aoProgredir?.(0.3 + m.progress * 0.7);
        else if (/loading|initializ/.test(m.status)) aoProgredir?.(0.05 + (m.progress || 0) * 0.25);
      },
    });
  })().catch((e) => { workerPromessa = null; throw e; });
  return workerPromessa;
}

function agendarLiberacao() {
  clearTimeout(timerLiberar);
  timerLiberar = setTimeout(async () => {
    const p = workerPromessa;
    workerPromessa = null;
    try { (await p)?.terminate(); } catch { /* já estava desligado */ }
  }, LIBERAR_APOS);
}

function comTempoMaximo(promessa) {
  let timer;
  const limite = new Promise((_, falha) => {
    timer = setTimeout(() => {
      // Desliga o leitor travado; o próximo uso começa do zero.
      const p = workerPromessa;
      workerPromessa = null;
      p?.then((w) => w.terminate()).catch(() => {});
      falha(new ErroLeitura('A leitura demorou demais. Tente uma foto mais nítida, só da nota.'));
    }, TEMPO_MAXIMO);
  });
  return Promise.race([promessa, limite]).finally(() => clearTimeout(timer));
}

// Lê a foto e devolve { texto, qr }. aoProgredir recebe de 0 a 1.
export async function lerFotoDaNota(arquivo, aoProgredir) {
  clearTimeout(timerLiberar);
  try {
    return await comTempoMaximo(lerFoto(arquivo, aoProgredir));
  } finally {
    agendarLiberacao();
  }
}

async function lerFoto(arquivo, aoProgredir) {
  const img = await carregarImagem(arquivo);
  aoProgredir?.(0.02);
  const [qr, texto] = await Promise.all([
    procurarQR(img),
    (async () => {
      let worker;
      try {
        worker = await obterWorker(aoProgredir);
      } catch (e) {
        console.warn('Falha ao iniciar o leitor:', e);
        throw new ErroLeitura('Não consegui carregar o leitor. Confira a internet e tente de novo (só a primeira vez precisa baixar).');
      }
      const { data } = await worker.recognize(prepararParaTexto(img));
      return data.text || '';
    })(),
  ]);
  img.close?.();
  aoProgredir?.(1);
  return { texto, qr };
}
