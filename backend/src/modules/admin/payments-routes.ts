// Admin payment routes for SUPER_ADMIN
import { FastifyInstance } from 'fastify'
import { authenticateUser } from '@/plugins/auth-plugin'

export async function adminPaymentsRoutes(app: FastifyInstance) {
  // Get all payments with optional status filter
  app.get(
    '/api/admin/payments',
    {
      preHandler: authenticateUser
    },
    async (request, reply) => {
      try {
        // Verify user is SUPER_ADMIN
        if (request.user.role !== 'SUPER_ADMIN') {
          return reply.code(403).send({
            error: 'Acesso negado. Apenas SUPER_ADMIN pode acessar este recurso.'
          })
        }

        const { status } = request.query as { status?: string }

        // Build where clause
        const where: any = {}
        if (status && status.toUpperCase() !== 'ALL') {
          where.status = status.toUpperCase()
        }

        // Fetch payments with tenant information
        const payments = await app.prisma.payment.findMany({
          where,
          include: {
            tenant: {
              select: {
                id: true,
                name: true,
                email: true
              }
            }
          },
          orderBy: {
            createdAt: 'desc'
          }
        })

        // Format response
        return payments.map(payment => ({
          id: payment.id,
          tenantId: payment.tenantId,
          tenantName: payment.tenant.name,
          tenantEmail: payment.tenant.email,
          amount: payment.amount.toNumber(),
          status: payment.status,
          paymentMethod: payment.paymentMethod,
          dueDate: payment.dueDate,
          paidAt: payment.paymentDate,
          createdAt: payment.createdAt,
          asaasId: payment.asaasId
        }))
      } catch (error: any) {
        app.log.error('Error fetching admin payments:', error)
        return reply.code(500).send({
          error: 'Erro ao buscar pagamentos',
          message: error.message
        })
      }
    }
  )

  // Get payment statistics
  app.get(
    '/api/admin/payments/stats',
    {
      preHandler: authenticateUser
    },
    async (request, reply) => {
      try {
        // Verify user is SUPER_ADMIN
        if (request.user.role !== 'SUPER_ADMIN') {
          return reply.code(403).send({
            error: 'Acesso negado'
          })
        }

        // Get counts by status
        const totalPayments = await app.prisma.payment.count()
        const pendingPayments = await app.prisma.payment.count({
          where: { status: 'PENDING' }
        })
        const receivedPayments = await app.prisma.payment.count({
          where: { status: 'RECEIVED' }
        })
        const overduePayments = await app.prisma.payment.count({
          where: { status: 'OVERDUE' }
        })

        // Get total revenue (received payments)
        const revenueResult = await app.prisma.payment.aggregate({
          where: {
            status: {
              in: ['RECEIVED', 'CONFIRMED']
            }
          },
          _sum: {
            amount: true
          }
        })

        return {
          total: totalPayments,
          pending: pendingPayments,
          received: receivedPayments,
          overdue: overduePayments,
          totalRevenue: revenueResult._sum.amount?.toNumber() || 0
        }
      } catch (error: any) {
        app.log.error('Error fetching payment stats:', error)
        return reply.code(500).send({
          error: 'Erro ao buscar estatísticas',
          message: error.message
        })
      }
    }
  )
}
