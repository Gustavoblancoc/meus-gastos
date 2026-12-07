# Segurança

## Encontrou uma falha?

Obrigado por avisar! Por favor, **não abra uma issue pública**. Use a aba **Security → Report a vulnerability** deste repositório, ou fale comigo pelo [LinkedIn](https://www.linkedin.com/in/gustavo-blancoc). Respondo assim que possível.

## Como o projeto se protege

| Proteção | O que faz |
| --- | --- |
| Dados só no navegador | Não existe servidor nem banco de dados para ser invadido. Nada sai do aparelho |
| Content Security Policy | O navegador só executa o código do próprio app. Nenhum script, fonte ou conexão externa é permitido |
| Escape de HTML | Textos digitados nunca viram código (proteção contra XSS) |
| Validação de backup | Cada item de um backup é conferido. Itens fora do padrão são descartados |
| CSV seguro | Células que começam com `=`, `+`, `-` ou `@` não viram fórmula no Excel |
| Anti-clickjacking | O app se recusa a funcionar se outro site tentar exibi-lo escondido dentro dele |
| Sem bibliotecas no app | O app não usa nenhuma biblioteca de terceiros, então não herda falhas de ninguém |
| CodeQL | Análise automática de segurança do GitHub a cada mudança e toda semana |
| Testes automáticos | 8 testes das regras e 44 testes de ponta a ponta verificam o app e os ataques acima a cada mudança no código |
| Dependabot | Avisa toda semana se as ferramentas de teste e automação têm versão nova |
