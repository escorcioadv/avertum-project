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

    // Buscar o tenant existente
    const tenantResult = await client.query(
      "SELECT id FROM tenants WHERE email = 'contato@sorribem.com.br' LIMIT 1"
    )

    if (tenantResult.rows.length === 0) {
      console.error('❌ Tenant não encontrado. Execute create-admin-sql.ts primeiro.')
      process.exit(1)
    }

    const tenantId = tenantResult.rows[0].id
    console.log(`✅ Tenant encontrado: ${tenantId}`)

    // Criar Admin da Avertum
    const adminEmail = 'admin@avertum.com.br'
    const adminResult = await client.query(
      'SELECT id FROM users WHERE email = $1',
      [adminEmail]
    )

    if (adminResult.rows.length > 0) {
      console.log(`👤 Admin ${adminEmail} já existe, atualizando senha...`)
      const hashedPassword = await bcrypt.hash('Admin@2024!', 12)
      await client.query(
        'UPDATE users SET password = $1, "updatedAt" = NOW() WHERE id = $2',
        [hashedPassword, adminResult.rows[0].id]
      )
      console.log('✅ Senha do admin atualizada!')
    } else {
      console.log(`👤 Criando admin ${adminEmail}...`)
      const hashedPassword = await bcrypt.hash('Admin@2024!', 12)
      await client.query(
        `INSERT INTO users (id, "tenantId", email, password, name, role, status, phone, "createdAt", "updatedAt")
         VALUES (gen_random_uuid(), $1, $2, $3, 'Administrador Avertum', 'ADMIN', 'ACTIVE', '(11) 98765-0001', NOW(), NOW())`,
        [tenantId, adminEmail, hashedPassword]
      )
      console.log('✅ Admin criado!')
    }

    // Criar Paciente
    const pacienteEmail = 'paciente@avertum.com.br'
    const pacienteResult = await client.query(
      'SELECT id FROM users WHERE email = $1',
      [pacienteEmail]
    )

    if (pacienteResult.rows.length > 0) {
      console.log(`👤 Paciente ${pacienteEmail} já existe, atualizando senha...`)
      const hashedPassword = await bcrypt.hash('Paciente@2024!', 12)
      await client.query(
        'UPDATE users SET password = $1, "updatedAt" = NOW() WHERE id = $2',
        [hashedPassword, pacienteResult.rows[0].id]
      )
      console.log('✅ Senha do paciente atualizada!')
    } else {
      console.log(`👤 Criando paciente ${pacienteEmail}...`)
      const hashedPassword = await bcrypt.hash('Paciente@2024!', 12)
      await client.query(
        `INSERT INTO users (id, "tenantId", email, password, name, role, status, phone, "createdAt", "updatedAt")
         VALUES (gen_random_uuid(), $1, $2, $3, 'Paciente Teste', 'PACIENTE', 'ACTIVE', '(11) 98765-0002', NOW(), NOW())`,
        [tenantId, pacienteEmail, hashedPassword]
      )
      console.log('✅ Paciente criado!')
    }

    console.log('\n✅ Usuários criados/atualizados com sucesso!')
    console.log('\n📧 Credenciais:')
    console.log('\n1️⃣  Admin da Clínica (SorriBem):')
    console.log('   Email: admin@sorribem.com.br')
    console.log('   Senha: Admin@2024!')
    console.log('   Role: ADMIN')
    console.log('\n2️⃣  Admin Avertum:')
    console.log('   Email: admin@avertum.com.br')
    console.log('   Senha: Admin@2024!')
    console.log('   Role: ADMIN')
    console.log('\n3️⃣  Paciente:')
    console.log('   Email: paciente@avertum.com.br')
    console.log('   Senha: Paciente@2024!')
    console.log('   Role: PACIENTE')

  } catch (error) {
    console.error('❌ Erro:', error)
    process.exit(1)
  } finally {
    await client.end()
  }
}

main()
