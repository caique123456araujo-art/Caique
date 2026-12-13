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

- Aplicativo Expo Router com telas de início, estoque e repasse, leads e follow-up, catálogo, proposta, backup único, Story, avaliação e comparação manual.
- Estoque local e gratuito no aparelho: cadastro colando anúncio, busca, filtro por status, faixas de repasse/lojista/portal por percentuais editáveis sobre a FIPE informada, margem estimada, dias no status, alertas de plausibilidade, compartilhamento de mensagem, gerador local de Story 1080 × 1920 com até 3 fotos, logo, contato e 3 modelos, e backup exportável/importável. Sem login, servidor ou API paga.
- Backup único local de estoque, leads, histórico e configurações, com restauração confirmada.
- Fotos salvas por veículo, custos reais de preparação/comissão/outros e lucro realizado após a venda.
- Notificações locais de follow-up e histórico do lead por etapa, contato e proposta.
- Gerador local de proposta: entrada, troca, parcelas com taxa editável, validade, envio ao WhatsApp do lead e registro no funil com follow-up.
- Painel do dia na tela inicial com dados reais do aparelho: follow-ups vencidos/hoje, veículos ativos, negociações paradas, valor do estoque, margem estimada e itens de atenção.
- Catálogo local de vários veículos: seleção do estoque, mensagem única com FIPE/desconto/contato e compartilhamento.
- Leads e follow-up locais: funil por etapa, vínculo com veículo do estoque, origem, próxima ação, vencidos primeiro, WhatsApp/ligação com um toque, registro de contato com reagendamento e backup exportável/importável.
- Preenchimento automático local e gratuito na avaliação: extrai marca, modelo, ano e preço do texto colado do anúncio e estima custos vazios por categoria, sem sobrescrever valores digitados e sem consulta externa.
- Contratos de veículo, evidências e conhecimento mecânico em `src/domain/`.
- Análise determinística de preço e calculadora de custo de propriedade, incluindo separação entre desembolso e custo econômico.
- Caso de uso `evaluateVehicle` para estruturar avaliação com dados fornecidos pelo usuário.
- Caso de uso `investigateMechanicalKnowledge` para organizar achados mecânicos previamente cadastrados, verificar compatibilidade declarada e classificar níveis de evidência.
- Validação de entradas em runtime, normalização sintática de placa e parsing de números no padrão brasileiro.
- Suíte de domínio com 61 testes automatizados em `tests/domain.test.cjs`, executável por `npm run test:domain`. A suíte passou integralmente localmente após a inclusão do preenchimento automático e do estoque local.
- `npm run typecheck` executado e aprovado localmente na `main` após a sincronização.
- A prévia web foi iniciada anteriormente com Expo; isso não equivale à homologação completa em dispositivos.
- Nenhuma API externa, consulta real por placa, autenticação, banco de dados ou pagamento conectado.

## Limites importantes

A investigação mecânica ainda não possui uma base real de defeitos, boletins ou intervalos de manutenção. O caso de uso organiza registros fornecidos ao sistema; não consulta fabricantes, oficinas, recalls ou a internet e não diagnostica um veículo individual.

A ausência de registros ou de correspondência não significa ausência de defeitos, recalls, sinistros ou restrições. A avaliação atual não substitui vistoria, laudo cautelar, consulta oficial ou orientação profissional.

## Próximos passos

1. Validar o estoque local com intermediadores reais e registrar o feedback.
2. Fazer revisão técnica da camada mecânica e dos contratos de evidência.
3. Validar os fluxos e a usabilidade no navegador e em Android.
4. Planejar uma base mecânica curada, com documentos legítimos, fontes rastreáveis, datas e revisão humana.
5. Avaliar fontes externas somente após verificar autorização, cobertura, qualidade e custo unitário.

Consulte [docs/PRODUCT_SCOPE.md](docs/PRODUCT_SCOPE.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DOMAIN_CONTRACTS.md](docs/DOMAIN_CONTRACTS.md) e o [baseline de segurança e confiabilidade](docs/SECURITY_BASELINE.md).
