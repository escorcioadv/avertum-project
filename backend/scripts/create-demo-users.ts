/**
 * Script to create demo users for Avertum platform
 *
 * Creates:
 * 1. Super Admin (admin@sorribem.com.br) - Global access, no tenant
 * 2. Clinic Admin (admin@avertum.com.br) - Admin of Avertum Clínica
 * 3. Patient (paciente@avertum.com.br) - Patient of Avertum Clínica
 */

import { PrismaClient } from '../src/generated/prisma'
import { passwordService } from '../src/shared/services/password-service'

const prisma = new PrismaClient()

async function main() {
  console.log('🚀 Iniciando criação de usuários demo...\n')

  // =====================================
  // 1. CREATE SUPER ADMIN (no tenant)
  // =====================================
  console.log('👤 Criando Super Admin...')

  const superAdminEmail = 'admin@sorribem.com.br'
  const superAdminPassword = 'Admin@2024!'

  // Check if super admin already exists
  const existingSuperAdmin = await prisma.user.findUnique({
    where: { email: superAdminEmail }
  })

  if (existingSuperAdmin) {
    console.log(`   ⚠️  Super Admin já existe (${superAdminEmail})`)
  } else {
    const hashedSuperAdminPassword = await passwordService.hashPassword(superAdminPassword)

    const superAdmin = await prisma.user.create({
      data: {
        email: superAdminEmail,
        password: hashedSuperAdminPassword,
        name: 'Super Admin Sorribem',
        role: 'SUPER_ADMIN',
        status: 'ACTIVE',
        tenantId: null, // No tenant - global access
      }
    })

    console.log(`   ✅ Super Admin criado: ${superAdmin.email} (ID: ${superAdmin.id})`)
  }

  // =====================================
  // 2. CREATE OR GET TENANT: Avertum Clínica
  // =====================================
  console.log('\n🏥 Criando/buscando tenant Avertum Clínica...')

  let avertumTenant = await prisma.tenant.findFirst({
    where: {
      OR: [
        { name: 'Avertum Clínica' },
        { name: 'Clínica Avertum' },
        { email: 'contato@avertum.com.br' }
      ]
    }
  })

  if (!avertumTenant) {
    avertumTenant = await prisma.tenant.create({
      data: {
        name: 'Avertum Clínica',
        email: 'contato@avertum.com.br',
        phone: '(11) 98765-4321',
        status: 'ACTIVE',
        plan: 'profissional',
        planLimits: {
          users: 10,
          complaints: 200,
          documents: 500,
          npsResponses: 1000,
        },
      }
    })
    console.log(`   ✅ Tenant criado: ${avertumTenant.name} (ID: ${avertumTenant.id})`)
  } else {
    console.log(`   ℹ️  Tenant já existe: ${avertumTenant.name} (ID: ${avertumTenant.id})`)
  }

  // =====================================
  // 3. CREATE CLINIC ADMIN
  // =====================================
  console.log('\n👤 Criando Admin da Clínica...')

  const adminEmail = 'admin@avertum.com.br'
  const adminPassword = 'Admin@2024!'

  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail }
  })

  if (existingAdmin) {
    console.log(`   ⚠️  Admin já existe (${adminEmail})`)
  } else {
    const hashedAdminPassword = await passwordService.hashPassword(adminPassword)

    const admin = await prisma.user.create({
      data: {
        email: adminEmail,
        password: hashedAdminPassword,
        name: 'Admin Avertum',
        role: 'ADMIN',
        status: 'ACTIVE',
        tenantId: avertumTenant.id,
      }
    })

    console.log(`   ✅ Admin criado: ${admin.email} (ID: ${admin.id})`)
  }

  // =====================================
  // 4. CREATE PATIENT
  // =====================================
  console.log('\n👤 Criando Paciente...')

  const patientEmail = 'paciente@avertum.com.br'
  const patientPassword = 'Paciente@2024!'

  const existingPatient = await prisma.user.findUnique({
    where: { email: patientEmail }
  })

  if (existingPatient) {
    console.log(`   ⚠️  Paciente já existe (${patientEmail})`)
  } else {
    const hashedPatientPassword = await passwordService.hashPassword(patientPassword)

    const patient = await prisma.user.create({
      data: {
        email: patientEmail,
        password: hashedPatientPassword,
        name: 'Paciente Teste',
        role: 'PACIENTE', // Using PACIENTE role (it exists in the schema!)
        status: 'ACTIVE',
        tenantId: avertumTenant.id,
      }
    })

    console.log(`   ✅ Paciente criado: ${patient.email} (ID: ${patient.id})`)
  }

  // =====================================
  // SUMMARY
  // =====================================
  console.log('\n' + '='.repeat(60))
  console.log('✅ USUÁRIOS CRIADOS COM SUCESSO!')
  console.log('='.repeat(60))
  console.log('\n📋 CREDENCIAIS:\n')

  console.log('1️⃣  SUPER ADMIN (Acesso Global):')
  console.log(`   📧 Email: ${superAdminEmail}`)
  console.log(`   🔒 Senha: ${superAdminPassword}`)
  console.log(`   🏢 Tenant: (nenhum - acesso global)`)
  console.log(`   👤 Role: SUPER_ADMIN\n`)

  console.log('2️⃣  ADMIN DA CLÍNICA (${avertumTenant.name}):')
  console.log(`   📧 Email: ${adminEmail}`)
  console.log(`   🔒 Senha: ${adminPassword}`)
  console.log(`   🏢 Tenant: ${avertumTenant.name}`)
  console.log(`   👤 Role: ADMIN\n`)

  console.log('3️⃣  PACIENTE (${avertumTenant.name}):')
  console.log(`   📧 Email: ${patientEmail}`)
  console.log(`   🔒 Senha: ${patientPassword}`)
  console.log(`   🏢 Tenant: ${avertumTenant.name}`)
  console.log(`   👤 Role: PACIENTE\n`)

  console.log('='.repeat(60))
}

main()
  .catch((e) => {
    console.error('\n❌ Erro ao criar usuários:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
