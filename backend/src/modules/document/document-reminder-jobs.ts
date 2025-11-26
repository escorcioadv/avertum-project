// Jobs para lembretes automáticos de documentos não preenchidos
// Sistema automatizado para enviar lembretes para pacientes

import type { Job } from 'bull'
import { format, differenceInDays } from 'date-fns'
import { PrismaClient } from '@/generated/prisma'

const prisma = new PrismaClient()

export interface DocumentReminderJobData {
  tenantId?: string // Se null, processa todos os tenants
  maxReminders?: number // Máximo de lembretes por link (padrão: 3)
  sendNotifications?: boolean
  dryRun?: boolean // Para testes, não executa ações reais
}

export interface DocumentReminderData {
  linkId: string
  tenantId: string
  templateName: string
  linkToken: string
  createdAt: Date
  remindersSent: number
  lastReminderAt?: Date
  reminderDays: number[]
  patientEmail?: string
  patientName?: string
  clinicName: string
}

// ================================
// JOBS DE VERIFICAÇÃO DE LEMBRETES
// ================================

/**
 * Job diário para verificar links não preenchidos e enviar lembretes
 * Executa todo dia às 10:00 AM
 */
export async function processDocumentReminderCheck(
  job: Job<DocumentReminderJobData>
): Promise<{
  processed: number
  remindersSent: number
  linksExpired: number
  errors: string[]
}> {
  const {
    tenantId,
    maxReminders = 3,
    sendNotifications = true,
    dryRun = false
  } = job.data

  const errors: string[] = []
  let remindersSent = 0
  let linksExpired = 0

  try {
    console.log(`[Document Reminder Check] Starting job - Tenant: ${tenantId || 'ALL'}, DryRun: ${dryRun}`)

    // Buscar links ativos não preenchidos
    const unpaidLinks = await findUncompletedDocumentLinks(tenantId)

    console.log(`[Document Reminder Check] Found ${unpaidLinks.length} uncompleted document links`)

    if (!dryRun) {
      for (const link of unpaidLinks) {
        try {
          const result = await processDocumentLinkReminder(link, maxReminders, sendNotifications)

          if (result.reminderSent) {
            remindersSent++
          }

          if (result.linkExpired) {
            linksExpired++
          }

        } catch (error) {
          errors.push(`Failed to process reminder for link ${link.linkId}: ${error.message}`)
        }
      }
    }

    const result = {
      processed: unpaidLinks.length,
      remindersSent,
      linksExpired,
      errors,
    }

    console.log(`[Document Reminder Check] Completed:`, result)
    return result

  } catch (error) {
    const errorMessage = `Document reminder check failed: ${error.message}`
    console.error(`[Document Reminder Check] ${errorMessage}`)
    errors.push(errorMessage)

    return {
      processed: 0,
      remindersSent,
      linksExpired,
      errors,
    }
  }
}

/**
 * Job semanal para relatório de documentos pendentes
 * Executa toda sexta-feira às 17:00
 */
export async function processDocumentPendingReport(
  job: Job<{ tenantId?: string }>
): Promise<{
  totalPendingLinks: number
  linksByReminderCount: Record<string, number>
  expiredLinks: number
  averageDaysPending: number
  errors: string[]
}> {
  const { tenantId } = job.data
  const errors: string[] = []

  try {
    console.log(`[Document Pending Report] Generating report - Tenant: ${tenantId || 'ALL'}`)

    const pendingLinks = await findUncompletedDocumentLinks(tenantId)

    // Agrupar por número de lembretes enviados
    const linksByReminderCount = pendingLinks.reduce((acc, link) => {
      const key = `${link.remindersSent}_reminders`
      acc[key] = (acc[key] || 0) + 1
      return acc
    }, {} as Record<string, number>)

    // Calcular links expirados (mais de 30 dias)
    const now = new Date()
    const expiredLinks = pendingLinks.filter(link =>
      differenceInDays(now, link.createdAt) > 30
    ).length

    // Calcular média de dias pendentes
    const totalDays = pendingLinks.reduce((sum, link) =>
      sum + differenceInDays(now, link.createdAt), 0
    )
    const averageDaysPending = pendingLinks.length > 0
      ? Math.round(totalDays / pendingLinks.length)
      : 0

    const report = {
      totalPendingLinks: pendingLinks.length,
      linksByReminderCount,
      expiredLinks,
      averageDaysPending,
      errors,
    }

    console.log(`[Document Pending Report] Generated:`, report)

    // TODO: Enviar relatório por email para administradores do tenant

    return report

  } catch (error) {
    const errorMessage = `Document pending report failed: ${error.message}`
    console.error(`[Document Pending Report] ${errorMessage}`)
    errors.push(errorMessage)

    return {
      totalPendingLinks: 0,
      linksByReminderCount: {},
      expiredLinks: 0,
      averageDaysPending: 0,
      errors,
    }
  }
}

// ================================
// FUNÇÕES AUXILIARES
// ================================

/**
 * Busca links de documentos não preenchidos
 */
async function findUncompletedDocumentLinks(tenantId?: string): Promise<DocumentReminderData[]> {
  const links = await prisma.documentLink.findMany({
    where: {
      ...(tenantId && { tenantId }),
      isActive: true,
      submissions: {
        none: {}, // Links sem submissions (não preenchidos)
      },
      OR: [
        { expiresAt: null }, // Links sem expiração
        { expiresAt: { gt: new Date() } }, // Links não expirados
      ],
    },
    include: {
      template: {
        select: {
          name: true,
        },
      },
      tenant: {
        select: {
          name: true,
        },
      },
    },
    orderBy: {
      createdAt: 'asc',
    },
  })

  return links.map(link => ({
    linkId: link.id,
    tenantId: link.tenantId,
    templateName: link.template.name,
    linkToken: link.token,
    createdAt: link.createdAt,
    remindersSent: link.remindersSent,
    lastReminderAt: link.lastReminderAt,
    reminderDays: link.reminderDays,
    clinicName: link.tenant.name,
    // patientEmail e patientName não estão disponíveis no DocumentLink
    // Estes dados só ficam disponíveis após o preenchimento
  }))
}

/**
 * Processa lembretes para um link específico
 */
async function processDocumentLinkReminder(
  link: DocumentReminderData,
  maxReminders: number,
  sendNotifications: boolean
): Promise<{
  reminderSent: boolean
  linkExpired: boolean
}> {
  const now = new Date()
  const daysSinceCreated = differenceInDays(now, link.createdAt)
  const daysSinceLastReminder = link.lastReminderAt
    ? differenceInDays(now, link.lastReminderAt)
    : daysSinceCreated

  // Verificar se já atingiu o máximo de lembretes
  if (link.remindersSent >= maxReminders) {
    console.log(`[Document Reminder] Link ${link.linkId} already reached max reminders (${maxReminders})`)
    return { reminderSent: false, linkExpired: false }
  }

  // Verificar se precisa enviar lembrete baseado nos dias configurados
  const shouldSendReminder = link.reminderDays.some(day =>
    daysSinceCreated >= day &&
    (link.remindersSent === 0 || daysSinceLastReminder >= 1) // Evitar spam diário
  )

  if (!shouldSendReminder) {
    return { reminderSent: false, linkExpired: false }
  }

  // Verificar se o link deve ser expirado (mais de 30 dias)
  const shouldExpire = daysSinceCreated > 30

  if (shouldExpire) {
    console.log(`[Document Reminder] Expiring link ${link.linkId} - ${daysSinceCreated} days old`)

    await prisma.documentLink.update({
      where: { id: link.linkId },
      data: { isActive: false },
    })

    // Registrar expiração no audit log
    await prisma.auditLog.create({
      data: {
        tenantId: link.tenantId,
        userId: null,
        category: 'DOCUMENT',
        action: 'document_link_expired',
        entityType: 'document_link',
        entityId: link.linkId,
        newData: {
          reason: 'Expired due to inactivity',
          daysSinceCreated,
          remindersSent: link.remindersSent,
        },
        ipAddress: null,
        userAgent: 'Document Reminder Job',
      },
    })

    return { reminderSent: false, linkExpired: true }
  }

  // Enviar lembrete
  if (sendNotifications) {
    await sendDocumentReminder(link, daysSinceCreated)
  }

  // Atualizar contadores do link
  await prisma.documentLink.update({
    where: { id: link.linkId },
    data: {
      remindersSent: link.remindersSent + 1,
      lastReminderAt: now,
    },
  })

  return { reminderSent: true, linkExpired: false }
}

/**
 * Envia lembrete de documento pendente
 */
async function sendDocumentReminder(
  link: DocumentReminderData,
  daysSinceCreated: number
): Promise<void> {
  try {
    // Como não temos email do paciente no DocumentLink,
    // vamos enviar o lembrete para os administradores da clínica
    const admins = await prisma.user.findMany({
      where: {
        tenantId: link.tenantId,
        role: 'ADMIN',
        status: 'ACTIVE',
      },
      select: {
        email: true,
        name: true,
      },
    })

    if (admins.length === 0) {
      throw new Error(`No admin users found for tenant ${link.tenantId}`)
    }

    const linkUrl = `${process.env.FRONTEND_URL || 'https://app.exemplo.com'}/documents/fill/${link.linkToken}`

    // Determinar tipo de lembrete baseado no número de dias
    let reminderType: string
    let urgencyLevel: string

    if (daysSinceCreated <= 2) {
      reminderType = 'first_reminder'
      urgencyLevel = 'baixa'
    } else if (daysSinceCreated <= 5) {
      reminderType = 'second_reminder'
      urgencyLevel = 'média'
    } else if (daysSinceCreated <= 7) {
      reminderType = 'third_reminder'
      urgencyLevel = 'alta'
    } else {
      reminderType = 'final_reminder'
      urgencyLevel = 'urgente'
    }

    const subject = `📄 Documento pendente de preenchimento - ${link.templateName} (${urgencyLevel})`

    const message = `
Prezados administradores da ${link.clinicName},

Um documento aguarda preenchimento há ${daysSinceCreated} dias:

📋 **Documento:** ${link.templateName}
🕒 **Criado em:** ${format(link.createdAt, 'dd/MM/yyyy HH:mm')}
📧 **Lembretes enviados:** ${link.remindersSent + 1}
⚠️ **Urgência:** ${urgencyLevel.toUpperCase()}

🔗 **Link para preenchimento:**
${linkUrl}

${urgencyLevel === 'urgente' ? '⚠️ **ATENÇÃO:** Este documento será expirado automaticamente se não for preenchido em breve.' : ''}

**Ações recomendadas:**
• Entre em contato com o paciente
• Compartilhe o link de preenchimento
• Verifique se o email chegou ao destinatário

---
Esta é uma notificação automática do sistema.
    `.trim()

    // Enviar para todos os administradores
    for (const admin of admins) {
      try {
        // TODO: Integrar com o sistema de email real do projeto
        console.log(`[Document Reminder] Sending ${reminderType} to ${admin.email}`, {
          linkId: link.linkId,
          templateName: link.templateName,
          daysSinceCreated,
          remindersSent: link.remindersSent + 1,
          urgencyLevel,
          subject,
          messageLength: message.length,
        })

        // Simular envio de email
        // await emailService.sendDocumentReminder({
        //   to: admin.email,
        //   subject,
        //   message,
        //   linkId: link.linkId,
        //   templateName: link.templateName,
        //   clinicName: link.clinicName,
        //   linkUrl,
        // })

      } catch (error) {
        console.error(`[Document Reminder] Failed to send to ${admin.email}:`, error)
        // Continuar enviando para outros admins mesmo se um falhar
      }
    }

    // Registrar lembrete no audit log
    await prisma.auditLog.create({
      data: {
        tenantId: link.tenantId,
        userId: null,
        category: 'DOCUMENT',
        action: 'document_reminder_sent',
        entityType: 'document_link',
        entityId: link.linkId,
        newData: {
          reminderType,
          urgencyLevel,
          daysSinceCreated,
          remindersSent: link.remindersSent + 1,
          recipients: admins.map(admin => admin.email),
          sentAt: new Date(),
        },
        ipAddress: null,
        userAgent: 'Document Reminder Job',
      },
    })

  } catch (error) {
    console.error(`[Document Reminder] Failed to send reminder for link ${link.linkId}:`, error)
    throw error
  }
}

// ================================
// JOBS DE LIMPEZA E MANUTENÇÃO
// ================================

/**
 * Job mensal para limpeza de links expirados
 * Remove links inativos há mais de 6 meses (para conformidade LGPD)
 */
export async function processDocumentLinkCleanup(
  job: Job<{ tenantId?: string; dryRun?: boolean }>
): Promise<{
  processed: number
  deleted: number
  errors: string[]
}> {
  const { tenantId, dryRun = false } = job.data
  const errors: string[] = []

  try {
    console.log(`[Document Link Cleanup] Starting job - Tenant: ${tenantId || 'ALL'}, DryRun: ${dryRun}`)

    const sixMonthsAgo = new Date()
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6)

    // Encontrar links inativos há mais de 6 meses
    const oldLinks = await prisma.documentLink.findMany({
      where: {
        ...(tenantId && { tenantId }),
        isActive: false,
        updatedAt: {
          lt: sixMonthsAgo,
        },
      },
      select: {
        id: true,
        token: true,
        tenantId: true,
        template: {
          select: {
            name: true,
          },
        },
        updatedAt: true,
      },
    })

    console.log(`[Document Link Cleanup] Found ${oldLinks.length} old links to cleanup`)

    let deleted = 0

    if (!dryRun && oldLinks.length > 0) {
      // Registrar limpeza no audit log antes de deletar
      for (const link of oldLinks) {
        await prisma.auditLog.create({
          data: {
            tenantId: link.tenantId,
            userId: null,
            category: 'DOCUMENT',
            action: 'document_link_cleanup',
            entityType: 'document_link',
            entityId: link.id,
            previousData: {
              token: link.token,
              templateName: link.template.name,
              updatedAt: link.updatedAt,
              reason: 'Automatic cleanup - inactive > 6 months',
            },
            ipAddress: null,
            userAgent: 'Document Link Cleanup Job',
          },
        })
      }

      // Deletar links antigos
      const deleteResult = await prisma.documentLink.deleteMany({
        where: {
          id: {
            in: oldLinks.map(link => link.id),
          },
        },
      })

      deleted = deleteResult.count
    }

    const result = {
      processed: oldLinks.length,
      deleted,
      errors,
    }

    console.log(`[Document Link Cleanup] Completed:`, result)
    return result

  } catch (error) {
    const errorMessage = `Document link cleanup failed: ${error.message}`
    console.error(`[Document Link Cleanup] ${errorMessage}`)
    errors.push(errorMessage)

    return {
      processed: 0,
      deleted: 0,
      errors,
    }
  }
}

// ================================
// CONFIGURAÇÃO DOS JOBS
// ================================

/**
 * Configurações recomendadas para os jobs
 */
export const DOCUMENT_REMINDER_JOB_SCHEDULES = {
  // Job diário de verificação de lembretes às 10:00 AM
  DAILY_REMINDER_CHECK: '0 10 * * *',

  // Job semanal de relatório de pendências (sexta-feira às 17:00)
  WEEKLY_PENDING_REPORT: '0 17 * * 5',

  // Job mensal de limpeza (primeiro dia do mês às 3:00 AM)
  MONTHLY_CLEANUP: '0 3 1 * *',
}

export const DOCUMENT_REMINDER_JOB_OPTIONS = {
  attempts: 3,
  backoff: {
    type: 'exponential' as const,
    delay: 2000,
  },
  removeOnComplete: 10, // Manter apenas os últimos 10 jobs concluídos
  removeOnFail: 50,     // Manter últimos 50 jobs com falha para debug
}

// ================================
// UTILITÁRIOS PARA TESTES
// ================================

/**
 * Job para simular preenchimento de documentos (apenas para testes)
 * CUIDADO: Use apenas em ambiente de desenvolvimento!
 */
export async function simulateDocumentFilling(
  job: Job<{ linkIds: string[]; dryRun?: boolean }>
): Promise<{ processed: number; errors: string[] }> {
  const { linkIds, dryRun = true } = job.data
  const errors: string[] = []

  if (process.env.NODE_ENV === 'production') {
    throw new Error('This job cannot be run in production environment')
  }

  try {
    console.log(`[Simulate Document Filling] Starting - IDs: ${linkIds.join(', ')}, DryRun: ${dryRun}`)

    if (!dryRun) {
      for (const linkId of linkIds) {
        // Criar submission fake para simular preenchimento
        await prisma.documentSubmission.create({
          data: {
            linkId,
            tenantId: (await prisma.documentLink.findUnique({
              where: { id: linkId },
              select: { tenantId: true },
            }))?.tenantId || '',
            formData: {
              test: true,
              simulatedAt: new Date(),
              simulatedBy: 'Document Reminder Job',
            },
            status: 'SUBMITTED',
          },
        })
      }

      console.log(`[Simulate Document Filling] Created ${linkIds.length} fake submissions`)
      return { processed: linkIds.length, errors }
    }

    console.log(`[Simulate Document Filling] DryRun - Would create ${linkIds.length} submissions`)
    return { processed: 0, errors }

  } catch (error) {
    const errorMessage = `Simulate document filling failed: ${error.message}`
    console.error(`[Simulate Document Filling] ${errorMessage}`)
    errors.push(errorMessage)

    return { processed: 0, errors }
  }
}