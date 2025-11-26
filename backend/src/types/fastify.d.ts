// Fastify Type Extensions

import { PrismaClient } from '@/generated/prisma';
import type { WebSocketService } from '@/services/websocket-service';
import { Server } from 'socket.io';

declare module 'fastify' {
  interface FastifyInstance {
    prisma: PrismaClient;
    websocket: WebSocketService;
    io?: Server;
  }

  interface FastifyRequest {
    user?: {
      id: string
      email: string
      name: string
      role: string
      tenantId: string
    }
  }
}