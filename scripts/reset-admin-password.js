/*
  Script to (re)set an admin user's password using bcrypt.
  Usage (example):
    ADMIN_EMAIL=admin@sorribem.com.br ADMIN_PASSWORD='Admin@2024!' \
    DATABASE_URL='postgresql://postgres:postgres123@localhost:5432/juridico_saas?schema=public' \
    node /var/www/avertum/scripts/reset-admin-password.js
*/

const bcrypt = require('bcrypt');
const { PrismaClient } = require('/var/www/avertum/backend/dist/generated/prisma');

(async () => {
  const prisma = new PrismaClient();
  const email = process.env.ADMIN_EMAIL || 'admin@sorribem.com.br';
  const password = process.env.ADMIN_PASSWORD || 'Admin@2024!';

  try {
    const hash = await bcrypt.hash(password, 12);
    const existing = await prisma.user.findUnique({ where: { email } });

    if (existing) {
      await prisma.user.update({ where: { email }, data: { password: hash, status: 'ACTIVE' } });
      console.log('Updated password for', email);
    } else {
      const tenant = (await prisma.tenant.findFirst()) || await prisma.tenant.create({
        data: { name: 'Avertum', email, status: 'ACTIVE', plan: 'basic' }
      });
      await prisma.user.create({
        data: {
          tenantId: tenant.id,
          email,
          password: hash,
          name: 'Admin',
          role: 'ADMIN',
          status: 'ACTIVE'
        }
      });
      console.log('Created admin', email, 'in tenant', tenant.name);
    }
  } catch (e) {
    console.error('ERR', e && e.message ? e.message : e);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }

  process.exit(0);
})();




