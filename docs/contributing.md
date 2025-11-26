# 🤝 Guia de Contribuição - SaaS Jurídico

Obrigado por considerar contribuir para o projeto SaaS Jurídico Preventivo! Este guia irá ajudá-lo a entender como contribuir de forma efetiva.

## 📋 Visão Geral

O SaaS Jurídico é um projeto de código corporativo desenvolvido pela Escórcio Advogados. Aceitamos contribuições de desenvolvedores internos e parceiros autorizados.

## 🎯 Tipos de Contribuição

### 🐛 Report de Bugs

Se você encontrou um bug, por favor:

1. **Verifique se já foi reportado** na [lista de issues](https://github.com/escorcio/juridico-saas/issues)
2. **Use o template de bug report** ao criar uma nova issue
3. **Inclua informações detalhadas**:
   - Passos para reproduzir
   - Comportamento esperado vs atual
   - Screenshots (se aplicável)
   - Versão do sistema
   - Browser/Environment

### 💡 Sugestões de Features

Para sugerir novas funcionalidades:

1. **Verifique o roadmap** para ver se já está planejada
2. **Use o template de feature request**
3. **Descreva detalhadamente**:
   - Problema que resolve
   - Solução proposta
   - Alternativas consideradas
   - Impacto nos usuários

### 🔧 Contribuições de Código

#### Pré-requisitos

- Acesso autorizado ao repositório
- Conhecimento das tecnologias usadas
- Familiaridade com os padrões do projeto

#### Tipos de Contribuição de Código

- **Bug fixes**: Correções de problemas
- **Features**: Novas funcionalidades
- **Performance**: Otimizações
- **Refactoring**: Melhorias de código
- **Tests**: Aumento de cobertura de testes
- **Documentation**: Melhorias na documentação

## 🚀 Processo de Desenvolvimento

### 1. Configuração do Ambiente

```bash
# 1. Fork o repositório (se externo)
git clone https://github.com/escorcio/juridico-saas.git
cd juridico-saas

# 2. Configurar ambiente
cp .env.example .env
make dev-setup

# 3. Executar testes para verificar setup
npm run test:all
```

### 2. Workflow de Desenvolvimento

#### Branch Strategy (Git Flow)

```
main (produção)
├── develop (desenvolvimento)
│   ├── feature/JIRA-123-nova-funcionalidade
│   ├── bugfix/JIRA-456-corrigir-bug
│   ├── hotfix/JIRA-789-bug-critico
│   └── release/v1.2.0
```

#### Convenção de Branches

```bash
# Features
feature/JIRA-123-descricao-breve

# Bug fixes
bugfix/JIRA-456-descricao-do-bug

# Hotfixes (emergencial)
hotfix/JIRA-789-bug-critico

# Releases
release/v1.2.0

# Chores (manutenção)
chore/atualizar-dependencias
```

### 3. Criando uma Branch

```bash
# Partir sempre de develop atualizada
git checkout develop
git pull origin develop

# Criar nova branch
git checkout -b feature/JIRA-123-nova-funcionalidade

# Trabalhar na funcionalidade...
git add .
git commit -m "feat(auth): adicionar autenticação 2FA

Implementa autenticação de dois fatores usando TOTP:
- Adicionar campo 2FA no modelo User
- Criar endpoints para ativar/desativar 2FA
- Implementar verificação no login
- Adicionar testes unitários e integração

Closes JIRA-123"
```

### 4. Commit Guidelines

#### Conventional Commits

Usamos o padrão [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>[optional scope]: <description>

[optional body]

[optional footer(s)]
```

#### Tipos de Commit

- **feat**: Nova funcionalidade
- **fix**: Correção de bug
- **docs**: Mudanças na documentação
- **style**: Formatação, missing semi colons, etc
- **refactor**: Refatoração sem mudança funcional
- **test**: Adicionar ou modificar testes
- **chore**: Manutenção, deps, config, etc
- **perf**: Melhorias de performance
- **ci**: Mudanças no CI/CD

#### Exemplos de Commits

```bash
# Feature
feat(auth): adicionar autenticação 2FA

# Bug fix
fix(complaints): corrigir validação de anexos

# Documentation
docs(api): atualizar documentação de endpoints

# Refactoring
refactor(database): migrar para Prisma ORM

# Tests
test(auth): adicionar testes de integração para login

# Chore
chore(deps): atualizar React para v18
```

### 5. Pull Request Process

#### Checklist Pré-PR

- [ ] **Testes passando**: `npm run test:all`
- [ ] **Linting limpo**: `npm run lint:all`
- [ ] **Type checking**: `npm run type-check`
- [ ] **Build funcionando**: `npm run build:all`
- [ ] **Documentação atualizada**
- [ ] **CHANGELOG.md atualizado** (se necessário)

#### Criando o Pull Request

1. **Push da branch**:
   ```bash
   git push origin feature/JIRA-123-nova-funcionalidade
   ```

2. **Criar PR no GitHub**:
   - Use o template de PR
   - Adicione reviewers obrigatórios
   - Vincule ao ticket do JIRA
   - Adicione labels apropriadas

#### Template de Pull Request

```markdown
## 📝 Descrição

Breve descrição das mudanças implementadas.

## 🎫 Ticket

- JIRA: [JIRA-123](https://escorcio.atlassian.net/browse/JIRA-123)

## 🧪 Tipo de Mudança

- [ ] Bug fix (mudança que corrige um problema)
- [ ] Nova feature (mudança que adiciona funcionalidade)
- [ ] Breaking change (mudança que quebra compatibilidade)
- [ ] Documentação (mudança apenas na documentação)

## ✅ Checklist

- [ ] Testes passando
- [ ] Linting limpo
- [ ] Documentação atualizada
- [ ] Reviewers adicionados
- [ ] Labels aplicadas

## 🧪 Como Testar

1. Fazer checkout da branch
2. Executar `make dev`
3. Navegar para...
4. Verificar que...

## 📸 Screenshots (se aplicável)

## 📋 Notas para Reviewers

Qualquer informação adicional que os reviewers devem saber.
```

### 6. Code Review Process

#### Responsabilidades do Autor

- **Auto-review**: Revisar próprio código antes de submeter
- **Testes**: Garantir cobertura adequada
- **Documentação**: Atualizar docs relacionadas
- **Responder feedbacks**: Responder comentários rapidamente

#### Responsabilidades do Reviewer

- **Funcionalidade**: Verificar se funciona conforme especificado
- **Código**: Verificar qualidade, padrões e boas práticas
- **Testes**: Verificar cobertura e qualidade dos testes
- **Segurança**: Identificar possíveis vulnerabilidades
- **Performance**: Identificar possíveis problemas de performance

#### Critérios de Aprovação

- [ ] **2+ Approvals** de desenvolvedores sênior
- [ ] **Todos os testes passando**
- [ ] **No merge conflicts**
- [ ] **Linting sem erros**
- [ ] **Documentação atualizada**

## 🎨 Padrões de Código

### TypeScript

```typescript
// ✅ Bom
interface UserRepository {
  findById(id: string): Promise<User | null>;
  create(data: CreateUserData): Promise<User>;
  update(id: string, data: UpdateUserData): Promise<User>;
}

class PrismaUserRepository implements UserRepository {
  constructor(private prisma: PrismaClient) {}

  async findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { id }
    });
  }
}

// ❌ Evitar
class UserService {
  constructor(private db: any) {} // any é desencorajado

  async getUser(id) { // sem tipos
    return this.db.user.find(id);
  }
}
```

### React Components

```tsx
// ✅ Bom
interface ComplaintCardProps {
  complaint: Complaint;
  onEdit?: (complaint: Complaint) => void;
  className?: string;
}

export function ComplaintCard({
  complaint,
  onEdit,
  className
}: ComplaintCardProps) {
  const handleEdit = useCallback(() => {
    onEdit?.(complaint);
  }, [complaint, onEdit]);

  return (
    <div className={cn("card", className)}>
      <h3>{complaint.protocol}</h3>
      <p>{complaint.description}</p>
      {onEdit && (
        <Button onClick={handleEdit} variant="outline">
          Editar
        </Button>
      )}
    </div>
  );
}

// ❌ Evitar
export function ComplaintCard(props: any) {
  return (
    <div>
      <h3>{props.complaint.protocol}</h3>
      <button onClick={() => props.onEdit(props.complaint)}>
        Editar
      </button>
    </div>
  );
}
```

### Error Handling

```typescript
// ✅ Bom
class ComplaintService {
  async createComplaint(data: CreateComplaintData): Promise<Result<Complaint, Error>> {
    try {
      const validatedData = await this.validateData(data);
      const complaint = await this.repository.create(validatedData);

      return Ok(complaint);
    } catch (error) {
      if (error instanceof ValidationError) {
        return Err(new BadRequestError(error.message));
      }

      logger.error('Failed to create complaint', { error, data });
      return Err(new InternalServerError('Failed to create complaint'));
    }
  }
}

// ❌ Evitar
class ComplaintService {
  async createComplaint(data: any) {
    const complaint = await this.repository.create(data); // sem validação
    return complaint; // sem error handling
  }
}
```

## 🧪 Testing Standards

### Estrutura de Testes

```typescript
// ✅ Teste bem estruturado
describe('ComplaintService', () => {
  let service: ComplaintService;
  let mockRepository: jest.Mocked<ComplaintRepository>;

  beforeEach(() => {
    mockRepository = createMockRepository();
    service = new ComplaintService(mockRepository);
  });

  describe('createComplaint', () => {
    it('should create complaint with valid data', async () => {
      // Arrange
      const validData = createValidComplaintData();
      const expectedComplaint = createMockComplaint();
      mockRepository.create.mockResolvedValue(expectedComplaint);

      // Act
      const result = await service.createComplaint(validData);

      // Assert
      expect(result.isOk()).toBe(true);
      expect(result.unwrap()).toEqual(expectedComplaint);
      expect(mockRepository.create).toHaveBeenCalledWith(validData);
    });

    it('should return error for invalid data', async () => {
      // Arrange
      const invalidData = createInvalidComplaintData();

      // Act
      const result = await service.createComplaint(invalidData);

      // Assert
      expect(result.isErr()).toBe(true);
      expect(result.unwrapErr()).toBeInstanceOf(ValidationError);
    });
  });
});
```

### Coverage Requirements

- **Unit Tests**: Mínimo 80% de cobertura
- **Integration Tests**: Endpoints principais
- **E2E Tests**: Fluxos críticos de usuário

## 📚 Documentação

### Código Auto-Documentado

```typescript
/**
 * Cria uma nova reclamação no sistema
 *
 * @param data - Dados da reclamação a ser criada
 * @param tenantId - ID da clínica (tenant)
 * @returns Promise que resolve para a reclamação criada
 *
 * @throws {ValidationError} Quando os dados são inválidos
 * @throws {TenantNotFoundError} Quando o tenant não existe
 * @throws {QuotaExceededError} Quando a cota foi excedida
 *
 * @example
 * ```typescript
 * const complaint = await complaintService.create({
 *   patientName: 'João Silva',
 *   description: 'Problema com o tratamento...',
 *   category: 'TREATMENT'
 * }, 'tenant-123');
 * ```
 */
async createComplaint(
  data: CreateComplaintData,
  tenantId: string
): Promise<Complaint> {
  // Implementação...
}
```

### README por Módulo

Cada módulo deve ter um README.md explicando:

- Propósito do módulo
- Como usar
- Exemplos de código
- API disponível

## 🚀 Release Process

### Versionamento Semântico

Seguimos [Semantic Versioning](https://semver.org/):

- **MAJOR** (1.0.0): Breaking changes
- **MINOR** (0.1.0): Novas funcionalidades (compatível)
- **PATCH** (0.0.1): Bug fixes

### Processo de Release

1. **Criar branch de release**:
   ```bash
   git checkout develop
   git checkout -b release/v1.2.0
   ```

2. **Atualizar versão**:
   ```bash
   npm version 1.2.0
   ```

3. **Atualizar CHANGELOG.md**

4. **Criar PR para main**

5. **Deploy automático após merge**

## 🛡️ Segurança

### Security Review

Mudanças que envolvem segurança passam por review adicional:

- Autenticação/Autorização
- Validação de input
- Acesso a dados sensíveis
- Integrações externas
- Configurações

### Vulnerability Disclosure

Para reportar vulnerabilidades:

1. **NÃO criar issue pública**
2. **Enviar email**: security@escorcio.com.br
3. **Incluir detalhes**: Impacto, reprodução, sugestão de fix

## 📞 Contato e Suporte

### Canais de Comunicação

- **Slack**: #juridico-saas-dev
- **Email**: dev@escorcio.com.br
- **GitHub Issues**: Para bugs e features
- **JIRA**: Para tasks e stories

### Time Core

- **Tech Lead**: João Silva (@joao.silva)
- **Senior Developer**: Maria Santos (@maria.santos)
- **DevOps**: Pedro Costa (@pedro.costa)

### Office Hours

- **Daily Standup**: 9:30 (segunda a sexta)
- **Code Review**: 14:00-16:00
- **Architecture Review**: Quinta 16:00

## 📊 Métricas e KPIs

### Métricas de Desenvolvimento

- **Lead Time**: Tempo desde commit até deploy
- **MTTR**: Tempo médio de resolução de bugs
- **Code Review Time**: Tempo médio de review
- **Test Coverage**: Cobertura de testes

### Ferramentas de Monitoramento

- **GitHub Analytics**: PRs, commits, reviews
- **SonarQube**: Qualidade de código
- **JIRA**: Velocity, burndown
- **Sentry**: Error tracking

---

## 📄 Templates

### Bug Report Template

```markdown
**Descrição do Bug**
Descrição clara do que está acontecendo.

**Passos para Reproduzir**
1. Vá para '...'
2. Clique em '....'
3. Role para baixo até '....'
4. Veja o erro

**Comportamento Esperado**
Descrição do que deveria acontecer.

**Screenshots**
Se aplicável, adicione screenshots.

**Environment:**
 - OS: [e.g. iOS]
 - Browser [e.g. chrome, safari]
 - Version [e.g. 22]

**Contexto Adicional**
Qualquer outra informação sobre o problema.
```

### Feature Request Template

```markdown
**Sua feature request está relacionada a um problema?**
Descrição clara do problema. Ex: Eu sempre fico frustrado quando [...]

**Descreva a solução que você gostaria**
Descrição clara da solução desejada.

**Descreva alternativas consideradas**
Outras soluções ou features consideradas.

**Contexto Adicional**
Screenshots, mockups, ou outros contextos.
```

---

Obrigado por contribuir para o SaaS Jurídico! 🚀