# Auto Intelligence

Plataforma independente de inteligência automotiva para web, Android e iOS.

> Nome provisório de trabalho. A marca final será definida antes de qualquer publicação comercial.

## Objetivo

Ajudar pessoas a investigar, avaliar, comprar, negociar, manter e vender veículos com informações verificáveis e explicações claras.

## Princípios

- Um único produto multiplataforma, com experiência adaptada a web, Android e iOS.
- Nenhuma consulta paga sem confirmação explícita de compra.
- Nenhuma informação de procedência será inventada ou tratada como garantia absoluta.
- Separar dados observados, estimativas e recomendações geradas por IA.
- Privacidade, LGPD, segurança e rastreabilidade desde o início.
- Não adicionar GitHub Actions ou outros processos que consumam minutos/créditos sem necessidade.
- Não armazenar chaves, senhas, tokens ou dados pessoais em código versionado.

## Estado atual

- Tela inicial demonstrativa em Expo Router.
- Primeiros contratos de domínio para veículos e evidências.
- Funções determinísticas iniciais para comparação de preço e custo de propriedade.
- Seis testes iniciais de domínio e comando local `npm run test:domain`.
- Nenhuma API externa, consulta real por placa, autenticação, banco de dados ou pagamento conectado.
- A suíte foi verificada isoladamente; ainda falta executar typecheck e testes no checkout completo e validar o app em web/dispositivo.

## Próximos passos

1. Validar domínio com testes automatizados.
2. Construir o primeiro fluxo utilizável com dados de demonstração claramente identificados.
3. Validar web e Android antes de integrações externas.
4. Avaliar fontes reais somente após verificar autorização, cobertura e custo.

Consulte [docs/PRODUCT_SCOPE.md](docs/PRODUCT_SCOPE.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) e [docs/DOMAIN_CONTRACTS.md](docs/DOMAIN_CONTRACTS.md).
