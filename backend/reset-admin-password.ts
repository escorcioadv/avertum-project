import { PrismaClient } from './src/generated/prisma'
import bcrypt from 'bcrypt'

const prisma = new PrismaClient()

async function resetAdminPassword() {
  try {
    const newPassword = 'Admin@123'
    const hashedPassword = await bcrypt.hash(newPassword, 12)

    const updatedUser = await prisma.user.update({
      where: { email: 'admin@avertum.com.br' },
      data: { password: hashedPassword }
    })

    console.log('✅ Senha do admin resetada com sucesso!')
    console.log('Email:', updatedUser.email)
    console.log('Nova senha:', newPassword)
  } catch (error) {
    console.error('❌ Erro ao resetar senha:', error)
  } finally {
    await prisma.$disconnect()
  }
}

resetAdminPassword()
