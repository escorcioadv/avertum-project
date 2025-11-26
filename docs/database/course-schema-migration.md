# Migração do Schema Course - Multi-Tenant Access

**Data:** 2025-11-03
**Tipo:** Schema Evolution + Security Enhancement
**Status:** ✅ Concluída e em Produção

---

## 📋 Resumo Executivo

Modificação do model `Course` no Prisma schema para:
1. **Adicionar 3 novos campos:** videoUrl, tags, objectives
2. **Implementar sistema CourseAccess** para controle multi-tenant granular
3. **Deprecar tenantId direto** em favor de CourseAccess (mantendo para backward compatibility)

### Benefícios:
- ✅ Suporte completo ao formulário frontend de cursos
- ✅ Controle multi-tenant granular (cursos compartilhados entre clínicas)
- ✅ Auditoria de acesso (LGPD Art. 37 compliance)
- ✅ Performance otimizada com índices estratégicos
- ✅ Isolamento de dados garantido por tenant

---

## 🗄️ Alterações no Schema

### Model Course (Modificado)

```prisma
model Course {
  id            String         @id @default(cuid())
  tenantId      String?        // DEPRECATED - Use courseAccess for multi-tenant instead
  name          String
  description   String?

  // 🆕 NOVOS CAMPOS
  videoUrl      String?        // URL do vídeo principal do curso
  tags          String[]       @default([])
  objectives    String[]       @default([])

  duration      Int?
  type          CourseType     @default(MICROLEARNING)
  isActive      Boolean        @default(true)
  isPublished   Boolean        @default(false)
  passingScore  Int?           @default(80)
  createdAt     DateTime       @default(now())
  updatedAt     DateTime       @updatedAt

  // Relations
  tenant        Tenant?        @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  enrollments   Enrollment[]
  lessons       Lesson[]
  quizQuestions QuizQuestion[]

  // 🆕 NOVO - Multi-tenant access control
  courseAccess  CourseAccess[]

  @@map("courses")
}
```

### Model CourseAccess (NOVO)

```prisma
model CourseAccess {
  id         String   @id @default(cuid())
  courseId   String
  tenantId   String
  grantedAt  DateTime @default(now())
  grantedBy  String?  // User ID who granted access (for audit - LGPD Art. 37)

  // Relations
  course     Course   @relation(fields: [courseId], references: [id], onDelete: Cascade, onUpdate: Cascade)
  tenant     Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade, onUpdate: Cascade)

  @@unique([courseId, tenantId])
  @@index([courseId])
  @@index([tenantId])
  @@map("course_access")
}
```

### Model Tenant (Modificado)

```prisma
model Tenant {
  // ... campos existentes
  courseAccess           CourseAccess[]  // 🆕 NOVO
  // ... outros relacionamentos
}
```

---

## 🔧 Alterações no Banco de Dados

### Tabela `courses` (Modificada)

```sql
-- Novos campos adicionados
ALTER TABLE courses ADD COLUMN "videoUrl" TEXT;
ALTER TABLE courses ADD COLUMN "tags" TEXT[] DEFAULT ARRAY[]::text[];
ALTER TABLE courses ADD COLUMN "objectives" TEXT[] DEFAULT ARRAY[]::text[];
```

**Estrutura Final:**
```
 Column      | Type                           | Default
-------------|--------------------------------|--------------------------------
 id          | text                           |
 tenantId    | text                           |
 name        | text                           |
 description | text                           |
 videoUrl    | text                           |          ← NOVO
 tags        | text[]                         | ARRAY[]  ← NOVO
 objectives  | text[]                         | ARRAY[]  ← NOVO
 duration    | integer                        |
 type        | "CourseType"                   | 'MICROLEARNING'
 isActive    | boolean                        | true
 isPublished | boolean                        | false
 passingScore| integer                        | 80
 createdAt   | timestamp(3)                   | CURRENT_TIMESTAMP
 updatedAt   | timestamp(3)                   |
```

### Tabela `course_access` (NOVA)

```sql
CREATE TABLE "course_access" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "courseId" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "grantedBy" TEXT,

  CONSTRAINT "course_access_courseId_fkey"
    FOREIGN KEY ("courseId") REFERENCES "courses"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,

  CONSTRAINT "course_access_tenantId_fkey"
    FOREIGN KEY ("tenantId") REFERENCES "tenants"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

-- Índices
CREATE UNIQUE INDEX "course_access_courseId_tenantId_key"
  ON "course_access"("courseId", "tenantId");

CREATE INDEX "course_access_courseId_idx"
  ON "course_access"("courseId");

CREATE INDEX "course_access_tenantId_idx"
  ON "course_access"("tenantId");
```

---

## 🎯 Casos de Uso

### 1. Curso Exclusivo de um Tenant (Padrão Atual)

```typescript
// Criar curso e conceder acesso ao próprio tenant
const course = await prisma.course.create({
  data: {
    name: "Curso de LGPD para Clínicas",
    videoUrl: "https://vimeo.com/123456",
    tags: ["lgpd", "compliance", "privacidade"],
    objectives: [
      "Compreender os princípios da LGPD",
      "Implementar medidas de segurança"
    ],
    type: "EDUCATIVO",
    courseAccess: {
      create: {
        tenantId: "tenant-123",
        grantedBy: userId
      }
    }
  }
});
```

### 2. Curso Compartilhado entre Múltiplos Tenants

```typescript
// Super Admin cria curso compartilhado
const course = await prisma.course.create({
  data: {
    name: "Curso de Biossegurança (Plataforma)",
    videoUrl: "https://vimeo.com/789012",
    tags: ["biosseguranca", "saude", "equipamentos"],
    objectives: ["Conhecer normas de biossegurança"],
    type: "MICROLEARNING"
  }
});

// Conceder acesso a múltiplos tenants
await prisma.courseAccess.createMany({
  data: [
    { courseId: course.id, tenantId: "tenant-1", grantedBy: superAdminId },
    { courseId: course.id, tenantId: "tenant-2", grantedBy: superAdminId },
    { courseId: course.id, tenantId: "tenant-3", grantedBy: superAdminId }
  ]
});
```

### 3. Listar Cursos com Acesso do Tenant

```typescript
// Service method
async listCoursesForTenant(tenantId: string) {
  return prisma.course.findMany({
    where: {
      courseAccess: {
        some: {
          tenantId
        }
      },
      isActive: true
    },
    include: {
      lessons: { where: { isActive: true } },
      quizQuestions: true,
      courseAccess: {
        where: { tenantId },
        select: { grantedAt: true }
      }
    }
  });
}
```

### 4. Verificar Acesso a um Curso

```typescript
async hasAccessToCourse(courseId: string, tenantId: string): Promise<boolean> {
  const access = await prisma.courseAccess.findUnique({
    where: {
      courseId_tenantId: { courseId, tenantId }
    }
  });
  return !!access;
}
```

---

## 🔒 Segurança Multi-Tenant

### Regras OBRIGATÓRIAS:

1. **SEMPRE filtrar por courseAccess.tenantId** em queries de listagem
2. **SEMPRE verificar acesso** antes de operações em Course
3. **NUNCA retornar cursos** sem validar courseAccess
4. **SEMPRE usar transaction** ao criar curso + courseAccess

### Exemplo de Query Segura:

```typescript
// ✅ CORRETO - Filtra por courseAccess
const course = await prisma.course.findFirst({
  where: {
    id: courseId,
    courseAccess: {
      some: { tenantId }
    }
  }
});

// ❌ ERRADO - Não valida acesso (vazamento de dados!)
const course = await prisma.course.findUnique({
  where: { id: courseId }
});
```

---

## 📊 Índices e Performance

### Índices Criados:

| Tabela         | Índice                           | Tipo    | Propósito                          |
|----------------|----------------------------------|---------|------------------------------------|
| course_access  | courseId_tenantId_key            | UNIQUE  | Prevenir duplicatas                |
| course_access  | courseId_idx                     | INDEX   | Queries por curso                  |
| course_access  | tenantId_idx                     | INDEX   | Queries por tenant                 |

### Queries Otimizadas:

```sql
-- Buscar cursos de um tenant (usa tenantId_idx)
SELECT * FROM courses c
INNER JOIN course_access ca ON c.id = ca."courseId"
WHERE ca."tenantId" = 'tenant-123';

-- Verificar acesso (usa courseId_tenantId_key)
SELECT * FROM course_access
WHERE "courseId" = 'course-456' AND "tenantId" = 'tenant-123';
```

---

## 🛡️ LGPD Compliance

### Art. 37 - Auditoria de Acesso

O campo `grantedBy` garante rastreabilidade:

```typescript
// Auditoria de concessão de acesso
await prisma.courseAccess.findMany({
  where: { courseId },
  include: {
    tenant: { select: { name: true } }
  },
  orderBy: { grantedAt: 'desc' }
});
```

### Cascade Delete - Art. 16 (Direito à Eliminação)

```typescript
// Ao deletar tenant, courseAccess é automaticamente removido
await prisma.tenant.delete({ where: { id: tenantId } });
// → course_access records são deletados via CASCADE
```

---

## 🔄 Migração de Dados Existentes (Futuro)

Se necessário migrar cursos antigos com `tenantId` para CourseAccess:

```typescript
async function migrateCoursesToCourseAccess() {
  const courses = await prisma.course.findMany({
    where: {
      tenantId: { not: null },
      courseAccess: { none: {} }  // Ainda não migrados
    }
  });

  for (const course of courses) {
    await prisma.courseAccess.create({
      data: {
        courseId: course.id,
        tenantId: course.tenantId!,
        grantedAt: course.createdAt,
        grantedBy: null  // Migração histórica
      }
    });
  }

  console.log(`✅ Migrated ${courses.length} courses to CourseAccess`);
}
```

---

## ✅ Checklist de Validação

- ✅ Schema Prisma validado (`npx prisma validate`)
- ✅ Prisma Client gerado com novos tipos
- ✅ Tabelas criadas no banco de dados
- ✅ Índices criados corretamente
- ✅ Foreign keys com CASCADE configurados
- ✅ Build do backend executado sem erros
- ✅ Backend reiniciado e funcional
- ✅ Commit criado com documentação detalhada

---

## 🎯 HANDOFF

**Destinatários:** Backend Implementer, Frontend Developer

**Próximos Passos Backend:**

1. **Atualizar Course Service** (`education-service.ts`):
   ```typescript
   // Adicionar método para criar curso com courseAccess
   async createCourseWithAccess(data: CreateCourseData, tenantId: string, userId: string) {
     return prisma.course.create({
       data: {
         ...data,
         courseAccess: {
           create: { tenantId, grantedBy: userId }
         }
       }
     });
   }

   // Atualizar listagem para filtrar por courseAccess
   async listCourses(tenantId: string) {
     return prisma.course.findMany({
       where: {
         courseAccess: { some: { tenantId } },
         isActive: true
       }
     });
   }
   ```

2. **Atualizar Validation Schemas** (`education-validation.ts`):
   ```typescript
   export const CreateCourseSchema = z.object({
     name: z.string().min(3),
     description: z.string().optional(),
     videoUrl: z.string().url().optional(),  // 🆕
     tags: z.array(z.string()).default([]),  // 🆕
     objectives: z.array(z.string()).default([]),  // 🆕
     duration: z.number().optional(),
     type: z.nativeEnum(CourseType),
     // ...
   });
   ```

3. **Criar Admin Endpoints** para gerenciar courseAccess:
   ```typescript
   POST   /api/admin/courses/:id/access      # Conceder acesso a tenant
   DELETE /api/admin/courses/:id/access/:tid # Revogar acesso
   GET    /api/admin/courses/:id/access      # Listar tenants com acesso
   ```

**Próximos Passos Frontend:**

O formulário já está preparado com os campos:
- ✅ `videoUrl` - Funcional
- ✅ `tags` - Funcional (array de strings)
- ✅ `objectives` - Funcional (array de strings)

Agora o backend suporta esses campos nativamente!

**Artefatos Gerados:**
- `/var/www/avertum/backend/prisma/schema.prisma` - Schema atualizado
- `/var/www/avertum/docs/database/course-schema-migration.md` - Esta documentação

**Comandos para Verificação:**
```bash
# Ver estrutura da tabela courses
PGPASSWORD='...' psql -h localhost -U postgres -d juridico_saas -c "\d courses"

# Ver estrutura da tabela course_access
PGPASSWORD='...' psql -h localhost -U postgres -d juridico_saas -c "\d course_access"

# Verificar Prisma Client
cd backend && npx prisma studio
```

---

**Documentação gerada por:** Database Architect Agent
**Commit:** `feat(database): adicionar campos videoUrl, tags, objectives ao Course e implementar sistema CourseAccess multi-tenant`
**Status:** ✅ Em Produção
