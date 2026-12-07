// Leitura da foto da nota: QR Code + texto (OCR). Tudo acontece no próprio aparelho.
// As bibliotecas (≈ 5 MB) só são baixadas na primeira vez que alguém usa a câmera.
import { lerQRNFCe } from './nota.js';

const BASE = new URL('../vendor/', import.meta.url).href;
const MAX_FOTO = 25 * 1024 * 1024; // 25 MB
let workerPromessa = null;
let jsQRPromessa = null;

export class ErroLeitura extends Error {
  name = 'ErroLeitura';
}

async function carregarImagem(arquivo) {
  if (!arquivo || !/^image\//.test(arquivo.type)) throw new ErroLeitura('Escolha uma foto da nota.');
  if (arquivo.size > MAX_FOTO) throw new ErroLeitura('Essa foto é grande demais. Tente outra.');
  try {
    return await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  } catch {
    // Alguns navegadores não abrem HEIC ou formatos raros pelo createImageBitmap.
    const url = URL.createObjectURL(arquivo);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } catch {
      throw new ErroLeitura('Não consegui abrir essa foto. Tente tirar outra.');
    } finally {
      URL.revokeObjectURL(url);
    }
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

// Cinza + contraste automático: o papel térmico das notas costuma sair apagado na foto.
function prepararParaTexto(img) {
  const c = desenhar(img, 2000);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const dados = ctx.getImageData(0, 0, c.width, c.height);
  const px = dados.data;
  const hist = new Uint32Array(256);
  for (let i = 0; i < px.length; i += 4) {
    const y = (px[i] * 299 + px[i + 1] * 587 + px[i + 2] * 114) / 1000;
    px[i] = y;
    hist[y | 0]++;
  }
  const total = px.length / 4;
  let acum = 0, min = 0, max = 255;
  for (let v = 0; v < 256; v++) { acum += hist[v]; if (acum > total * 0.02) { min = v; break; } }
  acum = 0;
  for (let v = 255; v >= 0; v--) { acum += hist[v]; if (acum > total * 0.02) { max = v; break; } }
  const faixa = Math.max(1, max - min);
  for (let i = 0; i < px.length; i += 4) {
    const v = Math.max(0, Math.min(255, ((px[i] - min) * 255) / faixa));
    px[i] = px[i + 1] = px[i + 2] = v;
  }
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

// Lê a foto e devolve { texto, qr }. aoProgredir recebe de 0 a 1.
export async function lerFotoDaNota(arquivo, aoProgredir) {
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
