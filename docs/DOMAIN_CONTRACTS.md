# Contratos iniciais do domínio e aplicação

Este documento descreve contratos implementados em `src/domain/` e o primeiro caso de uso em `src/application/`. Eles não representam integrações reais nem garantem que qualquer informação veicular tenha sido consultada.

## Evidências

Cada informação externa ou estimada deve carregar:

- `status`: `verified`, `user_provided`, `estimated`, `partial`, `unavailable`, `not_consulted` ou `not_applicable`.
- `value`: valor disponível ou `null`.
- `source`: origem identificável ou `null`.
- `consultedAt`: data/hora da consulta ou `null`.
- `notes`: observações e limitações.

"Não encontrado" não deve ser convertido automaticamente em "não existe". Falha de consulta também não deve ser apresentada como resultado negativo.

## Veículo

`VehicleIdentity` identifica marca, modelo e ano-modelo, com campos opcionais para versão, ano de fabricação, combustível e transmissão.

`VehicleDossier` reúne a identidade, preço anunciado, preço de referência e blocos de evidência. `user_provided` identifica valores digitados pelo usuário, sem tratá-los como verificados por uma fonte externa. `not_consulted` indica ausência de consulta, nunca resultado negativo. Os campos atuais são um ponto de partida e devem evoluir por migrações/versionamento quando houver persistência.

## Comparação de preço

`analyzeAskingPrice` compara um preço anunciado com uma referência fornecida. O padrão considera até 5% de diferença como proximidade da referência.

O resultado descreve apenas a posição matemática do anúncio em relação à referência. Não é recomendação automática de compra e não avalia estado mecânico, histórico, região ou liquidez.

## Custo de propriedade

`calculateOwnershipCost` estima custo mensal e anual usando valores informados pelo usuário: quilometragem anual, consumo, preço do combustível, seguro, IPVA, manutenção e financiamento.

Os campos obrigatórios são validados como números finitos e não negativos; consumo precisa ser maior que zero. Quilometragem anual abaixo de 1.000 km gera um alerta de plausibilidade no relatório, mas não bloqueia o cálculo, pois veículos de uso excepcionalmente baixo podem existir. O alerta pede que o usuário confira erros como digitar 12 em vez de 12.000. O resultado depende da qualidade das entradas. Seguro, manutenção e IPVA não são consultados automaticamente.

## Caso de uso: avaliação do veículo

`evaluateVehicle` combina a identidade do veículo, preço anunciado, preço de referência e, opcionalmente, custos de propriedade.

- A comparação só é calculada quando os dois preços são fornecidos.
- O caso de uso rejeita identidade incompleta e ano-modelo inválido.
- O resultado identifica sua origem como `user_input_only`.
- O resultado inclui um dossiê estruturado com preço de referência, mercado, leilão, sinistro, restrições e débitos; cada bloco possui status, valor, fonte, data de consulta e notas.
- O preço de referência manual recebe status `user_provided`; mercado e históricos permanecem `not_consulted` até existir fonte real.
- Não existe inferência de procedência nem recomendação de compra automática.

## Entrada numérica brasileira

`parseBrazilianNumber` interpreta valores no padrão brasileiro, incluindo separador de milhar por ponto e decimal por vírgula. Também aceita ponto decimal quando não há ambiguidade com um agrupamento de milhar. Entradas malformadas são rejeitadas; os formulários devem usar essa função em vez de conversões permissivas.

## Normalização de pesquisa

As funções de normalização limpam texto e placa. A validação de placa é apenas sintática; não consulta cadastro, não comprova existência, titularidade, situação ou procedência do veículo.

## Testes e limites atuais

- A suíte atual contém 39 testes automatizados cobrindo normalização, sintaxe de placa, comparação de preço e veículos, custos de propriedade, validação de entradas, parsing numérico brasileiro, contratos mecânicos, alertas de plausibilidade de quilometragem e investigação mecânica na camada de aplicação. Em 10/12/2026, `npm run typecheck` e `npm run test:domain` passaram no Termux em 10/12/2026; a suíte compilada confirmou 39 testes aprovados e 0 falhas.
- Não existe provedor real de FIPE ou histórico veicular conectado.
- Não existe consulta automática de placa.
- Não existe persistência, autenticação ou pagamento.
- Os resultados atuais não devem ser apresentados como consulta ou avaliação de mercado real.


## Síntese do relatório de decisão

O caso de uso também produz uma síntese determinística para orientar a próxima investigação. Ela:
- nunca recomenda compra quando a cobertura de evidências é insuficiente;
- descreve a comparação de preço como relação matemática entre valores informados;
- alerta explicitamente que preço abaixo da referência não comprova oportunidade;
- lista verificações documentais, de mercado, histórico, vistoria e mecânica;
- não transforma campos sem consulta em resultados negativos.

A síntese é uma organização de próximos passos, não um laudo, garantia de procedência ou recomendação profissional.


## Custos adicionais de propriedade

A calculadora aceita, como campos opcionais, estacionamento mensal, pedágios mensais, licenciamento/taxas anuais e depreciação anual estimada. Valores anuais são rateados por 12 para compor a visão mensal. Campos omitidos entram como zero e não devem ser interpretados como custo inexistente; o usuário precisa decidir se são aplicáveis e informar os valores. Depreciação é uma estimativa manual, não uma previsão de revenda.


### Separação entre desembolso e custo econômico

A calculadora apresenta duas visões para evitar dupla contagem:
- **Desembolso estimado:** inclui despesas recorrentes informadas e parcela de financiamento, mas não inclui depreciação.
- **Custo econômico estimado:** inclui despesas recorrentes e depreciação estimada, mas exclui a parcela de financiamento.

A parcela é fluxo de caixa; depreciação é perda estimada de valor do ativo. Somá-las em um único total distorceria a leitura econômica. As duas métricas continuam dependentes dos dados fornecidos e não substituem uma análise completa do contrato de crédito ou do valor futuro de revenda.


## Comparação estruturada entre veículos

`compareVehicles` compara dois candidatos por dimensões independentes:
- preço anunciado, quando os dois preços forem informados;
- desvio percentual de cada preço em relação à sua própria referência;
- custo econômico mensal estimado, quando ambos tiverem custos calculáveis.

A tela de comparação solicita, para cada veículo, os seis dados-base do custo (quilometragem anual, consumo, preço do combustível, seguro mensal, IPVA anual e manutenção anual). Quilometragem anual abaixo de 1.000 km também aparece como limitação de plausibilidade para o veículo correspondente, sem ser tratada automaticamente como inválida. Também aceita financiamento mensal, estacionamento, pedágios, licenciamento anual e depreciação anual estimada. Se os custos de apenas um veículo forem informados, a dimensão de custo fica indisponível; não se presume que o outro tenha custo zero. O resultado detalha os componentes e separa desembolso mensal de custo econômico mensal.

A função compara a distância percentual absoluta até cada referência (proximidade matemática, não qualidade da referência). Ela não presume que estar abaixo seja melhor: tanto um valor muito abaixo quanto muito acima ficam distantes da referência. A função não gera pontuação ponderada nem vencedor geral. O resultado mantém `overallVerdict: "insufficient_data"`, pois ainda não há dados verificados sobre estado mecânico, quilometragem, versão, região, histórico, documentação e liquidez. Uma dimensão pode favorecer um veículo enquanto outra favorece o concorrente. Todos os valores são informados pelo usuário e não equivalem a pesquisa externa.

## Inteligência mecânica: contratos e limites

O módulo `src/domain/mechanical/mechanical-knowledge.ts` estabelece contratos para achados mecânicos, estimativas de reparo e recomendações de manutenção. Ele é uma fundação de domínio; ainda não contém uma base real de defeitos, boletins ou intervalos de manutenção, nem consulta fabricantes ou oficinas.

Cada achado exige componente, sintomas, condições de ocorrência, gravidade acompanhada de critério, aplicabilidade por marca/modelo/faixa de ano e fonte identificável com URL HTTPS e data de consulta. Geração e código do motor podem restringir ainda mais a aplicação. Quando esses detalhes forem exigidos pela fonte, a ausência deles impede marcar o achado como aplicável.

A classificação da evidência é deliberadamente conservadora:
- `official_or_technical`: boletim do fabricante, aviso oficial de recall ou documento técnico. Isso comprova que existe documentação sobre o tema, não que o veículo individual tenha o defeito. O nível é derivado do tipo de fonte cadastrado; o contrato não autentica o publicador nem verifica independentemente o conteúdo original. Essa checagem precisa ocorrer na curadoria antes de qualquer registro ser apresentado como oficial.
- `observed_case`: laudo de inspeção ou relatório profissional. Descreve um caso observado, sem provar prevalência na frota.
- `reported`: relato de proprietário ou fórum. É sinal para investigação, não defeito confirmado.
- `unverified`: estimativa ou informação fornecida pelo usuário.

Recorrência só pode ser registrada com tamanho de amostra, número de casos observados e metodologia. O contrato não calcula nem inventa uma taxa. Estimativas de reparo exigem faixa ordenada, região, data de validade e fonte. Recomendações de manutenção exigem aplicabilidade, fonte e intervalo por quilometragem e/ou tempo. O módulo não produz diagnóstico remoto nem substitui inspeção presencial.

Os testes de domínio cobrem classificação conservadora, compatibilidade por ano, exigência de fonte e data, validação de amostra, faixa de custo, fonte de manutenção, aplicabilidade por geração/código do motor e organização dos achados na camada de aplicação. A suíte completa foi executada localmente em 10/12/2026, com 39 testes aprovados e nenhuma falha.


## Caso de uso: investigação do conhecimento mecânico

`investigateMechanicalKnowledge` organiza uma lista de achados previamente cadastrados para uma identidade veicular. A função:
- valida identidade e identificadores únicos dos achados;
- separa registros compatíveis da configuração informada dos que não correspondem;
- contabiliza os níveis de evidência sem elevar relatos a confirmações;
- diferencia base vazia, base sem correspondência e base com registros correspondentes;
- apresenta limitações e próximos passos de inspeção.

Este caso de uso não consulta internet, fabricantes, oficinas, recalls ou bases externas. Uma correspondência indica apenas que a documentação se aplica à configuração declarada; não diagnostica o veículo individual. Uma base vazia ou sem correspondências nunca deve ser exibida como “sem defeitos” ou “sem recalls”. A próxima etapa é alimentar a base somente com documentos legítimos, rastreáveis, datados e revisados.
