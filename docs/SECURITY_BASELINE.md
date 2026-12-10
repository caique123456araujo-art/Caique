# Baseline de segurança e confiabilidade

Este documento define controles obrigatórios para a evolução do Auto Intelligence. É uma especificação de engenharia, não uma declaração de que controles futuros já estejam implementados.

## 1. Proveniência de dados automotivos

Toda informação exibida em um relatório deve distinguir claramente:

- **Verificado:** obtido de fonte identificada e consultada com sucesso.
- **Informado pelo usuário:** entrada manual, sem validação externa.
- **Estimado:** cálculo ou estimativa com método e premissas declarados.
- **Parcial:** fonte consultada, mas cobertura incompleta.
- **Indisponível:** fonte conhecida não respondeu ou não forneceu o dado.
- **Não consultado:** nenhuma consulta foi realizada.
- **Não aplicável:** o campo não se aplica àquele veículo ou contexto.

Cada evidência deve registrar fonte, horário da consulta, valor, limitações e, quando disponível, versão/metodologia. Falha de consulta, ausência de registro e resultado negativo são estados diferentes. Nunca converter “não encontrado” em “não existe”.

## 2. Limite entre interface e confiança

- A interface pode validar formato e melhorar a experiência; não é autoridade para autenticação, autorização ou integridade.
- Nenhum segredo, token privado, chave de fornecedor ou credencial de banco pode estar no aplicativo, bundle, repositório ou log.
- Variáveis EXPO_PUBLIC_* são públicas por definição e nunca devem conter segredos.
- Integrações que exigirem segredo, autorização, rate limit, auditoria ou controle de custo devem passar por backend confiável.
- Respostas de fornecedores devem ser validadas no servidor e normalizadas para contratos internos antes de chegar ao domínio.

## 3. Dados pessoais e minimização

- Coletar placa, documentos, localização ou dados do proprietário somente quando houver finalidade definida, base legal e necessidade demonstrável.
- Não armazenar dados pessoais em logs de erro, telemetria ou auditoria.
- Definir retenção, exclusão, exportação e controle de acesso antes de persistir dados pessoais.
- Dados de demonstração devem ser fictícios e claramente identificados.
- Não importar dados, contas, arquivos ou credenciais de projetos anteriores.

## 4. Validação e integridade

- Rejeitar valores não finitos, negativos quando não permitidos, formatos ambíguos e objetos com campos inesperados em operações sensíveis.
- Validar novamente no backend tudo o que impactar dados persistidos, permissões, custos ou decisões.
- Usar operações idempotentes para integrações sujeitas a repetição.
- Não confiar em identificador, papel, status ou resultado de verificação enviado pelo cliente.
- Limitar tamanho, profundidade e quantidade de elementos em payloads externos.

## 5. Auditoria futura

Quando existir backend, registrar eventos de segurança e alterações relevantes com ator derivado da sessão autenticada, ação, alvo, horário e resultado. Sanitizar dados antes de registrar e nunca incluir senhas, tokens, cookies, chaves, documentos completos ou conteúdo privado desnecessário.

Uma trilha de auditoria em memória ou preenchida com ator enviado pelo cliente não constitui prova confiável nem controle de produção.

## 6. Requisitos para qualquer fornecedor externo

Antes de integrar uma fonte de FIPE, anúncios, histórico, leilão, sinistro, restrições ou débitos, documentar:

1. autorização e termos de uso;
2. cobertura geográfica e temporal;
3. definição exata dos campos fornecidos;
4. frequência e data de atualização;
5. disponibilidade, latência e tratamento de falhas;
6. custo por consulta, limites e política de cobrança;
7. política de retenção e uso permitido dos dados;
8. testes com respostas reais anonimizadas e casos de ausência/inconsistência.

Nenhuma consulta paga deve ser ativada sem aprovação explícita do proprietário do projeto.

## 7. Critérios mínimos de revisão

Antes de aceitar uma alteração, verificar:

- testes de sucesso, entradas inválidas, ausência de dados e falha de dependência;
- ausência de segredos e dados pessoais em alterações, logs e fixtures;
- compatibilidade entre contratos de domínio e apresentação;
- mensagens que não confundam estimativa com verificação;
- documentação atualizada sobre o que foi implementado e o que continua pendente.

## Estado

Este baseline orienta o desenvolvimento. Autenticação, backend, persistência, auditoria confiável, integrações externas e controles de produção ainda exigem implementação e testes próprios.
