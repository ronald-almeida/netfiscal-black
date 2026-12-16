# NetFiscal Black - Checkout Pix (Nexum Pay)

## Estrutura do Pacote
- `index.html`: Checkout completo com a nova imagem do produto (`assets/produto-mba.png`), valor atualizado para **R$ 397,00**, integração com a API Nexum Pay e contagem regressiva de **5 minutos** com regeneração automática ao expirar.
- `assets/produto-mba.png`: Banner oficial do MBA Reforma Tributária & Gestão Tributária.
- `api/create-pix.js`: Serverless Function da Vercel que cria a cobrança Pix na Nexum Pay (`POST /api/public/pix/create`) sanitizando nome e CPF.
- `api/check-pix.js`: Serverless Function da Vercel que consulta o status do pagamento (`GET /api/public/pix/status/{tx_id}`).
- `vercel.json`: Configuração das funções serverless na Vercel.

## Como publicar na Vercel
1. Extraia os arquivos na raiz do seu repositório GitHub (`netfiscal-black`) e faça o `git push`.
2. No painel do projeto na Vercel, acesse **Settings > Environment Variables** e configure:
   - `NEXUM_CHAT_ID` = Seu Chat ID da conta Nexum Pay
   - `NEXUM_API_CREDENTIAL` = Sua credencial fixa gerada na aba *Integração* da Nexum Pay
   - `NEXUM_ORIGIN` = `https://botnexumpay.com` (ou a origem cadastrada em `ALLOWED_PUBLIC_API_ORIGINS`)
3. Faça um **Redeploy** na Vercel para carregar as variáveis de ambiente.
