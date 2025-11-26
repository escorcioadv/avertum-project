import bcrypt from 'bcrypt'
import { PrismaClient } from '../src/generated/prisma'

const prisma = new PrismaClient()

async function main() {
  console.log('🚀 Criando tenant e usuário admin Avertum...\n')

  // Verificar se tenant já existe
  let tenant = await prisma.tenant.findFirst({
    where: { email: 'admin@avertum.com.br' }
  })

  if (!tenant) {
    console.log('🏢 Criando tenant Avertum...')
    tenant = await prisma.tenant.create({
      data: {
        name: 'Avertum',
        email: 'admin@avertum.com.br',
        status: 'ACTIVE',
        plan: 'premium',
        planLimits: {
          users: 50,
          complaints: 1000,
          documents: 500,
          npsSurveys: 100,
          storageMB: 5000,
          apiCallsMonth: 10000
        },
        subscriptionStatus: 'ACTIVE'
      }
    })
    console.log('✅ Tenant criado com sucesso!')
    console.log(`   ID: ${tenant.id}`)
    console.log(`   Nome: ${tenant.name}`)
    console.log(`   Email: ${tenant.email}`)
    console.log(`   Plano: ${tenant.plan}`)
  } else {
    console.log('ℹ️  Tenant Avertum já existe')
    console.log(`   ID: ${tenant.id}`)
    console.log(`   Nome: ${tenant.name}`)
    console.log(`   Email: ${tenant.email}`)
    console.log(`   Plano: ${tenant.plan}`)
  }

  console.log('')

  // Verificar se usuário admin já existe
  const existingUser = await prisma.user.findUnique({
    where: { email: 'admin@avertum.com.br' }
  })

  if (existingUser) {
    console.log('ℹ️  Usuário admin já existe')
    console.log('🔄 Atualizando senha...')

    // Atualizar senha com bcrypt (12 salt rounds)
    const hashedPassword = await bcrypt.hash('senha123', 12)
    await prisma.user.update({
      where: { id: existingUser.id },
      data: {
        password: hashedPassword,
        role: 'ADMIN',
        status: 'ACTIVE'
      }
    })

    console.log('✅ Senha atualizada com sucesso!')
  } else {
    console.log('👤 Criando usuário admin...')

    // Criar hash da senha com bcrypt (12 salt rounds)
    const hashedPassword = await bcrypt.hash('senha123', 12)

    const admin = await prisma.user.create({
      data: {
        tenantId: tenant.id,
        email: 'admin@avertum.com.br',
        password: hashedPassword,
        name: 'Admin Avertum',
        role: 'ADMIN',
        status: 'ACTIVE',
        emailVerified: true
      }
    })

    console.log('✅ Usuário criado com sucesso!')
    console.log(`   ID: ${admin.id}`)
    console.log(`   Nome: ${admin.name}`)
    console.log(`   Role: ${admin.role}`)
  }

  console.log('')
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  console.log('📋 CREDENCIAIS DE ACESSO')
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  console.log('📧 Email:    admin@avertum.com.br')
  console.log('🔑 Senha:    senha123')
  console.log('🏢 Tenant:   Avertum')
  console.log('📦 Plano:    premium')
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  console.log('')
  console.log('⚠️  IMPORTANTE: Altere a senha após o primeiro login!')
  console.log('')

  await prisma.$disconnect()
}

main()
  .catch((error) => {
    console.error('❌ Erro ao criar tenant/usuário:', error)
    console.error('')
    console.error('Stack trace:', error.stack)
    process.exit(1)
  })
