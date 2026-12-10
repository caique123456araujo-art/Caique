# Escopo do produto

**Marca de trabalho:** InvestigaCar (adotada em 10/12/2026; disponibilidade jurídica e comercial pendente de validação).

## Público inicial

Compradores de veículos usados no Brasil. Lojistas e revendedores entram como segundo segmento, após validar a experiência do comprador.

## Problema

O comprador precisa juntar informações de várias fontes, interpretar termos técnicos e avaliar riscos financeiros e mecânicos. O produto organiza evidências e explica o que elas significam.

## MVP (primeira versão utilizável)

### Incluído
- Página inicial com busca por veículo.
- Identificação manual por marca, modelo, versão e ano; placa será adicionada quando houver fonte legítima e contrato de dados.
- Consulta de referência FIPE por fonte permitida, com data e origem explícitas.
- Comparação manual entre dois veículos, exibindo preço anunciado e distância percentual até a referência informada; custo econômico aparece quando os dados de custo dos dois veículos são fornecidos.
- Comparação entre preço anunciado, referência e faixa de mercado quando houver amostra suficiente.
- Calculadora de custo de propriedade: combustível, seguro informado pelo usuário, manutenção estimada, IPVA e financiamento.
- Relatório com evidências, fontes, data da consulta, limitações e grau de confiança.
- Área "Minha garagem" para registrar veículos e lembretes.

### Fora do MVP
- Consulta automática de placa em bases restritas.
- Histórico de leilão/sinistro sem fornecedor contratado e autorizado.
- Pagamentos reais, carteira ou créditos.
- Diagnóstico mecânico definitivo por IA.
- Marketplace, intermediação de seguros ou financiamento.

## Regras de confiança

1. "Não encontrado" não significa "não existe".
2. Toda informação externa deve indicar fonte e data.
3. Estimativas devem ser identificadas como estimativas.
4. A IA não pode inventar dados ausentes nem emitir garantia de procedência.
5. O usuário deve poder abrir os detalhes que sustentam uma conclusão.
6. Dados pessoais e consultas sensíveis exigem base legal, finalidade e controles adequados.

## Modelo comercial a validar

- Ferramentas básicas gratuitas.
- Relatórios pagos somente depois de validar custos, cobertura, direitos de uso e qualidade do fornecedor.
- Planos profissionais para lojistas apenas após entrevistas e teste de disposição a pagar.
- Não ativar assinatura ou cobrança antes de termos política de reembolso, suporte e custo unitário conhecido.

## Métricas de validação

- Percentual de usuários que concluem uma avaliação.
- Percentual que entende a recomendação.
- Diferença entre preço estimado e preço de negociação observado.
- Custo por relatório versus receita líquida.
- Taxa de retorno para manutenção/garagem.
- Incidentes de dados incorretos ou interpretação enganosa.


## Estado da comparação de veículos

A tela de comparação permite cadastrar dois veículos e comparar valores e custos digitados pelo usuário. Ela não consulta FIPE, anúncios, histórico ou bases externas. A referência é manual e a tela não deve apresentar seus resultados como avaliação de mercado verificada. O custo econômico mensal é calculado quando os dados necessários de ambos os veículos são preenchidos; se faltarem dados de um deles, a dimensão fica indisponível, sem presumir custo zero. Não há nota geral nem indicação automática de vencedor.
