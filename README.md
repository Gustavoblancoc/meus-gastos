<p align="center">
  <img src="assets/icone.svg" width="72" alt="Ícone do Meus Gastos">
</p>

<h1 align="center">Meus Gastos</h1>

<p align="center">
  Controle de gastos pessoais por mês e forma de pagamento.<br>
  Simples de usar no celular, sem cadastro e sem enviar seus dados para lugar nenhum.
</p>

<p align="center">
  <a href="https://gustavoblancoc.github.io/meus-gastos/"><img src="https://img.shields.io/badge/abrir%20o%20app-0e3a2c?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Abrir o app"></a>
  <a href="https://github.com/Gustavoblancoc/meus-gastos/actions/workflows/testes.yml"><img src="https://github.com/Gustavoblancoc/meus-gastos/actions/workflows/testes.yml/badge.svg" alt="Testes"></a>
  <a href="https://github.com/Gustavoblancoc/meus-gastos/actions/workflows/codeql.yml"><img src="https://github.com/Gustavoblancoc/meus-gastos/actions/workflows/codeql.yml/badge.svg" alt="Análise de segurança"></a>
  <img src="https://img.shields.io/badge/conex%C3%B5es%20externas-0-0d6a4d?style=flat-square" alt="Nenhuma conexão externa">
  <img src="https://img.shields.io/badge/licen%C3%A7a-MIT-0d6a4d?style=flat-square" alt="Licença MIT">
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/vers%C3%A3o-1.3.0-0d6a4d?style=flat-square" alt="Versão 1.3.0"></a>
</p>

<p align="center">
  <img src="docs/computador.png" alt="Tela do Meus Gastos no computador" width="100%">
</p>

<p align="center"><sub>Os valores dos prints são de exemplo.</sub></p>

<details>
<summary><b>🇺🇸 English summary</b></summary>
<br>

**Meus Gastos** ("My Expenses") is a privacy-first personal expense tracker built with vanilla JavaScript, no framework and no backend. It tracks spending by month, payment method (credit card, debit, meal and food vouchers) and category, and it understands credit card billing cycles.

- **On-device receipt scanner:** OCR with Tesseract.js (WebAssembly) and parsing of Brazilian NFC-e QR codes, with access-key check-digit validation. Photos never leave the device.
- **Privacy by design:** data lives only in the browser (`localStorage`), and a strict Content Security Policy (`connect-src 'self'`) blocks every external request.
- **Hardened:** XSS escaping, CSV-injection protection, ReDoS-safe parsing with input limits, anti-clickjacking, validated backup restore and SHA-pinned GitHub Actions. See [SECURITY.md](SECURITY.md).
- **Tested:** 23 unit tests (`node:test`) and 105 end-to-end tests (Playwright) on desktop Chrome, Android and iOS Safari, plus CodeQL, on every push.

</details>

---

## 💡 Por que este projeto existe

Quem usa cartão de crédito, débito, vale-refeição e vale-alimentação ao mesmo tempo dificilmente sabe, no meio do mês, **quanto já gastou em cada um**. O cartão de crédito complica mais: a compra de hoje pode cair na fatura do mês que vem.

O **Meus Gastos** resolve isso. Você lança cada gasto em poucos segundos, e o app mostra na hora o total do mês, quanto foi em cada forma de pagamento, quanto ainda sobra nos vales e em que categorias o dinheiro está indo.

## ✨ O que ele faz

| Recurso | Como funciona |
| --- | --- |
| 📷 **Leitor de nota fiscal** | Tire uma foto da nota e o app preenche valor, forma de pagamento, data, local e categoria. Ele até escreve "Jantar" ou "Almoço" pelo horário (veja abaixo) |
| 💰 **Resumo do mês** | Total gasto, número de lançamentos, média por dia e comparação com o mês anterior |
| 💳 **Quatro formas de pagamento** | Crédito (roxo), débito (azul), Vale Refeição (laranja) e Vale Alimentação (verde), cada uma num painel com a sua cor, o total do mês e uma barra mostrando a parte dela nos gastos |
| 🧾 **Ciclo da fatura** | No crédito, você pode dizer em qual fatura o gasto vai cair. Ele passa a contar no mês da fatura, e não no da compra |
| 🍽️ **Saldo dos vales** | Informe quanto cai por mês no VR e no VA. Os cartões mostram quanto ainda sobra, ou quanto passou |
| 📊 **Por categoria** | Barras mostram onde o dinheiro está indo: mercado, transporte, contas e mais |
| 🔍 **Busca** | Encontre qualquer lançamento pela descrição ou pela categoria |
| ✏️ **Editar e desfazer** | Edite qualquer gasto. Se apagar por engano, toque em "Desfazer" |
| 📝 **Observação do mês** | Uma anotação que aparece no resumo, por exemplo as datas da fatura |
| 📥 **Exportar para Excel** | Baixe os gastos do mês em CSV, que já abre certinho no Excel em português |
| 💾 **Backup** | Baixe um arquivo com todos os seus dados e restaure quando quiser, inclusive em outro aparelho. O app lembra você de fazer backup a cada 30 dias |
| 📱 **Funciona como aplicativo** | Pode ser instalado na tela inicial do celular, com ícone e tela cheia (veja abaixo) |
| 🌙 **Modo escuro** | Acompanha automaticamente o tema do celular ou do computador |

<table>
  <tr>
    <td width="62%"><img src="docs/escuro.png" alt="Modo escuro"></td>
    <td width="38%"><img src="docs/celular.png" alt="Versão para celular"></td>
  </tr>
  <tr>
    <td align="center"><sub>Modo escuro</sub></td>
    <td align="center"><sub>No celular</sub></td>
  </tr>
</table>

## 📷 Leitor de nota fiscal

Em vez de digitar, tire uma foto da nota. O app lê a nota e preenche o formulário para você só conferir.

<p align="center">
  <img src="docs/leitor-nota.png" alt="Leitor de nota fiscal preenchendo o formulário" width="360">
</p>

**O que ele lê**

| Informação | Como ele descobre |
| --- | --- |
| 💰 **Valor** | Procura "Valor a pagar", "Valor total" ou "Total" e ignora itens, tributos, descontos e troco |
| 💳 **Forma de pagamento** | Reconhece Cartão de Crédito, Débito, Vale Refeição e Vale Alimentação, inclusive pelas bandeiras: Alelo, Ticket, Sodexo, Pluxee, VR, Caju e outras |
| 📅 **Data e hora** | A data e o horário em que a nota foi emitida |
| 🏪 **Local** | O nome do estabelecimento, no topo da nota (sem "LTDA") |
| 🏷️ **Categoria** | Pelo tipo de lugar: restaurante vira Alimentação, posto vira Transporte, drogaria vira Saúde, supermercado vira Mercado... |
| 🍽️ **Descrição** | Em restaurantes, usa o horário: *Café da manhã*, *Almoço*, *Lanche* ou *Jantar*. Exemplo: **"Jantar · Pizzaria Bella Napoli"** |
| 🔲 **QR Code da NFC-e** | Guarda a chave de acesso da nota para **avisar se você tentar lançar a mesma nota duas vezes** |

**Você sempre confere.** O app nunca salva sozinho: ele preenche os campos, destaca em verde o que leu e espera você tocar em "Adicionar gasto". Se algo vier errado, é só corrigir.

**Como ele lida com fotos do dia a dia**

Antes de ler, o app prepara a foto, porque foto de nota quase nunca sai perfeita:

| Problema da foto | O que o app faz |
| --- | --- |
| 🟦 Nota pequena no meio da mesa, do tecido ou da mão | Descobre a cor do fundo pelas bordas da foto, acha o papel e **recorta só a nota**. O fundo vira branco para não atrapalhar |
| 🌗 Sombra do celular ou da mão por cima | **Apaga a sombra**: compara cada ponto com a claridade em volta, deixando o papel branco por igual e o texto preto |
| 🔍 Letras pequenas, foto de longe | Aumenta a nota até as letras ficarem num tamanho bom para ler |
| ✂️ Número "picotado" (262,00 lido como 26,00) ou vírgula sumida | **Confere o total com os outros valores da nota**: o valor final costuma se repetir no subtotal e na linha do cartão |
| 🔲 QR Code coberto pela sombra | Lê a **chave de acesso impressa** (os 44 números) e confere o dígito verificador |

Num teste com 37 fotos difíceis (sombra, papel torto, apagado, desfocado, tirado de longe e tudo junto), o app acertou **o valor em 37**, a categoria em 37, e a forma de pagamento e a data em 36.

**Dicas para uma leitura ainda melhor**

- 📏 Enquadre a nota inteira, de preferência com algum fundo em volta
- 💡 Luz boa ajuda, mas sombra não é mais problema
- 🧾 Nota muito apagada (papel térmico velho) pode não dar para ler. Aí é só digitar

**Privacidade:** a leitura acontece **no seu próprio celular**. A foto não é enviada para nenhum servidor e não fica guardada no app. Na primeira vez, o leitor baixa uns 5 MB do próprio site do Meus Gastos. Depois fica salvo no aparelho.

## 📱 Instale no celular

O Meus Gastos pode ficar na tela inicial do celular, com ícone próprio e abrindo em tela cheia, como um aplicativo. Não precisa baixar nada de loja.

| Celular | Como instalar |
| --- | --- |
| 🍎 **iPhone** | Abra o app no **Safari**, toque em **Compartilhar** (o quadrado com a seta para cima) e depois em **Adicionar à Tela de Início** |
| 🤖 **Android** | Abra o app no **Chrome**, toque nos **três pontinhos ⋮** e depois em **Adicionar à tela inicial** ou **Instalar app** |

Quando você abre o app pelo navegador do celular, ele mesmo mostra essa dica. Ao tocar em **Entendi**, ela some de vez.

> Os gastos ficam salvos no navegador em que você lançou. No iPhone, a versão instalada na tela inicial tem um espaço separado do Safari: escolha um dos dois para usar no dia a dia, ou passe os dados com o **backup**.

## 🔒 Onde ficam os seus dados

**Só no seu navegador.** O app não tem servidor, banco de dados nem cadastro. Os gastos ficam guardados no próprio aparelho, num espaço do navegador chamado `localStorage`.

Na prática, isso significa:

- ✅ Ninguém além de você vê os seus gastos, nem o dono do site
- ✅ Funciona sem criar conta e sem senha
- ⚠️ Se você limpar os dados do navegador ou trocar de aparelho, os gastos não vão junto. Para isso existe o **backup**: baixe o arquivo de vez em quando e restaure onde quiser

**Proteção contra perda de dados**

- 🔒 O app pede ao navegador para guardar os dados de forma **permanente**, para ele não apagar sozinho quando o aparelho fica sem espaço.
- 🍎 **No iPhone:** o Safari apaga os dados de sites que ficam **7 dias sem ser abertos**. Os apps adicionados à **Tela de Início** não têm esse limite, por isso vale instalar (veja acima).
- 💾 **Lembrete de backup:** quando você tem gastos lançados e está há mais de 30 dias sem baixar um backup (ou nunca baixou), o app mostra um aviso com o botão **Baixar backup**. "Depois" adia o aviso por 7 dias.

## 🛡️ Inspeção de segurança

Mesmo sem servidor, um app pode ser atacado. Antes de publicar, o código passou por uma revisão pensando em **como alguém tentaria quebrar ou invadir o sistema**. Veja o que foi verificado:

<details>
<summary><b>Proteção contra código malicioso (XSS)</b></summary>
<br>

**O risco:** alguém escrever, na descrição de um gasto, um texto como `<img src=x onerror=...>` que vira código e roda na página.

**A proteção:** toda descrição passa por uma função que transforma os símbolos especiais em texto comum antes de aparecer na tela. O teste automático tenta exatamente esse ataque e confirma que ele não funciona.

</details>

<details>
<summary><b>Backup adulterado</b></summary>
<br>

**O risco:** alguém mandar um "backup" modificado com dados estranhos, valores negativos ou gigantes, datas impossíveis, código escondido ou campos especiais como `__proto__`. Esse último é a técnica de "poluição de objeto", que tenta mudar o comportamento do próprio JavaScript.

**A proteção:** cada item do backup é conferido um por um, e só os campos conhecidos são copiados. O que estiver fora do padrão é descartado, e o app avisa quantos itens foram ignorados. O arquivo tem tamanho máximo (5 MB), precisa ser do próprio Meus Gastos e, se já existirem gastos, nada é substituído sem você tocar em **Substituir**. Um teste automático restaura um backup com todos esses ataques juntos e confere que nenhum funciona.

</details>

<details>
<summary><b>Fórmulas perigosas na planilha (CSV injection)</b></summary>
<br>

**O risco:** uma descrição como `=HYPERLINK("site-malicioso")` virar uma fórmula ativa quando o CSV é aberto no Excel.

**A proteção:** qualquer célula que comece com `=`, `+`, `-` ou `@` ganha um apóstrofo na frente. Assim o Excel mostra o texto, mas não executa a fórmula.

</details>

<details>
<summary><b>Política de Segurança de Conteúdo (CSP)</b></summary>
<br>

**O que é:** uma regra, dentro da própria página, que diz ao navegador de onde ele pode carregar código, estilos, fontes e imagens.

**Como está configurada:** no modo mais fechado possível. **Tudo vem do próprio app**, e o navegador não pode se conectar com nenhum outro site (`connect-src 'self'`). Até as fontes ficam guardadas no projeto, em vez de vir do Google. Se uma falha passasse despercebida, o navegador ainda bloquearia o código invasor, e ele não teria para onde mandar os seus dados.

A única liberação extra é `wasm-unsafe-eval`. Ela permite rodar o "motor" do leitor de nota, que usa WebAssembly, um formato rápido de código já compilado. Mesmo assim, ela **não** permite executar texto como código JavaScript, que é o que um ataque precisaria.

</details>

<details>
<summary><b>Proteção contra travamento (ReDoS e "foto-bomba")</b></summary>
<br>

**O risco:** um ataque que não rouba nada, mas **trava o celular**. Por exemplo, uma nota montada com milhares de números seguidos, feita para deixar as regras de leitura de texto lentíssimas (ReDoS), ou uma imagem minúscula no disco com 100 megapixels de resolução.

**A proteção:**
- o texto lido da foto é cortado em tamanhos que nenhuma nota de verdade passa (20 mil caracteres, 400 linhas, 160 caracteres por linha), e cada regra de leitura tem limite de tamanho. Num teste com 50 mil caracteres maliciosos, o pior caso caiu de **10 segundos para menos de 2 milésimos de segundo**;
- fotos acima de 60 megapixels são recusadas antes de serem processadas;
- se uma leitura passar de 90 segundos, ela é cancelada e o leitor reinicia;
- o leitor é desligado 2 minutos depois do último uso, para devolver a memória ao celular.

</details>

<details>
<summary><b>Ações do GitHub fixadas pela "impressão digital"</b></summary>
<br>

**O risco:** os testes automáticos usam ferramentas prontas do GitHub (as *actions*). Se alguém invadisse uma dessas ferramentas e trocasse o código por trás de uma versão, o projeto passaria a rodar o código invasor.

**A proteção:** cada ferramenta está fixada pelo código único do commit (o SHA), e não só pelo número da versão. Esse código não pode ser trocado. O Dependabot avisa quando sai versão nova, já com o código novo.

</details>

<details>
<summary><b>Foto da nota tratada como desconhecida</b></summary>
<br>

**O risco:** uma nota (ou uma foto montada) com um texto ou QR Code feito para atacar o app, por exemplo um link malicioso ou um texto com código escondido.

**A proteção:** tudo o que é lido da foto é tratado como **texto comum**: entra nos campos do formulário e na tela sem nunca virar código. O QR Code só é **lido**. O app nunca abre o link nem acessa o endereço que está nele, e só aceita QR Codes com o formato oficial da NFC-e e uma chave de acesso válida (com o dígito verificador conferido). A foto também tem tamanho máximo, para não travar o celular.

</details>

<details>
<summary><b>Proteção contra clickjacking</b></summary>
<br>

**O risco:** um site malicioso abrir o Meus Gastos escondido dentro dele, invisível, para enganar a pessoa e fazer ela clicar em botões sem perceber.

**A proteção:** o app percebe quando está sendo exibido dentro de outro site e se recusa a funcionar, mostrando só um aviso.

</details>

<details>
<summary><b>Poucas bibliotecas, todas dentro do projeto</b></summary>
<br>

**O cuidado:** o app foi escrito do zero, sem framework. As únicas bibliotecas de fora são as duas do leitor de nota, que fazem um trabalho especializado:

| Biblioteca | Para que serve | Licença |
| --- | --- | --- |
| [Tesseract.js](https://github.com/naptha/tesseract.js) | Lê o texto da foto (OCR) | Apache 2.0 |
| [jsQR](https://github.com/cozmo/jsQR) | Lê o QR Code da NFC-e | Apache 2.0 |

**Por que isso é seguro:** as duas ficam **guardadas dentro do próprio projeto** (pasta `vendor/`), em vez de serem carregadas de outro site. Elas só são baixadas quando alguém usa o leitor. O Dependabot avisa toda semana se sair versão nova, e os testes conferem se a cópia no projeto é a mesma versão instalada.

**Nenhuma conexão externa:** o teste da página confirma que, ao usar o app e o leitor, **nenhuma requisição sai para fora do próprio site**.

</details>

<details>
<summary><b>Análise automática do GitHub (CodeQL)</b></summary>
<br>

**O que é:** a ferramenta de segurança do próprio GitHub, que lê o código procurando padrões de falhas conhecidas, como XSS e injeção de código.

**Quando roda:** a cada mudança no código e, sozinha, **toda segunda-feira**. Assim, se surgir um tipo novo de ataque, o projeto é verificado de novo sem ninguém precisar lembrar.

</details>

<details>
<summary><b>Valores e datas sempre válidos</b></summary>
<br>

**O cuidado:** o dinheiro é guardado em **centavos inteiros**, o que evita erros de arredondamento como `0,1 + 0,2 = 0,30000000000000004`. Valores negativos ou acima de R$ 999 milhões são recusados, e datas impossíveis, como 30 de fevereiro, também.

</details>

<details>
<summary><b>Testes automáticos</b></summary>
<br>

O projeto tem dois tipos de teste, que rodam sozinhos pelo **GitHub Actions** a cada mudança no código e, de novo, toda segunda-feira.

**1. Testes das regras (23 testes).** Conferem as contas e as validações sem abrir a tela: formatação do dinheiro, datas impossíveis, fatura antes da compra, proteção contra XSS, backup adulterado, CSV injection, travamento por texto gigante (ReDoS) e a interpretação de notas fiscais (total, pagamento, data, loja, categoria, "jantar pelo horário", chave e QR Code da NFC-e), inclusive casos tirados de fotos reais, como número picotado pela sombra.

**2. Testes de ponta a ponta (35 cenários).** Um navegador de verdade abre o app e usa como uma pessoa usaria: lança gastos, confere a cor de cada forma de pagamento, edita, apaga e desfaz, busca, troca de mês, define o saldo dos vales, escreve a observação, exporta o CSV, faz backup e restaura em "outro aparelho", e confere o lembrete de backup. Também **fotografa notas de exemplo** (um jantar no crédito com QR Code, um mercado no débito e um almoço numa foto com sombra, papel apagado e desfoque).

Cada cenário roda em **três aparelhos**: computador (Chrome), celular Android (Chrome) e **iPhone (Safari)**, num total de 105 testes.

**3. Ataques simulados.** Os testes também atacam o app de propósito: código escondido no texto, backup malicioso com poluição de objeto, backup gigante, foto com resolução absurda e o app escondido dentro de outro site (clickjacking). Também conferem que não aparece nenhum erro nem nenhuma conexão externa.

O selo verde no topo desta página mostra que **todos passaram**. Se uma mudança quebrar qualquer coisa, o selo fica vermelho antes de o problema chegar a quem usa o app.

</details>

## 🛠️ Tecnologias

| Tecnologia | Para que foi usada |
| --- | --- |
| **HTML** | Estrutura das telas, com foco em acessibilidade (leitores de tela e teclado) |
| **CSS** | Visual, layout responsivo (celular e computador) e modo escuro |
| **JavaScript** (módulos ES) | Toda a lógica, sem biblioteca nenhuma |
| **localStorage** | Guardar os dados no próprio navegador |
| **Node.js** (`node:test`) | Testar as regras do app |
| **Tesseract.js** e **jsQR** | Ler o texto e o QR Code da foto da nota, no próprio aparelho |
| **Playwright** | Testar o app num navegador de verdade, no computador e no celular |
| **GitHub Actions** | Rodar os testes e a análise de segurança a cada mudança |
| **CodeQL** e **Dependabot** | Procurar falhas de segurança e manter as ferramentas atualizadas, automaticamente |
| **GitHub Pages** | Hospedar o app de graça |

## 📁 Como o código está organizado

```
meus-gastos/
├── index.html            # a página do app
├── manifest.webmanifest  # nome, cores e ícones do app instalado
├── css/estilo.css        # visual (claro e escuro)
├── fontes/               # fontes guardadas no projeto (licença OFL)
├── js/
│   ├── nucleo.js         # regras: dinheiro, datas, validação, CSV (testado)
│   ├── armazenamento.js  # salvar e carregar do navegador
│   ├── nota.js           # entende o texto da nota fiscal (testado)
│   ├── leitor.js         # lê a foto: texto (OCR) e QR Code
│   └── app.js            # tela: formulário, resumo, lista
├── vendor/               # bibliotecas do leitor de nota, guardadas no projeto
├── test/                 # testes das regras
├── e2e/                  # testes de ponta a ponta no navegador (com notas de exemplo)
├── scripts/vendor.mjs    # copia as bibliotecas do leitor para vendor/
├── scripts/versao.mjs    # etiqueta de versão nos arquivos: o celular baixa a versão nova sozinho
└── docs/                 # imagens deste README
```

As regras ficam separadas da tela (`nucleo.js` e `nota.js`) justamente para poderem ser testadas sozinhas, sem abrir navegador.

## ▶️ Como rodar no seu computador

Não precisa instalar nada além de um navegador. Como o app usa módulos JavaScript, ele precisa ser aberto por um servidor local, e não com dois cliques no arquivo:

```bash
git clone https://github.com/Gustavoblancoc/meus-gastos.git
cd meus-gastos
python3 -m http.server 8000
```

Depois abra **http://localhost:8000**.

Funciona nos navegadores atuais. No iPhone, precisa do iOS 16.4 ou mais recente.

Para rodar os testes, com Node.js 22 ou mais recente:

```bash
npm install
npx playwright install chromium
npm run test:tudo
```

## 👤 Autor

**Gustavo Blanco**, profissional de logística aérea internacional com formação em Sistemas de Informação.

[![LinkedIn](https://img.shields.io/badge/LinkedIn-gustavo--blancoc-0A66C2?style=flat-square&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/gustavo-blancoc)
[![GitHub](https://img.shields.io/badge/GitHub-Gustavoblancoc-181717?style=flat-square&logo=github&logoColor=white)](https://github.com/Gustavoblancoc)

## 🗒️ Histórico de versões

O que mudou em cada versão está no [CHANGELOG.md](CHANGELOG.md).

## 📄 Licença

Distribuído sob a licença MIT. Veja [LICENSE](LICENSE). As fontes Figtree e Bricolage Grotesque usam a licença SIL Open Font License, incluída na pasta `fontes/`.

Encontrou uma falha de segurança? Veja [SECURITY.md](SECURITY.md).
