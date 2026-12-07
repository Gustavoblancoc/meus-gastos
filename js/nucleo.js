// Regras do app que não dependem da tela: dinheiro, datas, validação e exportação.
// Ficam separadas para poderem ser testadas automaticamente (veja a pasta test/).

export const FORMAS = [
  { id: 'credito', nome: 'Crédito', sigla: 'CR' },
  { id: 'debito', nome: 'Débito', sigla: 'DB' },
  { id: 'vr', nome: 'Vale Refeição', curto: 'VR', sigla: 'VR' },
  { id: 'va', nome: 'Vale Alimentação', curto: 'VA', sigla: 'VA' },
];
export const F = Object.fromEntries(FORMAS.map((f) => [f.id, f]));
export const CATS = ['Alimentação', 'Mercado', 'Transporte', 'Moradia', 'Contas', 'Saúde', 'Lazer', 'Compras', 'Educação', 'Outros'];

// Valores sempre em centavos inteiros: evita os erros de arredondamento de 0,1 + 0,2.
export const MAX_CENT = 99_999_999_999; // R$ 999.999.999,99

/* ---------- dinheiro ---------- */

export function brl(c) {
  c = Math.round(Number(c)) || 0;
  const neg = c < 0;
  c = Math.abs(c);
  const reais = Math.floor(c / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '-' : '') + 'R$ ' + reais + ',' + String(c % 100).padStart(2, '0');
}

// Entende "R$ 1.234,56", "12,5", "12.50" e devolve centavos (nunca negativo, nunca acima do teto).
export function parseBRL(t) {
  let s = String(t ?? '').slice(0, 40).replace(/[^\d,.-]/g, '');
  if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if ((s.match(/\./g) || []).length > 1 || /\.\d{3}$/.test(s)) s = s.replace(/\./g, '');
  const n = Math.round(parseFloat(s) * 100);
  return Number.isFinite(n) ? Math.min(MAX_CENT, Math.max(0, n)) : 0;
}

/* ---------- datas ---------- */

export const iso = (d) =>
  d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

export const dataOk = (s) =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && s >= '2000-01-01' && s <= '2100-12-31' &&
  !Number.isNaN(new Date(s + 'T12:00:00').getTime()) && iso(new Date(s + 'T12:00:00')) === s;

export const mesOk = (m) => typeof m === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) && m >= '2000-01' && m <= '2100-12';

export const mesShift = (m, n) => {
  const [y, mm] = m.split('-').map(Number);
  return iso(new Date(y, mm - 1 + n, 1)).slice(0, 7);
};

export const diasNoMes = (m) => {
  const [y, mm] = m.split('-').map(Number);
  return new Date(y, mm, 0).getDate();
};

// Mês em que o gasto conta: o da fatura (cartão de crédito) ou o da compra.
export const mesDe = (g) => g.fatura || g.data.slice(0, 7);

/* ---------- segurança ---------- */

// Escapa texto antes de colocar em HTML: impede que uma descrição vire código (XSS).
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Só aceita lançamentos bem formados. Tudo o que vem do armazenamento ou de um backup passa por aqui.
export function limpaGasto(v) {
  if (!v || typeof v !== 'object' || v.tipo !== 'gasto') return null;
  const id = v.id;
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
  const valor = Math.round(Number(v.valor));
  if (!Number.isFinite(valor) || valor <= 0 || valor > MAX_CENT || !Object.hasOwn(F, v.forma) || !dataOk(v.data)) return null;
  const g = {
    id,
    tipo: 'gasto',
    valor,
    forma: v.forma,
    data: v.data,
    desc: String(v.desc ?? '').slice(0, 80),
    cat: CATS.includes(v.cat) ? v.cat : 'Outros',
    criado: Number(v.criado) || 0,
  };
  if (g.forma === 'credito' && mesOk(v.fatura) && v.fatura >= g.data.slice(0, 7)) g.fatura = v.fatura;
  if (typeof v.nota === 'string' && /^\d{44}$/.test(v.nota)) g.nota = v.nota; // chave da NFC-e, para avisar nota repetida
  return g;
}

export const limpaLim = (v) => ({
  vr: Math.min(MAX_CENT, Math.max(0, Math.round(Number(v?.vr)) || 0)),
  va: Math.min(MAX_CENT, Math.max(0, Math.round(Number(v?.va)) || 0)),
});

export function limpaNotas(v) {
  const out = {};
  if (v && typeof v === 'object') {
    for (const [k, t] of Object.entries(v)) if (mesOk(k) && typeof t === 'string' && t) out[k] = t.slice(0, 200);
  }
  return out;
}

// Lê e valida um arquivo inteiro de dados (o salvo no navegador ou um backup importado).
export const LIMITE_GASTOS = 20_000;
export function limpaDados(o) {
  o = o && typeof o === 'object' ? o : {};
  const vistos = new Set();
  const gastos = (Array.isArray(o.gastos) ? o.gastos : [])
    .slice(0, LIMITE_GASTOS)
    .map(limpaGasto)
    .filter((g) => g && !vistos.has(g.id) && vistos.add(g.id));
  return { gastos, limites: limpaLim(o.limites), notas: limpaNotas(o.notas) };
}

/* ---------- planilha ---------- */

// Célula de CSV segura: bloqueia fórmulas (ataque de "CSV injection" ao abrir no Excel) e trata aspas e ";".
export function celulaCSV(v) {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

// ";" e BOM para abrir certinho no Excel em português.
export function gerarCSV(gastos) {
  const linhas = [['Data', 'Descrição', 'Categoria', 'Forma de pagamento', 'Fatura', 'Valor (R$)']];
  [...gastos]
    .sort((a, b) => a.data.localeCompare(b.data))
    .forEach((g) => {
      const [y, m, d] = g.data.split('-');
      linhas.push([
        `${d}/${m}/${y}`,
        g.desc,
        g.cat,
        F[g.forma].nome,
        g.fatura ? g.fatura.split('-').reverse().join('/') : '',
        brl(g.valor).replace('R$ ', ''),
      ]);
    });
  return '﻿' + linhas.map((l) => l.map(celulaCSV).join(';')).join('\r\n');
}
