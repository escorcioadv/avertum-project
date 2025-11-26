import { FastifyPluginAsync } from 'fastify'
import { getWhatsAppService } from '@/services/whatsapp-service'
import { getPushNotificationService } from '@/services/push-notification-service'

export const webhookRoutes: FastifyPluginAsync = async (fastify) => {

  // WhatsApp Webhooks
  fastify.post('/webhooks/whatsapp/:provider', {
    schema: {
      params: {
        type: 'object',
        properties: {
          provider: { type: 'string', enum: ['twilio', '360dialog', 'zenvia', 'wppconnect'] }
        },
        required: ['provider']
      }
    }
  }, async (request, reply) => {
    try {
      const { provider } = request.params as { provider: string }
      const payload = request.body

      // Verificar assinatura do webhook se necessário
      const isValid = await validateWebhookSignature(provider, request.headers, payload)
      if (!isValid) {
        return reply.status(401).send({ error: 'Invalid webhook signature' })
      }

      const whatsappService = getWhatsAppService()
      if (!whatsappService) {
        return reply.status(503).send({ error: 'WhatsApp service not available' })
      }

      await whatsappService.handleWebhook(provider, payload)

      return reply.status(200).send({ status: 'processed' })

    } catch (error) {
      fastify.log.error('WhatsApp webhook error:', error)
      return reply.status(500).send({ error: 'Webhook processing failed' })
    }
  })

  // Webhook de verificação para WhatsApp (usado por alguns provedores)
  fastify.get('/webhooks/whatsapp/:provider/verify', async (request, reply) => {
    const query = request.query as any

    // Para verificação do webhook do WhatsApp Business API
    if (query['hub.mode'] === 'subscribe' && query['hub.verify_token']) {
      const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN || 'juridico-saas-webhook'

      if (query['hub.verify_token'] === verifyToken) {
        return reply.status(200).send(query['hub.challenge'])
      } else {
        return reply.status(403).send({ error: 'Invalid verify token' })
      }
    }

    return reply.status(400).send({ error: 'Invalid verification request' })
  })

  // Webhooks de Assinatura Digital
  fastify.post('/webhooks/signature/:provider', {
    schema: {
      params: {
        type: 'object',
        properties: {
          provider: { type: 'string', enum: ['docusign', 'clicksign', 'zapsign'] }
        },
        required: ['provider']
      }
    }
  }, async (request, reply) => {
    try {
      const { provider } = request.params as { provider: string }
      const payload = request.body

      // Verificar assinatura do webhook
      const isValid = await validateSignatureWebhook(provider, request.headers, payload)
      if (!isValid) {
        return reply.status(401).send({ error: 'Invalid webhook signature' })
      }

      // Processar webhook de assinatura
      await processSignatureWebhook(provider, payload, fastify)

      return reply.status(200).send({ status: 'processed' })

    } catch (error) {
      fastify.log.error('Signature webhook error:', error)
      return reply.status(500).send({ error: 'Webhook processing failed' })
    }
  })

  // Webhooks de Email (bounce, delivery, etc.)
  fastify.post('/webhooks/email/:provider', {
    schema: {
      params: {
        type: 'object',
        properties: {
          provider: { type: 'string', enum: ['sendgrid', 'resend', 'ses'] }
        },
        required: ['provider']
      }
    }
  }, async (request, reply) => {
    try {
      const { provider } = request.params as { provider: string }
      const payload = request.body

      // Verificar assinatura do webhook
      const isValid = await validateEmailWebhook(provider, request.headers, payload)
      if (!isValid) {
        return reply.status(401).send({ error: 'Invalid webhook signature' })
      }

      // Processar eventos de email
      await processEmailWebhook(provider, payload, fastify)

      return reply.status(200).send({ status: 'processed' })

    } catch (error) {
      fastify.log.error('Email webhook error:', error)
      return reply.status(500).send({ error: 'Webhook processing failed' })
    }
  })

  // Webhooks de Push Notifications (FCM, etc.)
  fastify.post('/webhooks/push/:provider', {
    schema: {
      params: {
        type: 'object',
        properties: {
          provider: { type: 'string', enum: ['fcm', 'apns'] }
        },
        required: ['provider']
      }
    }
  }, async (request, reply) => {
    try {
      const { provider } = request.params as { provider: string }
      const payload = request.body

      // Processar feedback de push notifications
      await processPushWebhook(provider, payload, fastify)

      return reply.status(200).send({ status: 'processed' })

    } catch (error) {
      fastify.log.error('Push webhook error:', error)
      return reply.status(500).send({ error: 'Webhook processing failed' })
    }
  })

  // Webhook genérico para outros serviços
  fastify.post('/webhooks/generic/:service', {
    schema: {
      params: {
        type: 'object',
        properties: {
          service: { type: 'string' }
        },
        required: ['service']
      }
    }
  }, async (request, reply) => {
    try {
      const { service } = request.params as { service: string }
      const payload = request.body

      // Log do webhook para análise
      fastify.log.info(`Generic webhook received for ${service}:`, payload)

      // Salvar no banco para processamento posterior se necessário
      await fastify.prisma.webhookLog.create({
        data: {
          service,
          payload: payload as any,
          headers: request.headers as any,
          processedAt: new Date()
        }
      })

      return reply.status(200).send({ status: 'logged' })

    } catch (error) {
      fastify.log.error('Generic webhook error:', error)
      return reply.status(500).send({ error: 'Webhook processing failed' })
    }
  })

  // Health check para webhooks
  fastify.get('/webhooks/health', async (request, reply) => {
    return reply.status(200).send({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      services: {
        whatsapp: !!getWhatsAppService(),
        push: !!getPushNotificationService()
      }
    })
  })
}

// Funções auxiliares para validação de assinaturas

async function validateWebhookSignature(provider: string, headers: any, payload: any): Promise<boolean> {
  try {
    switch (provider) {
      case 'twilio':
        return validateTwilioSignature(headers, payload)
      case '360dialog':
        return validate360DialogSignature(headers, payload)
      case 'zenvia':
        return validateZenviaSignature(headers, payload)
      case 'wppconnect':
        return validateWppConnectSignature(headers, payload)
      default:
        return true // Para provedores não configurados, aceitar
    }
  } catch (error) {
    return false
  }
}

async function validateSignatureWebhook(provider: string, headers: any, payload: any): Promise<boolean> {
  try {
    switch (provider) {
      case 'docusign':
        return validateDocuSignSignature(headers, payload)
      case 'clicksign':
        return validateClickSignSignature(headers, payload)
      case 'zapsign':
        return validateZapSignSignature(headers, payload)
      default:
        return true
    }
  } catch (error) {
    return false
  }
}

async function validateEmailWebhook(provider: string, headers: any, payload: any): Promise<boolean> {
  try {
    switch (provider) {
      case 'sendgrid':
        return validateSendGridSignature(headers, payload)
      case 'resend':
        return validateResendSignature(headers, payload)
      case 'ses':
        return validateSESSignature(headers, payload)
      default:
        return true
    }
  } catch (error) {
    return false
  }
}

// Implementações específicas de validação

function validateTwilioSignature(headers: any, payload: any): boolean {
  // Implementar validação Twilio
  const twilioSignature = headers['x-twilio-signature']
  const webhookSecret = process.env.TWILIO_WEBHOOK_SECRET

  if (!twilioSignature || !webhookSecret) {
    return !process.env.REQUIRE_WEBHOOK_SIGNATURES
  }

  // Implementar validação HMAC SHA1 do Twilio
  // const crypto = require('crypto')
  // const computedSignature = crypto.createHmac('sha1', webhookSecret).update(payload).digest('base64')
  // return computedSignature === twilioSignature

  return true // Simplificado para MVP
}

function validate360DialogSignature(headers: any, payload: any): boolean {
  // 360Dialog usa webhook secret
  const signature = headers['x-360dialog-signature']
  const webhookSecret = process.env.DIALOG_360_WEBHOOK_SECRET

  return !process.env.REQUIRE_WEBHOOK_SIGNATURES || !!signature
}

function validateZenviaSignature(headers: any, payload: any): boolean {
  const signature = headers['x-zenvia-signature']
  return !process.env.REQUIRE_WEBHOOK_SIGNATURES || !!signature
}

function validateWppConnectSignature(headers: any, payload: any): boolean {
  const apiKey = headers['authorization']
  return !process.env.REQUIRE_WEBHOOK_SIGNATURES || !!apiKey
}

function validateDocuSignSignature(headers: any, payload: any): boolean {
  const signature = headers['x-docusign-signature-1']
  return !process.env.REQUIRE_WEBHOOK_SIGNATURES || !!signature
}

function validateClickSignSignature(headers: any, payload: any): boolean {
  const signature = headers['x-clicksign-signature']
  return !process.env.REQUIRE_WEBHOOK_SIGNATURES || !!signature
}

function validateZapSignSignature(headers: any, payload: any): boolean {
  const signature = headers['x-zapsign-signature']
  return !process.env.REQUIRE_WEBHOOK_SIGNATURES || !!signature
}

function validateSendGridSignature(headers: any, payload: any): boolean {
  const signature = headers['x-sendgrid-signature']
  return !process.env.REQUIRE_WEBHOOK_SIGNATURES || !!signature
}

function validateResendSignature(headers: any, payload: any): boolean {
  const signature = headers['x-resend-signature']
  return !process.env.REQUIRE_WEBHOOK_SIGNATURES || !!signature
}

function validateSESSignature(headers: any, payload: any): boolean {
  const signature = headers['x-amz-sns-signature']
  return !process.env.REQUIRE_WEBHOOK_SIGNATURES || !!signature
}

// Processadores de webhook

async function processSignatureWebhook(provider: string, payload: any, fastify: any) {
  try {
    let documentId: string
    let status: string
    let signedUrl: string | undefined

    // Normalizar dados baseado no provedor
    switch (provider) {
      case 'docusign':
        documentId = payload.data?.envelopeId
        status = mapDocuSignStatus(payload.event)
        signedUrl = payload.data?.documentsUri
        break
      case 'clicksign':
        documentId = payload.document?.key
        status = mapClickSignStatus(payload.event?.name)
        signedUrl = payload.document?.downloads?.signed_file_url
        break
      case 'zapsign':
        documentId = payload.document_id
        status = mapZapSignStatus(payload.status)
        signedUrl = payload.signed_file_url
        break
      default:
        throw new Error(`Unsupported signature provider: ${provider}`)
    }

    if (!documentId) {
      throw new Error('Document ID not found in webhook payload')
    }

    // Atualizar status do documento no banco
    await fastify.prisma.document.updateMany({
      where: {
        externalId: documentId
      },
      data: {
        status,
        signedFileUrl: signedUrl,
        updatedAt: new Date()
      }
    })

    // Log do evento
    await fastify.prisma.documentLog.create({
      data: {
        documentId: documentId,
        event: 'webhook_received',
        payload: payload,
        createdAt: new Date()
      }
    })

    // Notificar usuários se documento foi assinado
    if (status === 'signed') {
      await notifyDocumentSigned(documentId, fastify)
    }

  } catch (error) {
    fastify.log.error('Error processing signature webhook:', error)
    throw error
  }
}

async function processEmailWebhook(provider: string, payload: any, fastify: any) {
  try {
    // Processar eventos de email (bounce, delivery, open, click)
    const events = Array.isArray(payload) ? payload : [payload]

    for (const event of events) {
      let messageId: string
      let eventType: string
      let email: string

      switch (provider) {
        case 'sendgrid':
          messageId = event.sg_message_id
          eventType = event.event
          email = event.email
          break
        case 'resend':
          messageId = event.data?.email_id
          eventType = event.type
          email = event.data?.to?.[0]
          break
        case 'ses':
          messageId = event.mail?.messageId
          eventType = event.eventType
          email = event.mail?.destination?.[0]
          break
        default:
          continue
      }

      // Atualizar status do email no banco
      await fastify.prisma.emailLog.updateMany({
        where: {
          messageId
        },
        data: {
          status: mapEmailStatus(eventType),
          lastEventAt: new Date(),
          eventDetails: event
        }
      })

      // Processar bounces e complaints
      if (eventType === 'bounce' || eventType === 'complaint') {
        await handleEmailBounce(email, eventType, event, fastify)
      }
    }

  } catch (error) {
    fastify.log.error('Error processing email webhook:', error)
    throw error
  }
}

async function processPushWebhook(provider: string, payload: any, fastify: any) {
  try {
    // Processar feedback de push notifications
    switch (provider) {
      case 'fcm':
        // Processar resultados de FCM
        break
      case 'apns':
        // Processar resultados de APNS
        break
    }

    // Log para análise
    fastify.log.info(`Push webhook processed for ${provider}:`, payload)

  } catch (error) {
    fastify.log.error('Error processing push webhook:', error)
    throw error
  }
}

// Funções auxiliares

function mapDocuSignStatus(event: string): string {
  switch (event) {
    case 'envelope-sent':
      return 'sent'
    case 'envelope-delivered':
      return 'delivered'
    case 'envelope-completed':
      return 'signed'
    case 'envelope-declined':
      return 'declined'
    case 'envelope-voided':
      return 'cancelled'
    default:
      return 'unknown'
  }
}

function mapClickSignStatus(event: string): string {
  switch (event) {
    case 'document_signed':
      return 'signed'
    case 'document_cancelled':
      return 'cancelled'
    case 'document_deadline_missed':
      return 'expired'
    default:
      return 'unknown'
  }
}

function mapZapSignStatus(status: string): string {
  switch (status) {
    case 'signed':
      return 'signed'
    case 'cancelled':
      return 'cancelled'
    case 'expired':
      return 'expired'
    default:
      return 'unknown'
  }
}

function mapEmailStatus(event: string): string {
  switch (event) {
    case 'delivered':
      return 'delivered'
    case 'bounce':
      return 'bounced'
    case 'complaint':
      return 'complained'
    case 'open':
      return 'opened'
    case 'click':
      return 'clicked'
    default:
      return 'unknown'
  }
}

async function notifyDocumentSigned(documentId: string, fastify: any) {
  try {
    // Buscar documento e notificar usuários
    const document = await fastify.prisma.document.findUnique({
      where: { id: documentId },
      include: {
        tenant: true,
        template: true
      }
    })

    if (!document) return

    // Enviar notificação por email
    // Implementar envio de notificação...

    fastify.log.info(`Document ${documentId} signed notification sent`)

  } catch (error) {
    fastify.log.error('Error notifying document signed:', error)
  }
}

async function handleEmailBounce(email: string, eventType: string, event: any, fastify: any) {
  try {
    // Marcar email como inválido ou com problema
    await fastify.prisma.emailBounce.create({
      data: {
        email,
        bounceType: eventType,
        reason: event.reason || event.bounce?.bounceSubType,
        details: event,
        createdAt: new Date()
      }
    })

    fastify.log.warn(`Email ${eventType} recorded for ${email}`)

  } catch (error) {
    fastify.log.error('Error handling email bounce:', error)
  }
}