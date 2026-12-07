import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extrairTotal, extrairPagamento, extrairDataHora, extrairLoja, sugerirCategoria,
  sugerirDescricao, refeicaoPelaHora, chaveValida, lerQRNFCe, interpretarNota,
} from '../js/nota.js';

// Monta uma chave de 44 números com o dígito verificador certo (mod 11).
function chave(base43) {
  let soma = 0, peso = 2;
  for (let i = 42; i >= 0; i--) { soma += Number(base43[i]) * peso; peso = peso === 9 ? 2 : peso + 1; }
  const r = soma % 11;
  return base43 + (r < 2 ? 0 : 11 - r);
}
// SP (35), dez/2026 (2612), CNPJ, modelo 65 (NFC-e), série 001, número, emissão normal (1), código.
const CHAVE = chave('3526121234567800019965001000012345' + '1' + '12345678');

const NOTA_PIZZARIA = `PIZZARIA BELLA NAPOLI LTDA
CNPJ: 12.345.678/0001-99 IE: 123456789
RUA DAS FLORES, 100 - GUARULHOS - SP
DANFE NFC-e - Documento Auxiliar
da Nota Fiscal de Consumidor Eletrônica
1 PIZZA GRANDE CALABRESA   1 UN x 69,90   69,90
2 REFRIGERANTE 2L          1 UN x 12,50   12,50
Qtd. total de itens                        2
Valor total R$                         82,40
Desconto R$                             0,00
Valor a pagar R$                       82,40
FORMA PAGAMENTO                 VALOR PAGO R$
Cartão de Crédito                      82,40
Tributos Totais Incidentes (Lei 12.741/12) 14,20
NFC-e nº 000012345 Série 001 06/12/2026 20:14:33`;

test('lê o total certo e ignora itens, tributos e descontos', () => {
  assert.equal(extrairTotal(NOTA_PIZZARIA), 8240);
  assert.equal(extrairTotal('TOTAL R$ 1.234,56'), 123456);
  assert.equal(extrairTotal('VALOR TOTAL\n R$ 45,90'), 4590, 'valor na linha de baixo');
  assert.equal(extrairTotal('Qtd total de itens 3\nTOTAL 3O,5O'), 3050, 'corrige O lido no lugar de 0');
  assert.equal(extrairTotal('nada aqui'), null);
});

test('reconhece a forma de pagamento', () => {
  assert.equal(extrairPagamento(NOTA_PIZZARIA), 'credito');
  assert.equal(extrairPagamento('Cartao de Debito  20,00'), 'debito');
  assert.equal(extrairPagamento('ALELO REFEICAO 35,00'), 'vr');
  assert.equal(extrairPagamento('Vale Refeição 35,00'), 'vr');
  assert.equal(extrairPagamento('PLUXEE ALIMENTACAO 120,00'), 'va');
  assert.equal(extrairPagamento('ARROZ TIPO 1\nCartão de Débito 20,00'), 'debito');
  assert.equal(extrairPagamento('Dinheiro 50,00'), null);
  assert.equal(extrairPagamento('PIX 50,00'), null);
});

test('lê data e hora e recusa datas impossíveis', () => {
  assert.deepEqual(extrairDataHora(NOTA_PIZZARIA), { data: '2026-12-06', hora: 20, horario: '20:14' });
  assert.deepEqual(extrairDataHora('Emissão: 15/11/26 12:05'), { data: '2026-11-15', hora: 12, horario: '12:05' });
  assert.equal(extrairDataHora('31/02/2026'), null);
});

test('acha o nome do estabelecimento sem "LTDA"', () => {
  assert.equal(extrairLoja(NOTA_PIZZARIA), 'Pizzaria Bella Napoli');
  assert.equal(extrairLoja('CNPJ 00.000.000/0001-00\nDROGARIA SAO PAULO S.A.\nAV PAULISTA'), 'Drogaria Sao Paulo');
});

test('sugere categoria pelo tipo de estabelecimento', () => {
  assert.equal(sugerirCategoria('Pizzaria Bella Napoli', ''), 'Alimentação');
  assert.equal(sugerirCategoria('Auto Posto Avenida', ''), 'Transporte');
  assert.equal(sugerirCategoria('Drogaria Sao Paulo', ''), 'Saúde');
  assert.equal(sugerirCategoria('Assai Atacadista', ''), 'Mercado');
  assert.equal(sugerirCategoria('Loja Qualquer', ''), null);
});

test('descrição pelo horário: almoço, jantar...', () => {
  assert.equal(refeicaoPelaHora(8), 'Café da manhã');
  assert.equal(refeicaoPelaHora(12), 'Almoço');
  assert.equal(refeicaoPelaHora(16), 'Lanche');
  assert.equal(refeicaoPelaHora(20), 'Jantar');
  assert.equal(sugerirDescricao({ categoria: 'Alimentação', hora: 20, loja: 'Pizzaria Bella Napoli' }), 'Jantar · Pizzaria Bella Napoli');
  assert.equal(sugerirDescricao({ categoria: 'Mercado', hora: 10, loja: 'Supermercado Dia' }), 'Supermercado Dia');
  assert.equal(sugerirDescricao({ categoria: null, hora: null, loja: 'Loja X' }), 'Loja X');
});

test('valida a chave de acesso da NFC-e', () => {
  assert.ok(chaveValida(CHAVE));
  const errada = CHAVE.slice(0, 43) + ((Number(CHAVE[43]) + 1) % 10);
  assert.ok(!chaveValida(errada));
  assert.ok(!chaveValida('123'));
});

test('lê o QR Code da NFC-e (online e em contingência)', () => {
  const online = lerQRNFCe(`https://www.nfce.fazenda.sp.gov.br/qrcode?p=${CHAVE}|2|1|1|ABCDEF0123456789`);
  assert.equal(online.chave, CHAVE);
  assert.equal(online.valor, null, 'online o QR não traz valor');
  assert.equal(online.anoMes, '2026-12');

  const offline = lerQRNFCe(`https://www.nfce.fazenda.sp.gov.br/qrcode?p=${CHAVE}|2|1|06|82.40|6162636465|1|ABCDEF`);
  assert.equal(offline.valor, 8240);
  assert.equal(offline.dia, 6);

  assert.equal(lerQRNFCe('https://site-qualquer.com/?p=123'), null);
  assert.equal(lerQRNFCe('javascript:alert(1)'), null, 'só aceita endereços web');
  assert.equal(lerQRNFCe('texto solto'), null);
});

test('interpreta a nota inteira: "jantar no crédito"', () => {
  const r = interpretarNota(NOTA_PIZZARIA);
  assert.deepEqual(r, {
    total: 8240, forma: 'credito', data: '2026-12-06', horario: '20:14',
    loja: 'Pizzaria Bella Napoli', categoria: 'Alimentação',
    descricao: 'Jantar · Pizzaria Bella Napoli', chave: null,
  });
});

test('o valor do QR tem prioridade sobre a leitura da foto', () => {
  const qr = lerQRNFCe(`https://x.gov.br/qrcode?p=${CHAVE}|2|1|06|82.40|61|1|AB`);
  const r = interpretarNota('VALOR A PAGAR 8Z,4O', qr);
  assert.equal(r.total, 8240);
  assert.equal(r.data, '2026-12-06');
  assert.equal(r.chave, CHAVE);
});
