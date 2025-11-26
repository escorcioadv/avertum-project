# Fix: Frontend API URL Configuration

**Data:** 2025-10-30
**Problema:** Frontend builded estava acessando `http://localhost:3001/api` ao invés do domínio de produção
**Impacto:** ERR_CONNECTION_REFUSED em todas as requisições do frontend em produção

## Causa Raiz

O arquivo `/var/www/avertum/frontend/.env` estava configurado com:

```env
VITE_API_URL=http://localhost:3001/api
```

Isso fazia com que o frontend compilado (build estático) tentasse acessar localhost ao invés de usar o mesmo domínio (same-origin).

## Solução Aplicada

**Arquivo modificado:** `/var/www/avertum/frontend/.env`

```diff
-VITE_API_URL=http://localhost:3001/api
+VITE_API_URL=/api
```

Mudança para path relativo `/api` faz com que:
- Em desenvolvimento local: acessa `http://localhost:5173/api` (proxy do Vite redireciona para backend)
- Em produção: acessa `https://www.avertum.com.br/api` (Nginx faz proxy para backend)

## Ações Tomadas

1. Modificação do `.env`: `VITE_API_URL=/api`
2. Rebuild do frontend: `npm run build`
3. Rebuild da imagem Docker: `docker compose build --no-cache frontend`
4. Restart do container: `docker compose up -d --force-recreate frontend`

## Verificação

```bash
# Testar API via HTTPS
curl -I https://www.avertum.com.br/api/health

# Deve retornar: HTTP/2 401 (esperado, endpoint protegido)
```

## Configuração Correta para Produção

**Para ambiente de produção, sempre usar:**

```env
VITE_API_URL=/api
```

**Nunca usar:**
- ❌ `http://localhost:3001/api` (só funciona localmente)
- ❌ `https://www.avertum.com.br/api` (hard-coded, não funciona em outros ambientes)

## Referências

- Vite Env Variables: https://vitejs.dev/guide/env-and-mode.html
- Arquivo modificado: `/var/www/avertum/frontend/.env`
- Commit: (próximo commit incluirá esta documentação)
