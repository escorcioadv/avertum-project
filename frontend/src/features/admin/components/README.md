# Admin Components

Este diretório contém os componentes específicos para a área administrativa do sistema.

## NewTenantModal

O componente `NewTenantModal` é um modal completo para criação de novas clínicas/tenants no sistema.

### Características:

- **Validação completa** com Yup schema validation
- **Campos obrigatórios**: Nome, email, email do admin, telefone, CNPJ, endereço completo
- **Formatação automática**: Telefone, CNPJ e CEP são formatados automaticamente
- **Validação CNPJ**: Segue o padrão brasileiro 00.000.000/0000-00
- **Seleção de plano**: Basic, Standard, Premium, Enterprise
- **Status configurável**: Ativo, Trial, Suspenso
- **Trial period**: Quando status = Trial, permite definir data de fim
- **Interface responsiva**: Funciona em desktop e mobile

### Uso:

```tsx
import { NewTenantModal } from '../features/admin/components/new-tenant-modal'
import { createTenant } from '../services/admin'

const [isModalOpen, setIsModalOpen] = useState(false)
const [isLoading, setIsLoading] = useState(false)

const handleSave = async (tenantData) => {
  setIsLoading(true)
  try {
    await createTenant(tenantData)
    // Handle success
  } catch (error) {
    // Handle error
  } finally {
    setIsLoading(false)
  }
}

<NewTenantModal
  isOpen={isModalOpen}
  onClose={() => setIsModalOpen(false)}
  onSave={handleSave}
  isLoading={isLoading}
/>
```

### API Integration

O modal está integrado com a API através do serviço `admin.ts`:

- **Endpoint**: `POST /api/admin/tenants`
- **Autenticação**: Requer permissões de SUPER_ADMIN
- **Resposta**: Retorna dados do tenant criado

### Campos do Formulário:

#### Informações da Clínica
- **Nome** (obrigatório): Nome da clínica
- **CNPJ** (obrigatório): Formato 00.000.000/0000-00
- **Email** (obrigatório): Email da clínica
- **Email Admin** (obrigatório): Email do administrador
- **Telefone** (obrigatório): Formato (11) 99999-9999

#### Endereço
- **Rua** (obrigatório)
- **Número** (obrigatório)
- **Complemento** (opcional)
- **Bairro** (obrigatório)
- **Cidade** (obrigatório)
- **Estado** (obrigatório): Select com todos os estados brasileiros
- **CEP** (obrigatório): Formato 00000-000

#### Configurações
- **Plano** (obrigatório): Basic, Standard, Premium, Enterprise
- **Status** (obrigatório): ACTIVE, TRIAL, SUSPENDED
- **Data fim Trial** (condicional): Obrigatório se status = TRIAL

### Integração com AdminTenantsPage

O modal está integrado na página `admin-tenants-page.tsx`:

1. Botão "Nova Clínica" abre o modal
2. Submit chama a API de criação
3. Sucesso: Adiciona tenant à tabela e mostra toast de sucesso
4. Erro: Mostra toast de erro com mensagem da API