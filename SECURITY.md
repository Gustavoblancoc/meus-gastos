# Segurança

## Encontrou uma falha?

Obrigado por avisar! Por favor, **não abra uma issue pública**. Use a aba **Security → Report a vulnerability** deste repositório, ou fale comigo pelo [LinkedIn](https://www.linkedin.com/in/gustavo-blancoc). Respondo assim que possível.

## Como o projeto se protege

| Proteção | O que faz |
| --- | --- |
| Dados só no navegador | Não existe servidor nem banco de dados para ser invadido. Nada sai do aparelho |
| Content Security Policy | O navegador só executa o código do próprio app. Nenhum script, fonte ou conexão externa é permitido. A única liberação extra (`wasm-unsafe-eval`) serve para o motor do leitor e não permite executar texto como código |
| Escape de HTML | Textos digitados nunca viram código (proteção contra XSS) |
| Validação de backup | Cada item de um backup é conferido, e só os campos conhecidos são copiados (sem poluição de objeto). Substituir dados exige confirmação |
| Anti-travamento | Texto lido da foto com tamanho limitado (sem ReDoS), fotos acima de 60 megapixels recusadas, leitura cancelada após 90 s e memória liberada após 2 min |
| CSV seguro | Células que começam com `=`, `+`, `-` ou `@` não viram fórmula no Excel |
| Anti-clickjacking | O app se recusa a funcionar se outro site tentar exibi-lo escondido dentro dele |
| Poucas bibliotecas, guardadas no projeto | Só as duas do leitor de nota (Tesseract.js e jsQR). Ficam dentro do projeto e só carregam quando o leitor é usado |
| Foto tratada como desconhecida | Texto e QR Code lidos da foto nunca viram código. O link do QR nunca é aberto, e só a chave de uma NFC-e válida é aceita |
| Proteção contra perda | Armazenamento permanente pedido ao navegador e lembrete de backup a cada 30 dias |
| Leitura no aparelho | A foto da nota não sai do celular e não fica guardada |
| CodeQL | Análise automática de segurança do GitHub a cada mudança e toda semana |
| Ações fixadas por SHA | As ferramentas do GitHub Actions estão presas a um commit exato, que não pode ser trocado por um invasor |
| Testes automáticos | 23 testes das regras e 105 testes de ponta a ponta (computador, Android e iPhone/Safari), com ataques simulados, a cada mudança no código |
| Dependabot | Avisa toda semana se as ferramentas de teste e automação têm versão nova |
