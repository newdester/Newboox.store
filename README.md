# Newboox

## Fluxo implementado

`/`, `/game`, `/lampada`, `/mel` ou `/agua` → `/cart` → `/checkout` → `/thank-you`

O carrinho aceita um modelo por pedido e salva o produto e a quantidade no navegador. A vitrine, o carrinho e o checkout compartilham o mesmo catálogo validado no servidor.

## Mercado Pago — ambiente de teste

1. Copie `.env.example` para `.env`.
2. Preencha `MP_PUBLIC_KEY` e `MP_ACCESS_TOKEN` com as credenciais de **teste** da sua aplicação Mercado Pago.
3. Execute `npm start` nesta pasta.
4. Abra `http://localhost:4173`.

O checkout oferece cartão de crédito pelo Brick oficial do Mercado Pago e Pix pela API da Cakto. Os campos do cartão são hospedados/tokenizados pelo Mercado Pago: o projeto não grava número do cartão, CVV ou senha. O Pix só é solicitado depois que a pessoa escolhe esse meio; o QR é gerado localmente a partir do código retornado pela Cakto.

PageView, ViewContent, AddToCart, InitiateCheckout e AddPaymentInfo são enviados pelo Pixel e pela Conversions API com o mesmo `event_id` para deduplicação. Compras aprovadas são confirmadas no servidor e enviadas à Meta. A atribuição usa `_fbp`, `_fbc`/`fbclid`, navegador e IP, além de dados normalizados disponíveis no pagamento. Não mantenha `META_TEST_EVENT_CODE` configurado no ambiente de produção.

O checkout envia InitiateCheckout e AddPaymentInfo quando a pessoa escolhe Pix ou cartão. A aprovação via Cakto é confirmada pela API/webhook, e a compra é enviada à Meta com evento deduplicável pelo ID do pedido.

## Oferta

- Lavadora SOARFLY: **R$ 189,00** em 127 V ou 220 V e **R$ 232,90** na versão bivolt, em até 12x no cartão.
- Game R36S 64 GB: **R$ 78,41** em até 3x sem juros no cartão ou **R$ 70,57** no Pix.
- AquaBlast: **R$ 66,57** no cartão e **R$ 59,91 no Pix** por unidade (10% de desconto); kit azul + preto por **R$ 133,14** no cartão ou **R$ 119,82 no Pix**. O Mercado Pago mostra as parcelas disponíveis para cada cartão, até o limite configurado no produto.
- **Entrega padrão grátis**, com prazo estimado de **5 a 7 dias corridos** após confirmação do pagamento.
- **SEDEX** por **R$ 12,36**, com prazo estimado de **2 a 3 dias úteis**.
- Ao concluir os dados, o cliente escolhe Pix Cakto ou cartão de crédito Mercado Pago. Um Pix Cakto emitido permanece válido até a expiração; para evitar cobranças duplicadas, o checkout não permite trocar para cartão enquanto o QR continua válido.

## Antes de produção

- No Vercel, use o repositório `newdester/Newboox.store`, selecione a branch `main` e mantenha o diretório raiz como `./`.
- Em **Settings → Environment Variables**, cadastre `MP_PUBLIC_KEY` e `MP_ACCESS_TOKEN`; não as coloque em arquivos do projeto.
- Para Pix AquaBlast, cadastre `CLIENT_ID_CAKTO` (configuração), `API_CAKTO` (secret), `WEBHOOK_CAKTO_SECRET` (secret), `WEBHOOK_LINK_CAKTO` e `CAKTO_OFFER_IDS` (configuração JSON). As ofertas ativas atuais são `xgvj2xi` (1 unidade) e `33yuz4j` (kit de 2); exemplo: `{"AQUABLAST_1UN":"xgvj2xi","AQUABLAST_2UN":"33yuz4j"}`. O checkout rejeita a cobrança se o total retornado pela Cakto diferir do exibido.
- A chave de API Cakto precisa de `payments` + `write` para gerar Pix e `orders` + `read` para consultar o status. Cadastre no painel a URL `https://newboox.store/api/cakto/webhook`, com o mesmo segredo em `WEBHOOK_CAKTO_SECRET`, e assine `purchase_approved` para confirmar as vendas na Meta.
- Para salvar o funil no painel entre deploys, crie um banco Redis REST no Upstash e cadastre `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN` como variáveis protegidas da Production na Vercel.
- Use uma URL pública com HTTPS em `PUBLIC_BASE_URL`.
- Configure uma notificação (webhook) do Mercado Pago apontando para `/api/mercadopago/webhook`; a assinatura HMAC é validada por `MP_WEBHOOK_SECRET`.
- Troque as chaves de teste pelas chaves de produção somente depois de concluir uma compra de teste aprovada.
- Publique este servidor Node; hospedar somente os arquivos HTML não processará pagamentos.

## Painel de operações

O painel fica em `/admin`. Ele consulta o Mercado Pago no servidor, resume vendas, pagamentos pendentes, meios de pagamento, parcelas, compara períodos e mostra o funil do site, eventos aceitos pela Meta, presença de identificadores de atribuição e os eventos recentes sem dados pessoais. O histórico do funil usa Redis REST do Upstash. Dados de contato só são liberados com `ADMIN_DASHBOARD_TOKEN`; cartão, CPF e segredos nunca são exibidos.

Para incorporar desempenho de anúncios por campanha, configure também `META_AD_ACCOUNT_ID`, `META_ADS_ACCESS_TOKEN` (com permissões `ads_read` e `read_insights`) e `META_GRAPH_API_VERSION`. O token da Conversions API não deve ser reutilizado para esse fim.

Limites atuais: a API do Mercado Pago fornece até doze meses de pagamentos; as contagens agregadas do funil são retidas por até 400 dias e a lista de eventos recentes não inclui dados pessoais. O histórico anterior à configuração do Redis não pode ser reconstruído pelo site.

## Verificações realizadas

- Sintaxe do servidor e dos scripts JavaScript.
- Resposta HTTP das quatro páginas e da rota de configuração.
- Proteção do endpoint de pagamento sem credenciais: retorna `503`, sem criar cobrança.
