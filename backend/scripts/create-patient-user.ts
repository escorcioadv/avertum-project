import bcrypt from 'bcrypt'
import { PrismaClient } from '../src/generated/prisma'

const prisma = new PrismaClient()

async function main() {
  console.log('🚀 Criando usuário PACIENTE para tenant Avertum...\n')

  // Verificar se tenant Avertum existe
  const tenantId = 'cmhj6djvn0000kt304bjwpw0e'
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId }
  })

  if (!tenant) {
    console.error('❌ Erro: Tenant Avertum não encontrado!')
    console.error(`   ID buscado: ${tenantId}`)
    console.error('')
    console.error('💡 Execute primeiro: npx tsx scripts/create-avertum-admin.ts')
    process.exit(1)
  }

  console.log('✅ Tenant Avertum encontrado')
  console.log(`   ID: ${tenant.id}`)
  console.log(`   Nome: ${tenant.name}`)
  console.log(`   Email: ${tenant.email}`)
  console.log('')

  // Verificar se usuário paciente já existe
  const email = 'paciente@avertum.com.br'
  const existingUser = await prisma.user.findUnique({
    where: { email }
  })

  if (existingUser) {
    console.log('ℹ️  Usuário paciente já existe')
    console.log(`   ID: ${existingUser.id}`)
    console.log(`   Nome: ${existingUser.name}`)
    console.log(`   Role: ${existingUser.role}`)
    console.log('🔄 Atualizando senha...')
    console.log('')

    // Atualizar senha com bcrypt (12 salt rounds)
    const hashedPassword = await bcrypt.hash('senha123', 12)
    const updatedUser = await prisma.user.update({
      where: { id: existingUser.id },
      data: {
        password: hashedPassword,
        role: 'PACIENTE',
        status: 'ACTIVE'
      }
    })

    console.log('✅ Senha atualizada com sucesso!')
    console.log('')
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
    console.log('📋 CREDENCIAIS DE ACESSO (ATUALIZADO)')
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
    console.log('👤 ID:       ' + updatedUser.id)
    console.log('📧 Email:    ' + updatedUser.email)
    console.log('🔑 Senha:    senha123')
    console.log('👥 Role:     ' + updatedUser.role)
    console.log('📍 Status:   ' + updatedUser.status)
    console.log('🏢 Tenant:   ' + tenant.name + ' (' + tenant.id + ')')
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  } else {
    console.log('👤 Criando usuário paciente...')

    // Criar hash da senha com bcrypt (12 salt rounds)
    const hashedPassword = await bcrypt.hash('senha123', 12)

    const patient = await prisma.user.create({
      data: {
        tenantId: tenant.id,
        email: email,
        password: hashedPassword,
        name: 'Paciente Teste Avertum',
        role: 'PACIENTE',
        status: 'ACTIVE',
        emailVerified: true
      }
    })

    console.log('✅ Usuário paciente criado com sucesso!')
    console.log('')
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
    console.log('📋 CREDENCIAIS DE ACESSO')
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
    console.log('👤 ID:       ' + patient.id)
    console.log('📧 Email:    ' + patient.email)
    console.log('🔑 Senha:    senha123')
    console.log('👥 Nome:     ' + patient.name)
    console.log('👥 Role:     ' + patient.role)
    console.log('📍 Status:   ' + patient.status)
    console.log('🏢 Tenant:   ' + tenant.name + ' (' + tenant.id + ')')
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  }

  console.log('')
  console.log('✅ Operação concluída com sucesso!')
  console.log('')

  await prisma.$disconnect()
}

main()
  .catch((error) => {
    console.error('')
    console.error('❌ ERRO ao criar usuário paciente')
    console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
    console.error('Mensagem:', error.message)
    console.error('')
    console.error('Stack trace:')
    console.error(error.stack)
    console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
    console.error('')
    process.exit(1)
  })
