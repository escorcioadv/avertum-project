# Data Governance - Plan Model

## Visão Geral

Este documento define as políticas de governança de dados, LGPD, segurança e retenção para o modelo `Plan`.

---

## Classificação de Dados

### Categoria: Dados Públicos de Produto

**Nível de Sensibilidade:** PÚBLICO

**Justificativa:**
- Planos e preços são exibidos publicamente na página de pricing
- Não contém informações pessoais identificáveis (PII)
- Não contém segredos ou credenciais
- Não contém dados financeiros de clientes

**LGPD:** Não aplicável (dados públicos, não são dados pessoais)

---

## Inventário de Campos PII

### Campos sem PII (todos os campos)

| Campo | Contém PII? | Justificativa |
|-------|-------------|---------------|
| id | NÃO | Identificador técnico (CUID) |
| name | NÃO | Identificador interno do plano (ex: "basic") |
| displayName | NÃO | Nome público do plano |
| description | NÃO | Descrição pública do plano |
| pricingOptions | NÃO | Preços públicos |
| defaultCycle | NÃO | Configuração de produto |
| availableCycles | NÃO | Configuração de produto |
| currency | NÃO | Código de moeda (ISO) |
| maxUsers | NÃO | Limite técnico do plano |
| maxComplaints | NÃO | Limite técnico do plano |
| maxDocuments | NÃO | Limite técnico do plano |
| maxNpsSurveys | NÃO | Limite técnico do plano |
| maxStorageGB | NÃO | Limite técnico do plano |
| maxWhatsappSends | NÃO | Limite técnico do plano |
| maxActiveCourses | NÃO | Limite técnico do plano |
| features | NÃO | Features técnicas do produto |
| trialDays | NÃO | Configuração comercial |
| popular | NÃO | Flag de marketing |
| enterprise | NÃO | Flag de vendas |
| active | NÃO | Status do plano |
| createdAt | NÃO | Metadado técnico |
| updatedAt | NÃO | Metadado técnico |

**Conclusão:** Nenhum campo contém PII. LGPD não se aplica a esta tabela.

---

## Requisitos de Criptografia

### Criptografia em Repouso

**Status:** Não necessária

**Justificativa:**
- Dados públicos (não sensíveis)
- Preços e features são exibidos abertamente

**Recomendação:** Criptografia a nível de volume/disco (filesystem encryption) já é suficiente para proteção física do servidor.

### Criptografia em Trânsito

**Status:** Obrigatória

**Implementação:**
- HTTPS/TLS 1.3 para API REST
- SSL/TLS para conexão PostgreSQL (em produção)

**Configuração PostgreSQL SSL:**
```bash
# postgresql.conf
ssl = on
ssl_cert_file = '/etc/ssl/certs/server.crt'
ssl_key_file = '/etc/ssl/private/server.key'
```

**Connection string:**
```
DATABASE_URL="postgresql://user:pass@host:5432/db?sslmode=require"
```

---

## Políticas de Retenção

### Retenção de Dados

**Política:** INDEFINIDA (dados de produto)

**Justificativa:**
- Planos são dados de catálogo de produto
- Necessários para operação contínua do negócio
- Histórico de planos é importante para análise de evolução do produto

**Exceção:** Planos marcados como `active: false` podem ser arquivados após 2 anos de inatividade (soft delete, não excluídos).

### Soft Delete vs Hard Delete

**Estratégia:** Soft Delete (campo `active`)

**Implementação:**
```typescript
// Desativar plano (não excluir)
await prisma.plan.update({
  where: { id: planId },
  data: { active: false }
})

// Queries devem filtrar por active
const activePlans = await prisma.plan.findMany({
  where: { active: true }
})
```

**Justificativa:**
- Preservar histórico de planos contratados por tenants
- Permitir análise de evolução de produtos
- Facilitar rollback de mudanças

### Backup e Recuperação

**Frequência de Backup:** Diário (junto com backup completo do banco)

**Retenção de Backups:**
- Backups diários: 30 dias
- Backups semanais: 6 meses
- Backups mensais: 2 anos

**Procedimento de Restauração:**
```bash
# Restaurar tabela plans de backup
pg_restore -h localhost -U postgres -d postgres \
  --table=plans /backup/postgres_backup_2025-11-02.dump
```

**Teste de Recuperação:** Trimestral (a cada 3 meses)

---

## Controle de Acesso

### Níveis de Permissão

#### Read (Público)
**Quem pode acessar:**
- Qualquer visitante do site (não autenticado)
- Usuários autenticados (todos)

**Endpoints:**
- GET /api/plans (lista planos ativos)
- GET /api/plans/:name (detalhes de um plano)

**Filtros aplicados:**
- Apenas planos com `active: true`
- Ordenação por popularidade

#### Write (Restrito)
**Quem pode modificar:**
- APENAS SUPER_ADMIN (role)

**Endpoints:**
- POST /api/admin/plans (criar plano)
- PUT /api/admin/plans/:id (atualizar plano)
- DELETE /api/admin/plans/:id (desativar plano)

**Validação de permissão:**
```typescript
// Middleware de autorização
app.post('/api/admin/plans', {
  preHandler: [app.authenticate, requireRole('SUPER_ADMIN')]
}, async (request, reply) => {
  // Apenas SUPER_ADMIN pode criar planos
})

function requireRole(role: UserRole) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    if (request.user.role !== role) {
      throw new ForbiddenException('Insufficient permissions')
    }
  }
}
```

### Auditoria de Mudanças

**Estratégia:** Registrar mudanças em `audit_logs`

**Eventos auditados:**
- Criação de plano
- Atualização de preços
- Mudança de features
- Desativação de plano

**Implementação:**
```typescript
async function updatePlan(id: string, data: UpdatePlanInput, userId: string) {
  const plan = await prisma.plan.update({
    where: { id },
    data
  })

  // Registrar auditoria
  await prisma.auditLog.create({
    data: {
      action: 'PLAN_UPDATE',
      severity: 'MEDIUM',
      userId,
      resource: 'Plan',
      resourceId: plan.id,
      details: JSON.stringify({
        planName: plan.name,
        changes: data
      }),
      success: true,
      timestamp: new Date(),
      ip: request.ip,
      userAgent: request.headers['user-agent']
    }
  })

  return plan
}
```

---

## Anonimização e Deleção

### Estratégia de Anonimização

**Aplicável?** NÃO (não há PII para anonimizar)

**Procedimento:** N/A

### Estratégia de Deleção

**Hard Delete (irreversível):**

Apenas em casos extremos (plano criado por erro, nunca usado):

```typescript
async function hardDeletePlan(id: string, userId: string) {
  // 1. Verificar se algum tenant está usando o plano
  const tenantsUsingPlan = await prisma.tenant.count({
    where: { plan: plan.name }
  })

  if (tenantsUsingPlan > 0) {
    throw new Error('Não é possível excluir plano em uso por tenants')
  }

  // 2. Registrar auditoria ANTES de excluir
  await prisma.auditLog.create({
    data: {
      action: 'PLAN_HARD_DELETE',
      severity: 'HIGH',
      userId,
      resource: 'Plan',
      resourceId: id,
      details: JSON.stringify({ planName: plan.name }),
      timestamp: new Date()
    }
  })

  // 3. Excluir permanentemente
  await prisma.plan.delete({
    where: { id }
  })
}
```

**Requisitos:**
- Confirmação dupla no frontend (modal de confirmação)
- Apenas SUPER_ADMIN pode executar
- Registro obrigatório em audit logs

---

## Conformidade LGPD

### Artigos Aplicáveis

**Conclusão:** Modelo `Plan` NÃO está sujeito à LGPD.

**Justificativa:**
- Art. 4º, I - LGPD se aplica apenas a dados pessoais
- Art. 5º, I - Dados pessoais são "informações relacionadas a pessoa natural identificada ou identificável"
- Tabela `plans` contém apenas dados de produto (preços, features, limites)
- Nenhum campo identifica ou pode identificar pessoa natural

### Base Legal (se fosse aplicável)

N/A

### Direitos dos Titulares

N/A (não há titulares de dados nesta tabela)

### DPO (Data Protection Officer)

**Responsável:** Equipe Jurídica da Avertum

**Contato:** dpo@avertum.com.br

**Nota:** Embora a tabela `plans` não contenha PII, o DPO deve ser consultado antes de adicionar novos campos que possam conter dados pessoais.

---

## Segurança de Aplicação (OWASP)

### Ameaças Identificadas

#### 1. SQL Injection
**Risco:** BAIXO (uso de Prisma ORM)

**Mitigação:**
- Usar Prisma ORM exclusivamente (queries parametrizadas)
- Evitar `$queryRaw` com interpolação direta
- Validar input com Zod antes de queries

**Exemplo seguro:**
```typescript
// ✅ SAFE
const plan = await prisma.plan.findUnique({
  where: { name: userInput }
})

// ❌ UNSAFE
const plan = await prisma.$queryRaw`
  SELECT * FROM plans WHERE name = ${userInput}
`

// ✅ SAFE (se $queryRaw necessário)
const plan = await prisma.$queryRaw`
  SELECT * FROM plans WHERE name = ${Prisma.sql([userInput])}
`
```

#### 2. Mass Assignment
**Risco:** MÉDIO

**Mitigação:**
- Validar input com Zod schema
- Whitelist de campos permitidos

**Exemplo seguro:**
```typescript
const UpdatePlanSchema = z.object({
  displayName: z.string().optional(),
  description: z.string().optional(),
  pricingOptions: PricingOptionsSchema.optional(),
  features: PlanFeaturesSchema.optional(),
  active: z.boolean().optional(),
}).strict() // .strict() previne campos extras

app.put('/api/admin/plans/:id', async (request, reply) => {
  const validatedData = UpdatePlanSchema.parse(request.body)
  // Apenas campos validados são passados ao Prisma
  const plan = await prisma.plan.update({
    where: { id: request.params.id },
    data: validatedData
  })
  return plan
})
```

#### 3. Authorization Bypass
**Risco:** ALTO (se não implementado corretamente)

**Mitigação:**
- Middleware de autenticação obrigatório em rotas de write
- Verificação de role (SUPER_ADMIN)
- Rate limiting em endpoints públicos

**Exemplo seguro:**
```typescript
// Rota pública (read)
app.get('/api/plans', {
  schema: {
    response: { 200: PlansArraySchema }
  }
}, listActivePlans)

// Rota protegida (write)
app.post('/api/admin/plans', {
  preHandler: [
    app.authenticate,
    requireRole('SUPER_ADMIN')
  ],
  schema: {
    body: CreatePlanSchema,
    response: { 201: PlanSchema }
  }
}, createPlan)
```

#### 4. Denial of Service (DoS)
**Risco:** MÉDIO (endpoint público de listagem)

**Mitigação:**
- Rate limiting: 100 requests/min por IP
- Cache Redis para reduzir carga no banco
- Tamanho máximo de resposta

**Implementação:**
```typescript
app.register(fastifyRateLimit, {
  max: 100,
  timeWindow: '1 minute',
  cache: 10000,
  allowList: ['127.0.0.1'],
  redis: redisClient
})
```

#### 5. Information Disclosure
**Risco:** BAIXO (dados já são públicos)

**Mitigação:**
- Não expor stack traces em produção
- Sanitizar mensagens de erro
- Não incluir `id` interno em respostas públicas (usar `name` como identificador)

**Exemplo seguro:**
```typescript
// ✅ GOOD: Expor apenas name (identificador público)
const plans = await prisma.plan.findMany({
  select: {
    name: true,
    displayName: true,
    pricingOptions: true,
    features: true,
    // Não incluir 'id' (uso interno)
  }
})

// ❌ BAD: Expor id interno
const plans = await prisma.plan.findMany() // Retorna todos campos incluindo id
```

---

## Disaster Recovery

### RPO (Recovery Point Objective)

**Target:** 24 horas

**Justificativa:**
- Dados de planos mudam raramente (semanalmente ou menos)
- Perder 1 dia de mudanças não impacta operação

### RTO (Recovery Time Objective)

**Target:** 2 horas

**Justificativa:**
- Sistema pode operar sem tabela `plans` temporariamente (usar valores hardcoded)
- Recuperação não é crítica para operação imediata

### Plano de Recuperação

**Cenário 1: Corrupção de dados**
```bash
# 1. Identificar backup mais recente
ls -lht /backup/postgres_*.dump

# 2. Restaurar tabela plans
pg_restore -h localhost -U postgres -d postgres \
  --table=plans /backup/postgres_backup_latest.dump

# 3. Verificar integridade
psql -U postgres -d postgres -c "SELECT COUNT(*) FROM plans;"

# 4. Invalidar cache
redis-cli DEL "plans:active"

# 5. Testar endpoint
curl https://www.avertum.com.br/api/plans
```

**Cenário 2: Deleção acidental**
```bash
# 1. Verificar audit logs para identificar mudança
psql -U postgres -d postgres -c \
  "SELECT * FROM audit_logs WHERE resource = 'Plan' ORDER BY timestamp DESC LIMIT 10;"

# 2. Restaurar de backup (ver Cenário 1)

# 3. Investigar causa raiz
# 4. Implementar salvaguardas adicionais
```

**Cenário 3: Falha completa do banco**
```bash
# 1. Provisionar novo servidor PostgreSQL
# 2. Restaurar backup completo
# 3. Verificar integridade de TODAS as tabelas
# 4. Atualizar connection string da aplicação
# 5. Reiniciar serviços
```

---

## Compliance Checklist

### Pré-Deploy

- [ ] Schema validado com Zod
- [ ] Migrations testadas em ambiente de staging
- [ ] Seed data com preços reais (aprovado por produto)
- [ ] Endpoints de admin protegidos com auth + role check
- [ ] Rate limiting configurado em endpoints públicos
- [ ] Cache Redis implementado
- [ ] Audit logs configurados para mudanças em planos
- [ ] Backup automático configurado
- [ ] SSL/TLS habilitado em produção
- [ ] Testes de carga executados

### Pós-Deploy

- [ ] Monitoramento de performance (query duration < 10ms)
- [ ] Cache hit rate > 95%
- [ ] Teste de recuperação de backup (trimestral)
- [ ] Review de audit logs (mensal)
- [ ] Atualização de documentação

### Auditoria Trimestral

- [ ] Revisar políticas de acesso (quem tem permissão de SUPER_ADMIN)
- [ ] Verificar integridade de dados (pricing consistency)
- [ ] Analisar logs de acesso suspeitos
- [ ] Atualizar plano de disaster recovery
- [ ] Validar conformidade com LGPD (se aplicável)

---

## Contatos e Responsabilidades

| Área | Responsável | Contato | Responsabilidades |
|------|-------------|---------|-------------------|
| Produto | [Nome do PM] | pm@avertum.com.br | Aprovação de preços e features |
| Desenvolvimento | [Nome do Tech Lead] | dev@avertum.com.br | Implementação e manutenção do schema |
| Segurança | [Nome do Security Lead] | security@avertum.com.br | Auditoria de segurança e vulnerabilidades |
| Jurídico/DPO | [Nome do DPO] | dpo@avertum.com.br | Compliance LGPD |
| DevOps | [Nome do DevOps] | devops@avertum.com.br | Backups, monitoramento, disaster recovery |

---

## Changelog de Políticas

### Versão 1.0 (2025-11-02)
- Documento inicial criado
- Classificação de dados: PÚBLICO
- LGPD: Não aplicável (sem PII)
- Política de retenção: Indefinida
- Controle de acesso: Read público, Write SUPER_ADMIN
- Backup: Diário, retenção 30 dias

---

**Documentação gerada em:** 2025-11-02
**Próxima revisão:** 2026-02-02 (trimestral)
**Responsável pela revisão:** Tech Lead + DPO
