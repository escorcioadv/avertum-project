import { PrismaClient } from '../src/generated/prisma'

const prisma = new PrismaClient()

async function main() {
  console.log('🔍 Verificando tenant e usuário Avertum...\n')

  // Buscar tenant
  const tenant = await prisma.tenant.findFirst({
    where: { email: 'admin@avertum.com.br' }
  })

  if (!tenant) {
    console.log('❌ Tenant não encontrado')
    return
  }

  console.log('✅ TENANT ENCONTRADO')
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  console.log(`ID:          ${tenant.id}`)
  console.log(`Nome:        ${tenant.name}`)
  console.log(`Email:       ${tenant.email}`)
  console.log(`Status:      ${tenant.status}`)
  console.log(`Plano:       ${tenant.plan}`)
  console.log(`Limites:     ${JSON.stringify(tenant.planLimits, null, 2)}`)
  console.log(`Criado em:   ${tenant.createdAt}`)
  console.log('')

  // Buscar usuário
  const user = await prisma.user.findFirst({
    where: {
      email: 'admin@avertum.com.br',
      tenantId: tenant.id
    }
  })

  if (!user) {
    console.log('❌ Usuário não encontrado')
    return
  }

  console.log('✅ USUÁRIO ENCONTRADO')
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  console.log(`ID:          ${user.id}`)
  console.log(`Nome:        ${user.name}`)
  console.log(`Email:       ${user.email}`)
  console.log(`Role:        ${user.role}`)
  console.log(`Status:      ${user.status}`)
  console.log(`TenantID:    ${user.tenantId}`)
  console.log(`Verified:    ${user.emailVerified}`)
  console.log(`Criado em:   ${user.createdAt}`)
  console.log(`Último login: ${user.lastLoginAt || 'Nunca'}`)
  console.log('')

  await prisma.$disconnect()
}

main()
  .catch((error) => {
    console.error('❌ Erro:', error)
    process.exit(1)
  })
