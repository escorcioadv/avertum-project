import { PrismaClient } from '../src/generated/prisma'

const prisma = new PrismaClient()

async function createFreePlan() {
  try {
    console.log('🔍 Checking if FREE plan already exists...')

    const existingFreePlan = await prisma.plan.findFirst({
      where: { name: 'free' }
    })

    if (existingFreePlan) {
      console.log('✅ FREE plan already exists:')
      console.log(`   ID: ${existingFreePlan.id}`)
      console.log(`   Name: ${existingFreePlan.displayName}`)
      console.log(`   Price: R$ ${existingFreePlan.monthlyPrice.toString()}`)
      console.log(`   Active: ${existingFreePlan.active}`)
      return
    }

    console.log('📦 Creating FREE plan...')

    const freePlan = await prisma.plan.create({
      data: {
        name: 'free',
        displayName: 'Gratuito',
        description: 'Experimente gratuitamente todas as funcionalidades básicas',
        monthlyPrice: 0,
        quarterlyPrice: 0,
        semiannualPrice: 0,
        yearlyPrice: 0,
        currency: 'BRL',
        maxUsers: 2,
        maxComplaints: 20,
        maxDocuments: 10,
        maxNpsSurveys: 5,
        maxStorageGB: 1,
        maxWhatsappSends: 50,
        maxActiveCourses: 1,
        features: [
          'Até 2 usuários',
          'Até 20 reclamações',
          '10 documentos',
          'Suporte por email',
          '1GB de armazenamento',
          '5 pesquisas NPS',
          '1 curso ativo'
        ],
        trialDays: 30,
        popular: false,
        enterprise: false,
        active: true
      }
    })

    console.log('✅ FREE plan created successfully!')
    console.log(`   ID: ${freePlan.id}`)
    console.log(`   Name: ${freePlan.displayName}`)
    console.log(`   Price: R$ ${freePlan.monthlyPrice.toString()}`)
    console.log(`   Max Users: ${freePlan.maxUsers}`)
    console.log(`   Max Complaints: ${freePlan.maxComplaints}`)
    console.log(`   Active: ${freePlan.active}`)

    // List all active plans
    console.log('\n📋 All active plans:')
    const allPlans = await prisma.plan.findMany({
      where: { active: true },
      orderBy: { monthlyPrice: 'asc' }
    })

    allPlans.forEach(plan => {
      console.log(`   • ${plan.displayName}: R$ ${plan.monthlyPrice.toString()}/mês`)
    })
  } catch (error) {
    console.error('❌ Error creating FREE plan:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

createFreePlan()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
