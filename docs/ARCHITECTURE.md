# Arquitetura inicial

## Direção

Aplicativo TypeScript baseado em Expo, React Native e React Native Web, com regras de negócio compartilhadas entre navegador, Android e iOS.

A arquitetura começa como um monólito modular no cliente. Backend, autenticação e integrações externas serão introduzidos somente quando houver necessidade concreta, revisão de segurança e decisão explícita sobre custos.

## Estrutura existente

- `app/`: rotas e telas Expo Router para início, avaliação e comparação.
- `src/domain/`: tipos, normalização, validações e cálculos puros, sem dependência de React Native.
- `src/application/`: casos de uso que coordenam o domínio; inclui `evaluateVehicle` e `investigateMechanicalKnowledge`.
- `tests/`: testes automatizados de domínio e aplicação executados com Node.js.
- `docs/`: escopo, decisões, contratos e baseline de segurança.
- Backend, autenticação, persistência e integrações externas: ainda não implementados.

## Camadas e limites

1. **Apresentação (`app/`)**: recebe entradas, exibe estados e chama casos de uso. Não deve conter regras financeiras nem credenciais.
2. **Domínio (`src/domain/`)**: tipos canônicos, normalização, validações e cálculos determinísticos. Não importa componentes, APIs ou bibliotecas de interface.
3. **Aplicação (`src/application/`)**: coordena casos de uso sem acoplar telas a fornecedores.
4. **Integrações (futuras)**: adaptadores para fontes de preço e dados veiculares, sempre por contratos explícitos.
5. **Backend (futuro)**: autenticação, persistência e chamadas que exijam segredos, autorização, auditoria ou controle de custos.

## Segurança e confiabilidade

Os controles mínimos de proveniência, privacidade, validação, integridade, auditoria futura e avaliação de fornecedores estão definidos em [SECURITY_BASELINE.md](SECURITY_BASELINE.md). Esse documento é uma diretriz; não implica que controles de backend já estejam implementados.

## Regras arquiteturais

- Chaves privadas nunca ficam no aplicativo nem no repositório.
- O cliente não chama diretamente fornecedores pagos nem serviços de IA que exijam segredo.
- Toda chamada a fornecedor pago passa pelo backend, com autorização, idempotência, limite de gasto e auditoria.
- Não chamar fornecedor pago durante renderização ou pré-visualização.
- Não guardar placa, CPF ou histórico pessoal sem necessidade e política definida.
- RLS será obrigatória para dados privados caso Supabase seja adotado.
- Cálculos financeiros devem ser determinísticos e testáveis; IA poderá explicar resultados, não substituir cálculos nem inventar fatos.
- Cada integração precisa de contrato, limites, política de retenção, origem, data e tratamento de falhas.
- Dado ausente, não consultado, indisponível e inconclusivo são estados diferentes.
- Ambientes de desenvolvimento, homologação e produção devem ser separados quando o backend existir.

## Estado atual verificado

- A tela inicial `app/index.tsx` encaminha para o fluxo de avaliação.
- `app/evaluate.tsx` permite informar identidade do veículo, preço anunciado, referência manual e custos de propriedade; apresenta limitações e status das evidências.
- `app/compare.tsx` oferece comparação manual entre dois veículos, sem vencedor geral automático.
- O caso de uso `evaluateVehicle` combina somente dados informados pelo usuário e deixa explícito que consultas externas não ocorreram.
- O domínio contém normalização sintática de placa, análise de preço, comparação, cálculo de custo de propriedade, parsing numérico brasileiro e contratos de inteligência mecânica.
- `investigateMechanicalKnowledge` organiza achados mecânicos previamente cadastrados, valida a entrada em runtime, separa registros compatíveis e não compatíveis e preserva os limites da evidência. Não realiza consultas externas nem diagnóstico individual.
- A suíte contém 40 testes automatizados. A execução local na branch de integração aprovou 40/40; a repetição na `main` está em andamento.
- `npm run typecheck` foi executado e aprovado no Termux após sincronizar a `main` com o commit de integração.
- A prévia web já foi iniciada com Expo, mas a homologação completa em navegador e dispositivos ainda está pendente.
- Não há backend, autenticação, persistência, fornecedor externo ou pagamento conectado.
- A demonstração independente em `spck-demo/` é apenas uma prévia offline; não é a aplicação Expo nem executa consultas reais.

## Custos e CI

- Não criar workflows do GitHub Actions neste início.
- Priorizar validações locais e ferramentas gratuitas.
- Supabase permanece desconectado até decisão explícita e revisão de custos.
- Não inserir credenciais ou dados reais neste repositório.

## Próximas etapas

1. Confirmar a execução dos 40 testes de domínio na `main`.
2. Revisar os contratos e os limites da inteligência mecânica.
3. Validar o runtime e a usabilidade no navegador e Android; depois iOS.
4. Planejar curadoria de dados mecânicos com fontes legítimas e revisão humana.
5. Avaliar backend e fontes externas somente após validar o MVP, direitos de uso e custo unitário.
