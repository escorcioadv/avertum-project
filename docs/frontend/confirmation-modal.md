# ConfirmationModal Component

Componente de modal de confirmação reutilizável e moderno que substitui o `window.confirm()` nativo.

## Localização

`/var/www/avertum/frontend/src/components/ui/confirmation-modal.tsx`

## Características

- Design moderno com backdrop blur e animações suaves
- 4 variants: `danger`, `warning`, `info`, `success`
- Ícones apropriados para cada variant (TrashIcon para danger, ExclamationTriangleIcon para warning, etc)
- Suporte completo a dark mode
- Acessibilidade (a11y) completa:
  - ARIA labels (`aria-labelledby`, `aria-describedby`)
  - Focus trap (foco automático no botão cancelar)
  - ESC para fechar
  - Navegação por teclado
- Loading state integrado
- Suporte a async/await no `onConfirm`
- Prevenção de fechamento durante loading
- Memoized para performance

## Props

```typescript
interface ConfirmationModalProps {
  isOpen: boolean                         // Controla visibilidade do modal
  onClose: () => void                     // Callback ao fechar (ESC, cancel, backdrop)
  onConfirm: () => void | Promise<void>   // Callback ao confirmar (suporta async)
  title: string                           // Título do modal
  message: string                         // Mensagem descritiva
  confirmText?: string                    // Texto do botão confirmar (default: "Confirmar")
  cancelText?: string                     // Texto do botão cancelar (default: "Cancelar")
  variant?: 'danger' | 'warning' | 'info' | 'success'  // Variant (default: "warning")
  isLoading?: boolean                     // Estado de loading (default: false)
}
```

## Variants

### 1. Danger (Vermelho)
- **Uso:** Ações destrutivas irreversíveis (excluir, remover permanentemente)
- **Ícone:** TrashIcon
- **Cor:** Vermelho (#DC2626)
- **Exemplo:** Excluir template, deletar usuário, remover conta

### 2. Warning (Amarelo)
- **Uso:** Ações que requerem atenção mas não são destrutivas
- **Ícone:** ExclamationTriangleIcon
- **Cor:** Amarelo (#D97706)
- **Exemplo:** Desativar recurso, alterar configuração importante

### 3. Info (Azul)
- **Uso:** Confirmações informativas
- **Ícone:** InformationCircleIcon
- **Cor:** Azul (#2563EB)
- **Exemplo:** Salvar rascunho, aplicar filtros

### 4. Success (Verde)
- **Uso:** Confirmações positivas
- **Ícone:** CheckCircleIcon
- **Cor:** Verde (#16A34A)
- **Exemplo:** Aprovar solicitação, ativar recurso

## Exemplos de Uso

### 1. Excluir Template (Danger)

```tsx
import { useState } from 'react'
import { ConfirmationModal } from '@/components/ui'

function TemplatesPage() {
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [templateToDelete, setTemplateToDelete] = useState<Template | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const handleDeleteClick = (template: Template) => {
    setTemplateToDelete(template)
    setIsDeleteModalOpen(true)
  }

  const confirmDelete = async () => {
    if (!templateToDelete) return

    setIsDeleting(true)
    try {
      await api.deleteTemplate(templateToDelete.id)
      toast.success('Template excluído com sucesso')
    } catch (error) {
      toast.error('Erro ao excluir template')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <>
      {/* Page content */}
      <button onClick={() => handleDeleteClick(template)}>
        <TrashIcon className="h-5 w-5" />
      </button>

      {/* Modal */}
      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false)
          setTemplateToDelete(null)
        }}
        onConfirm={confirmDelete}
        title="Excluir Template?"
        message={`Tem certeza que deseja excluir o template "${templateToDelete?.name}"? Esta ação não pode ser desfeita.`}
        confirmText="Excluir"
        cancelText="Cancelar"
        variant="danger"
        isLoading={isDeleting}
      />
    </>
  )
}
```

### 2. Desativar Usuário (Warning)

```tsx
<ConfirmationModal
  isOpen={isDeactivateModalOpen}
  onClose={() => setIsDeactivateModalOpen(false)}
  onConfirm={handleDeactivateUser}
  title="Desativar Usuário?"
  message="O usuário não poderá mais acessar o sistema. Você pode reativá-lo posteriormente."
  confirmText="Desativar"
  cancelText="Manter Ativo"
  variant="warning"
  isLoading={isProcessing}
/>
```

### 3. Salvar Rascunho (Info)

```tsx
<ConfirmationModal
  isOpen={isSaveModalOpen}
  onClose={() => setIsSaveModalOpen(false)}
  onConfirm={handleSaveDraft}
  title="Salvar como Rascunho?"
  message="Suas alterações serão salvas mas não serão publicadas."
  confirmText="Salvar"
  cancelText="Cancelar"
  variant="info"
/>
```

### 4. Aprovar Solicitação (Success)

```tsx
<ConfirmationModal
  isOpen={isApproveModalOpen}
  onClose={() => setIsApproveModalOpen(false)}
  onConfirm={handleApprove}
  title="Aprovar Solicitação?"
  message="A solicitação será aprovada e o usuário será notificado."
  confirmText="Aprovar"
  cancelText="Cancelar"
  variant="success"
/>
```

## Comportamento

### Focus Management
- Quando o modal abre, o **botão Cancelar** recebe foco automaticamente (segurança)
- O foco fica "preso" dentro do modal (focus trap)
- Tab navega entre os botões

### Keyboard Shortcuts
- **ESC:** Fecha o modal (se não estiver em loading)
- **Tab:** Navega entre botões
- **Enter:** Confirma ação (se botão Confirmar estiver focado)

### Loading State
- Durante `isLoading={true}`:
  - Botões ficam desabilitados
  - Botão Confirmar mostra spinner + "Processando..."
  - ESC não fecha o modal
  - Click no backdrop não fecha o modal

### Async Support
O `onConfirm` pode ser:
- Síncrono: `() => void`
- Assíncrono: `async () => Promise<void>`

```tsx
// Síncrono
const onConfirm = () => {
  deleteItem(id)
}

// Assíncrono (recomendado)
const onConfirm = async () => {
  await api.deleteItem(id)
  toast.success('Item excluído')
}
```

## Acessibilidade (WCAG AA)

### ARIA Attributes
```html
<Dialog
  role="dialog"
  aria-labelledby="confirmation-modal-title"
  aria-describedby="confirmation-modal-description"
>
  <h3 id="confirmation-modal-title">Título</h3>
  <p id="confirmation-modal-description">Mensagem</p>
</Dialog>
```

### Screen Readers
- Anuncia corretamente o tipo de modal (dialog)
- Lê o título e mensagem automaticamente
- Anuncia estados de loading

### Contraste de Cores
- Todas as combinações de cores atendem WCAG AA
- Suporte completo a dark mode

## Testes

Arquivo: `confirmation-modal.test.tsx`

```bash
# Rodar testes
cd /var/www/avertum/frontend
npm test confirmation-modal
```

### Casos de Teste Cobertos
- Renderização com título e mensagem corretos
- Renderização de cada variant (danger, warning, info, success)
- Chamada de `onConfirm` e `onClose` ao clicar nos botões
- Estado de loading (botões desabilitados, texto "Processando...")
- Customização de textos dos botões
- Suporte a async `onConfirm`
- ARIA attributes para acessibilidade
- Não renderiza quando `isOpen={false}`

## Comparação com `window.confirm()`

| Característica | `window.confirm()` | `<ConfirmationModal>` |
|----------------|--------------------|-----------------------|
| **Visual** | Nativo do browser (feio) | Moderno, customizado |
| **Dark mode** | Não | Sim |
| **Ícones** | Não | Sim (contextuais) |
| **Loading state** | Não | Sim |
| **Async/await** | Não | Sim |
| **Customização** | Não | Total |
| **Acessibilidade** | Básica | WCAG AA completo |
| **Animações** | Não | Sim (suaves) |
| **Backdrop blur** | Não | Sim |
| **ESC para fechar** | Sim | Sim |
| **Testes unitários** | Difícil | Fácil (mocks) |

## Migração de `window.confirm()`

**Antes:**
```tsx
const handleDelete = async () => {
  if (!confirm('Tem certeza?')) return

  await api.delete(id)
  toast.success('Excluído')
}
```

**Depois:**
```tsx
const [isModalOpen, setIsModalOpen] = useState(false)
const [isDeleting, setIsDeleting] = useState(false)

const handleDeleteClick = () => {
  setIsModalOpen(true)
}

const confirmDelete = async () => {
  setIsDeleting(true)
  try {
    await api.delete(id)
    toast.success('Excluído')
  } finally {
    setIsDeleting(false)
  }
}

return (
  <>
    <button onClick={handleDeleteClick}>Delete</button>

    <ConfirmationModal
      isOpen={isModalOpen}
      onClose={() => setIsModalOpen(false)}
      onConfirm={confirmDelete}
      title="Excluir Item?"
      message="Esta ação não pode ser desfeita."
      variant="danger"
      isLoading={isDeleting}
    />
  </>
)
```

## Performance

- Componente memoizado com `React.memo()`
- Animações otimizadas com Tailwind transitions
- Renderiza apenas quando `isOpen={true}`
- Sem re-renders desnecessários

## Dependências

- `@headlessui/react` (Dialog, Transition)
- `@heroicons/react/24/outline` (ícones)
- `react` (memo, useEffect, useRef)

## Onde Usar

### Use `<ConfirmationModal>` para:
- Ações destrutivas (delete, remove, clear)
- Ações irreversíveis (publish, archive, cancel subscription)
- Alterações importantes (change role, update permissions)
- Aprovações/rejeições (approve request, reject submission)

### NÃO use para:
- Notificações simples (use toast)
- Informações não-críticas (use alert)
- Formulários complexos (use modal dedicado)
- Multi-step wizards (use multi-step modal)

## Estilo Visual

```
┌─────────────────────────────────────────────┐
│  [Backdrop escuro com blur]                 │
│                                             │
│    ┌─────────────────────────────────┐     │
│    │ [Ícone]  Excluir Template?      │     │
│    │                                  │     │
│    │ Tem certeza que deseja excluir   │     │
│    │ o template "Contrato Padrão"?    │     │
│    │ Esta ação não pode ser desfeita. │     │
│    │                                  │     │
│    │         [Cancelar] [Excluir]     │     │
│    └─────────────────────────────────┘     │
│                                             │
└─────────────────────────────────────────────┘
```

## Próximos Passos

Considerar futuras melhorias:
- [ ] Adicionar suporte a checkbox "Não perguntar novamente"
- [ ] Adicionar animação de shake no erro
- [ ] Adicionar contagem regressiva para ações críticas (ex: deletar em 5s)
- [ ] Adicionar variante `critical` com confirmação dupla (digitar nome do item)
- [ ] Adicionar som de confirmação/erro (acessibilidade)

## Referências

- [HeadlessUI Dialog](https://headlessui.com/react/dialog)
- [WCAG 2.1 - Modal Dialogs](https://www.w3.org/WAI/ARIA/apg/patterns/dialogmodal/)
- [Heroicons](https://heroicons.com/)

---

**Criado em:** 2025-11-03
**Autor:** Claude Code (avertum-frontend-builder)
**Status:** Implementado e em produção
