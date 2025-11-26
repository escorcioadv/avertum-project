/*
  Cria uma clínica (tenant), um usuário admin e um usuário paciente com senhas bcrypt.
  Variáveis de ambiente (com defaults):
    TENANT_NAME       (default: 'Clínica Avertum')
    CLINIC_EMAIL      (default: 'contato@avertum.com.br')
    ADMIN_EMAIL       (default: 'admin@avertum.com.br')
    ADMIN_PASSWORD    (default: 'Admin@2024!')
    PATIENT_EMAIL     (default: 'paciente@avertum.com.br')
    PATIENT_PASSWORD  (default: 'Paciente@2024!')

  Requer:
    - DATABASE_URL apontando para o Postgres
    - Prisma Client gerado em backend/dist/generated/prisma
*/

const bcrypt = require('bcrypt');
const { PrismaClient } = require('/var/www/avertum/backend/dist/generated/prisma');

(async () => {
  const prisma = new PrismaClient();

  const TENANT_NAME = process.env.TENANT_NAME || 'Clínica Avertum';
  const CLINIC_EMAIL = process.env.CLINIC_EMAIL || 'contato@avertum.com.br';
  const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@avertum.com.br';
  const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin@2024!';
  const PATIENT_EMAIL = process.env.PATIENT_EMAIL || 'paciente@avertum.com.br';
  const PATIENT_PASSWORD = process.env.PATIENT_PASSWORD || 'Paciente@2024!';

  try {
    // Garantir tenant
    let tenant = await prisma.tenant.findFirst({ where: { name: TENANT_NAME } });
    if (!tenant) {
      tenant = await prisma.tenant.create({
        data: {
          name: TENANT_NAME,
          email: CLINIC_EMAIL,
          status: 'ACTIVE',
          plan: 'basic',
          planLimits: { users: 10, complaints: 1000, documents: 500, npsResponses: 1000 }
        }
      });
      console.log('Tenant criado:', tenant.name);
    } else {
      console.log('Tenant já existe:', tenant.name);
    }

    // Criar/atualizar ADMIN
    const adminHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
    let admin = await prisma.user.findUnique({ where: { email: ADMIN_EMAIL } });
    if (admin) {
      admin = await prisma.user.update({
        where: { email: ADMIN_EMAIL },
        data: { tenantId: tenant.id, password: adminHash, role: 'ADMIN', status: 'ACTIVE' }
      });
      console.log('Admin atualizado:', admin.email);
    } else {
      admin = await prisma.user.create({
        data: {
          tenantId: tenant.id,
          email: ADMIN_EMAIL,
          password: adminHash,
          name: 'Admin Clínica',
          role: 'ADMIN',
          status: 'ACTIVE'
        }
      });
      console.log('Admin criado:', admin.email);
    }

    // Criar/atualizar PACIENTE
    const patientHash = await bcrypt.hash(PATIENT_PASSWORD, 12);
    let patient = await prisma.user.findUnique({ where: { email: PATIENT_EMAIL } });
    if (patient) {
      patient = await prisma.user.update({
        where: { email: PATIENT_EMAIL },
        data: { tenantId: tenant.id, password: patientHash, role: 'PACIENTE', status: 'ACTIVE' }
      });
      console.log('Paciente atualizado:', patient.email);
    } else {
      patient = await prisma.user.create({
        data: {
          tenantId: tenant.id,
          email: PATIENT_EMAIL,
          password: patientHash,
          name: 'Paciente Teste',
          role: 'PACIENTE',
          status: 'ACTIVE'
        }
      });
      console.log('Paciente criado:', patient.email);
    }

    console.log('\nResumo:');
    console.log('- Tenant:', tenant.name);
    console.log('- Admin :', admin.email);
    console.log('- Paciente:', patient.email);
  } catch (e) {
    console.error('Erro ao criar usuários:', e && e.message ? e.message : e);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }

  process.exit(0);
})();




