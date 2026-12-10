# Arquitetura inicial

## Direção

Aplicativo TypeScript baseado em Expo, React Native e React Native Web. A intenção é compartilhar regras de negócio entre navegador, Android e iOS, adaptando a apresentação quando necessário.

A arquitetura começa como um monólito modular no cliente. Um backend será introduzido somente quando houver necessidade concreta de persistência, autenticação ou integrações protegidas.

## Estrutura existente

- `app/`: rotas e telas Expo Router. A tela inicial atual é demonstrativa.
- `src/domain/`: tipos, validações e cálculos puros, sem dependência de React Native.
- `src/application/`: casos de uso que coordenam o domínio.
- `tests/`: testes automatizados de domínio e aplicação.
- `docs/`: escopo, decisões e contratos arquiteturais.
- Backend e integrações externas: ainda não implementados.

## Camadas e limites

1. **Apresentação (`app/`)**: recebe entradas, exibe estados e chama casos de uso. Não deve conter regras financeiras nem credenciais.
2. **Domínio (`src/domain/`)**: tipos canônicos, normalização, validações e cálculos determinísticos. Não importa componentes, APIs ou bibliotecas de interface.
3. **Aplicação (`src/application/`)**: coordena casos de uso sem acoplar telas a fornecedores. O primeiro caso é `evaluateVehicle`.
4. **Integrações (futuras)**: adaptadores para fontes de preço e dados veiculares, sempre por contratos explícitos.
5. **Backend (futuro)**: autenticação, persistência e chamadas que exijam segredos, autorização, auditoria ou controle de custos.

## Segurança e confiabilidade

Os controles mínimos de proveniência, privacidade, validação, integridade, auditoria futura e avaliação de fornecedores estão definidos em [SECURITY_BASELINE.md](SECURITY_BASELINE.md). Esse documento é uma diretriz; não implica que os controles de backend já estejam implementados.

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

## Estado atual

- A tela inicial em `app/index.tsx` encaminha a busca e os módulos de preço/custos para `app/evaluate.tsx`.
- A rota `app/evaluate.tsx` permite informar veículo, preço anunciado, referência manual e custos de propriedade; exibe resultado, limitações e um painel de status das evidências do dossiê.
- Os contratos e cálculos puros estão em `src/domain/`.
- O caso de uso `evaluateVehicle` está em `src/application/evaluate-vehicle.ts`. Ele só combina dados informados pelo usuário e deixa explícito que nenhuma consulta externa ocorreu.
- A suíte contém treze testes definidos. A execução completa após as últimas alterações ainda não foi realizada.
- O typecheck completo e o runtime do aplicativo ainda não foram verificados.
- Não há backend, autenticação, persistência, fornecedor externo ou pagamento conectado.

## Custos e CI

- Não criar workflows do GitHub Actions neste início.
- Priorizar validações locais e ferramentas gratuitas.
- Supabase permanece desconectado até decisão explícita e revisão de custos.
- Não inserir credenciais ou dados reais neste repositório.

## Próximas etapas

1. Validar a nova rota no typecheck completo e no runtime Expo.
2. Testar o fluxo em navegador e Android; depois iOS.
3. Corrigir usabilidade e acessibilidade com base nos testes.
4. Avaliar backend e fontes externas somente após validar o MVP, direitos de uso e custo unitário.
