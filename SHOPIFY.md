# Integração Shopify (dez/2026)

A Shopify é a **fonte única** da loja. O Supabase saiu.

```
Shopify (produtos, pedidos, clientes, cupons, conteúdo do site)
  ├── Storefront API (token público) ──► site: vitrine, banners, depoimentos, carrinho
  │                                        └─► checkout da própria Shopify
  └── Admin API (só no servidor) ◄── api/admin/* ◄── painel /admin (senha)
```

- Editou na Shopify → aparece no /admin e no site. Editou no /admin → grava na Shopify.
- Conteúdo do site = metaobjects `gnation_site` (handle `principal`) e `gnation_depoimento`.
- Vitrine da home: tag `destaque` (lançamentos) e `confira` ("Confira também") no produto.
- Só produto **ativo** e publicado no canal headless aparece no site.
- Conta do cliente = área de cliente da Shopify (`VITE_SHOPIFY_ACCOUNT_URL`).

## Variáveis

| Onde | Variável |
|---|---|
| Vercel + `.env.local` (públicas) | `VITE_SHOPIFY_DOMAIN`, `VITE_SHOPIFY_STOREFRONT_TOKEN`, `VITE_SHOPIFY_API_VERSION` |
| Vercel + `.env.local` (secretas) | `SHOPIFY_STORE_DOMAIN`, `SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET` |

O token Admin vem do app **G-Nation Painel** (Dev Dashboard → org "Minha loja")
via client credentials grant (`api/_lib/shopify.js`), renovado sozinho a cada 24h.

## Setup (uma vez, idempotente)

```
node --env-file=.env.local scripts/shopify-setup.mjs
```
Cria os metaobjects do site e publica todos os produtos nos canais (não muda status).

## Teste local

`vercel dev` não serve os módulos do Vite por causa do rewrite do `vercel.json`.
Rode as funções com `vercel dev --listen 3210` (com as variáveis exportadas) e o
Vite com proxy de `/api` pra porta 3210.
