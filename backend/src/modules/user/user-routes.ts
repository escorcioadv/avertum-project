import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { pipeline } from 'stream/promises'
import fs from 'fs'
import path from 'path'
import { randomUUID } from 'crypto'
import { requireAuth } from '../../plugins/auth-plugin'
import { requireTenant } from '../../plugins/tenant-plugin'

const updateProfileSchema = z.object({
  name: z.string().optional(),
  phone: z.string().optional(),
  address: z
    .object({
      street: z.string().optional(),
      number: z.string().optional(),
      complement: z.string().optional(),
      neighborhood: z.string().optional(),
      city: z.string().optional(),
      state: z.string().optional(),
      zipCode: z.string().optional(),
      country: z.string().optional(),
    })
    .optional(),
})

export default async function userRoutes(app: FastifyInstance) {
  // List team members from tenant
  app.get('/api/users', {
    preHandler: [requireAuth(), requireTenant()],
    handler: async (request, reply) => {
      try {
        const tenantId = request.user!.tenantId

        if (!tenantId) {
          return reply.status(403).send({
            success: false,
            message: 'Usuário não possui tenant associado',
          })
        }

        const users = await app.prisma.user.findMany({
          where: {
            tenantId,
            status: 'ACTIVE',
            role: {
              in: ['ADMIN', 'EQUIPE'],
            },
          },
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
          orderBy: {
            name: 'asc',
          },
        })

        return reply.send({
          success: true,
          users,
        })
      } catch (error) {
        app.log.error(error)
        return reply.status(500).send({
          success: false,
          message: 'Erro ao buscar usuários',
        })
      }
    },
  })

  // Get current user profile
  app.get('/api/my/profile', {
    preHandler: [requireAuth()],
    handler: async (request, reply) => {
      try {
        const userId = request.user!.id

        const user = await app.prisma.user.findUnique({
          where: { id: userId },
          select: {
            id: true,
            email: true,
            name: true,
            phone: true,
            avatar: true,
            address: true,
            role: true,
            status: true,
            createdAt: true,
            updatedAt: true,
          },
        })

        if (!user) {
          return reply.status(404).send({
            success: false,
            message: 'Usuário não encontrado',
          })
        }

        return reply.send({
          success: true,
          data: user,
        })
      } catch (error) {
        app.log.error(error)
        return reply.status(500).send({
          success: false,
          message: 'Erro ao buscar perfil',
        })
      }
    },
  })

  // Update user profile
  app.patch('/api/my/profile', {
    preHandler: [requireAuth()],
    handler: async (request, reply) => {
      try {
        const userId = request.user!.id
        const body = updateProfileSchema.parse(request.body)

        const user = await app.prisma.user.update({
          where: { id: userId },
          data: {
            ...(body.name && { name: body.name }),
            ...(body.phone && { phone: body.phone }),
            ...(body.address && { address: body.address as any }),
          },
          select: {
            id: true,
            email: true,
            name: true,
            phone: true,
            avatar: true,
            address: true,
            role: true,
            status: true,
            updatedAt: true,
          },
        })

        return reply.send({
          success: true,
          message: 'Perfil atualizado com sucesso',
          data: user,
        })
      } catch (error) {
        app.log.error(error)
        return reply.status(500).send({
          success: false,
          message: 'Erro ao atualizar perfil',
        })
      }
    },
  })

  // Upload avatar
  app.post('/api/my/avatar', {
    preHandler: [requireAuth()],
    handler: async (request, reply) => {
      try {
        const userId = request.user!.id
        const data = await request.file()

        if (!data) {
          return reply.status(400).send({
            success: false,
            message: 'Nenhum arquivo enviado',
          })
        }

        // Validate file type
        const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
        if (!allowedMimeTypes.includes(data.mimetype)) {
          return reply.status(400).send({
            success: false,
            message: 'Tipo de arquivo não permitido. Use JPG, PNG ou WEBP',
          })
        }

        // Generate unique filename
        const ext = data.filename.split('.').pop()
        const filename = `${userId}-${randomUUID()}.${ext}`
        const uploadDir = path.join(__dirname, '..', '..', '..', 'uploads', 'avatars')
        const filepath = path.join(uploadDir, filename)

        // Ensure directory exists
        if (!fs.existsSync(uploadDir)) {
          fs.mkdirSync(uploadDir, { recursive: true })
        }

        // Delete old avatar if exists
        const user = await app.prisma.user.findUnique({
          where: { id: userId },
          select: { avatar: true },
        })

        if (user?.avatar) {
          const oldFilename = user.avatar.split('/').pop()
          if (oldFilename) {
            const oldPath = path.join(uploadDir, oldFilename)
            if (fs.existsSync(oldPath)) {
              fs.unlinkSync(oldPath)
            }
          }
        }

        // Save file
        await pipeline(data.file, fs.createWriteStream(filepath))

        // Update user avatar in database
        const avatarUrl = `/uploads/avatars/${filename}`
        await app.prisma.user.update({
          where: { id: userId },
          data: { avatar: avatarUrl },
        })

        return reply.send({
          success: true,
          message: 'Avatar atualizado com sucesso',
          data: { avatar: avatarUrl },
        })
      } catch (error) {
        app.log.error(error)
        return reply.status(500).send({
          success: false,
          message: 'Erro ao fazer upload do avatar',
        })
      }
    },
  })

  // Delete avatar
  app.delete('/api/my/avatar', {
    preHandler: [requireAuth()],
    handler: async (request, reply) => {
      try {
        const userId = request.user!.id

        const user = await app.prisma.user.findUnique({
          where: { id: userId },
          select: { avatar: true },
        })

        if (user?.avatar) {
          const filename = user.avatar.split('/').pop()
          if (filename) {
            const uploadDir = path.join(__dirname, '..', '..', '..', 'uploads', 'avatars')
            const filepath = path.join(uploadDir, filename)
            if (fs.existsSync(filepath)) {
              fs.unlinkSync(filepath)
            }
          }
        }

        await app.prisma.user.update({
          where: { id: userId },
          data: { avatar: null },
        })

        return reply.send({
          success: true,
          message: 'Avatar removido com sucesso',
        })
      } catch (error) {
        app.log.error(error)
        return reply.status(500).send({
          success: false,
          message: 'Erro ao remover avatar',
        })
      }
    },
  })
}
