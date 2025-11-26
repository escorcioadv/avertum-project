# 🛠️ Guia de Configuração para Desenvolvedores - SaaS Jurídico

Este guia fornece instruções detalhadas para configurar o ambiente de desenvolvimento do sistema SaaS Jurídico Preventivo.

## 📋 Pré-requisitos

### Software Necessário

- **Node.js 20+** - Runtime JavaScript
- **npm 9+** ou **yarn 1.22+** - Gerenciador de pacotes
- **Docker 24+** - Containerização
- **Docker Compose 2.0+** - Orquestração de containers
- **Git 2.30+** - Controle de versão
- **VSCode** - Editor recomendado

### Verificar Instalações

```bash
# Verificar versões
node --version    # Deve ser 20.x.x ou superior
npm --version     # Deve ser 9.x.x ou superior
docker --version  # Deve ser 24.x.x ou superior
docker compose version  # Deve ser 2.x.x ou superior
git --version     # Deve ser 2.30.x ou superior
```

## 🚀 Configuração Inicial

### 1. Clonar o Repositório

```bash
git clone <repository-url>
cd juridico-saas
```

### 2. Configurar Variáveis de Ambiente

```bash
# Copiar arquivo de exemplo
cp .env.example .env

# Editar configurações
nano .env
```

#### Arquivo .env Padrão

```env
# =================================
# CONFIGURAÇÕES GERAIS
# =================================
NODE_ENV=development
PORT=3001
FRONTEND_URL=http://localhost:5173

# =================================
# DATABASE
# =================================
DATABASE_URL="postgresql://juridico:senha123@localhost:5432/juridico_dev"
POSTGRES_DB=juridico_dev
POSTGRES_USER=juridico
POSTGRES_PASSWORD=senha123
POSTGRES_PORT=5432

# =================================
# REDIS
# =================================
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=

# =================================
# JWT
# =================================
JWT_SECRET=sua-chave-secreta-super-segura-aqui-256-bits
JWT_REFRESH_SECRET=sua-chave-refresh-secreta-super-segura-aqui-256-bits
JWT_EXPIRES_IN=1h
JWT_REFRESH_EXPIRES_IN=7d

# =================================
# EMAIL (SendGrid)
# =================================
SENDGRID_API_KEY=SG.seu-api-key-aqui
FROM_EMAIL=noreply@juridico.escorcio.com.br
FROM_NAME="SaaS Jurídico"

# =================================
# FILE STORAGE (AWS S3)
# =================================
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=seu-access-key
AWS_SECRET_ACCESS_KEY=sua-secret-key
S3_BUCKET=juridico-saas-files
S3_PUBLIC_URL=https://juridico-saas-files.s3.amazonaws.com

# =================================
# ASSINATURA DIGITAL (DocuSign)
# =================================
DOCUSIGN_INTEGRATION_KEY=sua-integration-key
DOCUSIGN_USER_ID=seu-user-id
DOCUSIGN_ACCOUNT_ID=sua-account-id
DOCUSIGN_PRIVATE_KEY_PATH=./keys/docusign_private.key
DOCUSIGN_SANDBOX=true

# =================================
# INTEGRAÇÕES IA
# =================================
OPENAI_API_KEY=sk-sua-chave-openai-aqui
OPENAI_MODEL=gpt-4
CLAUDE_API_KEY=sua-chave-claude-aqui

# =================================
# MONITORAMENTO (Sentry)
# =================================
SENTRY_DSN=https://sua-sentry-dsn-aqui
SENTRY_ENVIRONMENT=development

# =================================
# LOGS
# =================================
LOG_LEVEL=debug
LOG_FORMAT=pretty
```

### 3. Inicializar Serviços com Docker

```bash
# Subir serviços de infraestrutura
docker compose up -d postgres redis mailhog

# Verificar se os serviços estão rodando
docker compose ps
```

### 4. Configurar Backend

```bash
# Navegar para o backend
cd backend

# Instalar dependências
npm install

# Gerar cliente Prisma
npx prisma generate

# Executar migrations
npx prisma migrate dev --name init

# Popular banco com dados de teste
npx prisma db seed

# Compilar TypeScript
npm run build

# Executar testes para validar setup
npm run test
```

### 5. Configurar Frontend

```bash
# Navegar para o frontend
cd ../frontend

# Instalar dependências
npm install

# Compilar para verificar se está tudo ok
npm run build

# Executar testes
npm run test
```

## 🏃 Executar em Desenvolvimento

### Opção 1: Usando Makefile (Recomendado)

```bash
# Na raiz do projeto
make dev        # Inicia todos os serviços em desenvolvimento
make stop       # Para todos os serviços
make restart    # Reinicia todos os serviços
make logs       # Visualiza logs de todos os serviços
```

### Opção 2: Manualmente

```bash
# Terminal 1 - Backend
cd backend
npm run dev

# Terminal 2 - Frontend
cd frontend
npm run dev

# Terminal 3 - Logs dos serviços
docker compose logs -f postgres redis mailhog
```

### Opção 3: Docker Compose Completo

```bash
# Sobe todos os serviços incluindo frontend e backend
docker compose -f docker-compose.dev.yml up

# Com rebuild das imagens
docker compose -f docker-compose.dev.yml up --build
```

## 📱 URLs de Acesso

Após inicializar todos os serviços:

| Serviço | URL | Descrição |
|---------|-----|-----------|
| **Frontend** | http://localhost:5173 | Interface React |
| **Backend API** | http://localhost:3001 | API REST |
| **API Docs** | http://localhost:3001/documentation | Swagger UI |
| **Database** | localhost:5432 | PostgreSQL |
| **Redis** | localhost:6379 | Cache/Sessions |
| **MailHog** | http://localhost:8025 | Email testing |
| **Grafana** | http://localhost:3000 | Monitoramento |
| **Prometheus** | http://localhost:9090 | Métricas |

## 🔧 Configurações do Editor

### VSCode

#### Extensões Recomendadas

```json
// .vscode/extensions.json
{
  "recommendations": [
    "bradlc.vscode-tailwindcss",
    "esbenp.prettier-vscode",
    "dbaeumer.vscode-eslint",
    "ms-vscode.vscode-typescript-next",
    "prisma.prisma",
    "ms-vscode.vscode-json",
    "redhat.vscode-yaml",
    "ms-vscode.remote-containers",
    "ms-vscode.remote-ssh",
    "ms-vscode.remote-wsl"
  ]
}
```

#### Configurações do Workspace

```json
// .vscode/settings.json
{
  "typescript.preferences.importModuleSpecifier": "relative",
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true,
    "source.organizeImports": true
  },
  "files.exclude": {
    "**/node_modules": true,
    "**/dist": true,
    "**/.git": true
  },
  "search.exclude": {
    "**/node_modules": true,
    "**/dist": true
  },
  "emmet.includeLanguages": {
    "typescript": "html",
    "typescriptreact": "html"
  },
  "tailwindCSS.includeLanguages": {
    "typescript": "html",
    "typescriptreact": "html"
  }
}
```

#### Snippets Úteis

```json
// .vscode/snippets.json
{
  "React Functional Component": {
    "prefix": "rfc",
    "body": [
      "interface ${1:ComponentName}Props {",
      "  $2",
      "}",
      "",
      "export function ${1:ComponentName}({ $3 }: ${1:ComponentName}Props) {",
      "  return (",
      "    <div>",
      "      $0",
      "    </div>",
      "  )",
      "}"
    ],
    "description": "Create a React functional component with TypeScript"
  },
  "Fastify Route": {
    "prefix": "route",
    "body": [
      "fastify.${1:get}<{ ${2:Body: RequestBody} }>('${3:/path}', {",
      "  schema: ${4:schema},",
      "  preHandler: [${5:fastify.authenticate}]",
      "}, async (request, reply) => {",
      "  $0",
      "  return reply.send(result);",
      "});"
    ],
    "description": "Create a Fastify route"
  }
}
```

## 🗄️ Banco de Dados

### Comandos Prisma Úteis

```bash
# Gerar cliente após mudanças no schema
npx prisma generate

# Criar nova migration
npx prisma migrate dev --name nome-da-migration

# Reset do banco (CUIDADO!)
npx prisma migrate reset

# Aplicar migrations em produção
npx prisma migrate deploy

# Visualizar banco no Prisma Studio
npx prisma studio

# Popular banco com seeds
npx prisma db seed

# Backup do banco
pg_dump juridico_dev > backup.sql
```

### Conectar ao PostgreSQL

```bash
# Via Docker
docker exec -it juridico-postgres psql -U juridico -d juridico_dev

# Via psql local (se instalado)
psql -h localhost -p 5432 -U juridico -d juridico_dev
```

## 📦 Scripts Disponíveis

### Backend

```bash
npm run dev          # Desenvolvimento com hot reload
npm run build        # Build para produção
npm run start        # Inicia versão de produção
npm run test         # Executa testes
npm run test:watch   # Testes em modo watch
npm run test:coverage # Testes com coverage
npm run lint         # Executa ESLint
npm run lint:fix     # Corrige problemas de lint
npm run type-check   # Verifica tipos TypeScript
npm run db:migrate   # Executa migrations
npm run db:seed      # Popular banco com dados de teste
npm run db:studio    # Abre Prisma Studio
```

### Frontend

```bash
npm run dev          # Desenvolvimento com Vite
npm run build        # Build para produção
npm run preview      # Preview da build de produção
npm run test         # Executa testes com Vitest
npm run test:ui      # Interface de testes
npm run test:coverage # Testes com coverage
npm run lint         # Executa ESLint
npm run lint:fix     # Corrige problemas de lint
npm run type-check   # Verifica tipos TypeScript
```

### Raiz do Projeto

```bash
npm run dev          # Inicia backend e frontend
npm run test:all     # Executa todos os testes
npm run lint:all     # Lint em todo o projeto
npm run build:all    # Build completo
npm run clean        # Limpa node_modules e builds
```

## 🧪 Executando Testes

### Testes Unitários

```bash
# Backend
cd backend
npm run test

# Frontend
cd frontend
npm run test

# Todos os testes
npm run test:all
```

### Testes de Integração

```bash
# Backend
cd backend
npm run test:integration

# Com base de dados limpa
npm run test:integration:clean
```

### Testes E2E

```bash
# Preparar ambiente
npm run test:e2e:setup

# Executar testes E2E
npm run test:e2e

# Com interface gráfica
npm run test:e2e:ui

# Apenas um teste específico
npx playwright test complaint-workflow
```

## 🐛 Debug

### Backend (Node.js)

```bash
# Debug com VSCode
npm run dev:debug

# Debug com Chrome DevTools
npm run dev:inspect
```

#### Configuração de Debug no VSCode

```json
// .vscode/launch.json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Debug Backend",
      "type": "node",
      "request": "launch",
      "program": "${workspaceFolder}/backend/src/server.ts",
      "env": {
        "NODE_ENV": "development"
      },
      "runtimeArgs": ["-r", "ts-node/register"],
      "console": "integratedTerminal"
    },
    {
      "name": "Debug Tests",
      "type": "node",
      "request": "launch",
      "program": "${workspaceFolder}/backend/node_modules/.bin/jest",
      "args": ["--runInBand"],
      "console": "integratedTerminal",
      "internalConsoleOptions": "neverOpen"
    }
  ]
}
```

### Frontend (React)

```bash
# Debug no browser
npm run dev

# Abrir devtools no VSCode
Ctrl+Shift+P > "Debug: Open Link"
```

## 🔄 Hot Reload

### Backend

O backend usa `nodemon` para hot reload automático:

```bash
# Já configurado no npm run dev
npm run dev
```

### Frontend

O frontend usa Vite HMR (Hot Module Replacement):

```bash
# Já configurado no npm run dev
npm run dev
```

## 📊 Monitoramento Local

### Logs

```bash
# Logs em tempo real
make logs

# Logs específicos
docker compose logs -f postgres
docker compose logs -f redis

# Logs da aplicação
tail -f backend/logs/app.log
tail -f backend/logs/error.log
```

### Métricas

- **Grafana**: http://localhost:3000 (admin/admin)
- **Prometheus**: http://localhost:9090
- **Health Check**: http://localhost:3001/health

## 🔧 Troubleshooting

### Problemas Comuns

#### 1. Erro de Conexão com PostgreSQL

```bash
# Verificar se o PostgreSQL está rodando
docker compose ps postgres

# Verificar logs
docker compose logs postgres

# Reiniciar serviço
docker compose restart postgres
```

#### 2. Porta já em uso

```bash
# Verificar processo usando a porta
lsof -i :3001
lsof -i :5173

# Matar processo
kill -9 <PID>
```

#### 3. Problemas com Prisma

```bash
# Regenerar cliente
npx prisma generate

# Reset completo (CUIDADO!)
npx prisma migrate reset

# Verificar schema
npx prisma validate
```

#### 4. Cache de dependências

```bash
# Limpar cache npm
npm cache clean --force

# Remover node_modules
rm -rf node_modules package-lock.json
npm install

# Limpar cache do Docker
docker system prune -f
```

#### 5. Problemas com TypeScript

```bash
# Verificar tipos
npm run type-check

# Regenerar tipos
npx tsc --noEmit
```

### Comandos de Diagnóstico

```bash
# Status geral do sistema
make status

# Verificar conectividade
make health-check

# Limpar tudo e reiniciar
make clean && make dev
```

## 🔄 Atualizações

### Dependências

```bash
# Verificar dependências desatualizadas
npm outdated

# Atualizar dependências menores
npm update

# Atualizar dependências maiores (cuidado!)
npx npm-check-updates -u
npm install
```

### Migrações de Schema

```bash
# Criar nova migration
npx prisma migrate dev --name nome-descritivo

# Aplicar em produção
npx prisma migrate deploy
```

## 📚 Recursos Adicionais

### Documentação

- [Fastify](https://www.fastify.io/docs/latest/)
- [Prisma](https://www.prisma.io/docs)
- [React](https://reactjs.org/docs)
- [TailwindCSS](https://tailwindcss.com/docs)
- [TypeScript](https://www.typescriptlang.org/docs)

### Ferramentas Úteis

- [Prisma Studio](https://www.prisma.io/studio) - Interface para banco
- [React DevTools](https://chrome.google.com/webstore/detail/react-developer-tools/fmkadmapgofadopljbjfkapdkoienihi)
- [Redux DevTools](https://chrome.google.com/webstore/detail/redux-devtools/lmhkpmbekcpmknklioeibfkpmmfibljd)
- [Postman](https://www.postman.com/) - Teste de APIs

### Comunidade

- [GitHub Issues](https://github.com/escorcio/juridico-saas/issues)
- [Discord](https://discord.gg/escorcio)
- [Email](mailto:dev@escorcio.com.br)

---

Para problemas não resolvidos, consulte:
- [FAQ](./faq.md)
- [Troubleshooting](./troubleshooting.md)
- [Arquitetura](./architecture.md)