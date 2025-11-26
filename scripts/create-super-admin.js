/*
  Cria/atualiza um usuário SUPER_ADMIN com senha bcrypt.
  Variáveis de ambiente (com defaults):
    SUPERADMIN_EMAIL      (default: 'superadmin@avertum.com.br')
    SUPERADMIN_PASSWORD   (default: 'SuperAdmin@2024!')
    DATABASE_URL          Deve apontar para o Postgres
*/

const bcrypt = require('bcrypt');
const { PrismaClient } = require('/var/www/avertum/backend/dist/generated/prisma');

(async () => {
  const prisma = new PrismaClient();
  const email = process.env.SUPERADMIN_EMAIL || 'superadmin@avertum.com.br';
  const password = process.env.SUPERADMIN_PASSWORD || 'SuperAdmin@2024!';

  try {
    const hash = await bcrypt.hash(password, 12);
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      await prisma.user.update({
        where: { email },
        data: { tenantId: null, password: hash, role: 'SUPER_ADMIN', status: 'ACTIVE' }
      });
      console.log('SUPER_ADMIN atualizado:', email);
    } else {
      await prisma.user.create({
        data: {
          tenantId: null,
          email,
          password: hash,
          name: 'Super Admin',
          role: 'SUPER_ADMIN',
          status: 'ACTIVE'
        }
      });
      console.log('SUPER_ADMIN criado:', email);
    }
  } catch (e) {
    console.error('ERR', e && e.message ? e.message : e);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }

  process.exit(0);
})();



