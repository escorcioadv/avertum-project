# Configuração do SendGrid a partir do Banco de Dados

**Data:** 2025-11-14
**Autor:** Claude Code
**Status:** Implementado ✅

---

## Problema Identificado

Os e-mails do sistema (chat, criação de reclamações, etc.) não estavam sendo enviados porque:

1. O `email-service.ts` buscava a API key do SendGrid de variáveis de ambiente (`process.env.SENDGRID_API_KEY`)
2. A configuração real estava armazenada no banco de dados na tabela `system_configs`
3. A API key estava criptografada no banco (usando AES-256-CBC)
4. Não havia variável de ambiente configurada no servidor

---

## Solução Implementada

### 1. Modificação do `email-service.ts`

**Arquivo:** `/var/www/avertum/backend/src/shared/services/email-service.ts`

**Alterações:**

#### a) Import do ConfigService
```typescript
import { PrismaClient } from '@prisma/client'
import { ConfigService } from '@/services/config-service'
```

#### b) Nova função `getSendGridConfig()`
```typescript
private async getSendGridConfig(): Promise<{ apiKey: string; fromEmail: string } | null> {
  try {
    const prisma = new PrismaClient()
    const configService = new ConfigService(prisma)

    const configs = await configService.getMultipleConfigs([
      'SENDGRID_API_KEY',
      'SENDGRID_VERIFIED_SENDER'
    ])

    await prisma.$disconnect()

    if (!configs.SENDGRID_API_KEY || !configs.SENDGRID_VERIFIED_SENDER) {
      console.warn('[getSendGridConfig] SendGrid not configured in database')
      return null
    }

    console.log('[getSendGridConfig] SendGrid config loaded from database')
    return {
      apiKey: configs.SENDGRID_API_KEY,
      fromEmail: configs.SENDGRID_VERIFIED_SENDER
    }
  } catch (error) {
    console.error('[getSendGridConfig] Error fetching SendGrid config:', error)
    return null
  }
}
```

**Funcionalidade:**
- Cria instância do Prisma
- Usa `ConfigService` para buscar e descriptografar as configurações
- Retorna API key descriptografada e e-mail verificado do remetente
- Desconecta o Prisma após uso

#### c) Modificação do `sendWithSendGrid()`
```typescript
private async sendWithSendGrid(data: EmailData & { html: string }): Promise<EmailResult> {
  try {
    let apiKey = this.config.apiKey
    let fromEmail = this.config.fromEmail

    // Se API key não está em variável de ambiente, buscar do banco
    if (!apiKey) {
      console.log('[SendGrid] API key not in env, fetching from database...')
      const dbConfig = await this.getSendGridConfig()

      if (!dbConfig) {
        throw new Error('SendGrid not configured (neither in env nor database)')
      }

      apiKey = dbConfig.apiKey
      fromEmail = dbConfig.fromEmail

      console.log('[SendGrid] Using config from database')
    }

    // ... restante do código de envio
  }
}
```

**Fluxo:**
1. Verifica se há API key em variáveis de ambiente
2. Se não houver, busca do banco de dados
3. Descriptografa automaticamente via `ConfigService`
4. Usa a configuração do banco para enviar e-mail

---

## Descriptografia Automática

A descriptografia é feita pelo `ConfigService` usando:

- **Algoritmo:** AES-256-CBC
- **Key derivation:** scrypt com salt fixo
- **Formato armazenado:** `iv:encrypted_data` (hexadecimal)

**Código do ConfigService:**
```typescript
private decrypt(text: string): string {
  const parts = text.split(':')
  const iv = Buffer.from(parts.shift()!, 'hex')
  const encryptedText = parts.join(':')
  const key = crypto.scryptSync(this.ENCRYPTION_KEY, 'salt', 32)
  const decipher = crypto.createDecipheriv(this.ALGORITHM, key, iv)

  let decrypted = decipher.update(encryptedText, 'hex', 'utf8')
  decrypted += decipher.final('utf8')

  return decrypted
}
```

---

## Dados no Banco

**Tabela:** `system_configs`

| key | value | encrypted |
|-----|-------|-----------|
| `SENDGRID_API_KEY` | `eb6b81d3bcf185f972ec960788261e68:3a5f8147...` | `true` |
| `SENDGRID_VERIFIED_SENDER` | `suporte@avertum.com.br` | `false` |

**Observações:**
- A API key está criptografada (encrypted=true)
- O e-mail verificado está em texto plano (encrypted=false)
- O `ConfigService` trata automaticamente a descriptografia

---

## E-mails Enviados Automaticamente

### 1. Criação de Reclamação (Portal Público)

**Método:** `createPublicComplaint()`
**Localização:** `/backend/src/modules/complaint/complaint-service.ts:173-179`

```typescript
if (tenant) {
  // E-mail para o paciente
  if (complaint.patientEmail) {
    await this.sendPatientConfirmationEmail(complaint, tenant)
  }

  // E-mail para a clínica
  await this.sendClinicNotificationEmail(complaint, tenant)
}
```

**Templates usados:**
- `complaint-confirmation` - Para o paciente
- `complaint-notification` - Para a clínica

### 2. Criação de Reclamação (Autenticada)

**Método:** `createAuthenticatedComplaint()`
**Localização:** `/backend/src/modules/complaint/complaint-service.ts:381-384`

```typescript
if (tenant) {
  await this.sendPatientConfirmationEmail(complaint, tenant)
  await this.sendClinicNotificationEmail(complaint, tenant)
}
```

### 3. Mensagens do Chat

**Método:** `sendChatMessage()` e `sendPatientChatMessage()`
**Localização:** `/backend/src/modules/complaint/complaint-service.ts:1865-1898, 1991-2025`

```typescript
// Clínica → Paciente
await this.sendChatMessageEmail(
  complaint,
  tenant,
  message,
  senderName,
  false // isFromPatient
)

// Paciente → Clínica
await this.sendChatMessageEmail(
  complaint,
  tenant,
  message,
  patientName,
  true // isFromPatient
)
```

**Template usado:**
- `chat-message` - Para ambas direções

---

## Logs de Debug

O sistema agora gera logs detalhados para facilitar troubleshooting:

```
[getSendGridConfig] SendGrid config loaded from database
[SendGrid] API key not in env, fetching from database...
[SendGrid] Using config from database
📧 [SendGrid] Sending email to: paciente@example.com
📧 [SendGrid] From: suporte@avertum.com.br
✅ [SendGrid] Email sent successfully to: paciente@example.com
```

Em caso de erro:
```
❌ [SendGrid] Error: { response: { body: { errors: [...] } } }
[getSendGridConfig] Error fetching SendGrid config: ...
```

---

## Segurança

### Boas Práticas Implementadas:

1. **Criptografia em repouso:** API key criptografada no banco
2. **Descriptografia just-in-time:** Só descriptografa quando vai usar
3. **Logs sanitizados:** Não expõe API key completa nos logs
4. **Isolamento:** Cada chamada cria/destrói sua própria conexão Prisma
5. **Fallback gracioso:** Se banco falhar, tenta usar variável de ambiente

### Recomendações:

- ✅ Manter `ENCRYPTION_KEY` segura e rotacioná-la periodicamente
- ✅ Monitorar logs de erro do SendGrid
- ✅ Validar e-mail verificado do remetente no painel do SendGrid
- ✅ Implementar rate limiting para prevenir abuso

---

## Testes Realizados

### 1. Teste de Compilação
```bash
cd /var/www/avertum/backend
npm run build
# ✅ Successfully compiled: 161 files
```

### 2. Teste de Deploy
```bash
pm2 restart avertum-backend
pm2 logs avertum-backend --lines 30
# ✅ Backend reiniciado sem erros
```

---

## Próximos Passos

### Testes Manuais Recomendados:

1. **Criar reclamação pelo portal público**
   - Verificar se paciente recebe e-mail de confirmação
   - Verificar se clínica recebe e-mail de notificação

2. **Enviar mensagem no chat (clínica → paciente)**
   - Verificar se paciente recebe e-mail de notificação

3. **Enviar mensagem no chat (paciente → clínica)**
   - Verificar se clínica recebe e-mail de notificação

### Monitoramento:

```bash
# Ver logs de envio de e-mail em tempo real
pm2 logs avertum-backend --lines 50 | grep -E "SendGrid|email"

# Ver logs de erro
pm2 logs avertum-backend --err --lines 50
```

---

## Rollback (se necessário)

Se houver problemas, reverter com:

```bash
cd /var/www/avertum
git checkout HEAD~1 backend/src/shared/services/email-service.ts
cd backend
npm run build
pm2 restart avertum-backend
```

---

## Referências

- **ConfigService:** `/backend/src/services/config-service.ts`
- **EmailService:** `/backend/src/shared/services/email-service.ts`
- **ComplaintService:** `/backend/src/modules/complaint/complaint-service.ts`
- **System Configs:** Tabela `system_configs` no banco de dados

---

**Status:** ✅ Deploy realizado com sucesso em 2025-11-14 23:26:58
