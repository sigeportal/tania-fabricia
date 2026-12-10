# Guia de Deploy Dedicado — Tânia Fabrícia (Costura Criativa)

Este guia resume os passos para colocar o ambiente **100% dedicado** da Tânia Fabrícia no ar (Banco Firebird, Backend Delphi Horse, Mercado Pago e Firebase Hosting).

---

## 1. Banco de Dados Firebird (Novo Banco Dedicado)
1. Crie uma nova base Firebird dedicada para a Tânia Fabrícia (a partir do template zerado do `portalDelivery`).
2. Execute o script DDL idempotente [001_migracao_tania_fabricia.sql](../backend/sql/001_migracao_tania_fabricia.sql) via `isql` ou IBExpert/FlameRobin.
   - Adiciona: `CAT_SLUG`, `CAT_DESCRICAO`, `CAT_ESTADO`, `PRO_ESTOQUE`, `PE_PERSONALIZACAO` e os campos de rastreamento, visitante e Mercado Pago em `PEDIDOS`.

---

## 2. Backend Delphi Horse (`backend/`)
1. Configure as variáveis de ambiente no servidor / Cloud Run / Windows (usando como referência [backend/.env.example](../backend/.env.example)):
   - `MP_ACCESS_TOKEN`: Access Token da aplicação Mercado Pago (teste ou produção — **nunca** colocar no frontend nem commitar no Git).
   - `MP_FRONTEND_URL`: URL pública do site no Firebase Hosting (ex.: `https://tania-fabricia.web.app`).
   - `MP_WEBHOOK_URL`: URL pública HTTPS do webhook do backend (ex.: `https://api-tania-fabricia.run.app/v1/mercadopago/webhook`).
   - `MP_SANDBOX`: `true` durante testes com contas Seller/Buyer de teste; `false` em produção.
2. Compile o executável `backend.dpr` (Delphi 10.2.3 Tokyo) e suba o serviço dedicado.
3. Valide o Swagger/saúde em `https://<seu-backend>/swagger/doc/html`.

---

## 3. Webhook no Painel do Mercado Pago
1. Acesse [Mercado Pago Developers](https://www.mercadopago.com.br/developers/panel) → sua aplicação → **Webhooks**.
2. Configure a URL de produção/teste para:
   ```
   https://<seu-backend>/v1/mercadopago/webhook
   ```
3. Marque o evento **`Pagamentos` (`payment`)** e salve.
4. Quando um pagamento for aprovado, o backend Delphi:
   - Consulta a API oficial `/v1/payments/{id}` para validar a autenticidade;
   - Atualiza `PED_ESTADO = 'Pago'`, `PED_MP_STATUS = 'approved'`, `PED_MP_PAYMENT_ID` e `PED_VLR_PAGO`;
   - Executa a **baixa automática e idempotente** de `PRODUTOS.PRO_ESTOQUE`.

---

## 4. Frontend React + Firebase Hosting (`Frontend/`)
1. Crie um novo projeto no [Firebase Console](https://console.firebase.google.com/) (ex.: `tania-fabricia`).
2. Atualize `Frontend/.firebaserc` apontando `"default"` para o ID do novo projeto.
3. Configure `Frontend/.env` (a partir de `Frontend/.env.example`) com:
   - Credenciais Web do novo projeto Firebase (`VITE_FIREBASE_*`);
   - `VITE_API_URL=https://<seu-backend>/v1`.
4. Faça o build e o deploy:
   ```bash
   cd Frontend
   npm run build
   firebase deploy --only hosting
   ```

---

## 5. Checklist de Validação Ponta a Ponta
- [ ] Cadastrar 1 categoria (com slug e descrição) e 1 produto (com foto e estoque = `2`) em `/admin/cardapio`.
- [ ] Abrir `/` e `/Produtos` em aba anônima (sem login) e confirmar que a vitrine, filtros e modal de personalização funcionam.
- [ ] Adicionar o produto ao `/Carrinho` com uma personalização de bordado, finalizar como visitante usando **Mercado Pago (Checkout Pro)** e pagar com a conta de teste Buyer.
- [ ] Confirmar o retorno em `/pagamento/retorno`, atualização do pedido para `Pago` e redução automática do estoque para `1`.
- [ ] No `/admin/pedidos`, avançar o pedido para `Em Produção` → `Enviado` e informar um código de rastreio de teste.
- [ ] Abrir `/Rastrear` em aba anônima, consultar com `Número do Pedido + E-mail` e verificar a timeline e o link dos Correios.
