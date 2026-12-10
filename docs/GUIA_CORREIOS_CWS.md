# Guia de Ativação — API CWS dos Correios (Frete PAC/SEDEX e CEP)

## 1. Onde pegar os 3 dados no portal dos Correios
1. **Cartão de Postagem (`CORREIOS_CARTAO_POSTAGEM`):**
   - Acesse https://empresas.correios.com.br/#/login (usuário = CNPJ somente números).
   - No menu de gestão do contrato, copie o **Número do Cartão de Postagem** (10 dígitos).
2. **Código de Acesso às APIs (`CORREIOS_CODIGO_ACESSO`):**
   - Acesse https://cws.correios.com.br com o mesmo login (CNPJ + senha do Meu Correios Empresas).
   - Vá em **Gestão de Acesso a APIs** → **Gerar código de acesso** (ou visualizar o existente) e copie a chave gerada.
   - Verifique na aba de APIs habilitadas do contrato se **CEP**, **Preço** e **Prazo** estão ativas (contratos ativos já vêm com elas liberadas).
3. **CEP de Origem (`CORREIOS_CEP_ORIGEM`):**
   - CEP do ateliê da Tânia Fabrícia (8 dígitos, somente números).

---

## 2. Rodar o DDL das dimensões no Firebird
Execute [002_correios_dimensoes.sql](../backend/sql/002_correios_dimensoes.sql) no banco remoto `portalsoft.net.br:/home/TANIA_FABRICIA/Dados/PRINCIPAL.FDB`.
- Adiciona `PRO_PESO_G`, `PRO_COMPRIMENTO_CM`, `PRO_LARGURA_CM`, `PRO_ALTURA_CM` (padrão `300g`, `20×15×6 cm`).

---

## 3. Recompilar Linux64 e atualizar o Cloud Run (WSL2 Debian)
1. Compile o projeto `backend.dproj` no Delphi em **Linux64** e copie para `backend/dist/backend`.
2. No **WSL2 Debian**, faça o redeploy e configure as variáveis de ambiente:
   ```bash
   cd /mnt/d/PROJETOS/TaniaFabricia/backend/dist
   gcloud run deploy servidor-tania-fabricia \
     --source . \
     --project vast-reality-210413 \
     --region southamerica-east1 \
     --allow-unauthenticated \
     --port 8080 \
     --update-env-vars "CORREIOS_USUARIO=SEU_CNPJ_NUMEROS,CORREIOS_CODIGO_ACESSO=SEU_CODIGO_CWS,CORREIOS_CARTAO_POSTAGEM=SEU_CARTAO,CORREIOS_CEP_ORIGEM=CEP_ATELIE,CORREIOS_SERVICOS=03298:PAC,03220:SEDEX"
   ```

> **Dica sobre códigos de serviço (`CORREIOS_SERVICOS`):**
> O padrão de contratos Correios Empresas (Agência/Contrato) é `03298` (PAC) e `03220` (SEDEX). Se o contrato da Tânia usar outros códigos (ex.: `04669` / `04162`), basta ajustar a variável `CORREIOS_SERVICOS` no Cloud Run sem precisar recompilar nada!
