# Guia de Implementação - CourseAccess Multi-Tenant

**Data:** 2025-11-03
**Tipo:** Implementation Guide
**Público:** Backend Developers

---

## 🎯 Objetivo

Este guia mostra como implementar operações com o novo sistema CourseAccess multi-tenant no módulo de educação.

---

## 📋 Pré-requisitos

- ✅ Schema Prisma atualizado com CourseAccess
- ✅ Prisma Client gerado (`npx prisma generate`)
- ✅ Tabela `course_access` criada no banco
- ✅ Backend reiniciado

---

## 🔧 Implementações Necessárias

### 1. Criar Curso com Acesso (education-service.ts)

```typescript
// backend/src/modules/education/education-service.ts

/**
 * Cria curso e concede acesso ao tenant
 * @param data - Dados do curso incluindo videoUrl, tags, objectives
 * @param tenantId - ID do tenant que terá acesso
 * @param userId - ID do usuário que está criando (para auditoria)
 */
async createCourse(data: CreateCourseData, tenantId: string, userId: string) {
  // Validar dados
  const validated = CreateCourseSchema.parse(data);

  // Criar curso com courseAccess em transação atômica
  const course = await this.prisma.$transaction(async (tx) => {
    // 1. Criar curso
    const newCourse = await tx.course.create({
      data: {
        name: validated.name,
        description: validated.description,
        videoUrl: validated.videoUrl,        // 🆕 Novo campo
        tags: validated.tags || [],          // 🆕 Novo campo
        objectives: validated.objectives || [], // 🆕 Novo campo
        duration: validated.duration,
        type: validated.type,
        passingScore: validated.passingScore || 80,
        isActive: true,
        isPublished: false
      }
    });

    // 2. Conceder acesso ao tenant
    await tx.courseAccess.create({
      data: {
        courseId: newCourse.id,
        tenantId,
        grantedBy: userId
      }
    });

    return newCourse;
  });

  this.app.log.info('[Education] Course created with access', {
    courseId: course.id,
    tenantId,
    userId
  });

  return course;
}
```

### 2. Listar Cursos com Filtro de Acesso

```typescript
/**
 * Lista cursos que o tenant tem acesso
 * @param tenantId - ID do tenant
 * @param filters - Filtros opcionais (type, isPublished, etc)
 */
async listCourses(tenantId: string, filters?: CourseFilters) {
  const courses = await this.prisma.course.findMany({
    where: {
      // 🔒 SEGURANÇA: Filtrar por courseAccess (multi-tenant)
      courseAccess: {
        some: { tenantId }
      },
      isActive: true,
      ...(filters?.type && { type: filters.type }),
      ...(filters?.isPublished !== undefined && { isPublished: filters.isPublished })
    },
    include: {
      lessons: {
        where: { isActive: true },
        orderBy: { order: 'asc' }
      },
      quizQuestions: {
        select: {
          id: true,
          question: true,
          order: true
        }
      },
      _count: {
        select: {
          enrollments: true,
          lessons: true
        }
      }
    },
    orderBy: { createdAt: 'desc' }
  });

  return courses;
}
```

### 3. Obter Curso Específico com Validação de Acesso

```typescript
/**
 * Busca curso por ID validando acesso do tenant
 * @param courseId - ID do curso
 * @param tenantId - ID do tenant
 * @throws NotFoundException se curso não existe ou tenant não tem acesso
 */
async getCourse(courseId: string, tenantId: string) {
  const course = await this.prisma.course.findFirst({
    where: {
      id: courseId,
      // 🔒 SEGURANÇA: Validar acesso do tenant
      courseAccess: {
        some: { tenantId }
      }
    },
    include: {
      lessons: {
        where: { isActive: true },
        orderBy: { order: 'asc' }
      },
      quizQuestions: {
        orderBy: { order: 'asc' }
      },
      courseAccess: {
        where: { tenantId },
        select: {
          grantedAt: true,
          grantedBy: true
        }
      }
    }
  });

  if (!course) {
    throw new NotFoundException('Course not found or access denied');
  }

  return course;
}
```

### 4. Atualizar Curso (incluindo novos campos)

```typescript
/**
 * Atualiza curso validando acesso do tenant
 * @param courseId - ID do curso
 * @param data - Dados para atualizar (incluindo videoUrl, tags, objectives)
 * @param tenantId - ID do tenant
 * @throws NotFoundException se curso não existe ou tenant não tem acesso
 */
async updateCourse(
  courseId: string,
  data: Partial<CreateCourseData>,
  tenantId: string
) {
  // 1. Validar acesso
  await this.getCourse(courseId, tenantId);

  // 2. Atualizar curso
  const updated = await this.prisma.course.update({
    where: { id: courseId },
    data: {
      ...(data.name && { name: data.name }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.videoUrl !== undefined && { videoUrl: data.videoUrl }),     // 🆕
      ...(data.tags !== undefined && { tags: data.tags }),                 // 🆕
      ...(data.objectives !== undefined && { objectives: data.objectives }), // 🆕
      ...(data.duration !== undefined && { duration: data.duration }),
      ...(data.type && { type: data.type }),
      ...(data.passingScore !== undefined && { passingScore: data.passingScore }),
      updatedAt: new Date()
    }
  });

  this.app.log.info('[Education] Course updated', {
    courseId,
    tenantId,
    fields: Object.keys(data)
  });

  return updated;
}
```

### 5. Deletar Curso (validando acesso)

```typescript
/**
 * Deleta curso se tenant tiver acesso
 * NOTA: courseAccess será deletado automaticamente (CASCADE)
 * @param courseId - ID do curso
 * @param tenantId - ID do tenant
 */
async deleteCourse(courseId: string, tenantId: string) {
  // 1. Validar acesso
  await this.getCourse(courseId, tenantId);

  // 2. Verificar se há enrollments ativos
  const enrollmentCount = await this.prisma.enrollment.count({
    where: { courseId, tenantId }
  });

  if (enrollmentCount > 0) {
    throw new BadRequestException(
      `Cannot delete course with ${enrollmentCount} active enrollments`
    );
  }

  // 3. Deletar curso (CASCADE irá remover courseAccess automaticamente)
  await this.prisma.course.delete({
    where: { id: courseId }
  });

  this.app.log.info('[Education] Course deleted', {
    courseId,
    tenantId
  });
}
```

---

## 🔐 Admin Endpoints (Super Admin)

### 1. Conceder Acesso a um Tenant

```typescript
/**
 * Super Admin concede acesso de um curso a um tenant
 * @param courseId - ID do curso
 * @param tenantId - ID do tenant que receberá acesso
 * @param superAdminId - ID do super admin (para auditoria)
 */
async grantCourseAccess(
  courseId: string,
  tenantId: string,
  superAdminId: string
) {
  // 1. Verificar se curso existe
  const course = await this.prisma.course.findUnique({
    where: { id: courseId }
  });

  if (!course) {
    throw new NotFoundException('Course not found');
  }

  // 2. Verificar se tenant existe
  const tenant = await this.prisma.tenant.findUnique({
    where: { id: tenantId }
  });

  if (!tenant) {
    throw new NotFoundException('Tenant not found');
  }

  // 3. Conceder acesso (ou atualizar se já existir)
  const access = await this.prisma.courseAccess.upsert({
    where: {
      courseId_tenantId: { courseId, tenantId }
    },
    create: {
      courseId,
      tenantId,
      grantedBy: superAdminId
    },
    update: {
      grantedAt: new Date(),
      grantedBy: superAdminId
    }
  });

  this.app.log.info('[Admin] Course access granted', {
    courseId,
    tenantId,
    superAdminId
  });

  return access;
}
```

### 2. Revogar Acesso de um Tenant

```typescript
/**
 * Super Admin revoga acesso de um curso de um tenant
 * @param courseId - ID do curso
 * @param tenantId - ID do tenant
 */
async revokeCourseAccess(courseId: string, tenantId: string) {
  // 1. Verificar se acesso existe
  const access = await this.prisma.courseAccess.findUnique({
    where: {
      courseId_tenantId: { courseId, tenantId }
    }
  });

  if (!access) {
    throw new NotFoundException('Course access not found');
  }

  // 2. Verificar se há enrollments ativos
  const enrollmentCount = await this.prisma.enrollment.count({
    where: { courseId, tenantId }
  });

  if (enrollmentCount > 0) {
    throw new BadRequestException(
      `Cannot revoke access with ${enrollmentCount} active enrollments`
    );
  }

  // 3. Revogar acesso
  await this.prisma.courseAccess.delete({
    where: {
      courseId_tenantId: { courseId, tenantId }
    }
  });

  this.app.log.info('[Admin] Course access revoked', {
    courseId,
    tenantId
  });
}
```

### 3. Listar Tenants com Acesso a um Curso

```typescript
/**
 * Lista todos os tenants que têm acesso a um curso
 * @param courseId - ID do curso
 */
async listCourseAccess(courseId: string) {
  const accesses = await this.prisma.courseAccess.findMany({
    where: { courseId },
    include: {
      tenant: {
        select: {
          id: true,
          name: true,
          email: true,
          status: true
        }
      }
    },
    orderBy: { grantedAt: 'desc' }
  });

  return accesses;
}
```

---

## 🔄 Rotas Necessárias (education-routes.ts)

```typescript
// backend/src/modules/education/education-routes.ts

export async function educationRoutes(app: FastifyInstance) {
  // ========== TENANT ROUTES (Normal Users) ==========

  /**
   * GET /api/courses
   * Lista cursos que o tenant tem acesso
   */
  app.get('/api/courses', {
    preHandler: [app.authenticate, app.tenantContext],
    schema: {
      querystring: ListCoursesQuerySchema,
      response: { 200: CoursesResponseSchema }
    }
  }, async (request, reply) => {
    const { tenantId } = request.tenant;
    const filters = request.query as CourseFilters;

    const courses = await educationService.listCourses(tenantId, filters);
    return reply.send(courses);
  });

  /**
   * GET /api/courses/:id
   * Busca curso por ID (validando acesso)
   */
  app.get('/api/courses/:id', {
    preHandler: [app.authenticate, app.tenantContext]
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const { tenantId } = request.tenant;

    const course = await educationService.getCourse(id, tenantId);
    return reply.send(course);
  });

  /**
   * POST /api/courses
   * Cria curso e concede acesso ao tenant
   */
  app.post('/api/courses', {
    preHandler: [app.authenticate, app.tenantContext],
    schema: {
      body: CreateCourseSchema,
      response: { 201: CourseResponseSchema }
    }
  }, async (request, reply) => {
    const { tenantId } = request.tenant;
    const { userId } = request.user;
    const data = request.body as CreateCourseData;

    const course = await educationService.createCourse(data, tenantId, userId);
    return reply.code(201).send(course);
  });

  /**
   * PUT /api/courses/:id
   * Atualiza curso (incluindo videoUrl, tags, objectives)
   */
  app.put('/api/courses/:id', {
    preHandler: [app.authenticate, app.tenantContext]
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const { tenantId } = request.tenant;
    const data = request.body as Partial<CreateCourseData>;

    const course = await educationService.updateCourse(id, data, tenantId);
    return reply.send(course);
  });

  /**
   * DELETE /api/courses/:id
   * Deleta curso (validando acesso)
   */
  app.delete('/api/courses/:id', {
    preHandler: [app.authenticate, app.tenantContext]
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const { tenantId } = request.tenant;

    await educationService.deleteCourse(id, tenantId);
    return reply.code(204).send();
  });

  // ========== ADMIN ROUTES (Super Admin Only) ==========

  /**
   * POST /api/admin/courses/:courseId/access
   * Concede acesso de um curso a um tenant
   */
  app.post('/api/admin/courses/:courseId/access', {
    preHandler: [app.authenticate, app.requireSuperAdmin]
  }, async (request, reply) => {
    const { courseId } = request.params as { courseId: string };
    const { tenantId } = request.body as { tenantId: string };
    const { userId } = request.user;

    const access = await educationService.grantCourseAccess(courseId, tenantId, userId);
    return reply.code(201).send(access);
  });

  /**
   * DELETE /api/admin/courses/:courseId/access/:tenantId
   * Revoga acesso de um curso de um tenant
   */
  app.delete('/api/admin/courses/:courseId/access/:tenantId', {
    preHandler: [app.authenticate, app.requireSuperAdmin]
  }, async (request, reply) => {
    const { courseId, tenantId } = request.params as { courseId: string; tenantId: string };

    await educationService.revokeCourseAccess(courseId, tenantId);
    return reply.code(204).send();
  });

  /**
   * GET /api/admin/courses/:courseId/access
   * Lista tenants com acesso a um curso
   */
  app.get('/api/admin/courses/:courseId/access', {
    preHandler: [app.authenticate, app.requireSuperAdmin]
  }, async (request, reply) => {
    const { courseId } = request.params as { courseId: string };

    const accesses = await educationService.listCourseAccess(courseId);
    return reply.send(accesses);
  });
}
```

---

## 📝 Schemas de Validação (education-validation.ts)

```typescript
// backend/src/modules/education/education-validation.ts
import { z } from 'zod';

/**
 * Schema para criação de curso
 * Incluindo novos campos: videoUrl, tags, objectives
 */
export const CreateCourseSchema = z.object({
  name: z.string().min(3, 'Nome deve ter no mínimo 3 caracteres'),
  description: z.string().optional(),

  // 🆕 Novos campos
  videoUrl: z.string().url('URL inválida').optional().nullable(),
  tags: z.array(z.string()).default([]),
  objectives: z.array(z.string().min(1, 'Objetivo não pode ser vazio')).default([]),

  duration: z.number().int().positive().optional(),
  type: z.enum(['MICROLEARNING', 'EDUCATIVO']).default('MICROLEARNING'),
  passingScore: z.number().int().min(0).max(100).default(80)
});

export type CreateCourseData = z.infer<typeof CreateCourseSchema>;

/**
 * Schema para filtros de listagem
 */
export const ListCoursesQuerySchema = z.object({
  type: z.enum(['MICROLEARNING', 'EDUCATIVO']).optional(),
  isPublished: z.coerce.boolean().optional(),
  search: z.string().optional()
});

export type CourseFilters = z.infer<typeof ListCoursesQuerySchema>;
```

---

## 🧪 Testes

### Teste de Criação de Curso

```typescript
// backend/src/modules/education/__tests__/education-service.test.ts

describe('EducationService - CourseAccess', () => {
  it('should create course with access for tenant', async () => {
    const courseData = {
      name: 'Curso de Teste',
      description: 'Descrição do curso',
      videoUrl: 'https://vimeo.com/123456',
      tags: ['teste', 'demo'],
      objectives: ['Objetivo 1', 'Objetivo 2'],
      type: 'EDUCATIVO' as const,
      duration: 120
    };

    const course = await educationService.createCourse(
      courseData,
      'tenant-123',
      'user-456'
    );

    expect(course).toHaveProperty('id');
    expect(course.name).toBe(courseData.name);
    expect(course.videoUrl).toBe(courseData.videoUrl);
    expect(course.tags).toEqual(courseData.tags);
    expect(course.objectives).toEqual(courseData.objectives);

    // Verificar se courseAccess foi criado
    const access = await prisma.courseAccess.findUnique({
      where: {
        courseId_tenantId: {
          courseId: course.id,
          tenantId: 'tenant-123'
        }
      }
    });

    expect(access).toBeDefined();
    expect(access?.grantedBy).toBe('user-456');
  });

  it('should not list course if tenant has no access', async () => {
    // Criar curso para tenant-1
    const course = await educationService.createCourse(
      { name: 'Curso Private' },
      'tenant-1',
      'user-1'
    );

    // Tentar listar como tenant-2 (sem acesso)
    const courses = await educationService.listCourses('tenant-2');

    expect(courses).not.toContainEqual(
      expect.objectContaining({ id: course.id })
    );
  });
});
```

---

## ✅ Checklist de Implementação

- [ ] Implementar `createCourse` com courseAccess
- [ ] Implementar `listCourses` com filtro de courseAccess
- [ ] Implementar `getCourse` com validação de acesso
- [ ] Implementar `updateCourse` (incluindo novos campos)
- [ ] Implementar `deleteCourse` com validação
- [ ] Implementar `grantCourseAccess` (admin)
- [ ] Implementar `revokeCourseAccess` (admin)
- [ ] Implementar `listCourseAccess` (admin)
- [ ] Criar rotas em `education-routes.ts`
- [ ] Atualizar schemas de validação
- [ ] Criar testes unitários
- [ ] Criar testes de integração
- [ ] Testar em staging
- [ ] Deploy em produção

---

## 🚨 Avisos Importantes

### NUNCA faça queries sem validar courseAccess:

```typescript
// ❌ ERRADO - Vazamento de dados!
const course = await prisma.course.findUnique({
  where: { id: courseId }
});

// ✅ CORRETO - Validação de acesso
const course = await prisma.course.findFirst({
  where: {
    id: courseId,
    courseAccess: { some: { tenantId } }
  }
});
```

### SEMPRE use transações ao criar curso + courseAccess:

```typescript
// ✅ CORRETO - Transação atômica
await prisma.$transaction(async (tx) => {
  const course = await tx.course.create({ ... });
  await tx.courseAccess.create({ courseId: course.id, tenantId });
});
```

---

**Documentação gerada por:** Database Architect Agent
**Data:** 2025-11-03
**Status:** 📘 Implementation Guide
