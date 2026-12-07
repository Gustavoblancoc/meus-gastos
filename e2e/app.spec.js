// Testes de ponta a ponta: cada teste abre o app limpo e faz o que uma pessoa faria.
import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { deflateSync, crc32 } from 'node:zlib';

// Monta um PNG cinza enorme em resolução mas minúsculo em tamanho (uma "foto-bomba").
function fotoBomba(largura, altura) {
  const bloco = (tipo, dados) => {
    const b = Buffer.alloc(12 + dados.length);
    b.writeUInt32BE(dados.length, 0);
    b.write(tipo, 4, 'ascii');
    dados.copy(b, 8);
    b.writeUInt32BE(crc32(Buffer.concat([Buffer.from(tipo, 'ascii'), dados])), 8 + dados.length);
    return b;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largura, 0); ihdr.writeUInt32BE(altura, 4);
  ihdr[8] = 1; ihdr[9] = 0; // 1 bit por pixel, tons de cinza
  const linha = Math.ceil(largura / 8) + 1;
  const imagem = deflateSync(Buffer.alloc(linha * altura), { level: 9 });
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', ihdr), bloco('IDAT', imagem), bloco('IEND', Buffer.alloc(0))]);
}

const exemplo = (nome) => fileURLToPath(new URL(`./exemplos/${nome}`, import.meta.url));

// Data fixa (6 de dezembro de 2026) para os resultados não mudarem conforme o dia em que o teste roda.
const AGORA = new Date('2026-12-06T10:00:00-03:00');

// Guarda os erros do navegador: se um teste falhar, eles aparecem no relatório (ajuda a achar a causa).
test.beforeEach(async ({ page }, info) => {
  const erros = [];
  page.on('pageerror', (e) => erros.push(`erro na página: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') erros.push(`console: ${m.text()}`); });
  page.on('requestfailed', (r) => erros.push(`falhou: ${r.url()} (${r.failure()?.errorText})`));
  info.erros = erros;
  await page.clock.setFixedTime(AGORA);
  await page.goto('/');
  await expect(page.locator('#mlabel')).toHaveText('Dezembro de 2026');
});

test.afterEach(async ({}, info) => {
  if (info.status !== info.expectedStatus && info.erros?.length) {
    console.log(`\n[${info.project.name}] ${info.title}\n  ` + info.erros.join('\n  '));
  }
});

// O campo de valor funciona como caixa eletrônico: ao receber o foco, o cursor vai para o fim.
// Espera esse ajuste terminar antes de apagar, como uma pessoa faria.
async function limparValor(page, seletor = '#valor') {
  const campo = page.locator(seletor);
  await campo.click();
  await page.waitForTimeout(50);
  await campo.fill('');
  await expect(campo).toHaveValue('R$ 0,00');
  return campo;
}

async function lancar(page, { valor, desc = '', forma = 'Débito', cat, data, fatura }) {
  const campo = await limparValor(page);
  await campo.pressSequentially(valor);
  if (desc) await page.locator('#desc').fill(desc);
  await page.locator('#formas label', { hasText: forma }).click();
  if (cat) await page.locator('#cat').selectOption(cat);
  if (data) await page.locator('#data').fill(data);
  if (fatura) await page.locator('#fatura').fill(fatura);
  await page.locator('#salvar').click();
}

const cartao = (page, nome) => page.locator('.m', { hasText: nome });

test('começa vazio e explica o que fazer', async ({ page }) => {
  await expect(page.locator('#total')).toHaveText('R$ 0,00');
  await expect(page.locator('#lista')).toContainText('Nenhum gasto em Dezembro de 2026');
  await expect(page.locator('#cats')).toContainText('As categorias aparecem aqui');
});

test('adiciona um gasto e atualiza tudo na tela', async ({ page }) => {
  await lancar(page, { valor: '4590', desc: 'Almoço', forma: 'Débito', cat: 'Alimentação' });
  await expect(page.locator('#toasttxt')).toHaveText('R$ 45,90 em Débito adicionado.');
  await expect(page.locator('#total')).toHaveText('R$ 45,90');
  await expect(page.locator('#qtd')).toHaveText('1');
  await expect(page.locator('#media')).toHaveText('R$ 7,65'); // 45,90 / 6 dias
  await expect(cartao(page, 'Débito')).toContainText('R$ 45,90');
  await expect(page.locator('#cats')).toContainText('Alimentação');
  await expect(page.locator('.item .t')).toHaveText('Almoço');
  await expect(page.locator('#valor')).toHaveValue('R$ 0,00'); // formulário limpo
});

test('os dados continuam lá depois de fechar e abrir', async ({ page }) => {
  await lancar(page, { valor: '1000', desc: 'Café' });
  await page.reload();
  await expect(page.locator('#total')).toHaveText('R$ 10,00');
  await expect(page.locator('.item .t')).toHaveText('Café');
});

test('recusa valor zero e não salva nada', async ({ page }) => {
  await page.locator('#salvar').click();
  await expect(page.locator('#msg')).toHaveText('Digite um valor maior que R$ 0,00.');
  await expect(page.locator('#qtd')).toHaveText('0');
});

test('edita um gasto', async ({ page }) => {
  await lancar(page, { valor: '1000', desc: 'Uber' });
  await page.getByRole('button', { name: 'Editar Uber' }).click();
  await expect(page.locator('#formtitle')).toHaveText('Editar gasto');
  await expect(page.locator('#valor')).toHaveValue('R$ 10,00');
  await page.waitForTimeout(350); // o app foca o campo sozinho ao abrir a edição
  await (await limparValor(page)).pressSequentially('2500');
  await page.locator('#salvar').click();
  await expect(page.locator('#toasttxt')).toHaveText('Gasto atualizado.');
  await expect(page.locator('#total')).toHaveText('R$ 25,00');
  await expect(page.locator('.item')).toHaveCount(1);
});

test('cancelar a edição não muda nada', async ({ page }) => {
  await lancar(page, { valor: '1000', desc: 'Uber' });
  await page.getByRole('button', { name: 'Editar Uber' }).click();
  await page.waitForTimeout(350);
  await (await limparValor(page)).pressSequentially('99999');
  await page.locator('#cancelar').click();
  await expect(page.locator('#total')).toHaveText('R$ 10,00');
  await expect(page.locator('#formtitle')).toHaveText('Novo gasto');
});

test('apaga e desfaz', async ({ page }) => {
  await lancar(page, { valor: '1000', desc: 'Pão' });
  await page.getByRole('button', { name: 'Apagar Pão' }).click();
  await expect(page.locator('#total')).toHaveText('R$ 0,00');
  await page.locator('#toastbtn').click();
  await expect(page.locator('#total')).toHaveText('R$ 10,00');
  await page.reload();
  await expect(page.locator('#total')).toHaveText('R$ 10,00');
});

test('compra no crédito conta no mês da fatura', async ({ page }) => {
  await lancar(page, { valor: '30000', desc: 'Tênis', forma: 'Crédito', fatura: '2027-01' });
  // O app pula para o mês da fatura para mostrar onde o gasto foi parar.
  await expect(page.locator('#mlabel')).toHaveText('Janeiro de 2027');
  await expect(page.locator('#total')).toHaveText('R$ 300,00');
  await expect(page.locator('.tag')).toHaveText('fatura de janeiro');
  await page.locator('#hoje').click();
  await expect(page.locator('#mlabel')).toHaveText('Dezembro de 2026');
  await expect(page.locator('#total')).toHaveText('R$ 0,00');
});

test('recusa fatura de um mês antes da compra', async ({ page }) => {
  await lancar(page, { valor: '1000', forma: 'Crédito', fatura: '2026-11' });
  await expect(page.locator('#msg')).toHaveText('A fatura não pode ser de um mês antes da compra.');
  await expect(page.locator('#qtd')).toHaveText('0');
});

test('mês da fatura só aparece no crédito', async ({ page }) => {
  await page.locator('#formas label', { hasText: 'Crédito' }).click();
  await expect(page.locator('#faturabox')).toBeVisible();
  await page.locator('#formas label', { hasText: 'Débito' }).click();
  await expect(page.locator('#faturabox')).toBeHidden();
});

test('compara com o mês anterior', async ({ page }) => {
  await lancar(page, { valor: '10000', data: '2026-11-10' });
  await page.locator('#hoje').click();
  await lancar(page, { valor: '15000', data: '2026-12-02' });
  await expect(page.locator('#cmp')).toHaveText('R$ 50,00 a mais que novembro');
});

test('busca por texto na lista de lançamentos', async ({ page }) => {
  await lancar(page, { valor: '1000', desc: 'Mercado', forma: 'Débito', cat: 'Mercado' });
  await lancar(page, { valor: '2000', desc: 'Cinema', forma: 'Crédito', cat: 'Lazer' });
  await expect(page.locator('.item')).toHaveCount(2);
  await page.locator('#busca').fill('merc');
  await expect(page.locator('.item')).toHaveCount(1);
  await page.locator('#busca').fill('xyz');
  await expect(page.locator('#lista')).toContainText('Nada encontrado');
});

test('cada forma de pagamento aparece com a sua cor (painel, lista e formulário)', async ({ page }) => {
  const formas = [['Crédito', 'credito', 'CR'], ['Débito', 'debito', 'DB'], ['Vale Refeição', 'vr', 'VR'], ['Vale Alimentação', 'va', 'VA']];
  for (const [nome] of formas) await lancar(page, { valor: '1000', desc: nome, forma: nome });
  const cor = (loc) => loc.evaluate((el) => getComputedStyle(el).backgroundColor);
  const cores = new Set();
  for (const [nome, id, sigla] of formas) {
    const daLista = await cor(page.locator('.item', { hasText: nome }).locator('.dot'));
    const doPainel = await cor(page.locator(`.m.c-${id} .ico`));
    // No formulário, a opção escolhida fica toda colorida (com o quadradinho branco); as outras mostram o quadradinho colorido.
    const opcao = page.locator(`#formas .c-${id}`);
    const escolhida = await opcao.locator('input').isChecked();
    const doFormulario = await cor(escolhida ? opcao : opcao.locator('.dot'));
    await expect(page.locator('.item', { hasText: nome }).locator('.dot')).toHaveText(sigla);
    // Sem cor = transparente: era o bug que deixou o quadrado "DB" invisível.
    expect(daLista, `quadrado de ${nome} na lista`).not.toBe('rgba(0, 0, 0, 0)');
    expect(daLista, `mesma cor na lista e no painel (${nome})`).toBe(doPainel);
    expect(doFormulario, `mesma cor no formulário (${nome})`).toBe(doPainel);
    cores.add(doPainel);
  }
  expect(cores.size, 'quatro cores diferentes').toBe(4);
});

test('painéis das formas de pagamento mostram valores e não são botões', async ({ page }) => {
  await lancar(page, { valor: '2000', forma: 'Crédito' });
  await expect(cartao(page, 'Crédito')).toContainText('R$ 20,00');
  await expect(cartao(page, 'Crédito')).toContainText('100% do mês');
  await expect(page.locator('#methods button')).toHaveCount(0);
});

test('saldo de VR mostra quanto sobra e quando passa', async ({ page }) => {
  await page.locator('summary', { hasText: 'Saldo mensal de VR e VA' }).click();
  await (await limparValor(page, '#limvr')).pressSequentially('10000');
  await page.locator('#formlim button').click();
  await lancar(page, { valor: '3000', forma: 'Vale Refeição' });
  await expect(cartao(page, 'VR').locator('.s')).toHaveText(/Sobra R\$ 70,00\s*de R\$ 100,00/);
  await lancar(page, { valor: '9000', forma: 'Vale Refeição' });
  await expect(cartao(page, 'VR').locator('.s')).toHaveText(/Passou R\$ 20,00\s*do saldo de R\$ 100,00/);
});

test('observação do mês aparece no resumo', async ({ page }) => {
  await page.locator('summary', { hasText: 'Observação do mês' }).click();
  await page.locator('#nota').fill('Fatura fecha dia 15');
  await page.locator('#formnota button').click();
  await expect(page.locator('#obstxt')).toHaveText('Fatura fecha dia 15');
  await page.locator('#next').click();
  await expect(page.locator('#obs')).toBeHidden();
});

test('colar um valor formatado funciona', async ({ page }) => {
  await page.locator('#valor').evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData('text', 'R$ 1.234,56');
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await expect(page.locator('#valor')).toHaveValue('R$ 1.234,56');
});

test('texto malicioso na descrição não vira código (XSS)', async ({ page }) => {
  await lancar(page, { valor: '100', desc: '<img src=x onerror="window.__hack=1">' });
  await expect(page.locator('.item .t')).toHaveText('<img src=x onerror="window.__hack=1">');
  expect(await page.evaluate(() => window.__hack)).toBeUndefined();
});

test('exporta CSV que abre certo no Excel', async ({ page }) => {
  await lancar(page, { valor: '4590', desc: '=SOMA(1;1)', cat: 'Alimentação' });
  const [arquivo] = await Promise.all([page.waitForEvent('download'), page.locator('#exportar').click()]);
  expect(arquivo.suggestedFilename()).toBe('gastos-2026-12.csv');
  const csv = await readFile(await arquivo.path(), 'utf8');
  expect(csv).toContain('06/12/2026;"\'=SOMA(1;1)";Alimentação;Débito;;45,90');
});

test('backup: baixa, restaura em outro aparelho e recusa arquivo estranho', async ({ page, browser }) => {
  await lancar(page, { valor: '1234', desc: 'Backup teste' });
  await page.locator('summary', { hasText: 'Backup dos dados' }).click();
  const [arquivo] = await Promise.all([page.waitForEvent('download'), page.locator('#backup').click()]);
  const caminho = await arquivo.path();

  // "Outro aparelho": navegador novo, sem nada salvo.
  const outro = await browser.newContext();
  const p2 = await outro.newPage();
  await p2.clock.setFixedTime(AGORA);
  await p2.goto('/');
  await p2.locator('summary', { hasText: 'Backup dos dados' }).click();
  await p2.locator('#restaurar').setInputFiles({ name: 'estranho.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"outro"}') });
  await expect(p2.locator('#toasttxt')).toHaveText('Esse arquivo não é um backup do Meus Gastos.');
  await p2.locator('#restaurar').setInputFiles(caminho);
  await expect(p2.locator('#toasttxt')).toHaveText('1 gastos restaurados.');
  await expect(p2.locator('#total')).toHaveText('R$ 12,34');
  await outro.close();
});

test('restaurar por cima de dados existentes pede confirmação', async ({ page }) => {
  await lancar(page, { valor: '500', desc: 'Atual' });
  await page.locator('summary', { hasText: 'Backup dos dados' }).click();
  const backup = { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'meus-gastos', gastos: [{ id: 'z1', tipo: 'gasto', valor: 777, forma: 'debito', data: '2026-12-01', cat: 'Outros' }, { id: 'ruim', tipo: 'gasto', valor: -5 }] })) };
  await page.locator('#restaurar').setInputFiles(backup);
  await expect(page.locator('#toasttxt')).toHaveText('Substituir os 1 gastos atuais pelos 1 do backup?');
  await expect(page.locator('#total')).toHaveText('R$ 5,00'); // nada muda sem confirmar
  await page.locator('#toastbtn').click();
  await expect(page.locator('#toasttxt')).toHaveText('1 gastos restaurados. 1 itens inválidos foram ignorados.');
  await expect(page.locator('#total')).toHaveText('R$ 7,77');
});

test('lembra de fazer backup quando há gastos e nenhum backup recente', async ({ page }) => {
  await expect(page.locator('#lembrete')).toBeHidden(); // sem gastos, sem lembrete
  for (let i = 1; i <= 5; i++) await lancar(page, { valor: '100', desc: `Gasto ${i}` });
  await page.reload();
  await expect(page.locator('#lembrete')).toBeVisible();
  await expect(page.locator('#lembrete-texto')).toHaveText('Você já tem 5 gastos lançados e ainda não fez nenhum backup.');
  const [arquivo] = await Promise.all([page.waitForEvent('download'), page.locator('#lembrete-baixar').click()]);
  expect(arquivo.suggestedFilename()).toBe('meus-gastos-backup-2026-12-06.json');
  await expect(page.locator('#lembrete')).toBeHidden();
  await page.reload();
  await expect(page.locator('#lembrete')).toBeHidden(); // backup recente: não incomoda
});

test('"Depois" adia o lembrete de backup', async ({ page }) => {
  for (let i = 1; i <= 5; i++) await lancar(page, { valor: '100', desc: `Gasto ${i}` });
  await page.reload();
  await page.locator('#lembrete-depois').click();
  await page.reload();
  await expect(page.locator('#lembrete')).toBeHidden();
});

test('navega entre meses e volta para o atual', async ({ page }) => {
  await expect(page.locator('#hoje')).toBeHidden();
  await page.locator('#prev').click();
  await expect(page.locator('#mlabel')).toHaveText('Novembro de 2026');
  await expect(page.locator('#data')).toHaveValue('2026-11-01');
  await expect(page.locator('#hoje')).toBeVisible();
  await page.locator('#hoje').click();
  await expect(page.locator('#data')).toHaveValue('2026-12-06');
});

test('dica de instalar aparece só no celular e some ao tocar em Entendi', async ({ page, isMobile }) => {
  if (!isMobile) {
    await expect(page.locator('#instalar')).toBeHidden();
    return;
  }
  await expect(page.locator('#instalar')).toBeVisible();
  await page.locator('#instalar-fechar').click();
  await page.reload();
  await expect(page.locator('#instalar')).toBeHidden();
});

test('nenhum erro no console e nenhuma conexão externa', async ({ page }) => {
  const erros = [];
  const externos = [];
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  page.on('pageerror', (e) => erros.push(String(e)));
  page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1:4173')) externos.push(r.url()); });
  await page.reload();
  await lancar(page, { valor: '100' });
  expect(erros).toEqual([]);
  expect(externos).toEqual([]);
});

/* ---------- leitor de nota fiscal ---------- */

test.describe('leitor de nota fiscal', () => {
  test.setTimeout(120_000);

  async function lerNota(page, arquivo) {
    await page.locator('#foto').setInputFiles(exemplo(arquivo));
    await expect(page.locator('#leitura-titulo')).not.toHaveText(/Lendo/, { timeout: 90_000 });
  }

  test('jantar no crédito: lê valor, pagamento, data, lugar e QR Code', async ({ page }) => {
    await lerNota(page, 'pizzaria-credito.jpg');
    await expect(page.locator('#leitura-titulo')).toHaveText('Pronto! Confira e toque em “Adicionar gasto”.');
    await expect(page.locator('#valor')).toHaveValue('R$ 82,40');
    await expect(page.locator('input[name="forma"][value="credito"]')).toBeChecked();
    await expect(page.locator('#data')).toHaveValue('2026-12-06');
    await expect(page.locator('#cat')).toHaveValue('Alimentação');
    await expect(page.locator('#desc')).toHaveValue('Jantar · Pizzaria Bella Napoli');
    await expect(page.locator('#leitura-itens')).toContainText('QR Code da nota fiscal lido');
    // Só preenche: nada é salvo antes de a pessoa conferir.
    await expect(page.locator('#qtd')).toHaveText('0');
    await page.locator('#salvar').click();
    await expect(page.locator('#total')).toHaveText('R$ 82,40');
    await expect(page.locator('#leitura')).toBeHidden();
  });

  test('mercado no débito, sem QR Code', async ({ page }) => {
    await lerNota(page, 'mercado-debito.jpg');
    await expect(page.locator('#valor')).toHaveValue('R$ 41,68');
    await expect(page.locator('input[name="forma"][value="debito"]')).toBeChecked();
    await expect(page.locator('#cat')).toHaveValue('Mercado');
    await expect(page.locator('#data')).toHaveValue('2026-12-03');
  });

  test('foto difícil: sombra, papel apagado, desfoque e fundo colorido', async ({ page }) => {
    await lerNota(page, 'restaurante-sombra-apagada.jpg');
    await expect(page.locator('#valor')).toHaveValue('R$ 42,40');
    await expect(page.locator('input[name="forma"][value="credito"]')).toBeChecked();
    await expect(page.locator('#data')).toHaveValue('2026-12-05');
    await expect(page.locator('#desc')).toHaveValue('Almoço · Restaurante Sabor Caseiro');
  });

  test('avisa quando a mesma nota é lançada duas vezes', async ({ page }) => {
    await lerNota(page, 'pizzaria-credito.jpg');
    await page.locator('#salvar').click();
    await expect(page.locator('#qtd')).toHaveText('1');
    await lerNota(page, 'pizzaria-credito.jpg');
    await expect(page.locator('#leitura-itens')).toContainText('essa nota já foi lançada em 06/12/2026');
    await page.locator('#salvar').click();
    await expect(page.locator('#msg')).toContainText('Essa nota já foi lançada');
    await expect(page.locator('#qtd')).toHaveText('1');
    await page.locator('#salvar').click(); // segundo toque: lança mesmo assim
    await expect(page.locator('#qtd')).toHaveText('2');
  });

  test('arquivo que não é foto mostra um aviso claro', async ({ page }) => {
    await page.locator('#foto').setInputFiles({ name: 'nota.txt', mimeType: 'text/plain', buffer: Buffer.from('oi') });
    await expect(page.locator('#leitura-titulo')).toHaveText('Não deu para ler essa foto');
    await expect(page.locator('#leitura-itens')).toContainText('Escolha uma foto da nota.');
  });
});

/* ---------- ataques simulados ---------- */

test.describe('ataques simulados', () => {
  test('backup malicioso: código escondido, poluição de objeto e dados absurdos', async ({ page }) => {
    const malicioso = {
      app: 'meus-gastos',
      __proto__: { hackeado: true },
      constructor: { prototype: { hackeado: true } },
      gastos: [
        { id: 'ok1', tipo: 'gasto', valor: 1000, forma: 'debito', data: '2026-12-01', cat: 'Outros', desc: '<img src=x onerror="window.__hack=1">' },
        { id: '"><script>window.__hack=2</script>', tipo: 'gasto', valor: 100, forma: 'debito', data: '2026-12-01' },
        { id: 'ok2', tipo: 'gasto', valor: 1e30, forma: 'debito', data: '2026-12-01' },
        { id: 'ok3', tipo: 'gasto', valor: 500, forma: '__proto__', data: '2026-12-01' },
        { id: 'ok4', tipo: 'gasto', valor: 500, forma: 'debito', data: '2026-02-31' },
      ],
      notas: { '2026-12': '<svg onload="window.__hack=3">', '__proto__': 'x' },
      limites: { vr: 'DROP TABLE', va: -999 },
    };
    const texto = JSON.stringify(malicioso).replace('"__proto__":{"hackeado":true}', '"__proto__":{"hackeado":true},"x":1');
    await page.locator('summary', { hasText: 'Backup dos dados' }).click();
    await page.locator('#restaurar').setInputFiles({ name: 'mal.json', mimeType: 'application/json', buffer: Buffer.from(texto) });
    await expect(page.locator('#toasttxt')).toHaveText('1 gastos restaurados. 4 itens inválidos foram ignorados.');
    await expect(page.locator('.item .t')).toHaveText('<img src=x onerror="window.__hack=1">');
    await expect(page.locator('#obstxt')).toHaveText('<svg onload="window.__hack=3">');
    expect(await page.evaluate(() => [window.__hack, ({}).hackeado, Object.prototype.hackeado])).toEqual([undefined, undefined, undefined]);
  });

  test('backup gigante é recusado sem travar', async ({ page }) => {
    await page.locator('summary', { hasText: 'Backup dos dados' }).click();
    await page.locator('#restaurar').setInputFiles({ name: 'grande.json', mimeType: 'application/json', buffer: Buffer.alloc(6 * 1024 * 1024, 32) });
    await expect(page.locator('#toasttxt')).toHaveText('Arquivo grande demais para ser um backup do Meus Gastos.');
  });

  test('foto com resolução absurda é recusada antes de travar o celular', async ({ page }) => {
    // PNG de 10.000 × 10.000 (100 megapixels), pequeno no disco: o truque de quem quer travar o app.
    const png = fotoBomba(10_000, 10_000);
    expect(png.length).toBeLessThan(1_000_000);
    await page.locator('#foto').setInputFiles({ name: 'bomba.png', mimeType: 'image/png', buffer: png });
    await expect(page.locator('#leitura-itens')).toContainText('resolução grande demais', { timeout: 30_000 });
  });

  test('o app se recusa a funcionar dentro de outro site (clickjacking)', async ({ context }) => {
    // Uma página "atacante" em branco, que tenta mostrar o app escondido dentro dela.
    const atacante = await context.newPage();
    await atacante.setContent('<iframe src="http://127.0.0.1:4173/" width="400" height="300"></iframe>');
    const frame = atacante.frameLocator('iframe');
    await expect(frame.locator('body')).toHaveText('Por segurança, o Meus Gastos só funciona aberto diretamente no navegador.');
  });
});
