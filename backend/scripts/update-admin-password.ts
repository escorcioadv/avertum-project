import { PrismaClient } from '../src/generated/prisma';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function updatePassword() {
  const email = 'admin@sorribem.com.br';
  const newPassword = 'Admin@2024!';

  try {
    // Hash the password with bcrypt (10 salt rounds)
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update the user's password
    const user = await prisma.user.update({
      where: { email },
      data: { password: hashedPassword },
      select: { id: true, email: true, name: true, role: true }
    });

    console.log('✅ Senha atualizada com sucesso!');
    console.log('Usuário:', user);
    console.log('\nCredenciais de login:');
    console.log('Email:', email);
    console.log('Senha:', newPassword);

  } catch (error) {
    console.error('❌ Erro ao atualizar senha:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

updatePassword();
