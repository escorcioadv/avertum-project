import bcrypt from 'bcrypt'
import pg from 'pg'

const { Client } = pg

async function main() {
  const client = new Client({
    host: 'localhost',
    port: 5432,
    user: 'postgres',
    password: 'postgres123',
    database: 'juridico_saas'
  })

  try {
    await client.connect()
    console.log('🔗 Conectado ao banco de dados')

    // Verificar se existe plano
    const planResult = await client.query(
      "SELECT id FROM plans WHERE name = 'free' LIMIT 1"
    )

    let planId: string
    if (planResult.rows.length === 0) {
      console.log('📦 Criando plano free...')
      const insertPlan = await client.query(
        `INSERT INTO plans (id, name, "displayName", description, "monthlyPrice", "quarterlyPrice", "semiannualPrice", "yearlyPrice", currency, "maxUsers", "maxComplaints", "maxDocuments", "maxNpsSurveys", "maxStorageGB", "maxWhatsappSends", "maxActiveCourses", features, "trialDays", popular, enterprise, active, "createdAt", "updatedAt")
         VALUES (gen_random_uuid(), 'free', 'Gratuito', 'Plano gratuito de testes', 0, 0, 0, 0, 'BRL', 5, 50, 50, 10, 5, 100, 2, '["Recursos básicos"]'::jsonb, 30, false, false, true, NOW(), NOW())
         RETURNING id`
      )
      planId = insertPlan.rows[0].id
    } else {
      planId = planResult.rows[0].id
      console.log('✅ Plano free já existe')
    }

    // Verificar se existe tenant
    const tenantResult = await client.query(
      "SELECT id FROM tenants WHERE email = 'contato@sorribem.com.br' LIMIT 1"
    )

    let tenantId: string
    if (tenantResult.rows.length === 0) {
      console.log('🏢 Criando tenant...')
      const insertTenant = await client.query(
        `INSERT INTO tenants (id, name, cnpj, email, phone, address, status, "planId", "subscriptionStatus", "createdAt", "updatedAt")
         VALUES (gen_random_uuid(), 'Clínica Odontológica SorriBem', '12.345.678/0001-90', 'contato@sorribem.com.br', '(11) 98765-4321', '{"street": "Av. Paulista, 1234", "city": "São Paulo", "state": "SP", "zipCode": "01310-100"}'::jsonb, 'ACTIVE', $1, 'ACTIVE', NOW(), NOW())
         RETURNING id`,
        [planId]
      )
      tenantId = insertTenant.rows[0].id
    } else {
      tenantId = tenantResult.rows[0].id
      console.log('✅ Tenant já existe')
    }

    // Verificar se usuário existe
    const userResult = await client.query(
      "SELECT id FROM users WHERE email = 'admin@sorribem.com.br' LIMIT 1"
    )

    if (userResult.rows.length > 0) {
      console.log('👤 Usuário já existe, atualizando senha...')
      const hashedPassword = await bcrypt.hash('Admin@2024!', 12)
      await client.query(
        'UPDATE users SET password = $1, "updatedAt" = NOW() WHERE id = $2',
        [hashedPassword, userResult.rows[0].id]
      )
      console.log('✅ Senha atualizada!')
    } else {
      console.log('👤 Criando usuário admin...')
      const hashedPassword = await bcrypt.hash('Admin@2024!', 12)
      await client.query(
        `INSERT INTO users (id, "tenantId", email, password, name, role, status, phone, "createdAt", "updatedAt")
         VALUES (gen_random_uuid(), $1, 'admin@sorribem.com.br', $2, 'Administrador', 'ADMIN', 'ACTIVE', '(11) 98765-4321', NOW(), NOW())`,
        [tenantId, hashedPassword]
      )
      console.log('✅ Usuário criado!')
    }

    console.log('\n📧 Credenciais:')
    console.log('   Email: admin@sorribem.com.br')
    console.log('   Senha: Admin@2024!')

  } catch (error) {
    console.error('❌ Erro:', error)
    process.exit(1)
  } finally {
    await client.end()
  }
}

main()
