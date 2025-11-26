import { PrismaClient } from '@/generated/prisma'
import { CronJob } from 'cron'

let prisma: PrismaClient | null = null

function getPrismaClient(): PrismaClient {
  if (!prisma) {
    prisma = new PrismaClient()
  }
  return prisma
}

export const cleanupExpiredOTPs = new CronJob(
  '0 */30 * * * *', // Cada 30 minutos
  async () => {
    try {
      const prismaClient = getPrismaClient()
      const result = await prismaClient.passwordResetOTP.deleteMany({
        where: {
          OR: [
            { expiresAt: { lt: new Date() } },
            { isUsed: true },
            { attempts: { gte: 3 } }
          ]
        }
      })

      console.log(`[CLEANUP] Removed ${result.count} expired OTP codes`)
    } catch (error) {
      console.error('[CLEANUP] Error cleaning expired OTPs:', error)
    }
  },
  null,
  false, // Não inicia automaticamente
  'America/Sao_Paulo'
)