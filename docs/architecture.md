# 🏗️ Arquitetura do Sistema - SaaS Jurídico

Este documento descreve a arquitetura completa do sistema SaaS Jurídico Preventivo para clínicas odontológicas.

## 📋 Visão Geral

O sistema é construído seguindo uma arquitetura **multi-tier** com **separação clara de responsabilidades**, implementando padrões modernos de desenvolvimento e alta escalabilidade.

### Princípios Arquiteturais

- **Multi-tenant**: Isolamento completo de dados por clínica
- **API-First**: Frontend e backend desacoplados
- **Microservices-ready**: Estrutura modular preparada para decomposição
- **Cloud-native**: Containerizado e preparado para nuvem
- **Security by design**: Segurança integrada em todas as camadas
- **LGPD compliant**: Conformidade com proteção de dados

## 🏢 Arquitetura de Alto Nível

```mermaid
graph TB
    subgraph "Cliente"
        WEB[Web Browser]
        MOBILE[Mobile App]
        API_CLIENT[API Clients]
    end

    subgraph "CDN & Load Balancer"
        CDN[CloudFlare CDN]
        LB[Load Balancer]
    end

    subgraph "Frontend Layer"
        REACT[React 18 App]
        NGINX[Nginx Server]
    end

    subgraph "API Gateway"
        GATEWAY[API Gateway]
        RATE_LIMIT[Rate Limiter]
        AUTH_MW[Auth Middleware]
    end

    subgraph "Backend Services"
        FASTIFY[Fastify API Server]
        AUTH_SERVICE[Auth Service]
        TENANT_SERVICE[Tenant Service]
        COMPLAINT_SERVICE[Complaint Service]
        DOCUMENT_SERVICE[Document Service]
        NPS_SERVICE[NPS Service]
        EDUCATION_SERVICE[Education Service]
    end

    subgraph "Data Layer"
        POSTGRES[(PostgreSQL)]
        REDIS[(Redis Cache)]
        S3[(AWS S3)]
    end

    subgraph "External Services"
        EMAIL[SendGrid]
        DOCUSIGN[DocuSign]
        AI[OpenAI/Claude]
        SMS[Twilio]
    end

    subgraph "Monitoring"
        SENTRY[Sentry]
        GRAFANA[Grafana]
        PROMETHEUS[Prometheus]
    end

    WEB --> CDN
    MOBILE --> CDN
    API_CLIENT --> CDN
    CDN --> LB
    LB --> NGINX
    LB --> GATEWAY
    NGINX --> REACT
    GATEWAY --> RATE_LIMIT
    RATE_LIMIT --> AUTH_MW
    AUTH_MW --> FASTIFY

    FASTIFY --> AUTH_SERVICE
    FASTIFY --> TENANT_SERVICE
    FASTIFY --> COMPLAINT_SERVICE
    FASTIFY --> DOCUMENT_SERVICE
    FASTIFY --> NPS_SERVICE
    FASTIFY --> EDUCATION_SERVICE

    AUTH_SERVICE --> POSTGRES
    AUTH_SERVICE --> REDIS
    TENANT_SERVICE --> POSTGRES
    COMPLAINT_SERVICE --> POSTGRES
    COMPLAINT_SERVICE --> S3
    DOCUMENT_SERVICE --> POSTGRES
    DOCUMENT_SERVICE --> S3
    DOCUMENT_SERVICE --> DOCUSIGN
    NPS_SERVICE --> POSTGRES
    EDUCATION_SERVICE --> POSTGRES
    EDUCATION_SERVICE --> S3

    FASTIFY --> EMAIL
    COMPLAINT_SERVICE --> AI
    FASTIFY --> SMS

    FASTIFY --> SENTRY
    FASTIFY --> PROMETHEUS
    PROMETHEUS --> GRAFANA
```

## 🎯 Camadas da Aplicação

### 1. Camada de Apresentação (Frontend)

**Tecnologias**: React 18, TypeScript, TailwindCSS, Vite

```
frontend/
├── src/
│   ├── components/         # Componentes reutilizáveis
│   │   ├── ui/            # Componentes base (Button, Input)
│   │   ├── layout/        # Layout components (Header, Sidebar)
│   │   └── forms/         # Componentes de formulário
│   ├── features/          # Features por módulo
│   │   ├── auth/          # Autenticação
│   │   ├── complaints/    # Gestão de reclamações
│   │   ├── documents/     # Gestão de documentos
│   │   ├── nps/          # Pesquisas NPS
│   │   └── education/     # Módulo educacional
│   ├── hooks/             # Custom hooks
│   ├── services/          # Serviços API
│   ├── store/             # Estado global (Context API)
│   ├── utils/             # Utilidades
│   └── types/             # Tipos TypeScript
```

**Padrões Implementados**:
- **Component-driven development**: Componentes reutilizáveis
- **Custom hooks**: Lógica reutilizável
- **Context API**: Gerenciamento de estado
- **React Query**: Cache e sincronização de dados
- **Atomic design**: Hierarquia de componentes

### 2. Camada de API (Backend)

**Tecnologias**: Node.js, Fastify, TypeScript, Prisma ORM

```
backend/
├── src/
│   ├── app.ts             # Configuração do Fastify
│   ├── server.ts          # Entry point
│   ├── config/            # Configurações
│   │   ├── database.ts    # Config do banco
│   │   ├── redis.ts       # Config do Redis
│   │   └── auth.ts        # Config de auth
│   ├── modules/           # Módulos da aplicação
│   │   ├── auth/          # Autenticação
│   │   ├── tenant/        # Multi-tenant
│   │   ├── complaint/     # Reclamações
│   │   ├── document/      # Documentos
│   │   ├── nps/          # NPS
│   │   └── education/     # Educacional
│   ├── plugins/           # Plugins Fastify
│   │   ├── auth.plugin.ts # Plugin de autenticação
│   │   ├── tenant.plugin.ts # Plugin multi-tenant
│   │   └── cors.plugin.ts # Plugin CORS
│   ├── services/          # Serviços de negócio
│   ├── shared/            # Código compartilhado
│   │   ├── types/         # Tipos compartilhados
│   │   ├── utils/         # Utilidades
│   │   └── constants/     # Constantes
│   └── types/             # Tipos específicos
```

**Padrões Implementados**:
- **Modular architecture**: Separação por domínio
- **Dependency injection**: Injeção de dependências
- **Repository pattern**: Abstração de dados
- **Service layer**: Lógica de negócio
- **Plugin architecture**: Extensibilidade

### 3. Camada de Dados

**Tecnologias**: PostgreSQL, Redis, AWS S3

#### PostgreSQL (Dados Principais)

```sql
-- Schema multi-tenant
CREATE TABLE tenants (
    id UUID PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    cnpj VARCHAR(14),
    email VARCHAR(255) NOT NULL,
    plan VARCHAR(20) NOT NULL,
    status VARCHAR(20) DEFAULT 'ACTIVE',
    created_at TIMESTAMP DEFAULT NOW()
);

-- Todas as tabelas incluem tenant_id para isolamento
CREATE TABLE users (
    id UUID PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id),
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL,
    -- ... outros campos
);

-- Índices para performance multi-tenant
CREATE INDEX idx_users_tenant_id ON users(tenant_id);
CREATE INDEX idx_complaints_tenant_id ON complaints(tenant_id);
-- ... outros índices
```

#### Redis (Cache e Sessões)

```
redis:
├── auth:tokens:*          # JWT tokens ativos
├── auth:blacklist:*       # Tokens invalidados
├── tenant:limits:*        # Limites de uso por tenant
├── cache:api:*           # Cache de responses API
└── sessions:*            # Dados de sessão
```

#### AWS S3 (Arquivos)

```
s3://juridico-saas-files/
├── tenants/
│   └── {tenant-id}/
│       ├── complaints/    # Anexos de reclamações
│       ├── documents/     # Templates e documentos gerados
│       ├── nps/          # Arquivos de pesquisas
│       └── education/    # Vídeos e materiais
├── public/               # Arquivos públicos
└── temp/                # Arquivos temporários
```

## 🔐 Arquitetura de Segurança

### Autenticação e Autorização

```mermaid
sequenceDiagram
    participant C as Cliente
    participant G as Gateway
    participant A as Auth Service
    participant D as Database
    participant R as Redis

    C->>G: Login Request
    G->>A: Validate Credentials
    A->>D: Check User
    D-->>A: User Data
    A->>R: Store Session
    A-->>G: JWT Tokens
    G-->>C: Access & Refresh Tokens

    Note over C,R: Subsequent Requests
    C->>G: API Request + JWT
    G->>A: Validate Token
    A->>R: Check Token
    R-->>A: Token Valid
    A-->>G: User Context
    G->>G: Check Permissions
    G->>S: Business Logic
```

### Multi-tenant Isolation

```typescript
// Middleware de isolamento por tenant
export async function tenantIsolation(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const user = request.user;

  if (!user?.tenantId) {
    return reply.status(401).send({ error: 'Tenant required' });
  }

  // Injeta contexto do tenant em todas as queries
  request.tenantContext = {
    tenantId: user.tenantId,
    plan: user.tenant.plan,
    limits: await getTenantLimits(user.tenantId)
  };
}

// Service que automaticamente filtra por tenant
class ComplaintService {
  async findMany(filters: any, tenantId: string) {
    return this.prisma.complaint.findMany({
      where: {
        ...filters,
        tenantId // Sempre inclui filtro por tenant
      }
    });
  }
}
```

## 📡 Integração com Serviços Externos

### Padrão de Integração

```typescript
// Interface padrão para integrações
interface ExternalService {
  name: string;
  isEnabled(): boolean;
  healthCheck(): Promise<boolean>;
}

// Implementação específica
class DocuSignService implements ExternalService {
  name = 'DocuSign';

  isEnabled() {
    return !!process.env.DOCUSIGN_API_KEY;
  }

  async healthCheck() {
    try {
      await this.getUserInfo();
      return true;
    } catch {
      return false;
    }
  }

  async sendForSignature(document: Document) {
    // Lógica específica do DocuSign
  }
}

// Registry de serviços
class ServiceRegistry {
  private services: Map<string, ExternalService> = new Map();

  register(service: ExternalService) {
    this.services.set(service.name, service);
  }

  async getHealthStatus() {
    const status = {};
    for (const [name, service] of this.services) {
      status[name] = {
        enabled: service.isEnabled(),
        healthy: await service.healthCheck()
      };
    }
    return status;
  }
}
```

## 🔄 Fluxo de Dados

### Exemplo: Criação de Reclamação

```mermaid
sequenceDiagram
    participant U as Usuário
    participant F as Frontend
    participant A as API Gateway
    participant CS as Complaint Service
    participant DB as Database
    participant S3 as File Storage
    participant AI as IA Service
    participant E as Email Service

    U->>F: Submete reclamação
    F->>A: POST /public/complaints
    A->>CS: Create complaint
    CS->>DB: Save complaint data
    CS->>S3: Upload attachments
    CS->>AI: Classify complaint
    AI-->>CS: Classification result
    CS->>DB: Update classification
    CS->>E: Send notification email
    CS-->>A: Return complaint with protocol
    A-->>F: Response with protocol
    F-->>U: Show success + protocol
```

## 🎛️ Padrões de Design

### Repository Pattern

```typescript
// Interface do repositório
interface ComplaintRepository {
  findById(id: string, tenantId: string): Promise<Complaint | null>;
  findMany(filters: ComplaintFilters, tenantId: string): Promise<Complaint[]>;
  create(data: CreateComplaintData, tenantId: string): Promise<Complaint>;
  update(id: string, data: UpdateComplaintData, tenantId: string): Promise<Complaint>;
  delete(id: string, tenantId: string): Promise<void>;
}

// Implementação com Prisma
class PrismaComplaintRepository implements ComplaintRepository {
  constructor(private prisma: PrismaClient) {}

  async findById(id: string, tenantId: string) {
    return this.prisma.complaint.findFirst({
      where: { id, tenantId },
      include: {
        actions: true,
        attachments: true
      }
    });
  }

  // ... outras implementações
}
```

### Service Layer

```typescript
// Service de negócio
class ComplaintService {
  constructor(
    private repository: ComplaintRepository,
    private aiService: AIService,
    private emailService: EmailService,
    private fileService: FileService
  ) {}

  async createComplaint(data: CreateComplaintData, tenantId: string) {
    // 1. Validar dados
    const validatedData = await this.validateComplaintData(data);

    // 2. Gerar protocolo único
    const protocol = await this.generateProtocol(tenantId);

    // 3. Criar reclamação
    const complaint = await this.repository.create({
      ...validatedData,
      protocol
    }, tenantId);

    // 4. Processar anexos
    if (data.attachments) {
      await this.fileService.processAttachments(
        data.attachments,
        complaint.id,
        tenantId
      );
    }

    // 5. Classificar com IA
    const classification = await this.aiService.classifyComplaint(
      complaint.description
    );

    // 6. Atualizar com classificação
    const updatedComplaint = await this.repository.update(
      complaint.id,
      { classification },
      tenantId
    );

    // 7. Enviar notificações
    await this.emailService.sendComplaintNotification(
      updatedComplaint,
      tenantId
    );

    return updatedComplaint;
  }
}
```

### Factory Pattern

```typescript
// Factory para serviços de assinatura
interface DigitalSignatureService {
  sendForSignature(document: Document): Promise<SignatureRequest>;
  getSignatureStatus(requestId: string): Promise<SignatureStatus>;
}

class DigitalSignatureFactory {
  static create(provider: 'docusign' | 'clicksign'): DigitalSignatureService {
    switch (provider) {
      case 'docusign':
        return new DocuSignService();
      case 'clicksign':
        return new ClickSignService();
      default:
        throw new Error(`Unknown provider: ${provider}`);
    }
  }
}
```

## 📊 Monitoramento e Observabilidade

### Métricas de Sistema

```typescript
// Prometheus metrics
const httpRequestDuration = new prometheus.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code', 'tenant_id']
});

const tenantApiCalls = new prometheus.Counter({
  name: 'tenant_api_calls_total',
  help: 'Total API calls per tenant',
  labelNames: ['tenant_id', 'endpoint']
});

// Middleware de métricas
export function metricsMiddleware() {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const start = Date.now();

    reply.addHook('onSend', () => {
      const duration = (Date.now() - start) / 1000;

      httpRequestDuration
        .labels(
          request.method,
          request.routerPath,
          reply.statusCode.toString(),
          request.user?.tenantId || 'anonymous'
        )
        .observe(duration);

      if (request.user?.tenantId) {
        tenantApiCalls
          .labels(request.user.tenantId, request.routerPath)
          .inc();
      }
    });
  };
}
```

### Health Checks

```typescript
// Health check endpoint
fastify.get('/health', async () => {
  const checks = await Promise.allSettled([
    // Database
    prisma.$queryRaw`SELECT 1`,

    // Redis
    redis.ping(),

    // External services
    docuSignService.healthCheck(),
    emailService.healthCheck(),

    // File storage
    s3Service.healthCheck()
  ]);

  const services = {
    database: checks[0].status === 'fulfilled',
    redis: checks[1].status === 'fulfilled',
    docusign: checks[2].status === 'fulfilled',
    email: checks[3].status === 'fulfilled',
    storage: checks[4].status === 'fulfilled'
  };

  const healthy = Object.values(services).every(Boolean);

  return {
    status: healthy ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    services
  };
});
```

## 🚀 Escalabilidade

### Estratégias de Escala

1. **Horizontal Scaling**:
   - Load balancer com múltiplas instâncias
   - Database read replicas
   - Redis cluster

2. **Vertical Scaling**:
   - Auto-scaling baseado em métricas
   - Resource limits por container

3. **Caching Strategy**:
   ```typescript
   // Cache em múltiplas camadas
   class CacheStrategy {
     // L1: Memory cache (aplicação)
     private memoryCache = new Map();

     // L2: Redis cache (distribuído)
     private redis: Redis;

     // L3: CDN cache (global)
     private cdnCache: CDNService;

     async get(key: string): Promise<any> {
       // Tenta L1 primeiro
       if (this.memoryCache.has(key)) {
         return this.memoryCache.get(key);
       }

       // Depois L2
       const redisValue = await this.redis.get(key);
       if (redisValue) {
         this.memoryCache.set(key, redisValue);
         return redisValue;
       }

       // Por último, consulta fonte original
       return null;
     }
   }
   ```

### Database Sharding (Futuro)

```typescript
// Preparação para sharding por tenant
class ShardedTenantService {
  private getShardForTenant(tenantId: string): string {
    // Hash consistente para determinar shard
    const hash = crypto.createHash('md5').update(tenantId).digest('hex');
    const shardNumber = parseInt(hash.substring(0, 8), 16) % this.shardCount;
    return `shard_${shardNumber}`;
  }

  private getConnection(tenantId: string): PrismaClient {
    const shard = this.getShardForTenant(tenantId);
    return this.connections[shard];
  }
}
```

## 🔄 CI/CD e Deployment

### Pipeline Architecture

```yaml
# .github/workflows/deploy.yml
stages:
  - lint_and_test:
      - ESLint + TypeScript check
      - Unit tests (Jest/Vitest)
      - Integration tests
      - E2E tests (Playwright)

  - security_scan:
      - SAST (CodeQL)
      - Dependency scan (npm audit)
      - Container scan (Trivy)

  - build:
      - Docker images
      - Multi-stage builds
      - Image optimization

  - deploy_staging:
      - Terraform infrastructure
      - Database migrations
      - Application deployment
      - Smoke tests

  - deploy_production:
      - Blue-green deployment
      - Database migrations
      - Health checks
      - Rollback capability
```

### Infrastructure as Code

```hcl
# terraform/main.tf
module "vpc" {
  source = "./modules/vpc"

  cidr_block = "10.0.0.0/16"
  availability_zones = ["us-east-1a", "us-east-1b"]
}

module "ecs_cluster" {
  source = "./modules/ecs"

  cluster_name = "juridico-saas"
  vpc_id = module.vpc.vpc_id
  subnets = module.vpc.private_subnets
}

module "rds" {
  source = "./modules/rds"

  instance_class = "db.r5.large"
  allocated_storage = 100
  multi_az = true
  backup_retention_period = 7
}
```

## 📈 Métricas de Performance

### SLAs Definidos

| Métrica | Target | Medição |
|---------|--------|---------|
| **Uptime** | 99.9% | Monthly |
| **Response Time** | < 200ms | 95th percentile |
| **Database Query** | < 50ms | Average |
| **File Upload** | < 5s | 10MB files |
| **PDF Generation** | < 3s | Standard docs |

### Otimizações Implementadas

1. **Database Optimization**:
   - Connection pooling
   - Query optimization
   - Índices estratégicos
   - Read replicas

2. **API Optimization**:
   - Response compression
   - HTTP/2 support
   - Keep-alive connections
   - Efficient serialization

3. **Frontend Optimization**:
   - Code splitting
   - Lazy loading
   - Image optimization
   - Service Worker caching

---

Para mais detalhes técnicos, consulte:
- [Guia de Desenvolvimento](./development.md)
- [Documentação da API](./api/openapi.yaml)
- [Padrões de Código](./code-standards.md)