// Tela do Meus Gastos: formulário, resumo do mês, cartões, categorias e lista de lançamentos.
import {
  FORMAS, F, CATS, MAX_CENT, brl, parseBRL, iso, dataOk, mesOk, mesShift, diasNoMes, mesDe,
  esc, limpaDados, gerarCSV,
} from './nucleo.js?v=1418482406';
import { carregar, salvar } from './armazenamento.js?v=1418482406';
import { interpretarNota } from './nota.js?v=1418482406';

const $ = (id) => document.getElementById(id);

// Proteção contra "clickjacking": se outro site tentar exibir o app escondido dentro dele, o app se recusa a funcionar.
if (window.top !== window.self) {
  document.body.textContent = 'Por segurança, o Meus Gastos só funciona aberto diretamente no navegador.';
  throw new Error('Meus Gastos não pode ser exibido dentro de outro site.');
}

/* ---------- datas da tela ---------- */
const hoje = () => iso(new Date());
const diaRel = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const mesNome = (m, ano = true) => {
  const [y, mm] = m.split('-').map(Number);
  const n = new Date(y, mm - 1, 1).toLocaleDateString('pt-BR', { month: 'long' });
  return ano ? cap(n) + ' de ' + y : n;
};
const novoId = () => 'g' + (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));

/* ---------- campos de dinheiro com máscara ---------- */
const setC = (el, c) => { el.dataset.c = String(c || 0); el.value = brl(c || 0); };
const getC = (el) => Math.min(MAX_CENT, Math.max(0, +el.dataset.c || 0));
function mask(el) {
  el.dataset.c = '0';
  el.addEventListener('input', () => {
    const dig = el.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 11);
    setC(el, Math.min(MAX_CENT, +(dig || 0)));
    el.dataset.dirty = '1';
  });
  el.addEventListener('paste', (e) => {
    const t = e.clipboardData?.getData('text');
    if (t == null) return;
    e.preventDefault();
    setC(el, parseBRL(t));
    el.dataset.dirty = '1';
  });
  el.addEventListener('focus', () => setTimeout(() => { try { el.setSelectionRange(el.value.length, el.value.length); } catch { /* campo sem seleção */ } }, 0));
}

/* ---------- estado ---------- */
let { gastos, limites, notas } = carregar();
let mes = hoje().slice(0, 7);
let busca = '';
let editId = null;

function persistir() {
  const ok = salvar({ gastos, limites, notas });
  if (!ok) toast('Não consegui salvar neste navegador. Verifique se há espaço ou se o modo privado está bloqueando.', { erro: true });
  return ok;
}

/* ---------- formulário ---------- */
$('formas').innerHTML = FORMAS.map((f, i) =>
  `<label class="chip c-${f.id}"><input type="radio" name="forma" value="${f.id}"${i === 0 ? ' checked' : ''}><span class="dot"></span>${f.nome}</label>`).join('');
$('cat').innerHTML = CATS.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
const formaSel = () => document.querySelector('input[name="forma"]:checked')?.value || 'credito';
const setForma = (id) => { const r = document.querySelector(`input[name="forma"][value="${F[id] ? id : 'credito'}"]`); if (r) r.checked = true; };
const syncFatura = () => { const cr = formaSel() === 'credito'; $('faturabox').hidden = !cr; if (!cr) $('fatura').value = ''; };
$('formas').addEventListener('change', syncFatura);
$('quick').addEventListener('click', (e) => { const b = e.target.closest('[data-dia]'); if (b) $('data').value = diaRel(+b.dataset.dia); });

function preencher(g) {
  setC($('valor'), g.valor); $('desc').value = g.desc || ''; setForma(g.forma); $('cat').value = g.cat; $('data').value = g.data;
  $('fatura').value = g.fatura || ''; syncFatura();
}
function limpar() {
  fecharLeitura();
  editId = null; setC($('valor'), 0); $('desc').value = ''; setForma('credito'); $('cat').value = CATS[0]; $('fatura').value = ''; syncFatura();
  $('data').value = mes === hoje().slice(0, 7) ? hoje() : mes + '-01';
  $('formtitle').textContent = 'Novo gasto'; $('salvar').textContent = 'Adicionar gasto'; $('cancelar').hidden = true; $('msg').textContent = '';
  render();
}
$('cancelar').addEventListener('click', limpar);

$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  const valor = getC($('valor')), data = $('data').value;
  if (!valor) { $('msg').textContent = 'Digite um valor maior que R$ 0,00.'; $('valor').focus(); return; }
  if (!dataOk(data)) { $('msg').textContent = 'Escolha uma data válida.'; $('data').focus(); return; }
  const fat = $('fatura').value.trim();
  if (formaSel() === 'credito' && fat && !mesOk(fat)) { $('msg').textContent = 'Mês da fatura inválido. Use o formato AAAA-MM.'; $('fatura').focus(); return; }
  if (formaSel() === 'credito' && fat && fat < data.slice(0, 7)) { $('msg').textContent = 'A fatura não pode ser de um mês antes da compra.'; $('fatura').focus(); return; }

  const repetida = notaPendente && gastos.find((x) => x.nota === notaPendente && x.id !== editId);
  if (repetida && !confirmouRepetida) {
    confirmouRepetida = true;
    $('msg').textContent = `Essa nota já foi lançada em ${repetida.data.split('-').reverse().join('/')} (${brl(repetida.valor)}). Toque de novo em “${$('salvar').textContent}” para lançar mesmo assim.`;
    return;
  }

  const anterior = editId ? gastos.find((x) => x.id === editId) : null;
  const g = {
    id: editId || novoId(), tipo: 'gasto', valor, desc: $('desc').value.trim().slice(0, 80), forma: formaSel(),
    cat: CATS.includes($('cat').value) ? $('cat').value : 'Outros', data, criado: anterior?.criado || Date.now(),
  };
  if (g.forma === 'credito' && fat) g.fatura = fat;
  const nota = notaPendente || anterior?.nota;
  if (nota) g.nota = nota;

  const antes = gastos;
  const era = editId;
  gastos = gastos.filter((x) => x.id !== g.id).concat(g);
  if (!persistir()) { gastos = antes; return; }
  mes = mesDe(g);
  limpar();
  toast(era ? 'Gasto atualizado.' : `${brl(g.valor)} em ${F[g.forma].nome} adicionado.`);
});

$('formlim').addEventListener('submit', (e) => {
  e.preventDefault();
  const antes = limites;
  limites = { vr: getC($('limvr')), va: getC($('limva')) };
  $('limvr').dataset.dirty = $('limva').dataset.dirty = '';
  if (!persistir()) { limites = antes; return; }
  render();
  toast('Saldos de VR e VA salvos.');
});

$('formnota').addEventListener('submit', (e) => {
  e.preventDefault();
  const txt = $('nota').value.trim().slice(0, 200);
  const antes = notas;
  notas = { ...notas };
  if (txt) notas[mes] = txt; else delete notas[mes];
  $('nota').dataset.dirty = '';
  if (!persistir()) { notas = antes; return; }
  render();
  toast(txt ? 'Observação salva.' : 'Observação removida.');
});
$('nota').addEventListener('input', () => { $('nota').dataset.dirty = '1'; });
function syncNota() { const el = $('nota'); if (document.activeElement !== el && !el.dataset.dirty) el.value = notas[mes] || ''; }
function syncLimInputs() {
  for (const k of ['vr', 'va']) { const el = $('lim' + k); if (document.activeElement !== el && !el.dataset.dirty) setC(el, limites[k]); }
}

/* ---------- navegação entre meses ---------- */
function irMes(m) { mes = m; $('nota').dataset.dirty = ''; if (!editId) $('data').value = mes === hoje().slice(0, 7) ? hoje() : mes + '-01'; render(); }
$('prev').addEventListener('click', () => irMes(mesShift(mes, -1)));
$('next').addEventListener('click', () => irMes(mesShift(mes, 1)));
$('hoje').addEventListener('click', () => irMes(hoje().slice(0, 7)));
$('busca').addEventListener('input', (e) => { busca = e.target.value.trim().toLocaleLowerCase('pt-BR'); renderLista(); });

/* ---------- desenho ---------- */
const ICON_ED = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4z"/></svg>';
const ICON_DEL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>';
const doMes = (m) => gastos.filter((g) => mesDe(g) === m);
const soma = (a) => a.reduce((s, g) => s + g.valor, 0);

// A política de segurança da página não deixa usar style="" no HTML; a largura das barras é aplicada depois.
function aplicarBarras(raiz) {
  raiz.querySelectorAll('.bar i[data-w]').forEach((i) => { i.style.width = i.dataset.w + '%'; });
}

function render() {
  const atual = hoje().slice(0, 7);
  $('mlabel').textContent = mesNome(mes);
  $('hoje').hidden = mes === atual;
  const lista = doMes(mes), tot = soma(lista);
  $('total').textContent = brl(tot);
  $('qtd').textContent = lista.length;
  // Média por dia: mês atual conta até hoje; mês passado, o mês inteiro; mês futuro não tem média.
  const dias = mes === atual ? new Date().getDate() : mes < atual ? diasNoMes(mes) : 0;
  $('media').textContent = dias ? brl(Math.round(tot / dias)) : '—';
  const ant = mesShift(mes, -1), totAnt = soma(doMes(ant));
  if (totAnt && tot) {
    const d = tot - totAnt;
    $('cmp').innerHTML = d === 0 ? `Igual a ${esc(mesNome(ant, false))}` : `<b>${brl(Math.abs(d))}</b> ${d > 0 ? 'a mais' : 'a menos'} que ${esc(mesNome(ant, false))}`;
  } else {
    $('cmp').textContent = tot ? `Sem gastos em ${mesNome(ant, false)} para comparar` : 'Nenhum lançamento neste mês';
  }
  const nt = notas[mes] || '';
  $('obs').hidden = !nt; $('obstxt').textContent = nt;
  $('notalabel').textContent = 'Aparece no resumo de ' + mesNome(mes) + '.';
  syncNota(); syncLimInputs();

  // cartões por forma de pagamento
  const por = {}; FORMAS.forEach((f) => { por[f.id] = 0; }); lista.forEach((g) => { por[g.forma] += g.valor; });
  $('methods').innerHTML = FORMAS.map((f) => {
    const v = por[f.id], lim = limites[f.id];
    let extra, pct, over = false;
    if (lim) { const r = lim - v; pct = Math.min(100, (v / lim) * 100); over = r < 0; extra = over ? `Passou <b>${brl(-r)}</b><br>do saldo de ${brl(lim)}` : `Sobra <b>${brl(r)}</b><br>de ${brl(lim)}`; }
    else { pct = tot ? (v / tot) * 100 : 0; extra = tot ? `${Math.round(pct)}% do mês` : 'Sem gastos'; }
    return `<div class="m c-${f.id}" role="group" aria-label="${f.nome}: ${brl(v)}"><span class="k"><span class="ico" aria-hidden="true">${f.sigla}</span>${f.curto || f.nome}</span><span class="v num">${brl(v)}</span><span class="bar"><i data-w="${pct.toFixed(1)}"></i></span><span class="s num${over ? ' over' : ''}">${extra}</span></div>`;
  }).join('');
  aplicarBarras($('methods'));

  // categorias
  const totBase = tot;
  const porCat = {}; lista.forEach((g) => { porCat[g.cat] = (porCat[g.cat] || 0) + g.valor; });
  const ord = Object.entries(porCat).sort((a, b) => b[1] - a[1]);
  $('cats').innerHTML = ord.length
    ? ord.map(([c, v]) => `<div class="cat"><span class="n">${esc(c)}<span class="p num">${Math.round((v / totBase) * 100)}%</span></span><span class="num">${brl(v)}</span><span class="bar"><i data-w="${((v / ord[0][1]) * 100).toFixed(1)}"></i></span></div>`).join('')
    : '<p class="note">As categorias aparecem aqui quando você lançar gastos neste mês.</p>';
  aplicarBarras($('cats'));

  renderLista();
}

function renderLista() {
  const lista = doMes(mes)
    .filter((g) => !busca || (g.desc + ' ' + g.cat).toLocaleLowerCase('pt-BR').includes(busca))
    .sort((a, b) => b.data.localeCompare(a.data) || b.criado - a.criado);
  if (!lista.length) {
    const titulo = busca ? 'Nada encontrado' : 'Nenhum gasto em ' + mesNome(mes);
    $('lista').innerHTML = `<div class="empty"><b>${esc(titulo)}</b>${busca ? 'Tente outra palavra.' : 'Digite o valor, escolha a forma de pagamento e toque em “Adicionar gasto”.'}</div>`;
    return;
  }
  const dias = new Map();
  lista.forEach((g) => { if (!dias.has(g.data)) dias.set(g.data, []); dias.get(g.data).push(g); });
  $('lista').innerHTML = [...dias].map(([d, arr]) => {
    const [y, m, dd] = d.split('-').map(Number);
    const rot = d === hoje() ? 'Hoje' : d === diaRel(-1) ? 'Ontem'
      : new Date(y, m - 1, dd).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', ...(y !== +mes.slice(0, 4) ? { year: 'numeric' } : {}) });
    return `<div class="day"><div class="dayhead"><span>${esc(rot)}</span><span class="num">${brl(soma(arr))}</span></div>` + arr.map((g) => {
      const f = F[g.forma];
      const tag = g.fatura && g.fatura !== g.data.slice(0, 7) ? `<span class="tag">fatura de ${esc(mesNome(g.fatura, false))}</span>` : '';
      const nome = esc(g.desc || g.cat);
      return `<div class="item${editId === g.id ? ' editing' : ''}"><span class="dot c-${f.id}" aria-hidden="true">${f.sigla}</span><span><span class="t">${nome}</span><span class="c">${f.nome} · ${esc(g.cat)}${tag}</span></span><span class="val num">${brl(g.valor)}</span><span class="ibtns"><button type="button" class="icon" data-ed="${g.id}" aria-label="Editar ${nome}">${ICON_ED}</button><button type="button" class="icon" data-del="${g.id}" aria-label="Apagar ${nome}">${ICON_DEL}</button></span></div>`;
    }).join('') + '</div>';
  }).join('');
}

$('lista').addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.ed) {
    const g = gastos.find((x) => x.id === t.dataset.ed); if (!g) return;
    editId = g.id; preencher(g);
    $('formtitle').textContent = 'Editar gasto'; $('salvar').textContent = 'Salvar alterações'; $('cancelar').hidden = false; $('msg').textContent = '';
    renderLista();
    $('formpanel').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    setTimeout(() => $('valor').focus({ preventScroll: true }), 300);
  } else if (t.dataset.del) {
    const g = gastos.find((x) => x.id === t.dataset.del); if (!g) return;
    const antes = gastos;
    gastos = gastos.filter((x) => x.id !== g.id);
    if (!persistir()) { gastos = antes; return; }
    if (editId === g.id) limpar(); else render();
    toast('Gasto apagado.', {
      acao: 'Desfazer',
      fn: () => {
        const antesDesfazer = gastos;
        gastos = gastos.filter((x) => x.id !== g.id).concat(g);
        if (!persistir()) { gastos = antesDesfazer; return; }
        render();
        toast('Gasto restaurado.');
      },
    });
  }
});

/* ---------- avisos ---------- */
let toastTimer;
function toast(txt, { erro = false, acao = null, fn = null } = {}) {
  clearTimeout(toastTimer);
  const el = $('toast'), b = $('toastbtn');
  $('toasttxt').textContent = txt; el.classList.toggle('err', erro);
  b.hidden = !acao; b.textContent = acao || ''; b.onclick = acao ? () => { el.hidden = true; fn(); } : null;
  el.hidden = false;
  toastTimer = setTimeout(() => { el.hidden = true; }, acao ? 6000 : 3500);
}

/* ---------- arquivos: CSV e backup ---------- */
function baixar(nome, conteudo, tipo) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nome });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$('exportar').addEventListener('click', () => {
  const lista = doMes(mes);
  if (!lista.length) { toast('Não há gastos neste mês para exportar.'); return; }
  baixar(`gastos-${mes}.csv`, gerarCSV(lista), 'text/csv;charset=utf-8');
  toast('Planilha exportada.');
});

function baixarBackup() {
  const dados = { app: 'meus-gastos', versao: 1, exportadoEm: new Date().toISOString(), gastos, limites, notas };
  baixar(`meus-gastos-backup-${hoje()}.json`, JSON.stringify(dados, null, 2), 'application/json');
  try { localStorage.setItem(CHAVE_ULTIMO_BACKUP, String(Date.now())); } catch { /* ignora */ }
  $('lembrete').hidden = true;
  toast('Backup baixado. Guarde o arquivo num lugar seguro (Arquivos, Drive ou e-mail).');
}
$('backup').addEventListener('click', baixarBackup);

const MAX_BACKUP = 5 * 1024 * 1024; // 5 MB
$('restaurar').addEventListener('change', async (e) => {
  const arq = e.target.files?.[0];
  e.target.value = '';
  if (!arq) return;
  if (arq.size > MAX_BACKUP) { toast('Arquivo grande demais para ser um backup do Meus Gastos.', { erro: true }); return; }
  let bruto;
  try { bruto = JSON.parse(await arq.text()); } catch { toast('Esse arquivo não é um backup válido.', { erro: true }); return; }
  if (bruto?.app !== 'meus-gastos') { toast('Esse arquivo não é um backup do Meus Gastos.', { erro: true }); return; }
  const novo = limpaDados(bruto);
  const descartados = (Array.isArray(bruto.gastos) ? bruto.gastos.length : 0) - novo.gastos.length;
  const aplicar = () => {
    const antes = { gastos, limites, notas };
    ({ gastos, limites, notas } = novo);
    if (!persistir()) { ({ gastos, limites, notas } = antes); return; }
    render();
    toast(`${novo.gastos.length} gastos restaurados.` + (descartados > 0 ? ` ${descartados} itens inválidos foram ignorados.` : ''));
  };
  // Restaurar substitui tudo: se já há gastos, pede confirmação com um botão no aviso.
  if (gastos.length) toast(`Substituir os ${gastos.length} gastos atuais pelos ${novo.gastos.length} do backup?`, { acao: 'Substituir', fn: aplicar });
  else aplicar();
});

/* ---------- outras abas ---------- */
window.addEventListener('storage', (e) => {
  if (e.key && !e.key.startsWith('meus-gastos')) return;
  ({ gastos, limites, notas } = carregar());
  render();
});

/* ---------- leitor de nota fiscal ---------- */
let notaPendente = null;      // chave da NFC-e lida no QR, guardada junto com o gasto
let confirmouRepetida = false;
let fotoURL = null;
let leituraAtual = 0;         // ignora leituras antigas se a pessoa escolher outra foto no meio
const CAMPOS_LIDOS = ['valor', 'desc', 'cat', 'data'];

function fecharLeitura() {
  leituraAtual++;
  notaPendente = null;
  confirmouRepetida = false;
  $('leitura').hidden = true;
  if (fotoURL) { URL.revokeObjectURL(fotoURL); fotoURL = null; }
  CAMPOS_LIDOS.forEach((id) => $(id).classList.remove('lido'));
}
$('leitura-fechar').addEventListener('click', () => {
  leituraAtual++;
  $('leitura').hidden = true;
  if (fotoURL) { URL.revokeObjectURL(fotoURL); fotoURL = null; }
});
// Assim que a pessoa mexe num campo preenchido pela leitura, o destaque some.
CAMPOS_LIDOS.forEach((id) => ['input', 'change'].forEach((ev) => $(id).addEventListener(ev, () => $(id).classList.remove('lido'))));

function item(lista, classe, texto) {
  const li = document.createElement('li');
  li.className = classe;
  li.textContent = texto; // texto vindo da foto: sempre como texto, nunca como HTML
  lista.append(li);
}

function mostrarProgresso(p, primeiraVez) {
  const pct = Math.round(Math.max(0, Math.min(1, p)) * 100);
  $('leitura-barra').style.width = pct + '%';
  $('leitura-titulo').textContent = `Lendo a nota… ${pct}%` + (primeiraVez && pct < 30 ? ' (na primeira vez o leitor é baixado, uns 5 MB)' : '');
}

let jaUsouLeitor = false;
$('foto').addEventListener('change', async (e) => {
  const arquivo = e.target.files?.[0];
  e.target.value = '';
  if (!arquivo) return;
  const minha = ++leituraAtual;
  notaPendente = null;
  confirmouRepetida = false;
  if (fotoURL) URL.revokeObjectURL(fotoURL);
  fotoURL = URL.createObjectURL(arquivo);
  $('leitura-img').src = fotoURL;
  $('leitura-itens').replaceChildren();
  $('leitura-barra-box').hidden = false;
  $('leitura').hidden = false;
  $('foto').disabled = true;
  const primeiraVez = !jaUsouLeitor;
  mostrarProgresso(0, primeiraVez);

  try {
    const { lerFotoDaNota } = await import('./leitor.js?v=1418482406');
    const { texto, qr } = await lerFotoDaNota(arquivo, (p) => { if (minha === leituraAtual) mostrarProgresso(p, primeiraVez); });
    jaUsouLeitor = true;
    if (minha !== leituraAtual) return;
    aplicarLeitura(interpretarNota(texto, qr));
  } catch (err) {
    if (minha !== leituraAtual) return;
    $('leitura-barra-box').hidden = true;
    $('leitura-titulo').textContent = 'Não deu para ler essa foto';
    item($('leitura-itens'), 'falta', err?.name === 'ErroLeitura' ? err.message : 'Tente outra foto, com a nota inteira, reta e bem iluminada.');
    console.error(err);
  } finally {
    $('foto').disabled = false;
  }
});

function aplicarLeitura(r) {
  const itens = $('leitura-itens');
  $('leitura-barra-box').hidden = true;
  itens.replaceChildren();

  if (r.total) { setC($('valor'), r.total); $('valor').classList.add('lido'); item(itens, 'ok', `Valor: ${brl(r.total)}`); }
  else item(itens, 'falta', 'Valor: não encontrei, digite no campo');

  if (r.forma) { setForma(r.forma); syncFatura(); item(itens, 'ok', `Pagamento: ${F[r.forma].nome}`); }
  else item(itens, 'falta', 'Pagamento: escolha abaixo');

  if (r.data && dataOk(r.data)) {
    $('data').value = r.data; $('data').classList.add('lido');
    item(itens, 'ok', `Data: ${r.data.split('-').reverse().join('/')}${r.horario ? ' às ' + r.horario : ''}`);
  } else item(itens, 'falta', 'Data: confira no campo');

  if (r.loja) item(itens, 'ok', `Local: ${r.loja}`);
  if (r.descricao) { $('desc').value = r.descricao.slice(0, 80); $('desc').classList.add('lido'); }
  if (r.categoria && CATS.includes(r.categoria)) { $('cat').value = r.categoria; $('cat').classList.add('lido'); item(itens, 'ok', `Categoria sugerida: ${r.categoria}`); }

  if (r.chave) {
    notaPendente = r.chave;
    item(itens, 'ok', 'QR Code da nota fiscal lido');
    const repetida = gastos.find((x) => x.nota === r.chave && x.id !== editId);
    if (repetida) item(itens, 'alerta', `Atenção: essa nota já foi lançada em ${repetida.data.split('-').reverse().join('/')} (${brl(repetida.valor)}).`);
  }

  $('leitura-titulo').textContent = r.total ? 'Pronto! Confira e toque em “Adicionar gasto”.' : 'Li a nota, mas falta o valor.';
  $('msg').textContent = '';
  (r.total ? $('salvar') : $('valor')).focus({ preventScroll: true });
}

/* ---------- proteção contra perda de dados ---------- */
const CHAVE_ULTIMO_BACKUP = 'meus-gastos-ultimo-backup';
const CHAVE_ADIADO = 'meus-gastos-lembrete-adiado';
const DIA = 86_400_000;

// Pede ao navegador para não apagar os dados sozinho (quando o navegador permite).
async function pedirArmazenamentoPermanente() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch { /* navegador sem esse recurso: o lembrete de backup cobre */ }
}

// Lembra de baixar um backup quando já há gastos e o último backup tem mais de 30 dias (ou nunca foi feito).
function lembreteBackup() {
  let ultimo = 0, adiado = 0;
  try {
    ultimo = Number(localStorage.getItem(CHAVE_ULTIMO_BACKUP)) || 0;
    adiado = Number(localStorage.getItem(CHAVE_ADIADO)) || 0;
  } catch { return; }
  const agora = Date.now();
  const precisa = gastos.length >= 5 && agora - ultimo > 30 * DIA && agora > adiado;
  $('lembrete').hidden = !precisa;
  if (!precisa) return;
  const dias = Math.floor((agora - ultimo) / DIA);
  $('lembrete-texto').textContent = ultimo
    ? `Seu último backup foi há ${dias} dias. Você tem ${gastos.length} gastos lançados.`
    : `Você já tem ${gastos.length} gastos lançados e ainda não fez nenhum backup.`;
}
$('lembrete-baixar').addEventListener('click', baixarBackup);
$('lembrete-depois').addEventListener('click', () => {
  try { localStorage.setItem(CHAVE_ADIADO, String(Date.now() + 7 * DIA)); } catch { /* ignora */ }
  $('lembrete').hidden = true;
});

/* ---------- dica para instalar no celular ---------- */
// Aparece só no celular, só no navegador (não no app já instalado) e some de vez ao tocar em "Entendi".
function dicaInstalar() {
  const CHAVE_DICA = 'meus-gastos-dica-instalar';
  const instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ua = navigator.userAgent;
  const iphone = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua);
  let fechada = false;
  try { fechada = localStorage.getItem(CHAVE_DICA) === '1'; } catch { /* navegador sem armazenamento */ }
  if (instalado || fechada || (!iphone && !android)) return;

  $('instalar-passos').innerHTML = iphone
    ? 'No <b>Safari</b>, toque em <b>Compartilhar</b> (o quadrado com a seta para cima) e depois em <b>Adicionar à Tela de Início</b>.'
    : 'No <b>Chrome</b>, toque nos <b>três pontinhos ⋮</b> e depois em <b>Adicionar à tela inicial</b> ou <b>Instalar app</b>.';
  $('instalar').hidden = false;
  $('instalar-fechar').addEventListener('click', () => {
    $('instalar').hidden = true;
    try { localStorage.setItem(CHAVE_DICA, '1'); } catch { /* ignora */ }
  });
}

dicaInstalar();
pedirArmazenamentoPermanente();
['valor', 'limvr', 'limva'].forEach((id) => mask($(id)));
limpar();
lembreteBackup();
