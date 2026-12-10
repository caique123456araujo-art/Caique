# Contratos iniciais do domínio

Este documento descreve contratos de código já criados em `src/domain/`. Eles não representam integrações reais nem garantem que qualquer informação veicular tenha sido consultada.

## Evidências

Cada informação externa ou estimada deve carregar:

- `status`: `verified`, `estimated`, `partial`, `unavailable`, `not_consulted` ou `not_applicable`.
- `value`: valor disponível ou `null`.
- `source`: origem identificável ou `null`.
- `consultedAt`: data/hora da consulta ou `null`.
- `notes`: observações e limitações.

"Não encontrado" não deve ser convertido automaticamente em "não existe". Falha de consulta também não deve ser apresentada como resultado negativo.

## Veículo

`VehicleIdentity` identifica marca, modelo e ano-modelo, com campos opcionais para versão, ano de fabricação, combustível e transmissão.

`VehicleDossier` reúne a identidade e blocos de evidência. Os campos atuais são um ponto de partida e devem evoluir por migrações/versionamento quando houver persistência.

## Comparação de preço

`analyzeAskingPrice` compara um preço anunciado com uma referência fornecida. O padrão considera até 5% de diferença como proximidade da referência.

O resultado descreve apenas a posição matemática do anúncio em relação à referência. Não é recomendação automática de compra e não avalia estado mecânico, histórico, região ou liquidez.

## Custo de propriedade

`calculateOwnershipCost` estima custo mensal e anual usando valores informados pelo usuário: quilometragem anual, consumo, preço do combustível, seguro, IPVA, manutenção e financiamento.

O resultado depende da qualidade das entradas. Seguro, manutenção e IPVA não são consultados automaticamente. Valores ausentes não devem ser preenchidos com dados inventados.

## Normalização de pesquisa

As funções de normalização limpam texto e placa. A validação de placa é apenas sintática; não consulta cadastro, não comprova existência, titularidade, situação ou procedência do veículo.

## Limites atuais

- Não existe provedor real de FIPE ou histórico veicular conectado.
- Não existe consulta automática de placa.
- Não existe persistência ou autenticação.
- Não existe pagamento.
- Os cálculos precisam receber testes automatizados antes de serem usados em decisões comerciais.
