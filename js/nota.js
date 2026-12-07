// Interpreta o texto de uma nota fiscal (NFC-e / cupom) e o QR Code da NFC-e.
// Só funções puras: recebem texto, devolvem dados. Assim dá para testar tudo sem câmera.

const MAX_CENT = 99_999_999_999;

// Deixa o texto fácil de comparar: maiúsculas e sem acentos.
export const normalizar = (s) =>
  String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();

// Leitura de câmera confunde letras e números. Corrige só dentro de trechos que parecem valores.
function corrigirNumeros(linha) {
  return linha.replace(/[\dOoIlSB][\dOoIlSB.,\s]*[.,]\s?[\dOoIlSB]{2}\b/g, (m) =>
    m.replace(/[Oo]/g, '0').replace(/[Il]/g, '1').replace(/S/g, '5').replace(/B/g, '8'));
}

// "1.234,56" / "1 234,56" / "87.50" / "87,5O" -> centavos
const RE_VALOR = /(\d{1,3}(?:[.\s]\d{3})+|\d+)\s?[,.]\s?(\d{2})(?!\d)/g;
function valoresDaLinha(linha) {
  const out = [];
  for (const m of corrigirNumeros(linha).matchAll(RE_VALOR)) {
    const c = Number(m[1].replace(/[.\s]/g, '')) * 100 + Number(m[2]);
    if (Number.isFinite(c) && c > 0 && c <= MAX_CENT) out.push(c);
  }
  return out;
}

const linhasDe = (texto) => String(texto ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

/* ---------- total ---------- */

// Palavras que indicam o valor final, da mais confiável para a menos.
const CHAVES_TOTAL = [
  /VALOR\s*A\s*PAGAR/,
  /VALOR\s*PAGO/,
  /VALOR\s*TOTAL/,
  /TOTAL\s*(?:R\s*\$|A\s*PAGAR|GERAL|DA\s*NOTA|DO\s*CUPOM)/,
  /\bTOTAL\b/,
];
// Linhas com "total" que NÃO são o valor da compra.
const NAO_E_TOTAL = /ITENS|ITEM|TRIBUTO|IMPOSTO|LEI\s*12|IBPT|DESCONTO|ACRESCIMO|TROCO|SUBTOTAL|QTD|QUANT|APROX/;

export function extrairTotal(texto) {
  const linhas = linhasDe(texto);
  const norm = linhas.map(normalizar);
  for (const chave of CHAVES_TOTAL) {
    for (let i = 0; i < norm.length; i++) {
      if (!chave.test(norm[i]) || NAO_E_TOTAL.test(norm[i])) continue;
      // O valor pode estar na mesma linha ou, em notas estreitas, na linha de baixo.
      const mesma = valoresDaLinha(linhas[i]);
      if (mesma.length) return mesma[mesma.length - 1];
      const proxima = i + 1 < linhas.length ? valoresDaLinha(linhas[i + 1]) : [];
      if (proxima.length && !/[A-Z]{4,}/.test(norm[i + 1].replace(/R\s*\$/, ''))) return proxima[proxima.length - 1];
    }
  }
  return null;
}

/* ---------- forma de pagamento ---------- */

const BANDEIRA_VALE = /ALELO|TICKET|SODEXO|PLUXEE|VR\s*BENEF|\bVR\b|\bVA\b|VALE|BEN\s*VISA|GOODCARD|UP\s*BRASIL|CAJU|FLASH|SWILE|IFOOD\s*BENEF/;

export function extrairPagamento(texto) {
  const norm = linhasDe(texto).map(normalizar);
  let achou = null;
  for (const l of norm) {
    if (/REFEICAO/.test(l) && (BANDEIRA_VALE.test(l) || /CARTAO|PAGAMENTO/.test(l))) return 'vr';
    if (/ALIMENTACAO/.test(l) && (BANDEIRA_VALE.test(l) || /CARTAO|PAGAMENTO/.test(l))) return 'va';
    if (!achou && /CRED/.test(l) && !/CREDENC|CREDITO\s*(DE\s*)?(ICMS|PIS|COFINS)/.test(l)) achou = 'credito';
    if (!achou && /\bDEB/.test(l)) achou = 'debito';
  }
  return achou;
}

/* ---------- data e hora ---------- */

export function extrairDataHora(texto) {
  const t = String(texto ?? '');
  for (const m of t.matchAll(/(\d{2})\s?[/.-]\s?(\d{2})\s?[/.-]\s?(\d{4}|\d{2})(?:[\sT-]+(\d{2}):(\d{2}))?/g)) {
    const [, d, mo, a, h, mi] = m;
    const ano = a.length === 2 ? 2000 + Number(a) : Number(a);
    const data = `${ano}-${mo}-${d}`;
    const dt = new Date(`${data}T12:00:00`);
    if (ano < 2000 || ano > 2100 || Number.isNaN(dt.getTime()) || dt.getDate() !== Number(d) || dt.getMonth() + 1 !== Number(mo)) continue;
    const hora = h != null && Number(h) < 24 && Number(mi) < 60 ? Number(h) : null;
    return { data, hora, horario: hora == null ? null : `${h}:${mi}` };
  }
  return null;
}

/* ---------- estabelecimento ---------- */

const NAO_E_LOJA = /CNPJ|CPF|DANFE|DOCUMENTO|AUXILIAR|NOTA\s*FISCAL|NFC|CUPOM|ENDERECO|\bRUA\b|\bAV\b|AVENIDA|\bTEL|FONE|\bIE\b|INSC|EXTRATO|SAT\b|CONSUMIDOR|ELETRONICA|^\W*$/;

const capitalizar = (s) =>
  s.toLowerCase().replace(/(^|\s|[-/])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())
    .replace(/\b(De|Da|Do|Das|Dos|E)\b/g, (p) => p.toLowerCase());

export function extrairLoja(texto) {
  const linhas = linhasDe(texto).slice(0, 8);
  for (const l of linhas) {
    const n = normalizar(l);
    if (NAO_E_LOJA.test(n)) continue;
    const letras = (n.match(/[A-Z]/g) || []).length;
    if (letras < 3 || letras / n.replace(/\s/g, '').length < 0.6) continue;
    const limpo = l
      .replace(/\b(LTDA|EIRELI|ME|EPP|S\.?\s?A\.?|S\/A|MEI)\b\.?/gi, '')
      .replace(/[^\p{L}\d&'\-\s.]/gu, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim()
      .replace(/[.\-\s]+$/, '');
    if (limpo.length >= 3) return capitalizar(limpo).slice(0, 40);
  }
  return null;
}

/* ---------- categoria e descrição ---------- */

const REGRAS_CATEGORIA = [
  ['Alimentação', /RESTAURANTE|LANCHONETE|PIZZ|HAMBURG|BURGER|CHURRASC|PADARIA|PANIFIC|CAFE|CAFETERIA|BAR\b|BOTEQUIM|SUSHI|TEMAKI|FOOD|LANCHE|DOCERIA|SORVET|ACAI|PASTEL|MCDONALD|BURGUER|SUBWAY|OUTBACK|SPOLETO|HABIB|GRILL|BISTRO|COZINHA|EMPORIO|BOTECO/],
  ['Mercado', /SUPERMERC|MERCADO|ATACAD|ASSAI|CARREFOUR|EXTRA\b|PAO DE ACUCAR|DIA\s*BRASIL|HORTIFRUTI|SACOLAO|VAREJAO|ATACADISTA|MINIMERCADO|MAKRO|TENDA/],
  ['Transporte', /POSTO|COMBUST|GASOLINA|ETANOL|DIESEL|AUTO\s*POSTO|SHELL|IPIRANGA|PETROBRAS|ESTACIONAMENTO|PEDAGIO|UBER|99\s*TAXI/],
  ['Saúde', /FARMAC|DROGA|DROGARIA|RAIA|PACHECO|PANVEL|PAGUE\s*MENOS|CLINICA|LABORAT|HOSPITAL|ODONTO|OTICA/],
  ['Lazer', /CINEMA|CINEMARK|KINOPLEX|TEATRO|INGRESSO|PARQUE|SHOW|BOLICHE|KARAOKE/],
  ['Educação', /LIVRARIA|PAPELARIA|ESCOLA|CURSO|FACULDADE|SARAIVA|KALUNGA/],
  ['Compras', /MAGAZINE|LOJAS|RENNER|RIACHUELO|C&A|CENTAURO|DECATHLON|AMERICANAS|CASAS\s*BAHIA|ELETRO|CALCADOS|MODA|VESTUARIO|PRESENTES|SHOPPING/],
  ['Moradia', /MATERIAL\s*DE\s*CONSTRU|CONSTRU|LEROY|TELHANORTE|C&C|HOME\s*CENTER|FERRAGEM|ELETRICA|HIDRAULICA|MOVEIS/],
];

export function sugerirCategoria(loja, texto) {
  const alvo = normalizar(`${loja ?? ''}\n${String(texto ?? '').slice(0, 600)}`);
  for (const [cat, re] of REGRAS_CATEGORIA) if (re.test(alvo)) return cat;
  return null;
}

// Refeição pelo horário: o "jantar" da sua ideia.
export function refeicaoPelaHora(hora) {
  if (hora == null) return 'Refeição';
  if (hora < 10) return 'Café da manhã';
  if (hora < 15) return 'Almoço';
  if (hora < 18) return 'Lanche';
  return 'Jantar';
}

export function sugerirDescricao({ categoria, hora, loja }) {
  const nome = loja || '';
  let base = null;
  if (categoria === 'Alimentação') base = refeicaoPelaHora(hora);
  else if (categoria === 'Mercado') base = 'Mercado';
  else if (categoria === 'Transporte' && /POSTO|COMBUST/.test(normalizar(nome))) base = 'Combustível';
  else if (categoria === 'Saúde' && /FARMA|DROGA/.test(normalizar(nome))) base = 'Farmácia';
  let desc;
  if (!base) desc = nome;
  else if (!nome) desc = base;
  else if (normalizar(nome).includes(normalizar(base))) desc = nome; // "Supermercado Dia" já diz que é mercado
  else desc = `${base} · ${nome}`;
  return desc.slice(0, 80);
}

/* ---------- QR Code da NFC-e ---------- */

// Confere o dígito verificador da chave de acesso de 44 números (módulo 11).
export function chaveValida(chave) {
  if (!/^\d{44}$/.test(chave)) return false;
  let soma = 0;
  let peso = 2;
  for (let i = 42; i >= 0; i--) {
    soma += Number(chave[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  const dv = resto < 2 ? 0 : 11 - resto;
  return dv === Number(chave[43]);
}

// Lê o endereço do QR Code. Online, ele traz só a chave. Em contingência (offline), traz também o valor e o dia.
export function lerQRNFCe(conteudo) {
  const s = String(conteudo ?? '').trim();
  if (!/^https?:\/\//i.test(s) || s.length > 1000) return null;
  let url;
  try { url = new URL(s); } catch { return null; }
  let chave = null;
  let valor = null;
  let dia = null;

  const p = url.searchParams.get('p');
  if (p) {
    const partes = p.split('|');
    chave = partes[0];
    if (partes.length >= 5 && /^\d{1,2}$/.test(partes[3]) && /^\d+(\.\d{1,2})?$/.test(partes[4])) {
      dia = Number(partes[3]);
      valor = Math.round(Number(partes[4]) * 100);
    }
  } else {
    chave = url.searchParams.get('chNFe');
    const v = url.searchParams.get('vNF');
    if (v && /^\d+(\.\d{1,2})?$/.test(v)) valor = Math.round(Number(v) * 100);
  }
  if (!chave || !chaveValida(chave) || chave.slice(20, 22) !== '65') return null;
  return {
    chave,
    valor: valor > 0 && valor <= MAX_CENT ? valor : null,
    dia: dia >= 1 && dia <= 31 ? dia : null,
    anoMes: `20${chave.slice(2, 4)}-${chave.slice(4, 6)}`,
    cnpj: chave.slice(6, 20),
  };
}

/* ---------- tudo junto ---------- */

export function interpretarNota(texto, qr = null) {
  const dh = extrairDataHora(texto);
  const loja = extrairLoja(texto);
  const categoria = sugerirCategoria(loja, texto);
  let total = extrairTotal(texto);
  let data = dh?.data ?? null;

  // Quando o QR traz o valor (nota em contingência), ele vale mais que a leitura da foto.
  if (qr?.valor) total = qr.valor;
  if (!data && qr?.dia && /^\d{4}-(0[1-9]|1[0-2])$/.test(qr.anoMes)) data = `${qr.anoMes}-${String(qr.dia).padStart(2, '0')}`;

  return {
    total,
    forma: extrairPagamento(texto),
    data,
    horario: dh?.horario ?? null,
    loja,
    categoria,
    descricao: sugerirDescricao({ categoria, hora: dh?.hora ?? null, loja }),
    chave: qr?.chave ?? null,
  };
}
