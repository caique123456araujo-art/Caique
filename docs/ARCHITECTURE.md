# Arquitetura inicial

## Direção

Aplicativo TypeScript baseado em Expo, React Native e React Native Web. A intenção é compartilhar regras de negócio entre navegador, Android e iOS, adaptando a apresentação quando necessário.

A arquitetura começa como um monólito modular no cliente. Um backend será introduzido somente quando houver necessidade concreta de persistência, autenticação ou integrações protegidas.

## Estrutura existente

- `app/`: rotas e telas Expo Router. A tela inicial atual é demonstrativa.
- `src/domain/`: regras puras e contratos do domínio, sem dependência de React Native.
- `docs/`: escopo, decisões e contratos arquiteturais.
- `backend/`: ainda não implementado.
- `integrations/`: ainda não implementado.

## Camadas e limites

1. **Apresentação (`app/`)**: recebe entradas, exibe estados e chama funções de aplicação/domínio. Não deve conter regras financeiras nem credenciais.
2. **Domínio (`src/domain/`)**: tipos canônicos, normalização, validações e cálculos determinísticos. Não importa componentes, APIs ou bibliotecas de interface.
3. **Aplicação (futura)**: coordena casos de uso, cache e repositórios sem acoplar telas a fornecedores.
4. **Integrações (futuras)**: adaptadores para fontes de preço e dados veiculares, sempre por contratos explícitos.
5. **Backend (futuro)**: autenticação, persistência e chamadas que exijam segredos, autorização, auditoria ou controle de custos.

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

- A interface inicial está em `app/index.tsx` e permanece demonstrativa.
- Os primeiros contratos de veículo/evidência e cálculos puros estão em `src/domain/`.
- Há uma suíte inicial de seis testes de domínio em `tests/domain.test.cjs`, executada pelo comando `npm run test:domain`.
- A suíte foi validada isoladamente com TypeScript e Node; ainda falta executá-la no checkout completo do aplicativo.
- Não há backend, autenticação, persistência, fornecedor externo ou pagamento conectado.
- A aplicação ainda precisa de instalação de dependências, typecheck completo e validação real em web/dispositivo.

## Custos e CI

- Não criar workflows do GitHub Actions neste início.
- Priorizar validações locais e ferramentas gratuitas.
- Supabase permanece desconectado até decisão explícita e revisão de custos.
- Não inserir credenciais ou dados reais neste repositório.

## Próximas etapas

1. Executar a suíte de domínio e o typecheck no checkout completo do aplicativo.
2. Expandir testes para casos-limite e validar contratos.
3. Criar casos de uso e estados demonstrativos para o primeiro fluxo de avaliação.
3. Conectar a interface aos casos de uso sem alterar a identidade visual sem aprovação.
4. Validar navegador e Android; depois iOS.
5. Avaliar backend e fontes externas somente após validar o MVP, direitos de uso e custo unitário.
