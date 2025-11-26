// Jobs para verificação e notificação de certificados
// Sistema automatizado para gerenciar validade de certificados

import type { Job } from 'bull'
import { addDays, format } from 'date-fns'
import { PrismaClient } from '@/generated/prisma'
import { educationService } from './education-service'

const prisma = new PrismaClient()

export interface CertificateExpiryJobData {
  tenantId?: string // Se null, processa todos os tenants
  sendNotifications?: boolean
  dryRun?: boolean // Para testes, não executa ações reais
}

export interface CertificateReminderJobData {
  certificateId: string
  tenantId: string
  reminderType: 'expiring_30_days' | 'expiring_7_days' | 'expired'
  participantEmail?: string
  participantName: string
  courseName: string
  validUntil: Date
}

// ================================
// JOBS DE VERIFICAÇÃO DE CERTIFICADOS
// ================================

/**
 * Job diário para verificar certificados expirando em 30 dias
 * Executa todo dia às 9:00 AM
 */
export async function processCertificateExpiryCheck(
  job: Job<CertificateExpiryJobData>
): Promise<{
  processed: number
  expiringSoon: number
  expired: number
  notificationsSent: number
  errors: string[]
}> {
  const { tenantId, sendNotifications = true, dryRun = false } = job.data
  const errors: string[] = []
  let notificationsSent = 0

  try {
    console.log(`[Certificate Expiry Check] Starting job - Tenant: ${tenantId || 'ALL'}, DryRun: ${dryRun}`)

    // Usar o método do service para verificar certificados
    const { expiringSoon, expired } = await educationService.checkCertificateExpiry()

    // Filtrar por tenant se especificado
    const filteredExpiringSoon = tenantId
      ? expiringSoon.filter(cert => cert.tenantId === tenantId)
      : expiringSoon

    const filteredExpired = tenantId
      ? expired.filter(cert => cert.tenantId === tenantId)
      : expired

    console.log(`[Certificate Expiry Check] Found ${filteredExpiringSoon.length} expiring soon, ${filteredExpired.length} expired`)

    if (sendNotifications && !dryRun) {
      // Enviar notificações para certificados expirando em 30 dias
      for (const certificate of filteredExpiringSoon) {
        try {
          await sendCertificateExpiryNotification({
            certificateId: certificate.id,
            tenantId: certificate.tenantId,
            reminderType: 'expiring_30_days',
            participantName: certificate.participantName,
            courseName: certificate.courseName,
            validUntil: certificate.validUntil,
          })
          notificationsSent++
        } catch (error) {
          errors.push(`Failed to send expiry notification for certificate ${certificate.id}: ${error.message}`)
        }
      }

      // Enviar notificações para certificados expirados
      for (const certificate of filteredExpired) {
        try {
          await sendCertificateExpiryNotification({
            certificateId: certificate.id,
            tenantId: certificate.tenantId,
            reminderType: 'expired',
            participantName: certificate.participantName,
            courseName: certificate.courseName,
            validUntil: certificate.validUntil,
          })
          notificationsSent++
        } catch (error) {
          errors.push(`Failed to send expired notification for certificate ${certificate.id}: ${error.message}`)
        }
      }
    }

    const result = {
      processed: filteredExpiringSoon.length + filteredExpired.length,
      expiringSoon: filteredExpiringSoon.length,
      expired: filteredExpired.length,
      notificationsSent,
      errors,
    }

    console.log(`[Certificate Expiry Check] Completed:`, result)
    return result

  } catch (error) {
    const errorMessage = `Certificate expiry check failed: ${error.message}`
    console.error(`[Certificate Expiry Check] ${errorMessage}`)
    errors.push(errorMessage)

    return {
      processed: 0,
      expiringSoon: 0,
      expired: 0,
      notificationsSent,
      errors,
    }
  }
}

/**
 * Job semanal para verificar certificados expirando em 7 dias
 * Executa toda segunda-feira às 10:00 AM
 */
export async function processCertificateWeeklyReminder(
  job: Job<CertificateExpiryJobData>
): Promise<{
  processed: number
  notificationsSent: number
  errors: string[]
}> {
  const { tenantId, dryRun = false } = job.data
  const errors: string[] = []
  let notificationsSent = 0

  try {
    console.log(`[Certificate Weekly Reminder] Starting job - Tenant: ${tenantId || 'ALL'}, DryRun: ${dryRun}`)

    const now = new Date()
    const in7Days = addDays(now, 7)

    // Encontrar certificados expirando em 7 dias
    const expiringIn7Days = await prisma.certificate.findMany({
      where: {
        ...(tenantId && { tenantId }),
        validUntil: {
          gte: now,
          lte: in7Days,
        },
        isExpired: false,
      },
      select: {
        id: true,
        participantName: true,
        courseName: true,
        validUntil: true,
        tenantId: true,
        enrollment: {
          select: {
            user: {
              select: {
                email: true,
              },
            },
          },
        },
      },
    })

    console.log(`[Certificate Weekly Reminder] Found ${expiringIn7Days.length} certificates expiring in 7 days`)

    if (!dryRun) {
      for (const certificate of expiringIn7Days) {
        try {
          await sendCertificateExpiryNotification({
            certificateId: certificate.id,
            tenantId: certificate.tenantId,
            reminderType: 'expiring_7_days',
            participantEmail: certificate.enrollment.user.email,
            participantName: certificate.participantName,
            courseName: certificate.courseName,
            validUntil: certificate.validUntil,
          })
          notificationsSent++
        } catch (error) {
          errors.push(`Failed to send 7-day reminder for certificate ${certificate.id}: ${error.message}`)
        }
      }
    }

    const result = {
      processed: expiringIn7Days.length,
      notificationsSent,
      errors,
    }

    console.log(`[Certificate Weekly Reminder] Completed:`, result)
    return result

  } catch (error) {
    const errorMessage = `Certificate weekly reminder failed: ${error.message}`
    console.error(`[Certificate Weekly Reminder] ${errorMessage}`)
    errors.push(errorMessage)

    return {
      processed: 0,
      notificationsSent,
      errors,
    }
  }
}

// ================================
// FUNÇÕES DE NOTIFICAÇÃO
// ================================

/**
 * Envia notificação de expiração de certificado
 */
async function sendCertificateExpiryNotification(data: CertificateReminderJobData): Promise<void> {
  const { certificateId, tenantId, reminderType, participantEmail, participantName, courseName, validUntil } = data

  try {
    // Buscar dados do tenant para personalização
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        name: true,
        email: true,
      },
    })

    if (!tenant) {
      throw new Error(`Tenant ${tenantId} not found`)
    }

    // Buscar email do participante se não fornecido
    let recipientEmail = participantEmail
    if (!recipientEmail) {
      const certificate = await prisma.certificate.findUnique({
        where: { id: certificateId },
        include: {
          enrollment: {
            include: {
              user: {
                select: { email: true },
              },
            },
          },
        },
      })
      recipientEmail = certificate?.enrollment.user.email
    }

    if (!recipientEmail) {
      throw new Error(`No email found for certificate ${certificateId}`)
    }

    // Preparar dados da notificação baseado no tipo
    let subject: string
    let message: string
    let renewalUrl: string

    const formattedDate = format(validUntil, 'dd/MM/yyyy')
    renewalUrl = `${process.env.FRONTEND_URL || 'https://app.exemplo.com'}/certificates/${certificateId}/renew`

    switch (reminderType) {
      case 'expiring_30_days':
        subject = `🎓 Seu certificado expira em breve - ${courseName}`
        message = `
Olá ${participantName},

Seu certificado do curso "${courseName}" expirará em ${formattedDate}.

Para manter sua certificação válida, você pode renovar seu certificado clicando no link abaixo:
${renewalUrl}

Para renovar, você precisará:
✅ Re-fazer o quiz do curso
✅ Obter nota mínima para aprovação

Clínica: ${tenant.name}

Este é um lembrete automático. Se você tiver dúvidas, entre em contato conosco.
        `
        break

      case 'expiring_7_days':
        subject = `⚠️ URGENTE: Certificado expira em 7 dias - ${courseName}`
        message = `
Olá ${participantName},

⚠️ ATENÇÃO: Seu certificado do curso "${courseName}" expirará em apenas 7 dias (${formattedDate}).

🔗 Renove agora: ${renewalUrl}

Não perca sua certificação! Renove hoje mesmo.

Para renovar, você precisará:
✅ Re-fazer o quiz do curso
✅ Obter nota mínima para aprovação

Clínica: ${tenant.name}

Este é um lembrete automático urgente.
        `
        break

      case 'expired':
        subject = `❌ Certificado expirado - ${courseName}`
        message = `
Olá ${participantName},

Seu certificado do curso "${courseName}" expirou em ${formattedDate}.

🔗 Renovar certificado: ${renewalUrl}

Para obter um novo certificado, você precisará:
✅ Re-fazer o quiz do curso
✅ Obter nota mínima para aprovação

Clínica: ${tenant.name}

Este é um lembrete automático.
        `
        break

      default:
        throw new Error(`Unknown reminder type: ${reminderType}`)
    }

    // TODO: Integrar com o sistema de email do projeto
    // Por enquanto, apenas log da notificação
    console.log(`[Certificate Notification] ${reminderType.toUpperCase()}`, {
      to: recipientEmail,
      subject,
      certificateId,
      courseName,
      validUntil: formattedDate,
      tenant: tenant.name,
      messageLength: message.length,
    })

    // Simular envio de email
    // await emailService.sendCertificateExpiryNotification({
    //   to: recipientEmail,
    //   subject,
    //   message,
    //   tenant: tenant.name,
    //   certificateId,
    //   renewalUrl,
    // })

    // Registrar a notificação no banco para auditoria
    await prisma.auditLog.create({
      data: {
        tenantId,
        userId: null, // Sistema automático
        category: 'EDUCATION',
        action: 'certificate_notification_sent',
        entityType: 'certificate',
        entityId: certificateId,
        newData: {
          reminderType,
          recipientEmail,
          subject,
          sentAt: new Date(),
        },
        ipAddress: null,
        userAgent: 'Certificate Expiry Job',
      },
    })

  } catch (error) {
    console.error(`[Certificate Notification] Failed to send ${reminderType} notification:`, error)
    throw error
  }
}

// ================================
// JOBS DE LIMPEZA E MANUTENÇÃO
// ================================

/**
 * Job mensal para limpeza de certificados muito antigos
 * Remove certificados expirados há mais de 5 anos (para conformidade LGPD)
 */
export async function processCertificateCleanup(
  job: Job<{ tenantId?: string; dryRun?: boolean }>
): Promise<{
  processed: number
  deleted: number
  errors: string[]
}> {
  const { tenantId, dryRun = false } = job.data
  const errors: string[] = []

  try {
    console.log(`[Certificate Cleanup] Starting job - Tenant: ${tenantId || 'ALL'}, DryRun: ${dryRun}`)

    const fiveYearsAgo = new Date()
    fiveYearsAgo.setFullYear(fiveYearsAgo.getFullYear() - 5)

    // Encontrar certificados expirados há mais de 5 anos
    const oldCertificates = await prisma.certificate.findMany({
      where: {
        ...(tenantId && { tenantId }),
        isExpired: true,
        validUntil: {
          lt: fiveYearsAgo,
        },
      },
      select: {
        id: true,
        participantName: true,
        courseName: true,
        validUntil: true,
        tenantId: true,
      },
    })

    console.log(`[Certificate Cleanup] Found ${oldCertificates.length} old certificates to cleanup`)

    let deleted = 0

    if (!dryRun && oldCertificates.length > 0) {
      // Registrar limpeza no audit log antes de deletar
      for (const cert of oldCertificates) {
        await prisma.auditLog.create({
          data: {
            tenantId: cert.tenantId,
            userId: null,
            category: 'EDUCATION',
            action: 'certificate_cleanup',
            entityType: 'certificate',
            entityId: cert.id,
            previousData: {
              participantName: cert.participantName,
              courseName: cert.courseName,
              validUntil: cert.validUntil,
              reason: 'Automatic cleanup - expired > 5 years',
            },
            ipAddress: null,
            userAgent: 'Certificate Cleanup Job',
          },
        })
      }

      // Deletar certificados antigos
      const deleteResult = await prisma.certificate.deleteMany({
        where: {
          id: {
            in: oldCertificates.map(cert => cert.id),
          },
        },
      })

      deleted = deleteResult.count
    }

    const result = {
      processed: oldCertificates.length,
      deleted,
      errors,
    }

    console.log(`[Certificate Cleanup] Completed:`, result)
    return result

  } catch (error) {
    const errorMessage = `Certificate cleanup failed: ${error.message}`
    console.error(`[Certificate Cleanup] ${errorMessage}`)
    errors.push(errorMessage)

    return {
      processed: 0,
      deleted: 0,
      errors,
    }
  }
}

// ================================
// JOBS DE RELATÓRIOS
// ================================

/**
 * Job semanal para gerar relatório de certificados
 */
export async function generateCertificateReport(
  job: Job<{ tenantId?: string }>
): Promise<{
  totalCertificates: number
  activeCertificates: number
  expiredCertificates: number
  expiringSoon: number
  renewalRate: number
  errors: string[]
}> {
  const { tenantId } = job.data
  const errors: string[] = []

  try {
    console.log(`[Certificate Report] Generating report - Tenant: ${tenantId || 'ALL'}`)

    const whereClause = tenantId ? { tenantId } : {}

    const [
      totalCertificates,
      activeCertificates,
      expiredCertificates,
      expiringSoon30Days,
      renewedCertificates,
    ] = await Promise.all([
      // Total de certificados
      prisma.certificate.count({ where: whereClause }),

      // Certificados ativos (não expirados)
      prisma.certificate.count({
        where: {
          ...whereClause,
          isExpired: false,
          validUntil: { gt: new Date() },
        },
      }),

      // Certificados expirados
      prisma.certificate.count({
        where: {
          ...whereClause,
          isExpired: true,
        },
      }),

      // Certificados expirando em 30 dias
      prisma.certificate.count({
        where: {
          ...whereClause,
          isExpired: false,
          validUntil: {
            gte: new Date(),
            lte: addDays(new Date(), 30),
          },
        },
      }),

      // Certificados renovados (que têm renewedFrom)
      prisma.certificate.count({
        where: {
          ...whereClause,
          renewedFrom: { not: null },
        },
      }),
    ])

    // Calcular taxa de renovação
    const renewalRate = totalCertificates > 0 ? (renewedCertificates / totalCertificates) * 100 : 0

    const report = {
      totalCertificates,
      activeCertificates,
      expiredCertificates,
      expiringSoon: expiringSoon30Days,
      renewalRate: Math.round(renewalRate * 100) / 100, // 2 casas decimais
      errors,
    }

    console.log(`[Certificate Report] Generated:`, report)

    // TODO: Salvar relatório ou enviar por email para administradores

    return report

  } catch (error) {
    const errorMessage = `Certificate report generation failed: ${error.message}`
    console.error(`[Certificate Report] ${errorMessage}`)
    errors.push(errorMessage)

    return {
      totalCertificates: 0,
      activeCertificates: 0,
      expiredCertificates: 0,
      expiringSoon: 0,
      renewalRate: 0,
      errors,
    }
  }
}

// ================================
// UTILITÁRIOS PARA TESTES
// ================================

/**
 * Job para forçar expiração de certificados (apenas para testes)
 * CUIDADO: Use apenas em ambiente de desenvolvimento!
 */
export async function forceExpireCertificatesForTesting(
  job: Job<{ certificateIds: string[]; dryRun?: boolean }>
): Promise<{ updated: number; errors: string[] }> {
  const { certificateIds, dryRun = true } = job.data
  const errors: string[] = []

  if (process.env.NODE_ENV === 'production') {
    throw new Error('This job cannot be run in production environment')
  }

  try {
    console.log(`[Force Expire Certificates] Starting - IDs: ${certificateIds.join(', ')}, DryRun: ${dryRun}`)

    if (!dryRun) {
      const result = await prisma.certificate.updateMany({
        where: {
          id: { in: certificateIds },
        },
        data: {
          validUntil: new Date(Date.now() - 86400000), // 1 day ago
          isExpired: true,
        },
      })

      console.log(`[Force Expire Certificates] Updated ${result.count} certificates`)
      return { updated: result.count, errors }
    }

    console.log(`[Force Expire Certificates] DryRun - Would update ${certificateIds.length} certificates`)
    return { updated: 0, errors }

  } catch (error) {
    const errorMessage = `Force expire certificates failed: ${error.message}`
    console.error(`[Force Expire Certificates] ${errorMessage}`)
    errors.push(errorMessage)

    return { updated: 0, errors }
  }
}

// ================================
// CONFIGURAÇÃO DOS JOBS
// ================================

/**
 * Configurações recomendadas para os jobs
 */
export const CERTIFICATE_JOB_SCHEDULES = {
  // Job diário de verificação às 9:00 AM
  DAILY_EXPIRY_CHECK: '0 9 * * *',

  // Job semanal de lembrete de 7 dias (segunda-feira às 10:00 AM)
  WEEKLY_REMINDER: '0 10 * * 1',

  // Job mensal de limpeza (primeiro dia do mês às 2:00 AM)
  MONTHLY_CLEANUP: '0 2 1 * *',

  // Job semanal de relatório (domingo às 18:00)
  WEEKLY_REPORT: '0 18 * * 0',
}

export const CERTIFICATE_JOB_OPTIONS = {
  attempts: 3,
  backoff: {
    type: 'exponential' as const,
    delay: 2000,
  },
  removeOnComplete: 10, // Manter apenas os últimos 10 jobs concluídos
  removeOnFail: 50,     // Manter últimos 50 jobs com falha para debug
}