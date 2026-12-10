# InvestigaCar

Plataforma independente para investigar e avaliar veículos no Brasil, disponível para web, Android e iOS.

> Nome de trabalho adotado em 10/12/2026. A disponibilidade jurídica e comercial ainda precisa ser confirmada antes de publicação.

## Objetivo

Ajudar pessoas a investigar, avaliar, comprar, negociar, manter e vender veículos com informações verificáveis e explicações claras.

## Princípios

- Um único produto multiplataforma, com experiência adaptada a web, Android e iOS.
- Nenhuma consulta paga sem confirmação explícita de compra.
- Nenhuma informação de procedência será inventada ou tratada como garantia absoluta.
- Separar dados observados, estimativas e recomendações geradas por IA.
- Privacidade, LGPD, segurança e rastreabilidade desde o início.
- Não adicionar GitHub Actions ou processos que consumam minutos/créditos sem necessidade.
- Não armazenar chaves, senhas, tokens ou dados pessoais em código versionado.

## Estado atual

- Tela inicial em Expo Router conectada à nova rota de avaliação em `app/evaluate.tsx`.
- Contratos iniciais de veículo e evidências em `src/domain/`.
- Comparação determinística de preço e calculadora de custo de propriedade.
- Primeiro caso de uso em `src/application/evaluate-vehicle.ts`, que combina entradas do usuário sem alegar consultas externas.
- Treze testes automatizados em `tests/domain.test.cjs`, executáveis por `npm run test:domain`.
- A execução anterior confirmou dez testes; dois novos testes de parsing foram adicionados e aguardam reexecução.
- Nenhuma API externa, consulta real por placa, autenticação, banco de dados ou pagamento conectado.
- O typecheck completo do aplicativo Expo e a validação visual em web/dispositivo ainda estão pendentes.

## Próximos passos

1. Executar novamente a suíte de domínio após os novos testes de números brasileiros.
2. Completar typecheck e validação do aplicativo Expo.
3. Validar web e Android antes de integrações externas.
4. Avaliar fontes reais somente após verificar autorização, cobertura, qualidade e custo unitário.

Consulte [docs/PRODUCT_SCOPE.md](docs/PRODUCT_SCOPE.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DOMAIN_CONTRACTS.md](docs/DOMAIN_CONTRACTS.md) e o [baseline de segurança e confiabilidade](docs/SECURITY_BASELINE.md).
