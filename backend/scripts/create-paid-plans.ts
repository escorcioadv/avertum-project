import { PrismaClient } from '../src/generated/prisma'

const prisma = new PrismaClient()

async function createPaidPlans() {
  try {
    console.log('📦 Criando planos pagos...')

    // Verificar se já existem
    const existingBasic = await prisma.plan.findFirst({
      where: { name: 'basico' }
    })

    const existingPro = await prisma.plan.findFirst({
      where: { name: 'profissional' }
    })

    const existingEnterprise = await prisma.plan.findFirst({
      where: { name: 'empresarial' }
    })

    if (existingBasic && existingPro && existingEnterprise) {
      console.log('✅ Todos os planos pagos já existem!')
      console.log(`   • Básico: ${existingBasic.displayName}`)
      console.log(`   • Profissional: ${existingPro.displayName}`)
      console.log(`   • Empresarial: ${existingEnterprise.displayName}`)
      return
    }

    // Criar plano Básico
    if (!existingBasic) {
      const basicPlan = await prisma.plan.create({
        data: {
          name: 'basico',
          displayName: 'Básico',
          description: 'Ideal para consultórios pequenos e individuais',
          monthlyPrice: 97,
          quarterlyPrice: 276.30, // 5% desconto
          semiannualPrice: 523.80, // 10% desconto
          yearlyPrice: 931.20, // 20% desconto (97 * 12 * 0.8)
          currency: 'BRL',
          maxUsers: 3,
          maxComplaints: 50,
          maxDocuments: 100,
          maxNpsSurveys: 20,
          maxStorageGB: 5,
          maxWhatsappSends: 100,
          maxActiveCourses: 2,
          features: [
            'Até 3 usuários',
            'Até 50 reclamações',
            '100 documentos',
            'Suporte por email',
            '5GB de armazenamento',
            '20 pesquisas NPS',
            '2 cursos ativos'
          ],
          trialDays: 14,
          popular: false,
          enterprise: false,
          active: true
        }
      })
      console.log(`✅ Plano Básico criado: R$ ${basicPlan.monthlyPrice.toString()}/mês`)
    }

    // Criar plano Profissional
    if (!existingPro) {
      const proPlan = await prisma.plan.create({
        data: {
          name: 'profissional',
          displayName: 'Profissional',
          description: 'Perfeito para clínicas em crescimento',
          monthlyPrice: 197,
          quarterlyPrice: 561.15, // 5% desconto
          semiannualPrice: 1064.40, // 10% desconto
          yearlyPrice: 1891.20, // 20% desconto (197 * 12 * 0.8)
          currency: 'BRL',
          maxUsers: 10,
          maxComplaints: 200,
          maxDocuments: 500,
          maxNpsSurveys: 100,
          maxStorageGB: 50,
          maxWhatsappSends: 500,
          maxActiveCourses: 10,
          features: [
            'Até 10 usuários',
            'Reclamações ilimitadas',
            'Todos os documentos',
            'NPS e relatórios avançados',
            'Suporte prioritário',
            '50GB de armazenamento',
            'Integrações avançadas',
            '10 cursos ativos'
          ],
          trialDays: 14,
          popular: true,
          enterprise: false,
          active: true
        }
      })
      console.log(`✅ Plano Profissional criado: R$ ${proPlan.monthlyPrice.toString()}/mês`)
    }

    // Criar plano Empresarial
    if (!existingEnterprise) {
      const enterprisePlan = await prisma.plan.create({
        data: {
          name: 'empresarial',
          displayName: 'Empresarial',
          description: 'Para redes de clínicas e grandes grupos',
          monthlyPrice: 397,
          quarterlyPrice: 1131.15, // 5% desconto
          semiannualPrice: 2145.60, // 10% desconto
          yearlyPrice: 3811.20, // 20% desconto (397 * 12 * 0.8)
          currency: 'BRL',
          maxUsers: 50,
          maxComplaints: 1000,
          maxDocuments: 2000,
          maxNpsSurveys: 500,
          maxStorageGB: 200,
          maxWhatsappSends: 2000,
          maxActiveCourses: 50,
          features: [
            'Até 50 usuários',
            'Reclamações ilimitadas',
            'Todos os recursos premium',
            'API e webhooks',
            'Suporte dedicado',
            '200GB de armazenamento',
            'Customizações',
            'Treinamento incluído',
            '50 cursos ativos'
          ],
          trialDays: 30,
          popular: false,
          enterprise: true,
          active: true
        }
      })
      console.log(`✅ Plano Empresarial criado: R$ ${enterprisePlan.monthlyPrice.toString()}/mês`)
    }

    console.log('\n✅ Todos os planos criados com sucesso!')

    // Listar todos os planos ativos
    console.log('\n📋 Planos disponíveis:')
    const allPlans = await prisma.plan.findMany({
      where: { active: true },
      orderBy: { monthlyPrice: 'asc' }
    })

    allPlans.forEach(plan => {
      const badge = plan.popular ? '⭐' : plan.enterprise ? '🏢' : ''
      console.log(`   ${badge} ${plan.displayName}: R$ ${plan.monthlyPrice.toString()}/mês`)
    })

  } catch (error) {
    console.error('❌ Error creating paid plans:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

createPaidPlans()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
