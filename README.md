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
  <img src="https://img.shields.io/badge/bibliotecas%20no%20app-0-0d6a4d?style=flat-square" alt="Nenhuma biblioteca de terceiros no app">
  <img src="https://img.shields.io/badge/licen%C3%A7a-MIT-0d6a4d?style=flat-square" alt="Licença MIT">
</p>

<p align="center">
  <img src="docs/computador.png" alt="Tela do Meus Gastos no computador" width="100%">
</p>

<p align="center"><sub>Os valores dos prints são de exemplo.</sub></p>

---

## 💡 Por que este projeto existe

Quem usa cartão de crédito, débito, vale-refeição e vale-alimentação ao mesmo tempo dificilmente sabe, no meio do mês, **quanto já gastou em cada um**. O cartão de crédito complica mais: a compra de hoje pode cair na fatura do mês que vem.

O **Meus Gastos** resolve isso. Você lança cada gasto em poucos segundos, e o app mostra na hora o total do mês, quanto foi em cada forma de pagamento, quanto ainda sobra nos vales e em que categorias o dinheiro está indo.

## ✨ O que ele faz

| Recurso | Como funciona |
| --- | --- |
| 💰 **Resumo do mês** | Total gasto, número de lançamentos, média por dia e comparação com o mês anterior |
| 💳 **Quatro formas de pagamento** | Crédito, débito, Vale Refeição e Vale Alimentação, cada uma com sua cor. Toque num cartão para filtrar a lista |
| 🧾 **Ciclo da fatura** | No crédito, você pode dizer em qual fatura o gasto vai cair. Ele passa a contar no mês da fatura, e não no da compra |
| 🍽️ **Saldo dos vales** | Informe quanto cai por mês no VR e no VA. Os cartões mostram quanto ainda sobra, ou quanto passou |
| 📊 **Por categoria** | Barras mostram onde o dinheiro está indo: mercado, transporte, contas e mais |
| 🔍 **Busca** | Encontre qualquer lançamento pela descrição ou pela categoria |
| ✏️ **Editar e desfazer** | Edite qualquer gasto. Se apagar por engano, toque em "Desfazer" |
| 📝 **Observação do mês** | Uma anotação que aparece no resumo, por exemplo as datas da fatura |
| 📥 **Exportar para Excel** | Baixe os gastos do mês em CSV, que já abre certinho no Excel em português |
| 💾 **Backup** | Baixe um arquivo com todos os seus dados e restaure quando quiser, inclusive em outro aparelho |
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

**O risco:** alguém mandar um "backup" modificado com dados estranhos, valores negativos, datas impossíveis ou código escondido, para bagunçar ou atacar o app.

**A proteção:** cada item do backup é conferido um por um. O que estiver fora do padrão é descartado, e o app avisa quantos itens foram ignorados. O arquivo também tem tamanho máximo (5 MB) e precisa ser do próprio Meus Gastos.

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

**Como está configurada:** no modo mais fechado possível. **Tudo vem do próprio app**, e nenhuma conexão com servidor externo é permitida (`connect-src 'none'`). Até as fontes ficam guardadas no projeto, em vez de vir do Google. Se uma falha passasse despercebida, o navegador ainda bloquearia o código invasor, e não teria para onde mandar os seus dados.

</details>

<details>
<summary><b>Proteção contra clickjacking</b></summary>
<br>

**O risco:** um site malicioso abrir o Meus Gastos escondido dentro dele, invisível, para enganar a pessoa e fazer ela clicar em botões sem perceber.

**A proteção:** o app percebe quando está sendo exibido dentro de outro site e se recusa a funcionar, mostrando só um aviso.

</details>

<details>
<summary><b>Zero dependências de terceiros</b></summary>
<br>

**O cuidado:** o app que vai para o navegador não usa nenhuma biblioteca externa. Todo o código foi escrito para ele. A única ferramenta de fora (Playwright) é usada só para rodar os testes e nunca chega a quem usa o app.

**Por que importa:** muitas falhas de segurança chegam por bibliotecas desatualizadas. Sem dependências, não há falha de terceiros para herdar. O teste da página confirma: ao abrir o app, **nenhuma requisição sai para fora do próprio site**.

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

**1. Testes das regras (8 testes).** Conferem as contas e as validações sem abrir a tela: formatação do dinheiro, datas impossíveis, fatura antes da compra, proteção contra XSS, backup adulterado e CSV injection.

**2. Testes de ponta a ponta (22 cenários, no computador e no celular, 44 no total).** Um navegador de verdade abre o app e usa como uma pessoa usaria: lança gastos, edita, apaga e desfaz, filtra, busca, troca de mês, define o saldo dos vales, escreve a observação, exporta o CSV, faz backup e restaura em "outro aparelho". Também tenta atacar o app com texto malicioso e confere que não aparece nenhum erro nem nenhuma conexão externa.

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
│   └── app.js            # tela: formulário, resumo, lista
├── test/                 # testes das regras
├── e2e/                  # testes de ponta a ponta no navegador
└── docs/                 # imagens deste README
```

As regras ficam separadas da tela (`nucleo.js`) justamente para poderem ser testadas sozinhas, sem abrir navegador.

## ▶️ Como rodar no seu computador

Não precisa instalar nada além de um navegador. Como o app usa módulos JavaScript, ele precisa ser aberto por um servidor local, e não com dois cliques no arquivo:

```bash
git clone https://github.com/Gustavoblancoc/meus-gastos.git
cd meus-gastos
python3 -m http.server 8000
```

Depois abra **http://localhost:8000**.

Para rodar os testes, com Node.js 20 ou mais recente:

```bash
npm install
npx playwright install chromium
npm run test:tudo
```

## 👤 Autor

**Gustavo Blanco**, profissional de logística aérea internacional com formação em Sistemas de Informação.

[![LinkedIn](https://img.shields.io/badge/LinkedIn-gustavo--blancoc-0A66C2?style=flat-square&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/gustavo-blancoc)
[![GitHub](https://img.shields.io/badge/GitHub-Gustavoblancoc-181717?style=flat-square&logo=github&logoColor=white)](https://github.com/Gustavoblancoc)

## 📄 Licença

Distribuído sob a licença MIT. Veja [LICENSE](LICENSE). As fontes Figtree e Bricolage Grotesque usam a licença SIL Open Font License, incluída na pasta `fontes/`.

Encontrou uma falha de segurança? Veja [SECURITY.md](SECURITY.md).
