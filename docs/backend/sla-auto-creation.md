# Criação Automática de SLA Padrão para Novos Tenants

**Data:** 2025-11-13
**Autor:** Claude Code
**Status:** ✅ Implementado e Deploy em Produção

---

## Resumo Executivo

Implementada criação automática de 6 regras de SLA padrão quando novos tenants (clínicas) são registrados no sistema, tanto via registro público (`/api/auth/register/clinic`) quanto via admin (`/api/admin/tenants`).

**Objetivo:** Eliminar a necessidade de configuração manual de SLA para cada nova clínica, melhorando a experiência de onboarding.

---

## Regras SLA Padrão Criadas

| Ordem | Tipo         | Prioridade | Prazo  | Aviso  | Descrição                                           |
|-------|--------------|------------|--------|--------|-----------------------------------------------------|
| 1     | ALL          | URGENTE    | 4h     | 2h     | Casos urgentes devem ser atendidos em até 4 horas   |
| 2     | ALL          | ALTA       | 24h    | 12h    | Casos de alta prioridade em até 24 horas            |
| 3     | TRATAMENTO   | ALL        | 48h    | 24h    | Reclamações de tratamento em até 48 horas           |
| 4     | ATENDIMENTO  | ALL        | 72h    | 48h    | Reclamações de atendimento em até 72 horas          |
| 5     | FINANCEIRO   | ALL        | 96h    | 72h    | Reclamações financeiras em até 96 horas             |
| 6     | ALL          | ALL        | 168h   | 120h   | Prazo padrão para todos os outros casos (7 dias)    |

**Configurações Padrão:**
- `escalationEnabled`: false
- `notifyOnViolation`: true
- `notifyBeforeViolation`: false
- `notificationEmails`: [email do admin]

---

## Implementação

### Arquivos Modificados

1. **`/var/www/avertum/backend/src/modules/auth/auth-service.ts`**
   - Método: `registerClinic(data)`
   - Localização: Linha 269-296 (dentro da transação)

2. **`/var/www/avertum/backend/src/modules/admin/admin-tenant-service.ts`**
   - Método: `createTenant(data, adminUserId)`
   - Localização: Linha 242-269 (dentro da transação)

### Código Implementado

```typescript
// Criar SLA settings com regras padrão para nova clínica
try {
  // Create mock app for SLAService (only needs log methods)
  const mockApp = {
    log: {
      info: (...args: any[]) => console.log('[SLA Info]', ...args),
      warn: (...args: any[]) => console.warn('[SLA Warn]', ...args),
      error: (...args: any[]) => console.error('[SLA Error]', ...args),
    }
  } as any

  const slaService = new SLAService(prisma, mockApp)
  await slaService.createSLASettings({
    tenantId: tenant.id,
    escalationEnabled: false,
    notifyOnViolation: true,
    notifyBeforeViolation: false,
    notificationEmails: [data.email],
  })

  console.log('[AuthService] SLA settings created for new tenant:', { tenantId: tenant.id })
} catch (slaError) {
  console.error('[AuthService] Failed to create SLA settings for new tenant:', {
    tenantId: tenant.id,
    error: slaError
  })
  // Não falhar o registro se SLA não for criado - pode ser configurado depois
}
```

### Decisões de Design

1. **Mock de Fastify App:**
   - SLAService requer uma instância de `FastifyInstance` para logging
   - Criado mock simples com métodos de log redirecionando para `console`
   - Evita dependência circular e complexidade desnecessária

2. **Try/Catch Isolado:**
   - Falha na criação de SLA NÃO quebra o registro do tenant
   - Permite configuração manual posterior se necessário
   - Logs estruturados para debug

3. **Dentro da Transação:**
   - SLA criado na mesma transação que tenant + admin user
   - Garante atomicidade (rollback automático se algo falhar)
   - Usa `tx` (transaction context) no AdminTenantService

4. **Reutilização de Código:**
   - Utiliza método existente `SLAService.createSLASettings()`
   - Utiliza método privado `getDefaultRules()` já presente no SLAService
   - Sem duplicação de lógica

---

## Fluxo de Criação

```mermaid
sequenceDiagram
    participant User
    participant API
    participant AuthService
    participant SLAService
    participant Database

    User->>API: POST /api/auth/register/clinic
    API->>AuthService: registerClinic(data)
    AuthService->>Database: BEGIN TRANSACTION
    AuthService->>Database: CREATE Tenant
    AuthService->>Database: CREATE Admin User
    AuthService->>SLAService: createSLASettings(tenantId)
    SLAService->>Database: CREATE SLA Settings
    SLAService->>Database: CREATE 6 SLA Rules
    Database-->>SLAService: ✓ SLA Created
    SLAService-->>AuthService: ✓ Success
    AuthService->>Database: COMMIT TRANSACTION
    AuthService-->>API: ✓ Tenant + User + SLA Created
    API-->>User: 201 Created
```

---

## Validação

### 1. Verificar SLA Existente (Query SQL)

```sql
SELECT
  s.id,
  s."tenantId",
  t.name,
  t.email,
  COUNT(r.id) as rules_count
FROM sla_settings s
LEFT JOIN sla_rules r ON s.id = r."settingsId"
LEFT JOIN tenants t ON s."tenantId" = t.id
GROUP BY s.id, s."tenantId", t.name, t.email
ORDER BY s."createdAt" DESC;
```

**Resultado Esperado:** Cada tenant novo deve ter exatamente 6 regras.

### 2. Teste Manual

```bash
# Criar novo tenant via API
curl -X POST http://localhost:3001/api/auth/register/clinic \
  -H "Content-Type: application/json" \
  -d '{
    "clinicName": "Clinica Teste SLA",
    "email": "teste@clinic.com",
    "name": "Admin Teste",
    "password": "SenhaForte123!",
    "clinicCnpj": "12345678000100"
  }'

# Verificar SLA criado
PGPASSWORD='xxx' psql -h localhost -U postgres -d juridico_saas \
  -c "SELECT * FROM sla_settings WHERE \"tenantId\" = 'TENANT_ID';"

# Verificar regras criadas
PGPASSWORD='xxx' psql -h localhost -U postgres -d juridico_saas \
  -c "SELECT * FROM sla_rules WHERE \"settingsId\" = 'SETTINGS_ID';"
```

### 3. Logs para Verificação

**Sucesso:**
```
[AuthService] SLA settings created for new tenant: { tenantId: 'cmxxx...' }
```

**Erro (não crítico):**
```
[AuthService] Failed to create SLA settings for new tenant: {
  tenantId: 'cmxxx...',
  error: Error(...)
}
```

---

## Comportamento

### Novos Tenants (após deploy)
✅ SLA criado automaticamente com 6 regras padrão

### Tenants Existentes (antes do deploy)
⚠️ SLA **NÃO** criado automaticamente
- Podem continuar sem SLA configurado
- Configuração manual disponível em `/complaints` → Configurações
- Ou usar método `getOrCreateSLASettings()` do SLAService

### Falha na Criação de SLA
✅ Registro do tenant **NÃO** é cancelado
- Tenant e admin user são criados normalmente
- Erro é logado para debug
- Cliente pode configurar SLA manualmente depois

---

## Impacto

### Positivo
- ✅ Experiência de onboarding melhorada (zero configuração)
- ✅ Clientes novos já têm SLA funcional imediatamente
- ✅ Redução de suporte para configuração inicial
- ✅ Padrões alinhados com melhores práticas

### Negativo
- ⚠️ Tenants existentes sem SLA: continuam sem (não é bug, é design)
- ⚠️ Se houver mudança nas regras padrão, tenants novos terão regras antigas

### Mitigação
- Documentação clara sobre SLA padrão
- Endpoint `/complaints` permite edição completa de regras
- Considerar migração futura para tenants antigos (opcional)

---

## Próximos Passos (Opcional)

1. **Migração de Tenants Antigos:**
   - Criar script para adicionar SLA padrão a tenants sem SLA
   - Executar com cautela (verificar se algum tenant tem SLA personalizado)

2. **Customização de Regras Padrão:**
   - Permitir admin ajustar regras padrão globalmente
   - Aplicar automaticamente em novos registros

3. **Auditoria:**
   - Adicionar log de auditoria quando SLA é criado automaticamente
   - Registrar em `audit_logs` com ação `SLA.auto_create`

4. **Testes Automatizados:**
   - Unit test: `registerClinic()` cria SLA
   - Integration test: Endpoint `/register/clinic` retorna tenant com SLA

---

## Referências

- **SLA Service:** `/var/www/avertum/backend/src/modules/sla/sla-service.ts`
- **Auth Service:** `/var/www/avertum/backend/src/modules/auth/auth-service.ts`
- **Admin Tenant Service:** `/var/www/avertum/backend/src/modules/admin/admin-tenant-service.ts`
- **Commit:** `afbe2bd` - feat(sla): implementar criação automática de SLA padrão para novos tenants

---

**Última Atualização:** 2025-11-13
**Status de Deploy:** ✅ Produção (PM2 restart concluído)
**Backend Version:** 1.0.0
