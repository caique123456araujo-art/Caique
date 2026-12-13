# Roteiro de teste no Android — InvestigaCar

Objetivo: validar no aparelho real o que teste automatizado não prova — fotos,
compartilhamento, notificação, persistência e uso com uma mão. Custo: R$ 0.

## Preparação (sem gastar nada)

Pré-requisitos: um computador com Node.js e Git, o celular Android e os dois na
mesma rede Wi-Fi.

```bash
git clone https://github.com/caique123456araujo-art/Caique.git
cd Caique
npm install
npx expo start
```

1. Instale o **Expo Go** no Android (gratuito).
2. Escaneie o QR Code que aparece no terminal.
3. Aguarde o app carregar. Se a rede bloquear, tente `npx expo start --tunnel`
   (pode ser mais lento).
4. Anote: modelo do celular, versão do Android e versão do Expo Go.

> Limite conhecido: o Expo Go serve para validar o fluxo, mas notificações e
> alguns comportamentos nativos podem diferir de um build instalado. Se a
> notificação não chegar no Expo Go, registre como observação — não conclua
> sozinho que o recurso está quebrado.

## Dados de teste sugeridos

Veículo:

- Texto de anúncio: `BMW 320i M Sport 2024, 58.000 km, flex, automática. R$ 230.000`
- FIPE informada: `305638`
- Custo de aquisição: `210000`
- Preparação: `3000` · Comissão: `2000` · Outros: `1000`

Lead:

- Nome: seu próprio nome (para receber o WhatsApp de teste)
- Telefone: seu número com DDD
- Origem: WhatsApp
- Follow-up: amanhã

## Casos de teste

Marque cada item como **passou**, **falhou** ou **observação**.

### 1. Abertura e painel do dia

- [ ] App abre sem tela branca nem erro vermelho.
- [ ] Painel do dia aparece com números (zero no primeiro uso).
- [ ] Home mostra apenas módulos reais: estoque, leads, catálogo, proposta,
      avaliação, comparação e backup.

### 2. Cadastro com preenchimento automático

- [ ] Em **Estoque e repasse**, cole o texto do anúncio e toque em
      **Preencher automaticamente**.
- [ ] Marca, modelo, ano, preço e km são preenchidos.
- [ ] Informe FIPE, aquisição e custos reais e salve.
- [ ] O cartão mostra faixas de repasse/lojista/portal, margem e custos.

### 3. Fotos do veículo

- [ ] Adicione de 1 a 6 fotos; o app pede permissão de fotos.
- [ ] Miniaturas aparecem e podem ser removidas antes de salvar.
- [ ] Depois de salvar, a primeira foto aparece no cartão do veículo.
- [ ] Negar a permissão mostra mensagem clara, sem travar o app.

### 4. Persistência (o teste mais importante)

- [ ] Feche o app completamente (remova dos recentes).
- [ ] Reabra e confira: veículo, fotos, custos e faixas continuam lá.
- [ ] Ative o modo avião e repita: tudo deve funcionar offline.

### 5. Story

- [ ] Em **Gerar Story**, as fotos do veículo já vêm carregadas.
- [ ] Troque entre os 3 modelos; logo/iniciais não cobrem o título.
- [ ] Compartilhe e confira a imagem recebida (vertical, legível, preço certo).

### 6. Catálogo e mensagem

- [ ] **Compartilhar mensagem** gera texto com FIPE, preço e desconto.
- [ ] **Catálogo** lista só disponíveis/em negociação; vendido não entra.
- [ ] Mensagem do catálogo chega legível no WhatsApp.

### 7. Lead, histórico e notificação

- [ ] Crie o lead de teste vinculado ao veículo, follow-up para amanhã.
- [ ] O app pede permissão de notificação ao salvar.
- [ ] Troque a etapa e registre contato; o histórico mostra os eventos.
- [ ] Botão **WhatsApp** abre conversa com mensagem pronta.
- [ ] No dia seguinte às 9h, a notificação de follow-up chega.
      (Se não chegar no Expo Go, registre como observação com horário e prints.)

### 8. Proposta

- [ ] Gere proposta com entrada, troca e 48 parcelas.
- [ ] Parcela, juros e custo total fazem sentido e a taxa aparece na mensagem.
- [ ] **Enviar no WhatsApp do lead** entrega a proposta.
- [ ] **Registrar proposta no lead** muda a etapa para Proposta e agenda
      follow-up em 2 dias.

### 9. Venda e lucro realizado

- [ ] Edite o veículo: status Vendido, preço vendido, data e comprador.
- [ ] O cartão mostra o lucro realizado (venda − aquisição − custos).
- [ ] O painel do dia atualiza vendidos e estoque ativo.

### 10. Backup único

- [ ] Em **Backup único**, exporte e guarde o texto fora do celular.
- [ ] Confira que o resumo mostra veículos, leads e fotos vinculados.
- [ ] Restauração: só teste importar se tiver o backup exportado em mãos,
      porque ela substitui os dados atuais. O app deve pedir confirmação.

## Como reportar problema

Para cada falha, anote:

1. Tela e passo exato do roteiro.
2. O que você fez, o que esperava e o que aconteceu.
3. Print ou gravação de tela.
4. Modelo do celular, Android e Expo Go.
5. Se acontece sempre ou só às vezes.

## Critério de aprovação

O teste passa se: cadastro com foto persiste após fechar o app, Story e
catálogo compartilham legíveis, lead com histórico funciona, proposta chega no
WhatsApp e backup exporta. Notificação no Expo Go é observação, não bloqueio.
