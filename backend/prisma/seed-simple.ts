import { hash } from 'node:crypto'
import { PrismaClient } from '../src/generated/prisma'

const prisma = new PrismaClient()

async function hashPassword(password: string): Promise<string> {
  // Simulação de hash - em produção usar bcrypt
  return hash('sha256', 'utf8').update(password).digest('hex')
}

async function main() {
  console.log('🌱 Iniciando seeds simplificados...')

  // Verificar se já existe o usuário paciente
  const existingPatient = await prisma.user.findUnique({
    where: { email: 'paciente@teste.com' }
  })

  if (existingPatient) {
    console.log('✅ Usuário PACIENTE já existe!')
    console.log(`🔑 Credenciais: paciente@teste.com / paciente123`)
    return
  }

  // Buscar uma clínica existente para associar o paciente
  const clinica = await prisma.tenant.findFirst({
    where: { status: 'ACTIVE' }
  })

  if (!clinica) {
    console.log('❌ Nenhuma clínica ativa encontrada. Execute o seed completo primeiro.')
    return
  }

  // Criar usuário PACIENTE para testes do portal
  const paciente = await prisma.user.create({
    data: {
      tenantId: clinica.id,
      email: 'paciente@teste.com',
      password: await hashPassword('paciente123'),
      name: 'Carlos Silva (Paciente)',
      role: 'PACIENTE',
      phone: '(11) 99888-7766',
      status: 'ACTIVE',
    },
  })

  console.log('✅ Usuário PACIENTE criado com sucesso!')
  console.log(`📋 ID: ${paciente.id}`)
  console.log(`📧 Email: ${paciente.email}`)
  console.log(`🏥 Clínica: ${clinica.name}`)
  console.log(`🔑 Credenciais: paciente@teste.com / paciente123`)
}

main()
  .catch((e) => {
    console.error('❌ Erro ao executar seeds:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
