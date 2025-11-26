# Sistema de Notificação por E-mail para Chat

**Data:** 2025-11-14
**Status:** ✅ Implementado e em Produção
**Commit:** d196696

---

## Resumo Executivo

Sistema completo de notificação por e-mail para mensagens do chat entre clínica e paciente. Funciona bidirecionalmente:

- **Clínica → Paciente:** Quando a clínica envia mensagem, paciente recebe e-mail
- **Paciente → Clínica:** Quando paciente envia mensagem, clínica recebe e-mail

---

## Arquitetura

### Fluxo de Notificações

```mermaid
sequenceDiagram
    participant C as Clínica
    participant API as Backend API
    participant DB as PostgreSQL
    participant Email as SendGrid
    participant P as Paciente

    Note over C,P: FLUXO 1: Clínica → Paciente

    C->>API: POST /api/complaints/:id/chat/send
    API->>DB: Create ComplaintAction (type: CHAT_MESSAGE)
    API->>DB: Get User (sender name)
    API->>Email: sendChatMessageEmail (isFromPatient=false)
    Email->>P: E-mail com mensagem
    API-->>C: 200 OK { message }

    Note over C,P: FLUXO 2: Paciente → Clínica

    P->>API: POST /api/complaints/:id/chat/send-patient
    API->>DB: Create ComplaintAction (type: CHAT_MESSAGE)
    API->>DB: Get Tenant (clinic info)
    API->>Email: sendChatMessageEmail (isFromPatient=true)
    Email->>C: E-mail com mensagem
    API-->>P: 200 OK { message }
```

---

## Componentes Implementados

### 1. Template de E-mail

**Arquivo:** `/var/www/avertum/backend/src/shared/services/email-service.ts`

**Template:** `chat-message`

**Características:**
- Design responsivo com gradiente azul moderno
- Exibe nome do remetente + timestamp
- Mensagem formatada em bubble destacado
- CTA button para acessar conversa completa
- URLs específicas por tipo de usuário:
  - Clínica: `https://www.avertum.com.br/dashboard/reclamacoes/:id`
  - Paciente: `https://www.avertum.com.br/consultar/:protocol`

**Placeholders:**
- `{{recipientName}}` - Nome do destinatário ("Equipe" ou nome do paciente)
- `{{senderName}}` - Nome de quem enviou
- `{{protocol}}` - Protocolo da reclamação
- `{{message}}` - Conteúdo da mensagem
- `{{timestamp}}` - Data/hora formatada em PT-BR
- `{{chatUrl}}` - URL de acesso ao chat
- `{{clinicName}}` - Nome da clínica

**Exemplo de Subject:**
```
Nova mensagem de João Silva - REC-2024-001
```

---

### 2. Método de Envio de E-mail

**Arquivo:** `/var/www/avertum/backend/src/modules/complaint/complaint-service.ts`

**Método:** `sendChatMessageEmail()`

**Assinatura:**
```typescript
private async sendChatMessageEmail(
  complaint: {
    id: string
    protocol: string
    title?: string | null
    patientName: string
    patientEmail?: string | null
  },
  tenant: {
    id: string
    name: string
    email: string
    operationalEmail?: string | null
    emailAdmin?: string | null
  },
  message: string,
  senderName: string,
  isFromPatient: boolean
): Promise<void>
```

**Lógica de Destinatário:**

```typescript
if (isFromPatient) {
  // Paciente enviou → notificar clínica
  // Prioridade: operationalEmail > emailAdmin > email
  const clinicEmail = tenant.operationalEmail || tenant.emailAdmin || tenant.email
  recipients.push(clinicEmail)
} else {
  // Clínica enviou → notificar paciente
  if (complaint.patientEmail) {
    recipients.push(complaint.patientEmail)
  }
}
```

**Tratamento de Erros:**
- Erros de envio não bloqueiam criação da mensagem
- Logs detalhados com ofuscação de e-mails (LGPD)
- Exemplo de log: `joa***@example.com`

---

### 3. Integração no `sendChatMessage()`

**Localização:** Linha ~1864 (após criar ComplaintAction, antes de WebSocket)

**Código:**
```typescript
// 4.5. NOVO: Enviar e-mail de notificação para o paciente
try {
  const user = await this.prisma.user.findUnique({
    where: { id: userId },
    select: { name: true }
  })

  if (user) {
    await this.sendChatMessageEmail(
      {
        id: complaint.id,
        protocol: complaint.protocol,
        title: complaint.title,
        patientName: complaint.patientName,
        patientEmail: complaint.patientEmail
      },
      {
        id: tenant.id,
        name: tenant.name,
        email: tenant.email,
        operationalEmail: tenant.operationalEmail,
        emailAdmin: tenant.emailAdmin
      },
      message.trim(),
      user.name,
      false // isFromPatient = false (clínica enviou)
    )
  }
} catch (emailError: any) {
  // Log mas não bloqueia
  this.app.log.error('[sendChatMessage] Erro ao processar envio de e-mail', {
    error: emailError.message,
    complaintId
  })
}
```

---

### 4. Integração no `sendPatientChatMessage()`

**Localização:** Linha ~1991 (após criar ComplaintAction, antes de WebSocket)

**Código:**
```typescript
// 4.5. NOVO: Enviar e-mail de notificação para a clínica
try {
  const tenant = await this.prisma.tenant.findUnique({
    where: { id: complaint.tenantId },
    select: {
      id: true,
      name: true,
      email: true,
      operationalEmail: true,
      emailAdmin: true
    }
  })

  if (tenant) {
    await this.sendChatMessageEmail(
      {
        id: complaint.id,
        protocol: complaint.protocol,
        title: complaint.title,
        patientName: complaint.patientName,
        patientEmail: complaint.patientEmail
      },
      tenant,
      message.trim(),
      complaint.patientName, // Nome do paciente como remetente
      true // isFromPatient = true (paciente enviou)
    )
  }
} catch (emailError: any) {
  // Log mas não bloqueia
  this.app.log.error('[sendPatientChatMessage] Erro ao processar envio de e-mail', {
    error: emailError.message,
    complaintId: complaint.id
  })
}
```

---

## Exemplo de E-mail Gerado

### HTML Renderizado

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 20px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f9fafb;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">

    <!-- Header -->
    <div style="background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); padding: 30px 20px; text-align: center;">
      <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 600;">
        💬 Nova Mensagem no Chat
      </h1>
    </div>

    <!-- Content -->
    <div style="padding: 30px 20px;">
      <p style="margin: 0 0 20px 0; color: #374151; font-size: 16px; line-height: 1.5;">
        Olá <strong>Maria Silva</strong>,
      </p>

      <p style="margin: 0 0 25px 0; color: #6b7280; font-size: 15px; line-height: 1.5;">
        Você recebeu uma nova mensagem sobre a reclamação <strong style="color: #2563eb;">REC-2024-001</strong>:
      </p>

      <!-- Message Bubble -->
      <div style="background-color: #f3f4f6; border-left: 4px solid #2563eb; padding: 20px; margin: 0 0 25px 0; border-radius: 8px;">
        <div style="margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between;">
          <span style="color: #1f2937; font-weight: 600; font-size: 14px;">Dr. João Santos</span>
          <span style="color: #9ca3af; font-size: 12px;">14/11/2024, 15:30</span>
        </div>
        <p style="margin: 0; color: #374151; font-size: 15px; line-height: 1.6; white-space: pre-wrap; word-wrap: break-word;">Olá Maria, já analisamos sua reclamação e estamos prontos para resolver. Entre em contato conosco para agendar uma consulta.</p>
      </div>

      <!-- CTA Button -->
      <div style="text-align: center; margin: 30px 0;">
        <a href="https://www.avertum.com.br/consultar/REC-2024-001" style="display: inline-block; background-color: #2563eb; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 15px; box-shadow: 0 2px 4px rgba(37, 99, 235, 0.2);">
          Ver Conversa Completa →
        </a>
      </div>

      <p style="margin: 25px 0 0 0; color: #6b7280; font-size: 13px; line-height: 1.5;">
        <strong>Dica:</strong> Você pode responder diretamente acessando a conversa pelo link acima.
      </p>
    </div>

    <!-- Footer -->
    <div style="background-color: #f9fafb; padding: 20px; border-top: 1px solid #e5e7eb;">
      <p style="margin: 0 0 8px 0; color: #6b7280; font-size: 12px; text-align: center;">
        Esta é uma notificação automática do sistema <strong>Clínica Odonto Saúde</strong>
      </p>
      <p style="margin: 0; color: #9ca3af; font-size: 11px; text-align: center;">
        Para parar de receber estas notificações, entre em contato com a clínica.
      </p>
    </div>

  </div>
</body>
</html>
```

---

## Logs Estruturados

### Exemplo de Log de Envio (Clínica → Paciente)

```json
{
  "level": "info",
  "time": "2024-11-14T15:30:00.000Z",
  "msg": "[sendChatMessageEmail] Mensagem da clínica - enviando para paciente",
  "complaintId": "cm3f8j7k20000xyz",
  "patientEmail": "maria.silva@example.com"
}

{
  "level": "info",
  "time": "2024-11-14T15:30:01.234Z",
  "msg": "[sendChatMessageEmail] E-mail enviado com sucesso",
  "to": "mar***@example.com",
  "complaintId": "cm3f8j7k20000xyz",
  "protocol": "REC-2024-001",
  "isFromPatient": false
}
```

### Exemplo de Log de Envio (Paciente → Clínica)

```json
{
  "level": "info",
  "time": "2024-11-14T16:45:00.000Z",
  "msg": "[sendChatMessageEmail] Mensagem do paciente - enviando para clínica",
  "complaintId": "cm3f8j7k20000xyz",
  "clinicEmail": "atendimento@clinica.com.br"
}

{
  "level": "info",
  "time": "2024-11-14T16:45:01.567Z",
  "msg": "[sendChatMessageEmail] E-mail enviado com sucesso",
  "to": "ate***@clinica.com.br",
  "complaintId": "cm3f8j7k20000xyz",
  "protocol": "REC-2024-001",
  "isFromPatient": true
}
```

### Exemplo de Log de Erro (não bloqueia mensagem)

```json
{
  "level": "error",
  "time": "2024-11-14T17:00:00.000Z",
  "msg": "[sendChatMessageEmail] Erro ao enviar e-mail de notificação",
  "error": "SendGrid API error: Invalid email address",
  "stack": "Error: SendGrid API error...",
  "complaintId": "cm3f8j7k20000xyz",
  "protocol": "REC-2024-001",
  "isFromPatient": false
}
```

---

## Casos de Uso

### Caso 1: Paciente sem e-mail cadastrado

**Situação:** Reclamação criada sem `patientEmail`

**Comportamento:**
- Clínica envia mensagem → E-mail NÃO é enviado (log de warning)
- Mensagem é criada normalmente no chat
- WebSocket funciona normalmente

**Log:**
```json
{
  "level": "warn",
  "msg": "[sendChatMessageEmail] Paciente sem e-mail cadastrado",
  "complaintId": "cm3f8j7k20000xyz",
  "protocol": "REC-2024-001"
}
```

---

### Caso 2: Falha no SendGrid

**Situação:** SendGrid retorna erro (rate limit, API key inválida, etc)

**Comportamento:**
- Erro é capturado no `try/catch`
- Mensagem é criada normalmente no chat
- Log de error é gerado
- Usuário não percebe falha no envio

**Motivo:** Mensagem no chat é mais importante que notificação por e-mail

---

### Caso 3: Tenant sem e-mails configurados

**Situação:** Tenant sem `operationalEmail`, `emailAdmin` e `email`

**Comportamento:**
- Paciente envia mensagem → E-mail NÃO é enviado (log de warning)
- Mensagem é criada normalmente no chat

**Log:**
```json
{
  "level": "warn",
  "msg": "[sendChatMessageEmail] Nenhum destinatário disponível",
  "complaintId": "cm3f8j7k20000xyz",
  "isFromPatient": true
}
```

---

## Testes

### Teste Manual 1: Envio Clínica → Paciente

```bash
# 1. Login como usuário da clínica
curl -X POST https://www.avertum.com.br/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@clinica.com", "password": "senha123"}'

# 2. Enviar mensagem
curl -X POST https://www.avertum.com.br/api/complaints/:id/chat/send \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"message": "Teste de mensagem da clínica"}'

# 3. Verificar logs
pm2 logs avertum-backend | grep sendChatMessageEmail

# 4. Verificar e-mail do paciente (inbox)
```

---

### Teste Manual 2: Envio Paciente → Clínica

```bash
# 1. Enviar mensagem como paciente (sem auth)
curl -X POST https://www.avertum.com.br/api/complaints/:id/chat/send-patient \
  -H "Content-Type: application/json" \
  -d '{
    "patientEmail": "paciente@example.com",
    "message": "Teste de mensagem do paciente"
  }'

# 2. Verificar logs
pm2 logs avertum-backend | grep sendChatMessageEmail

# 3. Verificar e-mail da clínica (operationalEmail)
```

---

## Métricas e Observabilidade

### Logs a Monitorar

1. **Taxa de sucesso de envio:**
   ```bash
   pm2 logs avertum-backend | grep "E-mail enviado com sucesso" | wc -l
   ```

2. **Taxa de erro:**
   ```bash
   pm2 logs avertum-backend | grep "Erro ao enviar e-mail de notificação" | wc -l
   ```

3. **Destinatários sem e-mail:**
   ```bash
   pm2 logs avertum-backend | grep "Paciente sem e-mail cadastrado" | wc -l
   ```

---

## Segurança e LGPD

### Ofuscação de E-mails nos Logs

```typescript
to: to.replace(/(.{3}).*(@.*)/, '$1***$2')
// Exemplo: maria.silva@example.com → mar***@example.com
```

**Motivo:** Compliance com LGPD Art. 46 (segurança de dados pessoais)

---

### Não Bloqueia Operação Principal

E-mails são enviados de forma assíncrona e erros não afetam:
- Criação da mensagem no chat
- Atualização do `updatedAt` da reclamação
- Emissão de eventos WebSocket

**Motivo:** Garantir disponibilidade do chat independente do e-mail

---

## Próximas Melhorias Sugeridas

1. **Fila de E-mails (Bull):**
   - Envio assíncrono em background
   - Retry automático em caso de falha
   - Rastreamento de status de envio

2. **Preferências de Notificação:**
   - Permitir usuário desabilitar notificações por e-mail
   - Campo `emailNotificationsEnabled` no User/Tenant

3. **Agrupamento de Mensagens:**
   - Se várias mensagens em curto período, enviar e-mail consolidado
   - Evitar spam de e-mails

4. **Template Customizável:**
   - Permitir tenant customizar template de e-mail
   - Upload de logo/cores personalizadas

5. **Métricas Prometheus:**
   ```typescript
   const chatEmailsSent = new Counter({
     name: 'chat_emails_sent_total',
     help: 'Total de e-mails de chat enviados',
     labelNames: ['tenant_id', 'is_from_patient', 'status']
   })
   ```

---

## Troubleshooting

### Problema: E-mails não estão sendo recebidos

**Verificações:**
1. Confirmar que `SENDGRID_API_KEY` está configurada no `.env`
2. Verificar logs: `pm2 logs avertum-backend | grep sendChatMessageEmail`
3. Confirmar que e-mail do destinatário está cadastrado
4. Verificar spam/lixeira do e-mail

---

### Problema: Erro "User not found" nos logs

**Causa:** Usuário que enviou mensagem foi deletado antes do envio do e-mail

**Solução:** Tratado no `try/catch`, não afeta funcionamento

---

### Problema: E-mail chegando em nome errado

**Verificação:**
- Clínica → Paciente: Nome vem de `user.name` (usuário logado)
- Paciente → Clínica: Nome vem de `complaint.patientName`

**Correção:** Atualizar `patientName` na reclamação se necessário

---

## Arquivos Modificados

1. `/var/www/avertum/backend/src/shared/services/email-service.ts`
   - ✅ Adicionado template `chat-message` (linha ~290)

2. `/var/www/avertum/backend/src/modules/complaint/complaint-service.ts`
   - ✅ Adicionado método `sendChatMessageEmail()` (linha ~1649)
   - ✅ Modificado `sendChatMessage()` (linha ~1864)
   - ✅ Modificado `sendPatientChatMessage()` (linha ~1991)

---

## Referências

- **Commit:** d196696
- **SendGrid Docs:** https://docs.sendgrid.com/
- **Template HTML Email Best Practices:** https://www.emailonacid.com/blog/article/email-development/best-practices-for-coding-html-emails/
- **LGPD Art. 46:** https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm

---

**Última Atualização:** 2025-11-14
**Autor:** Claude Code
**Status:** ✅ Em Produção
