# Governança de Dados - Manual Access Control

**Feature:** Sistema de Liberação Manual de Acesso para Tenants
**Data:** 2025-11-15
**Responsável:** Database Architect Agent
**Compliance:** LGPD (Lei Geral de Proteção de Dados)

---

## Inventário de Dados Pessoais (PII)

### Dados Diretos (Tabela `tenants`)
❌ **Nenhum campo adicionado contém PII diretamente**

### Dados Indiretos (Relações FK)
✅ **1 relação com dados pessoais:**

| Campo | Tipo | PII | Categoria LGPD | Sensibilidade |
|-------|------|-----|----------------|---------------|
| `manualAccessGrantedBy` | String (UUID) | Sim (indireta) | Dado Pessoal Comum | Média |

**Descrição:** FK para `users.id`, que contém informações pessoais do SUPER_ADMIN que concedeu acesso manual.

**Exposição:** Apenas em queries explícitas com `include: { manualAccessGrantor: true }`. Não exposto em APIs públicas.

---

## Base Legal (LGPD Art. 7º)

### Art. 7º, II, alínea e) - Cumprimento de Obrigação Legal
**Aplicável a:** `manualAccessGrantedBy`, `manualAccessGrantedAt`, `manualAccessReason`

**Justificativa:**
- A LGPD (Art. 37) exige registro de operações de tratamento de dados
- Operações administrativas sensíveis (concessão de acesso sem pagamento) devem ter trilha de auditoria
- Campos de auditoria permitem identificar **quem**, **quando** e **por quê** o acesso foi concedido

**Base Legal:**
> Art. 37. O controlador e o operador devem manter registro das operações de tratamento de dados pessoais que realizarem, especialmente quando baseado no legítimo interesse.

### Art. 37 - Registro de Operações
**Campos de auditoria obrigatórios:**
- ✅ **Quem:** `manualAccessGrantedBy` (User ID do operador)
- ✅ **Quando:** `manualAccessGrantedAt` (Timestamp da operação)
- ✅ **Por quê:** `manualAccessReason` (Motivação da decisão)
- ✅ **O quê:** Concessão de acesso privilegiado (bypass de verificação de pagamento)

---

## Finalidade do Tratamento

### Finalidade Primária
**Controle de acesso administrativo e auditoria de operações privilegiadas**

**Detalhamento:**
1. Permitir que superadmins concedam acesso manual a tenants em situações excepcionais
2. Registrar trilha de auditoria para compliance com LGPD Art. 37
3. Prevenir fraudes e uso indevido de bypass de pagamento
4. Facilitar investigações de segurança em caso de incidentes

### Finalidades Secundárias
❌ **Nenhuma finalidade secundária** (dados usados exclusivamente para controle de acesso)

---

## Categorias de Titulares

### 1. Superadmins (SUPER_ADMIN role)
**Dados tratados:**
- `manualAccessGrantedBy` (ID do superadmin que concedeu acesso)

**Direitos LGPD:**
- ✅ Direito de acesso (Art. 18, I)
- ✅ Direito de retificação (Art. 18, III) - *Se houver erro no registro*
- ⚠️ Direito de eliminação (Art. 18, VI) - *Limitado (ver Retenção de Dados)*
- ✅ Direito de portabilidade (Art. 18, V)

**Consentimento:**
- ❌ Não aplicável (base legal: cumprimento de obrigação legal)

---

## Retenção de Dados

### Política de Retenção
| Campo | Período | Justificativa | Ação após prazo |
|-------|---------|---------------|------------------|
| `manualAccessGrantedBy` | Indefinido | Auditoria legal (LGPD Art. 16) | N/A |
| `manualAccessGrantedAt` | Indefinido | Auditoria legal (LGPD Art. 16) | N/A |
| `manualAccessReason` | Indefinido | Auditoria legal (LGPD Art. 16) | N/A |
| `manualAccessGranted` | Até revogação manual | Controle de acesso ativo | Resetar para `false` |
| `billingEnabled` | Enquanto tenant ativo | Configuração de billing | N/A |

**Base legal para retenção indefinida:**
> Art. 16. Os dados pessoais serão eliminados após o término de seu tratamento, **no âmbito e nos limites técnicos das atividades**, autorizada a conservação para as seguintes finalidades:
>
> I - cumprimento de obrigação legal ou regulatória pelo controlador;
>
> II - estudo por órgão de pesquisa, garantida, sempre que possível, a anonimização dos dados pessoais;
>
> III - transferência a terceiro, desde que respeitados os requisitos de tratamento de dados dispostos nesta Lei; ou
>
> IV - uso exclusivo do controlador, vedado seu acesso por terceiro, e desde que anonimizados os dados.

**Aplicação:** Inciso I (cumprimento de obrigação legal - Art. 37 LGPD exige registro de operações)

---

## Anonimização / Pseudonimização

### Estratégia de Anonimização
**Quando usuário (superadmin) solicitar exclusão de conta:**

1. **Anonimizar dados do usuário:**
```sql
UPDATE users
SET
  email = 'deleted_user_' || id || '@anonimizado.local',
  name = 'Usuário Anonimizado',
  phone = NULL,
  address = NULL,
  avatar = NULL
WHERE id = :userId;
```

2. **Preservar FK de auditoria:**
```sql
-- manualAccessGrantedBy NÃO é atualizado
-- Comportamento: onDelete: SetNull (definido no schema)
-- Resultado após delete:
UPDATE tenants
SET manualAccessGrantedBy = NULL
WHERE manualAccessGrantedBy = :userId;
```

**Justificativa:** Art. 16, I - Preservação de registro de operações para cumprimento de obrigação legal (Art. 37)

**Impacto na auditoria:**
- ✅ Timestamp preservado (`manualAccessGrantedAt`)
- ✅ Justificativa preservada (`manualAccessReason`)
- ⚠️ Identificação do operador removida (`manualAccessGrantedBy` → NULL)

### Pseudonimização (Alternativa)
**Opção:** Manter FK mas anonimizar dados do usuário (implementado)
```typescript
// User anonimizado:
{
  id: 'clx123abc', // Mantido para FK
  email: 'deleted_user_clx123abc@anonimizado.local',
  name: 'Usuário Anonimizado',
  role: 'SUPER_ADMIN',
  status: 'INACTIVE'
}

// Tenant mantém auditoria:
{
  manualAccessGrantedBy: 'clx123abc', // FK válido
  manualAccessReason: 'Parceiro estratégico - acesso vitalício',
  manualAccessGrantedAt: '2025-11-15T10:30:00Z'
}
```

**Vantagem:** Preserva integridade de auditoria sem expor PII.

---

## Compartilhamento de Dados

### Destinatários Internos
| Destinatário | Acesso | Finalidade | Base Legal |
|--------------|--------|------------|------------|
| SUPER_ADMIN | Leitura/Escrita | Gestão de acesso manual | Legítimo interesse (Art. 7º, IX) |
| AuditLog service | Leitura | Registro de operações | Cumprimento de obrigação legal (Art. 7º, II) |

### Destinatários Externos
❌ **Nenhum compartilhamento externo**

---

## Segurança Técnica

### Controles de Acesso
```typescript
// ✅ Apenas SUPER_ADMIN pode modificar
if (user.role !== 'SUPER_ADMIN') {
  throw new UnauthorizedException('Apenas SUPER_ADMIN pode conceder acesso manual')
}

// ✅ Auditoria obrigatória
await auditLog.create({
  tenantId,
  userId: superAdminId,
  action: 'GRANT_MANUAL_ACCESS',
  resource: 'tenant',
  resourceId: tenantId,
  details: JSON.stringify({ reason: manualAccessReason })
})
```

### Criptografia
| Campo | Criptografia | Justificativa |
|-------|--------------|---------------|
| `manualAccessGrantedBy` | ❌ Não | UUID (não é PII sensível) |
| `manualAccessGrantedAt` | ❌ Não | Timestamp (não é PII) |
| `manualAccessReason` | ⚠️ Opcional | Pode conter informações sensíveis (ex: "Parceiro X solicitou...") |
| `manualAccessGranted` | ❌ Não | Boolean (não é PII) |
| `billingEnabled` | ❌ Não | Boolean (não é PII) |

**Recomendação:**
- Criptografar `manualAccessReason` em nível de aplicação (AES-256-GCM) se contiver informações sensíveis de terceiros
- Implementar field-level encryption com Prisma Client Extension

---

## Direitos dos Titulares (Art. 18)

### Direito de Acesso (Art. 18, I)
**Endpoint:** `GET /api/admin/manual-access-audit`
```typescript
// Retorna registros de concessão onde user foi o operador
{
  tenantsGrantedAccess: [
    {
      tenantId: 'clx123',
      tenantName: 'Clínica ABC',
      reason: 'Parceiro estratégico',
      grantedAt: '2025-11-15T10:30:00Z'
    }
  ]
}
```

### Direito de Retificação (Art. 18, III)
**Cenário:** Erro na justificativa do acesso manual
```typescript
// PATCH /api/admin/tenants/:id/manual-access
await prisma.tenant.update({
  where: { id: tenantId },
  data: {
    manualAccessReason: 'Justificativa corrigida pelo titular'
  }
})
```

### Direito de Eliminação (Art. 18, VI)
**Limitação:** Art. 16, I (cumprimento de obrigação legal)
```typescript
// ❌ Não pode eliminar registros de auditoria
// ✅ Pode anonimizar dados do usuário (titular)
await anonymizeUser(userId) // Implementa Art. 16, IV
```

### Direito de Portabilidade (Art. 18, V)
**Formato:** JSON
```json
{
  "user_id": "clx123abc",
  "manual_access_grants": [
    {
      "tenant_id": "clx456def",
      "tenant_name": "Clínica XYZ",
      "granted_at": "2025-11-15T10:30:00Z",
      "reason": "Parceiro estratégico - acesso vitalício"
    }
  ]
}
```

---

## Responsabilidades

### Controlador (Avertum SaaS)
- ✅ Definir finalidades do tratamento
- ✅ Garantir base legal adequada (Art. 37)
- ✅ Implementar medidas de segurança técnica
- ✅ Atender direitos dos titulares (Art. 18)
- ✅ Manter registro de operações (Art. 37)

### Operador (SUPER_ADMIN)
- ✅ Seguir instruções do controlador
- ✅ Justificar obrigatoriamente concessões de acesso (`manualAccessReason`)
- ✅ Não usar dados para finalidades diferentes das autorizadas

### Encarregado de Dados (DPO)
- ✅ Auditar logs de concessão manual mensalmente
- ✅ Validar justificativas de acesso manual
- ✅ Reportar uso indevido ao controlador

---

## Procedimentos de Incidente

### Cenário 1: Acesso manual concedido sem justificativa
**Ação:**
1. Identificar via query:
```sql
SELECT * FROM tenants
WHERE "manualAccessGranted" = true
AND ("manualAccessReason" IS NULL OR LENGTH("manualAccessReason") < 20);
```
2. Notificar SUPER_ADMIN responsável
3. Exigir justificativa retroativa em 24h
4. Revogar acesso se não justificado

### Cenário 2: Usuário anonimizado (FK quebrado)
**Ação:**
1. Detectar via query:
```sql
SELECT * FROM tenants
WHERE "manualAccessGranted" = true
AND "manualAccessGrantedBy" IS NULL;
```
2. Validar se justificativa está preservada (`manualAccessReason`)
3. Criar registro alternativo em `AuditLog` se necessário

### Cenário 3: Solicitação de exclusão de dados (Art. 18, VI)
**Ação:**
1. Validar se titular é SUPER_ADMIN que concedeu acessos
2. Anonimizar dados do usuário (preservar FK)
3. Gerar relatório de portabilidade antes de anonimizar
4. Atualizar `manualAccessGrantedBy` para NULL (via onDelete: SetNull)

---

## Auditoria e Monitoramento

### Métricas de Compliance
| Métrica | Frequência | Threshold | Ação |
|---------|-----------|-----------|------|
| Tenants com acesso manual ativo | Semanal | N/A | Revisar justificativas |
| Acessos sem justificativa | Diário | 0 | Notificar DPO imediatamente |
| Revogações de acesso | Mensal | N/A | Validar motivo da revogação |
| FK quebrados (user deletado) | Mensal | <5% | Investigar anonimizações |

### Queries de Auditoria
```sql
-- 1. Tenants com acesso manual ativo
SELECT
  t.id,
  t.name,
  t."manualAccessGrantedAt",
  u.email AS granted_by_email,
  t."manualAccessReason"
FROM tenants t
LEFT JOIN users u ON t."manualAccessGrantedBy" = u.id
WHERE t."manualAccessGranted" = true
ORDER BY t."manualAccessGrantedAt" DESC;

-- 2. Acessos sem justificativa (VIOLAÇÃO)
SELECT * FROM tenants
WHERE "manualAccessGranted" = true
AND ("manualAccessReason" IS NULL OR LENGTH("manualAccessReason") < 20);

-- 3. Acessos concedidos nos últimos 30 dias
SELECT * FROM tenants
WHERE "manualAccessGranted" = true
AND "manualAccessGrantedAt" >= NOW() - INTERVAL '30 days';

-- 4. FK quebrados (usuário anonimizado)
SELECT * FROM tenants
WHERE "manualAccessGranted" = true
AND "manualAccessGrantedBy" IS NULL;
```

---

## Checklist de Compliance

### Pré-Deploy
- [x] Campos de auditoria definidos (grantedBy, grantedAt, reason)
- [x] FK configurado com onDelete: SetNull
- [x] Base legal documentada (Art. 37 LGPD)
- [x] Política de retenção definida
- [x] Procedimentos de anonimização documentados

### Pós-Deploy
- [ ] Validar que campos foram criados corretamente no banco
- [ ] Testar concessão de acesso manual (criar audit log)
- [ ] Testar revogação de acesso manual
- [ ] Testar anonimização de usuário (validar SetNull)
- [ ] Configurar alertas de monitoramento
- [ ] Treinar SUPER_ADMINS sobre obrigatoriedade de justificativa

### Auditoria Mensal
- [ ] Revisar todos acessos manuais ativos
- [ ] Validar justificativas (mínimo 20 caracteres)
- [ ] Identificar FK quebrados
- [ ] Gerar relatório para DPO

---

## Referências Legais

- **LGPD Art. 7º, II, alínea e)** - Base legal (cumprimento de obrigação legal)
- **LGPD Art. 16** - Retenção de dados (conservação para obrigação legal)
- **LGPD Art. 18** - Direitos dos titulares
- **LGPD Art. 37** - Registro de operações de tratamento
- **LGPD Art. 46** - Responsabilidade do controlador e operador

---

## Aprovações

| Papel | Nome | Data | Assinatura |
|-------|------|------|------------|
| Database Architect | Claude AI Agent | 2025-11-15 | ✅ |
| DPO (Encarregado de Dados) | [Pendente] | - | - |
| Controlador (CEO/Diretor) | [Pendente] | - | - |

---

**Última Atualização:** 2025-11-15
**Próxima Revisão:** 2026-02-15 (90 dias)
**Documento Controlado:** `/docs/security/manual-access-data-governance.md`
