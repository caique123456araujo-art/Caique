# Arquitetura inicial

## Direção

Monorepo TypeScript com Expo/React Native e suporte web via React Native Web. O mesmo domínio de negócio deverá servir às três plataformas, enquanto a interface poderá adaptar navegação e componentes.

## Camadas

- **apps/client:** experiência do comprador (web, Android e iOS).
- **packages/domain:** tipos, regras puras e cálculos sem dependência de interface.
- **packages/ui:** componentes visuais compartilhados quando fizer sentido.
- **backend:** Supabase (Auth, Postgres, Storage e Edge Functions) somente após configurar projeto e políticas.
- **integrations:** adaptadores para FIPE e fornecedores de dados, isolados do domínio.

## Regras arquiteturais

- Chaves privadas nunca ficam no aplicativo nem no repositório.
- Toda chamada a fornecedor pago passa pelo backend, com autorização, idempotência, limite de gasto e registro de auditoria.
- Não chamar fornecedor pago durante renderização ou pré-visualização.
- Não guardar placa, CPF ou histórico pessoal sem necessidade e política definida.
- RLS obrigatória para dados privados no Supabase.
- Cálculos financeiros devem ser determinísticos e testados; IA explica, não substitui cálculo.
- Cada integração precisa de contrato, limites, política de retenção e fallback.
- Ambientes de desenvolvimento, homologação e produção separados.

## Custos e CI

- Não criar workflows do GitHub Actions neste início.
- Testes locais primeiro; CI só será ativada depois de verificar limites gratuitos e configurar execução econômica.
- Supabase permanece desligado até a criação/seleção explícita de projeto e revisão de custos.
- Não inserir credenciais ou dados reais neste repositório.

## Evolução

1. Protótipo funcional com dados de demonstração claramente marcados.
2. Testes de domínio e acessibilidade.
3. Backend e autenticação após revisão de segurança.
4. Fontes externas somente com autorização e custo unitário documentado.
5. Homologação Android/iOS e publicação após validação legal e operacional.
