/**
 * Script to reset passwords for demo users
 */

import { PrismaClient } from '../src/generated/prisma'
import { passwordService } from '../src/shared/services/password-service'

const prisma = new PrismaClient()

async function main() {
  console.log('🔑 Resetando senhas dos usuários...\n')

  // Reset admin@avertum.com.br password
  const adminPassword = 'Admin@2024!'
  const hashedAdminPassword = await passwordService.hashPassword(adminPassword)

  await prisma.user.update({
    where: { email: 'admin@avertum.com.br' },
    data: {
      password: hashedAdminPassword,
    }
  })

  console.log(`✅ Senha de admin@avertum.com.br resetada para: ${adminPassword}`)

  // Reset paciente@avertum.com.br password
  const patientPassword = 'Paciente@2024!'
  const hashedPatientPassword = await passwordService.hashPassword(patientPassword)

  await prisma.user.update({
    where: { email: 'paciente@avertum.com.br' },
    data: {
      password: hashedPatientPassword,
    }
  })

  console.log(`✅ Senha de paciente@avertum.com.br resetada para: ${patientPassword}`)

  // Also update super admin password for consistency
  const superAdminPassword = 'Admin@2024!'
  const hashedSuperAdminPassword = await passwordService.hashPassword(superAdminPassword)

  await prisma.user.update({
    where: { email: 'admin@sorribem.com.br' },
    data: {
      password: hashedSuperAdminPassword,
    }
  })

  console.log(`✅ Senha de admin@sorribem.com.br resetada para: ${superAdminPassword}`)

  console.log('\n' + '='.repeat(70))
  console.log('✅ TODAS AS SENHAS ATUALIZADAS!')
  console.log('='.repeat(70))
  console.log('\n📋 CREDENCIAIS ATUALIZADAS:\n')

  console.log('1️⃣  SUPER ADMIN:')
  console.log('   📧 Email: admin@sorribem.com.br')
  console.log('   🔒 Senha: Admin@2024!')
  console.log('   👤 Role: SUPER_ADMIN\n')

  console.log('2️⃣  ADMIN DA CLÍNICA:')
  console.log('   📧 Email: admin@avertum.com.br')
  console.log('   🔒 Senha: Admin@2024!')
  console.log('   👤 Role: ADMIN\n')

  console.log('3️⃣  PACIENTE:')
  console.log('   📧 Email: paciente@avertum.com.br')
  console.log('   🔒 Senha: Paciente@2024!')
  console.log('   👤 Role: PACIENTE\n')

  console.log('='.repeat(70))
}

main()
  .catch((e) => {
    console.error('\n❌ Erro ao resetar senhas:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
