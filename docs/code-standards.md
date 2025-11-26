# 📐 Padrões de Código - SaaS Jurídico

Este documento define os padrões de código para o projeto SaaS Jurídico Preventivo, garantindo consistência, qualidade e manutenibilidade.

## 📋 Visão Geral

### Princípios Fundamentais

- **Consistência**: Código uniforme em todo o projeto
- **Legibilidade**: Código fácil de ler e entender
- **Manutenibilidade**: Fácil de modificar e estender
- **Performance**: Otimizado para velocidade
- **Segurança**: Seguro por design
- **Testabilidade**: Fácil de testar

### Ferramentas de Qualidade

- **ESLint**: Linting para JavaScript/TypeScript
- **Prettier**: Formatação automática
- **TypeScript**: Tipagem estática
- **SonarQube**: Análise de qualidade
- **Husky**: Git hooks
- **lint-staged**: Lint apenas arquivos modificados

## 🏗️ Estrutura de Projeto

### Organização de Diretórios

```
juridico-saas/
├── backend/                   # API Node.js/Fastify
│   ├── src/
│   │   ├── app.ts            # Configuração principal
│   │   ├── server.ts         # Entry point
│   │   ├── config/           # Configurações
│   │   ├── modules/          # Módulos por domínio
│   │   │   ├── auth/         # Módulo de autenticação
│   │   │   │   ├── auth.controller.ts
│   │   │   │   ├── auth.service.ts
│   │   │   │   ├── auth.routes.ts
│   │   │   │   ├── auth.types.ts
│   │   │   │   └── __tests__/
│   │   │   └── [module]/     # Outros módulos
│   │   ├── plugins/          # Plugins Fastify
│   │   ├── services/         # Serviços compartilhados
│   │   ├── shared/           # Código compartilhado
│   │   │   ├── types/        # Tipos globais
│   │   │   ├── utils/        # Utilitários
│   │   │   ├── constants/    # Constantes
│   │   │   └── errors/       # Classes de erro
│   │   └── types/            # Tipos específicos
│   ├── tests/                # Testes de integração
│   └── prisma/               # Schema e migrations
├── frontend/                 # App React
│   ├── src/
│   │   ├── components/       # Componentes reutilizáveis
│   │   │   ├── ui/           # Componentes base
│   │   │   ├── layout/       # Layout components
│   │   │   └── forms/        # Componentes de formulário
│   │   ├── features/         # Features por módulo
│   │   │   ├── auth/         # Feature de autenticação
│   │   │   │   ├── components/
│   │   │   │   ├── hooks/
│   │   │   │   ├── services/
│   │   │   │   ├── types/
│   │   │   │   └── __tests__/
│   │   │   └── [feature]/    # Outras features
│   │   ├── hooks/            # Custom hooks globais
│   │   ├── services/         # Serviços API
│   │   ├── store/            # Estado global
│   │   ├── utils/            # Utilitários
│   │   └── types/            # Tipos TypeScript
│   └── public/               # Assets estáticos
├── shared/                   # Código compartilhado
│   ├── types/                # Tipos compartilhados
│   └── utils/                # Utilitários compartilhados
└── docs/                     # Documentação
```

### Convenções de Nomenclatura

#### Arquivos e Diretórios

```
# PascalCase para componentes React
LoginForm.tsx
UserProfile.tsx

# camelCase para utilitários, hooks, services
authUtils.ts
useAuth.ts
apiService.ts

# kebab-case para páginas e rotas
user-profile.tsx
complaint-details.tsx

# snake_case para arquivos de configuração
docker-compose.yml
.env.example

# UPPER_CASE para constantes
DATABASE_URL
API_VERSION
```

#### Variáveis e Funções

```typescript
// camelCase para variáveis e funções
const userName = 'João Silva';
const isAuthenticated = true;

function getUserData() { }
const handleSubmit = () => { };

// PascalCase para classes e interfaces
class UserService { }
interface UserRepository { }
type AuthConfig = { };

// UPPER_SNAKE_CASE para constantes
const MAX_RETRY_ATTEMPTS = 3;
const API_BASE_URL = 'https://api.example.com';
```

## 🎨 TypeScript Standards

### Configuração TypeScript

```json
// tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "noImplicitAny": true,
    "noImplicitReturns": true,
    "noImplicitThis": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "exactOptionalPropertyTypes": true
  }
}
```

### Tipos e Interfaces

```typescript
// ✅ Bom: Interface clara e bem definida
interface CreateUserRequest {
  readonly email: string;
  readonly password: string;
  readonly name: string;
  readonly phone?: string;
  readonly role: UserRole;
  readonly tenantId: string;
}

// ✅ Bom: Union types para estados bem definidos
type LoadingState = 'idle' | 'loading' | 'success' | 'error';

// ✅ Bom: Generic types para reutilização
interface ApiResponse<T> {
  data: T;
  success: boolean;
  message?: string;
  errors?: Record<string, string[]>;
}

// ❌ Evitar: any types
function processData(data: any): any {
  return data.something;
}

// ✅ Preferir: tipos específicos
function processUserData(data: UserData): ProcessedUserData {
  return {
    id: data.id,
    displayName: data.name,
    isActive: data.status === 'active'
  };
}
```

### Utility Types

```typescript
// ✅ Usar utility types do TypeScript
type CreateUserData = Omit<User, 'id' | 'createdAt' | 'updatedAt'>;
type UpdateUserData = Partial<Pick<User, 'name' | 'phone' | 'email'>>;
type UserPublicInfo = Pick<User, 'id' | 'name' | 'email'>;

// ✅ Custom utility types
type NonNullable<T> = T extends null | undefined ? never : T;
type RequiredKeys<T, K extends keyof T> = T & Required<Pick<T, K>>;
```

### Error Handling Types

```typescript
// ✅ Result pattern para error handling
type Result<T, E = Error> = Ok<T> | Err<E>;

interface Ok<T> {
  readonly success: true;
  readonly data: T;
}

interface Err<E> {
  readonly success: false;
  readonly error: E;
}

// ✅ Uso do Result pattern
async function createUser(data: CreateUserData): Promise<Result<User, ValidationError>> {
  try {
    const user = await userService.create(data);
    return { success: true, data: user };
  } catch (error) {
    return { success: false, error: error as ValidationError };
  }
}
```

## ⚛️ React/Frontend Standards

### Component Structure

```tsx
// ✅ Estrutura padrão de componente
import { useState, useCallback, useMemo } from 'react';
import { cn } from '@/utils/className';

// Props interface sempre antes do componente
interface UserCardProps {
  user: User;
  onEdit?: (user: User) => void;
  onDelete?: (userId: string) => void;
  className?: string;
  variant?: 'default' | 'compact';
}

export function UserCard({
  user,
  onEdit,
  onDelete,
  className,
  variant = 'default'
}: UserCardProps) {
  // 1. Hooks
  const [isLoading, setIsLoading] = useState(false);

  // 2. Computed values
  const displayName = useMemo(() => {
    return user.name || user.email;
  }, [user.name, user.email]);

  // 3. Event handlers
  const handleEdit = useCallback(() => {
    onEdit?.(user);
  }, [user, onEdit]);

  const handleDelete = useCallback(async () => {
    setIsLoading(true);
    try {
      await onDelete?.(user.id);
    } finally {
      setIsLoading(false);
    }
  }, [user.id, onDelete]);

  // 4. Render
  return (
    <div className={cn(
      'user-card',
      variant === 'compact' && 'user-card--compact',
      className
    )}>
      <h3>{displayName}</h3>
      <p>{user.email}</p>

      <div className="user-card__actions">
        {onEdit && (
          <Button onClick={handleEdit} variant="outline">
            Editar
          </Button>
        )}
        {onDelete && (
          <Button
            onClick={handleDelete}
            variant="destructive"
            loading={isLoading}
          >
            Excluir
          </Button>
        )}
      </div>
    </div>
  );
}
```

### Custom Hooks

```typescript
// ✅ Hook bem estruturado
interface UseUserQuery {
  userId: string;
  enabled?: boolean;
}

interface UseUserReturn {
  user: User | null;
  isLoading: boolean;
  error: Error | null;
  refetch: () => void;
}

export function useUser({ userId, enabled = true }: UseUserQuery): UseUserReturn {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchUser = useCallback(async () => {
    if (!enabled || !userId) return;

    setIsLoading(true);
    setError(null);

    try {
      const result = await userService.getById(userId);
      setUser(result);
    } catch (err) {
      setError(err as Error);
    } finally {
      setIsLoading(false);
    }
  }, [userId, enabled]);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  return {
    user,
    isLoading,
    error,
    refetch: fetchUser
  };
}
```

### Event Handling

```tsx
// ✅ Bom: Event handlers tipados
interface FormData {
  email: string;
  password: string;
}

function LoginForm() {
  const handleSubmit = useCallback((event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    // ...
  }, []);

  const handleEmailChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setEmail(event.target.value);
  }, []);

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="email"
        onChange={handleEmailChange}
        required
      />
    </form>
  );
}
```

## 🔧 Backend/Node.js Standards

### Service Layer

```typescript
// ✅ Interface do serviço
interface UserService {
  create(data: CreateUserData, tenantId: string): Promise<User>;
  findById(id: string, tenantId: string): Promise<User | null>;
  update(id: string, data: UpdateUserData, tenantId: string): Promise<User>;
  delete(id: string, tenantId: string): Promise<void>;
}

// ✅ Implementação do serviço
export class UserServiceImpl implements UserService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly passwordService: PasswordService,
    private readonly eventBus: EventBus
  ) {}

  async create(data: CreateUserData, tenantId: string): Promise<User> {
    // 1. Validação
    const validatedData = await this.validateCreateData(data);

    // 2. Verificar se usuário já existe
    const existingUser = await this.userRepository.findByEmail(
      validatedData.email,
      tenantId
    );

    if (existingUser) {
      throw new ConflictError('User already exists');
    }

    // 3. Hash da senha
    const passwordHash = await this.passwordService.hash(validatedData.password);

    // 4. Criar usuário
    const user = await this.userRepository.create({
      ...validatedData,
      passwordHash,
      tenantId
    });

    // 5. Emitir evento
    await this.eventBus.emit(new UserCreatedEvent(user));

    return user;
  }

  private async validateCreateData(data: CreateUserData): Promise<CreateUserData> {
    // Validação detalhada...
    return data;
  }
}
```

### Error Handling

```typescript
// ✅ Hierarquia de erros bem definida
export abstract class AppError extends Error {
  abstract readonly statusCode: number;
  abstract readonly code: string;

  constructor(message: string, public readonly context?: Record<string, any>) {
    super(message);
    this.name = this.constructor.name;
  }
}

export class ValidationError extends AppError {
  readonly statusCode = 400;
  readonly code = 'VALIDATION_ERROR';

  constructor(
    message: string,
    public readonly fields: Record<string, string[]> = {}
  ) {
    super(message);
  }
}

export class NotFoundError extends AppError {
  readonly statusCode = 404;
  readonly code = 'NOT_FOUND';
}

export class ConflictError extends AppError {
  readonly statusCode = 409;
  readonly code = 'CONFLICT';
}

// ✅ Error handler global
export function errorHandler(
  error: Error,
  request: FastifyRequest,
  reply: FastifyReply
) {
  if (error instanceof AppError) {
    return reply.status(error.statusCode).send({
      error: {
        code: error.code,
        message: error.message,
        ...(error instanceof ValidationError && { fields: error.fields })
      }
    });
  }

  // Log do erro desconhecido
  request.log.error(error);

  return reply.status(500).send({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Internal server error'
    }
  });
}
```

### Repository Pattern

```typescript
// ✅ Interface do repositório
interface UserRepository {
  findById(id: string, tenantId: string): Promise<User | null>;
  findByEmail(email: string, tenantId: string): Promise<User | null>;
  findMany(filters: UserFilters, tenantId: string): Promise<User[]>;
  create(data: CreateUserData & { tenantId: string }): Promise<User>;
  update(id: string, data: UpdateUserData, tenantId: string): Promise<User>;
  delete(id: string, tenantId: string): Promise<void>;
}

// ✅ Implementação com Prisma
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string, tenantId: string): Promise<User | null> {
    const user = await this.prisma.user.findFirst({
      where: { id, tenantId },
      select: this.getUserSelect()
    });

    return user ? this.mapToUser(user) : null;
  }

  async create(data: CreateUserData & { tenantId: string }): Promise<User> {
    const user = await this.prisma.user.create({
      data: {
        ...data,
        id: generateId(),
        createdAt: new Date(),
        updatedAt: new Date()
      },
      select: this.getUserSelect()
    });

    return this.mapToUser(user);
  }

  private getUserSelect() {
    return {
      id: true,
      email: true,
      name: true,
      phone: true,
      role: true,
      status: true,
      tenantId: true,
      createdAt: true,
      updatedAt: true
      // Não incluir passwordHash por segurança
    };
  }

  private mapToUser(data: any): User {
    return {
      id: data.id,
      email: data.email,
      name: data.name,
      phone: data.phone,
      role: data.role as UserRole,
      status: data.status as UserStatus,
      tenantId: data.tenantId,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt
    };
  }
}
```

## 🎯 Fastify Routes

```typescript
// ✅ Estrutura padrão de rota
async function userRoutes(fastify: FastifyInstance) {
  // Schema de validação
  const createUserSchema = {
    body: {
      type: 'object',
      required: ['email', 'password', 'name'],
      properties: {
        email: { type: 'string', format: 'email' },
        password: { type: 'string', minLength: 8 },
        name: { type: 'string', minLength: 2 },
        phone: { type: 'string' },
        role: { type: 'string', enum: ['ADMIN', 'USER'] }
      }
    }
  };

  // Rota com middleware e validação
  fastify.post<{
    Body: CreateUserRequest;
    Reply: CreateUserResponse;
  }>('/users', {
    schema: createUserSchema,
    preHandler: [
      fastify.authenticate,
      fastify.requirePermission('user:create')
    ]
  }, async (request, reply) => {
    const { body } = request;
    const tenantId = request.user!.tenantId;

    try {
      const user = await userService.create(body, tenantId);

      return reply.status(201).send({
        user,
        message: 'User created successfully'
      });
    } catch (error) {
      throw error; // Error handler global cuida
    }
  });
}
```

## 🧪 Testing Standards

### Unit Tests

```typescript
// ✅ Teste bem estruturado
describe('UserService', () => {
  let userService: UserService;
  let mockUserRepository: jest.Mocked<UserRepository>;
  let mockPasswordService: jest.Mocked<PasswordService>;
  let mockEventBus: jest.Mocked<EventBus>;

  beforeEach(() => {
    mockUserRepository = createMockUserRepository();
    mockPasswordService = createMockPasswordService();
    mockEventBus = createMockEventBus();

    userService = new UserServiceImpl(
      mockUserRepository,
      mockPasswordService,
      mockEventBus
    );
  });

  describe('create', () => {
    const validUserData: CreateUserData = {
      email: 'test@example.com',
      password: 'password123',
      name: 'Test User',
      role: 'USER'
    };

    const tenantId = 'tenant-123';

    it('should create user successfully with valid data', async () => {
      // Arrange
      const expectedUser = createMockUser({ ...validUserData, tenantId });
      mockUserRepository.findByEmail.mockResolvedValue(null);
      mockPasswordService.hash.mockResolvedValue('hashed-password');
      mockUserRepository.create.mockResolvedValue(expectedUser);

      // Act
      const result = await userService.create(validUserData, tenantId);

      // Assert
      expect(result).toEqual(expectedUser);
      expect(mockUserRepository.findByEmail).toHaveBeenCalledWith(
        validUserData.email,
        tenantId
      );
      expect(mockPasswordService.hash).toHaveBeenCalledWith(
        validUserData.password
      );
      expect(mockEventBus.emit).toHaveBeenCalledWith(
        expect.any(UserCreatedEvent)
      );
    });

    it('should throw ConflictError if user already exists', async () => {
      // Arrange
      const existingUser = createMockUser();
      mockUserRepository.findByEmail.mockResolvedValue(existingUser);

      // Act & Assert
      await expect(
        userService.create(validUserData, tenantId)
      ).rejects.toThrow(ConflictError);

      expect(mockPasswordService.hash).not.toHaveBeenCalled();
      expect(mockUserRepository.create).not.toHaveBeenCalled();
    });
  });
});
```

### Integration Tests

```typescript
// ✅ Teste de integração
describe('User API', () => {
  let app: FastifyInstance;
  let testUser: User;
  let authToken: string;

  beforeAll(async () => {
    app = await createTestApp();
    ({ user: testUser, token: authToken } = await createTestUser(app));
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /api/users', () => {
    it('should create user with valid data', async () => {
      const userData = {
        email: 'newuser@example.com',
        password: 'password123',
        name: 'New User',
        role: 'USER'
      };

      const response = await app.inject({
        method: 'POST',
        url: '/api/users',
        headers: {
          authorization: `Bearer ${authToken}`
        },
        payload: userData
      });

      expect(response.statusCode).toBe(201);

      const body = response.json();
      expect(body.user).toMatchObject({
        email: userData.email,
        name: userData.name,
        role: userData.role
      });
      expect(body.user.id).toBeDefined();
      expect(body.user.passwordHash).toBeUndefined(); // Não deve vazar
    });
  });
});
```

## 🎨 CSS/Styling Standards

### TailwindCSS

```tsx
// ✅ Classes organizadas e consistentes
function Button({
  children,
  variant = 'primary',
  size = 'medium',
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        // Base styles
        'inline-flex items-center justify-center rounded-md font-medium transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
        'disabled:pointer-events-none disabled:opacity-50',

        // Size variants
        {
          'h-8 px-3 text-sm': size === 'small',
          'h-10 px-4 text-sm': size === 'medium',
          'h-12 px-6 text-base': size === 'large'
        },

        // Color variants
        {
          'bg-primary text-primary-foreground hover:bg-primary/90': variant === 'primary',
          'bg-secondary text-secondary-foreground hover:bg-secondary/80': variant === 'secondary',
          'border border-input hover:bg-accent hover:text-accent-foreground': variant === 'outline',
          'text-destructive hover:bg-destructive hover:text-destructive-foreground': variant === 'destructive'
        },

        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
```

### Component Styling

```tsx
// ✅ Styling system consistente
const cardStyles = {
  base: 'rounded-lg border bg-card text-card-foreground shadow-sm',
  header: 'flex flex-col space-y-1.5 p-6',
  title: 'text-2xl font-semibold leading-none tracking-tight',
  description: 'text-sm text-muted-foreground',
  content: 'p-6 pt-0',
  footer: 'flex items-center p-6 pt-0'
};

function Card({ className, children, ...props }: CardProps) {
  return (
    <div className={cn(cardStyles.base, className)} {...props}>
      {children}
    </div>
  );
}

Card.Header = function CardHeader({ className, ...props }: CardHeaderProps) {
  return <div className={cn(cardStyles.header, className)} {...props} />;
};

Card.Title = function CardTitle({ className, ...props }: CardTitleProps) {
  return <h3 className={cn(cardStyles.title, className)} {...props} />;
};
```

## 📊 Performance Standards

### React Performance

```tsx
// ✅ Otimizações de performance
const UserList = memo(function UserList({ users, onUserSelect }: UserListProps) {
  // Memoizar handlers caros
  const handleUserSelect = useCallback((user: User) => {
    onUserSelect(user);
  }, [onUserSelect]);

  // Memoizar computações caras
  const sortedUsers = useMemo(() => {
    return [...users].sort((a, b) => a.name.localeCompare(b.name));
  }, [users]);

  return (
    <div>
      {sortedUsers.map(user => (
        <UserCard
          key={user.id}
          user={user}
          onSelect={handleUserSelect}
        />
      ))}
    </div>
  );
});

// ✅ Lazy loading de componentes
const UserProfile = lazy(() => import('./UserProfile'));

function App() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <UserProfile />
    </Suspense>
  );
}
```

### Database Performance

```typescript
// ✅ Queries otimizadas
class UserRepository {
  async findUsersWithStats(tenantId: string): Promise<UserWithStats[]> {
    // Uma query com join em vez de N+1
    return this.prisma.user.findMany({
      where: { tenantId },
      include: {
        _count: {
          select: {
            complaints: true,
            documents: true
          }
        }
      }
    });
  }

  async findUsersPaginated(
    tenantId: string,
    page: number,
    limit: number
  ): Promise<PaginatedResult<User>> {
    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where: { tenantId },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' }
      }),
      this.prisma.user.count({
        where: { tenantId }
      })
    ]);

    return {
      data: users,
      total,
      page,
      limit,
      pages: Math.ceil(total / limit)
    };
  }
}
```

## 🔒 Security Standards

### Input Validation

```typescript
// ✅ Validação robusta
import { z } from 'zod';

const CreateUserSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(128).regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
    'Password must contain at least one uppercase, lowercase, number and special character'
  ),
  name: z.string().min(2).max(100).trim(),
  phone: z.string().max(20).optional(),
  role: z.enum(['ADMIN', 'USER'])
});

export function validateCreateUser(data: unknown): CreateUserData {
  return CreateUserSchema.parse(data);
}

// ✅ Sanitização de dados
import DOMPurify from 'dompurify';

export function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'ul', 'ol', 'li'],
    ALLOWED_ATTR: []
  });
}
```

### SQL Injection Prevention

```typescript
// ✅ Sempre usar Prisma (ORM seguro)
async function findUsersByName(name: string, tenantId: string): Promise<User[]> {
  return this.prisma.user.findMany({
    where: {
      name: {
        contains: name, // Prisma trata automaticamente
        mode: 'insensitive'
      },
      tenantId
    }
  });
}

// ❌ NUNCA fazer raw queries diretas
async function findUsersByNameUnsafe(name: string): Promise<User[]> {
  return this.prisma.$queryRaw`
    SELECT * FROM users WHERE name LIKE ${name}
  `; // VULNERÁVEL A SQL INJECTION!
}

// ✅ Se precisar de raw query, usar parâmetros
async function findUsersByNameSafe(name: string, tenantId: string): Promise<User[]> {
  return this.prisma.$queryRaw`
    SELECT * FROM users
    WHERE name ILIKE ${'%' + name + '%'}
    AND tenant_id = ${tenantId}
  `;
}
```

## 📝 Documentation Standards

### JSDoc

```typescript
/**
 * Cria um novo usuário no sistema
 *
 * @param data - Dados do usuário a ser criado
 * @param tenantId - ID da clínica (tenant)
 * @returns Promise que resolve para o usuário criado
 *
 * @throws {ValidationError} Quando os dados são inválidos
 * @throws {ConflictError} Quando o email já existe
 * @throws {QuotaExceededError} Quando a cota de usuários foi excedida
 *
 * @example
 * ```typescript
 * const user = await userService.create({
 *   email: 'usuario@clinica.com.br',
 *   password: 'senha123',
 *   name: 'João Silva',
 *   role: 'USER'
 * }, 'tenant-123');
 * ```
 *
 * @since 1.0.0
 */
async create(data: CreateUserData, tenantId: string): Promise<User> {
  // Implementation...
}
```

### README.md Structure

```markdown
# Módulo de Usuários

## Visão Geral
Breve descrição do que o módulo faz.

## Instalação
Como instalar e configurar.

## Uso Básico
```typescript
// Exemplo de uso
```

## API
### Classes
- `UserService` - Serviço principal
- `UserRepository` - Repositório de dados

### Interfaces
- `User` - Modelo de usuário
- `CreateUserData` - Dados para criação

## Exemplos
Exemplos práticos de uso.

## Testes
Como executar os testes.

## Contribuição
Como contribuir para o módulo.
```

## 🔧 Configuration Standards

### Environment Variables

```typescript
// ✅ Configuração tipada e validada
import { z } from 'zod';

const ConfigSchema = z.object({
  NODE_ENV: z.enum(['development', 'staging', 'production']),
  PORT: z.string().transform(Number).pipe(z.number().min(1000).max(65535)),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32),
  SENDGRID_API_KEY: z.string().optional(),
  AWS_REGION: z.string().default('us-east-1'),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info')
});

export const config = ConfigSchema.parse(process.env);

// ✅ Type-safe access
export function isDevelopment(): boolean {
  return config.NODE_ENV === 'development';
}

export function isProduction(): boolean {
  return config.NODE_ENV === 'production';
}
```

## 📈 Monitoring Standards

### Logging

```typescript
// ✅ Structured logging
import { logger } from '@/shared/logger';

class UserService {
  async create(data: CreateUserData, tenantId: string): Promise<User> {
    logger.info('Creating user', {
      email: data.email,
      role: data.role,
      tenantId,
      timestamp: new Date().toISOString()
    });

    try {
      const user = await this.userRepository.create(data, tenantId);

      logger.info('User created successfully', {
        userId: user.id,
        email: user.email,
        tenantId,
        timestamp: new Date().toISOString()
      });

      return user;
    } catch (error) {
      logger.error('Failed to create user', {
        error: error.message,
        stack: error.stack,
        email: data.email,
        tenantId,
        timestamp: new Date().toISOString()
      });

      throw error;
    }
  }
}
```

### Metrics

```typescript
// ✅ Application metrics
import { metrics } from '@/shared/metrics';

class UserService {
  async create(data: CreateUserData, tenantId: string): Promise<User> {
    const timer = metrics.timer('user.create.duration');

    try {
      const user = await this.userRepository.create(data, tenantId);

      metrics.increment('user.created', {
        tenant: tenantId,
        role: data.role
      });

      return user;
    } catch (error) {
      metrics.increment('user.create.error', {
        tenant: tenantId,
        error: error.constructor.name
      });

      throw error;
    } finally {
      timer.end();
    }
  }
}
```

---

Este documento serve como referência para manter a qualidade e consistência do código em todo o projeto. Para dúvidas ou sugestões, consulte o [Guia de Contribuição](./contributing.md).