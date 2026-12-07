# Histórico de versões

Todas as mudanças importantes do **Meus Gastos** ficam registradas aqui.
O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e as versões seguem o [Versionamento Semântico](https://semver.org/lang/pt-BR/):

- **MAIOR** (2.0.0): mudança que quebra algo que já funcionava, como o formato do backup
- **MENOR** (1.1.0): recurso novo, sem quebrar nada
- **CORREÇÃO** (1.0.1): conserto de erro

## [1.3.0] - 2026-12-07

### Adicionado
- Pedido de **armazenamento permanente** ao navegador, para os dados não serem apagados sozinhos
- **Lembrete de backup** a cada 30 dias
- Quadrado colorido com a sigla (CR, DB, VR, VA) em cada lançamento da lista
- Etiqueta de versão nos arquivos: o celular baixa as atualizações sozinho

### Segurança
- Auditoria completa: proteção contra travamento (ReDoS e "foto-bomba"), backup com confirmação antes de substituir dados
- Testes de ponta a ponta também no **iPhone (Safari)**
- Ações do GitHub fixadas pelo SHA do commit

### Corrigido
- App não carregava no Safari por causa da regra `upgrade-insecure-requests` na CSP
- Nome da loja no Safari agora termina no "LTDA"

## [1.2.0] - 2026-12-07

### Adicionado
- **Leitor de nota fiscal:** a foto da nota preenche valor, forma de pagamento, data, local e categoria
- Leitura do **QR Code da NFC-e**, com conferência da chave de acesso
- Recorte automático da nota, remoção de sombra e conferência do total
- Formas de pagamento em painéis com a cor de cada uma

### Corrigido
- Nome da loja: razão social (LTDA/ME) tem prioridade e CNPJ lido errado é descartado

## [1.1.0] - 2026-12-07

### Adicionado
- Testes de ponta a ponta com Playwright (computador e celular Android)

### Corrigido
- Data da fatura não pode mais ser anterior à data da compra
- "Desfazer" confere se o salvamento realmente aconteceu

## [1.0.0] - 2026-12-06

### Adicionado
- Primeira versão: gastos por mês, forma de pagamento e categoria, com comparação com o mês anterior
- Ciclo da fatura do cartão de crédito
- Backup e exportação em CSV
- Instalação na tela inicial do celular (ícones e manifest)
- Segurança: fontes locais, CSP fechada, anti-clickjacking, CodeQL e SECURITY.md

[1.3.0]: https://github.com/Gustavoblancoc/meus-gastos/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/Gustavoblancoc/meus-gastos/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/Gustavoblancoc/meus-gastos/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/Gustavoblancoc/meus-gastos/releases/tag/v1.0.0
