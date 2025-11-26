import bcrypt from 'bcrypt'
import { PrismaClient } from '../src/generated/prisma'

const prisma = new PrismaClient()

async function main() {
  console.log('🔧 Criando usuário admin...')

  // Criar plano free primeiro
  let freePlan = await prisma.plan.findFirst({
    where: { name: 'free' }
  })

  if (!freePlan) {
    console.log('📦 Criando plano free...')
    freePlan = await prisma.plan.create({
      data: {
        name: 'free',
        displayName: 'Gratuito',
        description: 'Plano gratuito de testes',
        monthlyPrice: 0,
        quarterlyPrice: 0,
        semiannualPrice: 0,
        yearlyPrice: 0,
        currency: 'BRL',
        maxUsers: 5,
        maxComplaints: 50,
        maxDocuments: 50,
        maxNpsSurveys: 10,
        maxStorageGB: 5,
        maxWhatsappSends: 100,
        maxActiveCourses: 2,
        features: ['Recursos básicos'],
        trialDays: 30,
        popular: false,
        enterprise: false,
        active: true
      }
    })
  }

  // Criar tenant
  let tenant = await prisma.tenant.findFirst({
    where: { email: 'contato@sorribem.com.br' }
  })

  if (!tenant) {
    console.log('🏢 Criando tenant...')
    tenant = await prisma.tenant.create({
      data: {
        name: 'Clínica Odontológica SorriBem',
        cnpj: '12.345.678/0001-90',
        email: 'contato@sorribem.com.br',
        phone: '(11) 98765-4321',
        address: {
          street: 'Av. Paulista, 1234',
          city: 'São Paulo',
          state: 'SP',
          zipCode: '01310-100'
        },
        status: 'ACTIVE',
        planId: freePlan.id,
        subscriptionStatus: 'ACTIVE'
      }
    })
  }

  // Verificar se usuário já existe
  const existingUser = await prisma.user.findUnique({
    where: { email: 'admin@sorribem.com.br' }
  })

  if (existingUser) {
    console.log('✅ Usuário admin já existe')
    // Atualizar senha
    const hashedPassword = await bcrypt.hash('Admin@2024!', 12)
    await prisma.user.update({
      where: { id: existingUser.id },
      data: { password: hashedPassword }
    })
    console.log('🔑 Senha atualizada para: Admin@2024!')
  } else {
    // Criar usuário admin com bcrypt
    const hashedPassword = await bcrypt.hash('Admin@2024!', 12)

    const admin = await prisma.user.create({
      data: {
        tenantId: tenant.id,
        email: 'admin@sorribem.com.br',
        password: hashedPassword,
        name: 'Administrador',
        role: 'ADMIN',
        status: 'ACTIVE',
        phone: '(11) 98765-4321'
      }
    })

    console.log('✅ Usuário criado com sucesso!')
    console.log('📧 Email: admin@sorribem.com.br')
    console.log('🔑 Senha: Admin@2024!')
  }

  await prisma.$disconnect()
}

main()
  .catch((error) => {
    console.error('❌ Erro:', error)
    process.exit(1)
  })
