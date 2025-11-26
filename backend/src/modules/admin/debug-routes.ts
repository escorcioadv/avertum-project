import type { FastifyInstance } from 'fastify'

export async function debugRoutes(app: FastifyInstance) {
  /**
   * Debug endpoint para verificar status completo de um checkout
   * ADMIN ONLY - Para troubleshooting de problemas de ativação
   */
  app.get(
    '/api/admin/debug/checkout-status/:email',
    {
      schema: {
        tags: ['Admin', 'Debug'],
        summary: 'Verificar status completo de checkout por email',
        description: 'Retorna user, tenant, payments e validações para troubleshooting (ADMIN only)',
        params: {
          type: 'object',
          properties: {
            email: { type: 'string', format: 'email' }
          },
          required: ['email']
        }
      }
    },
    async (request, reply) => {
      const { email } = request.params as { email: string }

      // Verificar autenticação manualmente
      try {
        await request.jwtVerify()
      } catch (err) {
        return reply.status(401).send({
          success: false,
          error: 'Token de autenticação inválido ou ausente'
        })
      }

      const requestUser = request.user

      // Verificar se é SUPER_ADMIN
      if (requestUser.role !== 'SUPER_ADMIN') {
        return reply.status(403).send({
          success: false,
          error: 'Acesso negado. Apenas SUPER_ADMIN pode usar este endpoint.'
        })
      }

      try {
        // Buscar user com tenant
        const user = await app.prisma.user.findUnique({
          where: { email },
          include: { tenant: true }
        })

        if (!user) {
          return reply.status(404).send({
            success: false,
            error: 'Usuário não encontrado'
          })
        }

        // Buscar payments do tenant
        const payments = await app.prisma.payment.findMany({
          where: { tenantId: user.tenantId! },
          orderBy: { createdAt: 'desc' },
          take: 5
        })

        // Validações de login
        const validations = {
          userActive: user.status === 'ACTIVE',
          tenantActive: user.tenant?.status === 'ACTIVE',
          subscriptionActive: user.tenant?.subscriptionStatus === 'ACTIVE',
          canLogin:
            user.status === 'ACTIVE' &&
            user.tenant?.status === 'ACTIVE' &&
            user.tenant?.subscriptionStatus === 'ACTIVE'
        }

        // Mensagem de diagnóstico
        let diagnosis = ''
        if (!validations.userActive) {
          diagnosis = 'BLOQUEADO: Usuário com status INACTIVE - aguardando confirmação de pagamento'
        } else if (!validations.subscriptionActive) {
          diagnosis = 'BLOQUEADO: Assinatura não ativa - tenant precisa completar pagamento'
        } else if (!validations.tenantActive) {
          diagnosis = 'BLOQUEADO: Tenant com status não ativo'
        } else {
          diagnosis = 'OK: Usuário pode fazer login normalmente'
        }

        return {
          success: true,
          diagnosis,
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            status: user.status,
            role: user.role,
            createdAt: user.createdAt
          },
          tenant: user.tenant ? {
            id: user.tenant.id,
            name: user.tenant.name,
            status: user.tenant.status,
            subscriptionStatus: user.tenant.subscriptionStatus,
            createdAt: user.tenant.createdAt
          } : null,
          payments: payments.map(p => ({
            id: p.id,
            status: p.status,
            amount: p.amount.toString(),
            paymentMethod: p.paymentMethod,
            asaasId: p.asaasId,
            createdAt: p.createdAt,
            paymentDate: p.paymentDate
          })),
          validations
        }
      } catch (error: any) {
        app.log.error({ error, email }, '[debug] Error checking checkout status')
        return reply.status(500).send({
          success: false,
          error: 'Erro ao verificar status do checkout',
          message: error.message
        })
      }
    }
  )
}
