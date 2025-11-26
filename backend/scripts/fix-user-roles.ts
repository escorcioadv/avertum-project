/**
 * Script to fix user roles for the demo users
 */

import { PrismaClient } from '../src/generated/prisma'

const prisma = new PrismaClient()

async function main() {
  console.log('🔧 Corrigindo roles dos usuários...\n')

  // Fix admin@avertum.com.br - should be ADMIN, not SUPER_ADMIN
  const avertumAdmin = await prisma.user.update({
    where: { email: 'admin@avertum.com.br' },
    data: {
      role: 'ADMIN',
      name: 'Admin Avertum', // Also fixing the name
    }
  })

  console.log(`✅ admin@avertum.com.br atualizado:`)
  console.log(`   Role: ${avertumAdmin.role}`)
  console.log(`   Name: ${avertumAdmin.name}`)
  console.log(`   TenantId: ${avertumAdmin.tenantId}\n`)

  // Fix paciente@avertum.com.br - should be PACIENTE, not EQUIPE
  const avertumPatient = await prisma.user.update({
    where: { email: 'paciente@avertum.com.br' },
    data: {
      role: 'PACIENTE',
    }
  })

  console.log(`✅ paciente@avertum.com.br atualizado:`)
  console.log(`   Role: ${avertumPatient.role}`)
  console.log(`   Name: ${avertumPatient.name}`)
  console.log(`   TenantId: ${avertumPatient.tenantId}\n`)

  // Verify all three users
  const allUsers = await prisma.user.findMany({
    where: {
      email: {
        in: ['admin@sorribem.com.br', 'admin@avertum.com.br', 'paciente@avertum.com.br']
      }
    },
    include: {
      tenant: {
        select: {
          id: true,
          name: true,
        }
      }
    },
    orderBy: {
      email: 'asc'
    }
  })

  console.log('='.repeat(70))
  console.log('✅ USUÁRIOS FINAIS:')
  console.log('='.repeat(70))

  for (const user of allUsers) {
    console.log(`\n📧 ${user.email}`)
    console.log(`   👤 Nome: ${user.name}`)
    console.log(`   🎭 Role: ${user.role}`)
    console.log(`   📊 Status: ${user.status}`)
    console.log(`   🏢 Tenant: ${user.tenant?.name || '(nenhum - acesso global)'}`)
  }

  console.log('\n' + '='.repeat(70))
}

main()
  .catch((e) => {
    console.error('\n❌ Erro ao atualizar usuários:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
