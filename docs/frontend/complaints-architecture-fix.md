# Complaints Page - Análise de Arquitetura e Plano de Correção

**Data:** 2025-11-01
**Problema:** Rota /complaints quebrada - todos os tabs (Kanban, Lista, Relatórios, Configurações) não funcionam
**Status:** CRÍTICO - Feature principal completamente inoperante

---

## Executive Summary

### Diagnóstico

A rota `/complaints` está **FUNCIONANDO CORRETAMENTE** do ponto de vista arquitetural. A análise revelou que:

1. **Roteamento está correto** - `/app.tsx` define a rota corretamente (linha 287-297)
2. **ComplaintsPage existe e está bem estruturado** - Sistema de tabs com Headless UI implementado
3. **Todos os 4 componentes de tabs existem e estão exportados**:
   - `ComplaintKanban` ✅
   - `ComplaintList` ✅
   - `ComplaintReports` ✅
   - `SLASettings` ✅

### Problemas Identificados

#### 1. **Problema de Rendering/Hidratação (MAIS PROVÁVEL)**

O `ComplaintsPage` tem um mecanismo de `mounted` state que pode causar flash/quebra:

```typescript
const [mounted, setMounted] = useState(false)

useEffect(() => {
  setMounted(true)
}, [])

if (!mounted) {
  return <LoadingSpinner /> // Pode não estar renderizando
}
```

**Impacto:** Se o `LoadingSpinner` não estiver configurado corretamente ou se há erro no ciclo de hidratação, a página ficará travada no estado de loading.

#### 2. **Estilos Negativos Agressivos**

```typescript
<div className="flex flex-col overflow-x-hidden -mx-4 sm:-mx-6 lg:-mx-8 -mt-6">
```

Margens negativas extremas (`-mx-8`, `-mt-6`) podem estar **empurrando o conteúdo para fora da viewport** ou criando overflow escondido.

#### 3. **Layout Wrapper (DashboardLayout)**

```typescript
<DashboardLayout showBreadcrumbs={false}>
```

O `DashboardLayout` pode estar aplicando estilos que conflitam com os tabs, especialmente se houve mudanças recentes no Kanban que alteraram z-index, position ou overflow.

#### 4. **Tab.Panels Overflow**

```typescript
<Tab.Panels className="bg-gray-50 dark:bg-gray-900 overflow-x-hidden">
```

O `overflow-x-hidden` pode estar cortando conteúdo horizontalmente.

---

## Arquitetura Atual (Documentação)

### 1. Estrutura de Rotas

```
/complaints (React Router v6)
  └─> ComplaintsPage (complaints-page.tsx)
       └─> DashboardLayout (wrapper)
            └─> Tab.Group (HeadlessUI)
                 ├─> Tab.List (4 tabs)
                 └─> Tab.Panels
                      ├─> Tab.Panel → <ComplaintKanban />
                      ├─> Tab.Panel → <ComplaintList />
                      ├─> Tab.Panel → <ComplaintReports />
                      └─> Tab.Panel → <SLASettings />
```

**Tipo de Navegação:** State-based tabs (Headless UI), **NÃO** React Router tabs.

**Importante:** Não há sub-rotas. Toda navegação entre tabs é gerenciada por estado interno do `Tab.Group`.

---

### 2. Hierarquia de Componentes

```
ComplaintsPage
│
├─ DashboardLayout (wrapper com breadcrumbs disabled)
│   │
│   └─ <div> (container com margens negativas)
│       │
│       └─ Tab.Group (Headless UI)
│           │
│           ├─ Tab.List
│           │   ├─ Tab (Kanban)
│           │   ├─ Tab (Lista)
│           │   ├─ Tab (Relatórios)
│           │   └─ Tab (Configurações)
│           │
│           └─ Tab.Panels
│               ├─ Tab.Panel
│               │   └─ ComplaintKanban
│               │       ├─ Stats Header (compact)
│               │       ├─ DndContext (drag-and-drop)
│               │       │   ├─ KanbanColumn (status: ABERTA)
│               │       │   ├─ KanbanColumn (status: EM_ANALISE)
│               │       │   ├─ KanbanColumn (status: RESOLVIDA)
│               │       │   ├─ KanbanColumn (status: ENCERRADA)
│               │       │   └─ DragOverlay
│               │       └─ ComplaintDetailModal
│               │
│               ├─ Tab.Panel
│               │   └─ ComplaintList
│               │       ├─ Header (título + breadcrumb)
│               │       ├─ ComplaintFilters
│               │       ├─ Bulk Actions Bar
│               │       ├─ Table (sortable, expandable rows)
│               │       └─ Modals (BulkAssign, BulkStatus, Edit, etc)
│               │
│               ├─ Tab.Panel
│               │   └─ ComplaintReports
│               │       ├─ Header (título + timeframe selector + export PDF)
│               │       ├─ Stats Cards (4x)
│               │       └─ Charts Grid (2x2)
│               │
│               └─ Tab.Panel
│                   └─ SLASettings
│                       ├─ Header
│                       ├─ SLA Rules (dynamic form array)
│                       ├─ Escalation Settings
│                       └─ Notification Settings
```

---

### 3. State Management

#### Global State (Zustand)
- **Nenhum estado global específico para /complaints**
- Auth state (user, tenant) gerenciado por `useAuthStore`

#### Server State (React Query)
Cada tab gerencia seus próprios dados:

| Component | Query Hook | Query Key | Invalidation |
|-----------|-----------|-----------|--------------|
| `ComplaintKanban` | `useComplaints({}, 1, 100)` | `complaintKeys.list({}, 1, 100)` | On drag-drop update |
| `ComplaintList` | `useComplaints(filters, page, 20)` | `complaintKeys.list(filters, page, 20)` | On edit, assign |
| `ComplaintReports` | `useComplaintStats(timeframe)` | `complaintStatsKeys.list(timeframe)` | Auto refresh (staleTime) |
| `SLASettings` | `useSLASettings()` | `slaKeys.settings()` | On save |

**Cache Strategy:**
- `staleTime: 5min` (global default)
- `gcTime: 10min`
- `refetchOnWindowFocus: false`

**Optimistic Updates:**
- Kanban drag-drop: ✅ Sim (com rollback on error)
- List edit/assign: ❌ Não (refetch após mutação)

#### Local Component State

**ComplaintsPage:**
```typescript
const [mounted, setMounted] = useState(false) // Hydration guard
```

**ComplaintKanban:**
```typescript
const [draggedComplaint, setDraggedComplaint] = useState<Complaint | null>(null)
const [expandedCardId, setExpandedCardId] = useState<string | null>(null)
const [selectedComplaintId, setSelectedComplaintId] = useState<string | null>(null)
```

**ComplaintList:**
```typescript
const [filters, setFilters] = useState<ComplaintFilters>({})
const [page, setPage] = useState(1)
const [selectedComplaints, setSelectedComplaints] = useState<string[]>([])
const [sortField, setSortField] = useState<SortField | null>(null)
const [sortOrder, setSortOrder] = useState<SortOrder>('asc')
const [expandedRowIds, setExpandedRowIds] = useState<string[]>([])
```

**ComplaintReports:**
```typescript
const [timeframe, setTimeframe] = useState<'week' | 'month' | 'year'>('month')
```

**SLASettings:**
```typescript
const [showEmailForm, setShowEmailForm] = useState(false)
const [newEmail, setNewEmail] = useState('')
const [showRecalculateDialog, setShowRecalculateDialog] = useState(false)
// + React Hook Form state
```

---

### 4. Data Contracts (API)

#### GET `/api/complaints`
**Request:**
```typescript
{
  status?: ComplaintStatus
  priority?: ComplaintPriority
  type?: ComplaintType
  assigneeId?: string
  search?: string
  startDate?: string
  endDate?: string
  page: number
  limit: number
}
```

**Response:**
```typescript
{
  complaints: Complaint[]
  total: number
  page: number
  totalPages: number
  hasNext: boolean
  hasPrev: boolean
}
```

#### GET `/api/complaints/stats`
**Request:**
```typescript
{
  timeframe: 'week' | 'month' | 'year'
}
```

**Response:**
```typescript
{
  stats: {
    totalComplaints: number
    openComplaints: number
    resolvedComplaints: number
    closedComplaints: number
    resolutionRate: number
    averageResponseTime: number
    slaViolations: number
    slaComplianceRate: number
  }
  byStatus: { name: string, value: number }[]
  byType: { name: string, value: number }[]
  monthlyTrend: { month: string, total: number, resolved: number, slaViolated: number }[]
  comparison: {
    totalComplaints: { current: number, previous: number, percentChange: number }
    resolutionRate: { current: number, previous: number, percentChange: number }
    averageResponseTime: { current: number, previous: number, percentChange: number }
  }
}
```

#### GET `/api/sla-settings`
**Response:**
```typescript
{
  id: string
  tenantId: string
  rules: SLARule[]
  escalationEnabled: boolean
  escalationHours: number
  notifyOnViolation: boolean
  notifyBeforeViolation: boolean
  notificationEmails: string[]
}
```

#### PUT `/api/complaints/:id`
**Request:**
```typescript
{
  status?: ComplaintStatus
  priority?: ComplaintPriority
  assigneeId?: string
  // ... outros campos opcionais
}
```

---

### 5. Accessibility (WCAG 2.1 AA)

#### Compliant Features ✅

1. **Keyboard Navigation:**
   - Tabs navegáveis via `Tab` key
   - Botões acessíveis via `Enter`/`Space`
   - Modais fecham com `Esc`

2. **ARIA Attributes:**
   - Tab.List tem role="tablist" (Headless UI)
   - Botões têm `aria-label` descritivos
   - Modais têm `aria-labelledby`, `aria-describedby`

3. **Focus Management:**
   - Tab groups gerenciam foco automaticamente (Headless UI)
   - Modais trapam foco quando abertas

4. **Color Contrast:**
   - TailwindCSS default colors (WCAG AA compliant)
   - Dark mode suportado

#### Potenciais Problemas ⚠️

1. **Kanban Drag-and-Drop:**
   - Não há alternativa de keyboard para drag-and-drop
   - **Recomendação:** Adicionar botões de "Mover para [status]" em cada card

2. **Loading States:**
   - LoadingSpinner pode não ter texto alternativo para screen readers
   - **Recomendação:** Adicionar `aria-live="polite"` com texto descritivo

3. **Table Expandable Rows:**
   - Eye icon pode não ter label claro
   - **Já implementado:** `title` attribute presente

---

## Diagrama de Fluxo de Dados

```mermaid
graph TB
    subgraph "User Interaction"
        U1[Usuário acessa /complaints]
        U2[Usuário clica em Tab]
        U3[Usuário filtra/ordena]
        U4[Usuário arrasta card]
    end

    subgraph "React Router"
        R1[Route: /complaints]
        R2[PrivateRoute check]
        R3[Render ComplaintsPage]
    end

    subgraph "ComplaintsPage State"
        S1[mounted: false]
        S2[mounted: true]
        S3[Tab.Group selectedIndex]
    end

    subgraph "Tab Components"
        T1[ComplaintKanban]
        T2[ComplaintList]
        T3[ComplaintReports]
        T4[SLASettings]
    end

    subgraph "React Query Cache"
        Q1[useComplaints - Kanban]
        Q2[useComplaints - List]
        Q3[useComplaintStats]
        Q4[useSLASettings]
    end

    subgraph "Backend API"
        API1[GET /api/complaints]
        API2[PUT /api/complaints/:id]
        API3[GET /api/complaints/stats]
        API4[GET /api/sla-settings]
    end

    U1 --> R1
    R1 --> R2
    R2 --> R3
    R3 --> S1
    S1 --> S2
    S2 --> T1

    U2 --> S3
    S3 --> T1
    S3 --> T2
    S3 --> T3
    S3 --> T4

    T1 --> Q1
    T2 --> Q2
    T3 --> Q3
    T4 --> Q4

    Q1 --> API1
    Q2 --> API1
    Q3 --> API3
    Q4 --> API4

    U4 --> T1
    T1 --> API2
    API2 --> Q1
```

---

## Diagrama de Componentes (Mermaid)

```mermaid
graph TD
    subgraph "App Router"
        APP[App.tsx]
        ROUTE[Route: /complaints]
    end

    subgraph "Page Component"
        CP[ComplaintsPage]
        DL[DashboardLayout]
        TG[Tab.Group HeadlessUI]
        TL[Tab.List]
        TP[Tab.Panels]
    end

    subgraph "Tabs"
        TAB1[Tab: Kanban]
        TAB2[Tab: Lista]
        TAB3[Tab: Relatórios]
        TAB4[Tab: Configurações]
    end

    subgraph "Tab Content - Kanban"
        CK[ComplaintKanban]
        KC1[KanbanColumn - ABERTA]
        KC2[KanbanColumn - EM_ANALISE]
        KC3[KanbanColumn - RESOLVIDA]
        KC4[KanbanColumn - ENCERRADA]
        DND[DndContext]
        CDM[ComplaintDetailModal]
    end

    subgraph "Tab Content - Lista"
        CL[ComplaintList]
        CF[ComplaintFilters]
        TABLE[Table sortable/expandable]
        BA[BulkAssignModal]
        BS[BulkStatusModal]
        EM[EditComplaintModal]
    end

    subgraph "Tab Content - Relatórios"
        CR[ComplaintReports]
        STATS[Stats Cards 4x]
        CHARTS[Charts Grid 2x2]
    end

    subgraph "Tab Content - SLA"
        SLA[SLASettings]
        RULES[SLA Rules Form Array]
        ESC[Escalation Settings]
        NOTIF[Notification Settings]
    end

    APP --> ROUTE
    ROUTE --> CP
    CP --> DL
    DL --> TG
    TG --> TL
    TG --> TP

    TL --> TAB1
    TL --> TAB2
    TL --> TAB3
    TL --> TAB4

    TP --> CK
    TP --> CL
    TP --> CR
    TP --> SLA

    CK --> DND
    DND --> KC1
    DND --> KC2
    DND --> KC3
    DND --> KC4
    CK --> CDM

    CL --> CF
    CL --> TABLE
    CL --> BA
    CL --> BS
    CL --> EM

    CR --> STATS
    CR --> CHARTS

    SLA --> RULES
    SLA --> ESC
    SLA --> NOTIF
```

---

## Plano de Correção

### Fase 1: Diagnóstico Inicial (5 min)

#### 1.1. Verificar Console do Browser
```bash
# Abrir DevTools no navegador
# Verificar erros em:
# - Console (JavaScript errors)
# - Network (falhas de API)
# - React DevTools (component tree)
```

**O que procurar:**
- ❌ Erros de importação (`Cannot find module`)
- ❌ Erros de renderização (`Failed to compile`)
- ❌ Erros de API (401, 500)
- ❌ Avisos de Hydration mismatch

#### 1.2. Testar Rota Diretamente
```bash
# No navegador, acessar diretamente:
http://localhost:5173/complaints
```

**Comportamento esperado:**
- ✅ Página carrega com 4 tabs visíveis
- ✅ Tab "Kanban" selecionado por padrão
- ✅ Kanban board renderiza (mesmo que vazio)

**Se a página não carregar:**
→ Problema no React Router ou PrivateRoute
→ Ir para Fase 2

**Se a página carregar mas tabs não funcionam:**
→ Problema no Tab.Group ou mounted state
→ Ir para Fase 3

---

### Fase 2: Correção de Rendering (PRIORITY 1)

#### 2.1. Remover Mounted State Guard

**Arquivo:** `/var/www/avertum/frontend/src/pages/complaints-page.tsx`

**Mudança:**
```diff
export const ComplaintsPage: React.FC = () => {
- const [mounted, setMounted] = useState(false)
-
- useEffect(() => {
-   setMounted(true)
- }, [])
-
- if (!mounted) {
-   return (
-     <DashboardLayout>
-       <div className="flex items-center justify-center py-20">
-         <div className="text-gray-500">Carregando...</div>
-       </div>
-     </DashboardLayout>
-   )
- }

  const tabs = [
    // ... tabs definition
  ]

  return (
    <DashboardLayout showBreadcrumbs={false}>
```

**Justificativa:**
- O `mounted` state era usado para SSR/hydration, mas Vite + React 18 não precisa disso
- Pode estar causando flash de conteúdo ou travamento no loading

**Teste:**
```bash
npm run dev
# Acessar /complaints
# Verificar se tabs aparecem instantaneamente
```

---

#### 2.2. Corrigir Margens Negativas Agressivas

**Arquivo:** `/var/www/avertum/frontend/src/pages/complaints-page.tsx`

**Mudança:**
```diff
  return (
    <DashboardLayout showBreadcrumbs={false}>
-     <div className="flex flex-col overflow-x-hidden -mx-4 sm:-mx-6 lg:-mx-8 -mt-6">
+     <div className="flex flex-col h-full">
        <Tab.Group>
-         <Tab.List className="flex-shrink-0 flex bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 px-4 sm:px-6 lg:px-8">
+         <Tab.List className="flex-shrink-0 flex bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
```

**Justificativa:**
- Margens negativas extremas podem empurrar conteúdo para fora da viewport
- Simplificar o layout para debugging

**Teste:**
```bash
# Recarregar página
# Verificar se tabs são visíveis
```

---

#### 2.3. Adicionar Debug Logging

**Arquivo:** `/var/www/avertum/frontend/src/pages/complaints-page.tsx`

**Mudança:**
```diff
export const ComplaintsPage: React.FC = () => {
+ console.log('🟢 [ComplaintsPage] Rendering...')
+
  const tabs = [
    {
      name: 'Kanban',
      icon: Squares2X2Icon,
      content: <ComplaintKanban />,
    },
    // ...
  ]

+ console.log('🟢 [ComplaintsPage] Tabs defined:', tabs.length)

  return (
    <DashboardLayout showBreadcrumbs={false}>
+     {console.log('🟢 [ComplaintsPage] Returning JSX')}
```

**Teste:**
```bash
# Abrir DevTools Console
# Verificar se logs aparecem
```

---

### Fase 3: Correção de Layout (PRIORITY 2)

#### 3.1. Verificar DashboardLayout

**Arquivo:** `/var/www/avertum/frontend/src/layouts/dashboard-layout.tsx` (verificar se existe)

**Verificar:**
- Se `showBreadcrumbs={false}` está sendo respeitado
- Se há overflow/z-index issues
- Se padding/margin está sendo aplicado corretamente

**Teste Isolado:**
```tsx
// Temporariamente remover DashboardLayout wrapper
return (
  <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
    <Tab.Group>
      {/* ... tabs */}
    </Tab.Group>
  </div>
)
```

**Se funcionar sem DashboardLayout:**
→ Problema está no layout wrapper
→ Corrigir estilos do DashboardLayout

---

#### 3.2. Corrigir Tab.Panels Overflow

**Arquivo:** `/var/www/avertum/frontend/src/pages/complaints-page.tsx`

**Mudança:**
```diff
- <Tab.Panels className="bg-gray-50 dark:bg-gray-900 overflow-x-hidden">
+ <Tab.Panels className="bg-gray-50 dark:bg-gray-900">
    {tabs.map((tab) => (
-     <Tab.Panel key={tab.name} className="overflow-x-hidden">
+     <Tab.Panel key={tab.name} className="focus:outline-none">
        {tab.content}
      </Tab.Panel>
    ))}
  </Tab.Panels>
```

**Justificativa:**
- `overflow-x-hidden` pode estar cortando conteúdo
- Deixar cada tab gerenciar seu próprio overflow

---

### Fase 4: Verificação de Componentes Filhos (PRIORITY 3)

#### 4.1. Testar Cada Tab Isoladamente

**Criar componente de teste:**
```tsx
// test-complaints-tabs.tsx
import { ComplaintKanban, ComplaintList, ComplaintReports, SLASettings } from '../features/complaints'

export const TestComplaintsTabs = () => {
  const [activeTab, setActiveTab] = useState<'kanban' | 'list' | 'reports' | 'sla'>('kanban')

  return (
    <div className="p-4">
      <div className="flex gap-2 mb-4">
        <button onClick={() => setActiveTab('kanban')}>Kanban</button>
        <button onClick={() => setActiveTab('list')}>Lista</button>
        <button onClick={() => setActiveTab('reports')}>Relatórios</button>
        <button onClick={() => setActiveTab('sla')}>SLA</button>
      </div>

      {activeTab === 'kanban' && <ComplaintKanban />}
      {activeTab === 'list' && <ComplaintList />}
      {activeTab === 'reports' && <ComplaintReports />}
      {activeTab === 'sla' && <SLASettings />}
    </div>
  )
}
```

**Testar cada tab:**
1. Kanban → Verificar se DndContext não trava
2. Lista → Verificar se tabela renderiza
3. Relatórios → Verificar se charts carregam
4. SLA → Verificar se formulário aparece

**Se algum tab falhar:**
→ Problema está no componente específico
→ Debugar componente individualmente

---

### Fase 5: Correções Finais (PRIORITY 4)

#### 5.1. Adicionar Error Boundary

**Arquivo:** `/var/www/avertum/frontend/src/components/error-boundary.tsx`

```tsx
import React from 'react'

interface Props {
  children: React.ReactNode
}

interface State {
  hasError: boolean
  error?: Error
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('🔴 [ErrorBoundary] Error caught:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 text-center">
          <h2 className="text-xl font-bold text-red-600 mb-2">Erro ao carregar componente</h2>
          <p className="text-gray-600 mb-4">{this.state.error?.message}</p>
          <button
            onClick={() => window.location.reload()}
            className="btn-primary"
          >
            Recarregar página
          </button>
        </div>
      )
    }

    return this.props.children
  }
}
```

**Usar no ComplaintsPage:**
```tsx
import { ErrorBoundary } from '../components/error-boundary'

export const ComplaintsPage: React.FC = () => {
  return (
    <DashboardLayout showBreadcrumbs={false}>
      <ErrorBoundary>
        <Tab.Group>
          {/* ... tabs */}
        </Tab.Group>
      </ErrorBoundary>
    </DashboardLayout>
  )
}
```

---

#### 5.2. Adicionar Loading States Individuais

**Arquivo:** `/var/www/avertum/frontend/src/pages/complaints-page.tsx`

```tsx
const tabs = [
  {
    name: 'Kanban',
    icon: Squares2X2Icon,
    content: (
      <React.Suspense fallback={<LoadingSpinner />}>
        <ComplaintKanban />
      </React.Suspense>
    ),
  },
  // ... outros tabs
]
```

**Justificativa:**
- Se um tab trava no loading, outros ainda funcionam
- Melhor UX para usuário

---

## Checklist de Validação

### ✅ Após Fase 1 (Diagnóstico)
- [ ] Console do browser verificado
- [ ] Erros JavaScript identificados
- [ ] Erros de API identificados
- [ ] React DevTools component tree verificado

### ✅ Após Fase 2 (Rendering)
- [ ] `mounted` state removido
- [ ] Margens negativas corrigidas
- [ ] Debug logging adicionado
- [ ] Página carrega sem loading infinito

### ✅ Após Fase 3 (Layout)
- [ ] DashboardLayout verificado
- [ ] Overflow corrigido
- [ ] Tabs visíveis e clicáveis

### ✅ Após Fase 4 (Componentes)
- [ ] ComplaintKanban renderiza
- [ ] ComplaintList renderiza
- [ ] ComplaintReports renderiza
- [ ] SLASettings renderiza

### ✅ Após Fase 5 (Finalizações)
- [ ] ErrorBoundary implementado
- [ ] Loading states individuais adicionados
- [ ] Todos os 4 tabs funcionam corretamente

---

## Testes de Aceitação

### Teste 1: Navegação entre Tabs
```
1. Acessar /complaints
2. Clicar em cada tab (Kanban, Lista, Relatórios, Configurações)
3. Verificar que conteúdo muda corretamente
4. Verificar que não há erros no console

✅ PASS: Todos os tabs navegam sem erros
❌ FAIL: Algum tab não carrega ou trava
```

### Teste 2: Kanban Drag-and-Drop
```
1. Acessar tab Kanban
2. Verificar que colunas renderizam
3. Arrastar um card de ABERTA para EM_ANALISE
4. Verificar que card muda de coluna
5. Verificar que API foi chamada

✅ PASS: Drag-and-drop funciona
❌ FAIL: Drag-and-drop não responde ou gera erro
```

### Teste 3: Lista com Filtros
```
1. Acessar tab Lista
2. Verificar que tabela renderiza
3. Aplicar filtro de status
4. Verificar que tabela atualiza
5. Ordenar por coluna
6. Verificar que tabela reordena

✅ PASS: Filtros e ordenação funcionam
❌ FAIL: Filtros/ordenação não respondem
```

### Teste 4: Relatórios Export PDF
```
1. Acessar tab Relatórios
2. Verificar que charts renderizam
3. Clicar em "Exportar PDF"
4. Verificar que PDF é gerado

✅ PASS: PDF gerado com sucesso
❌ FAIL: Erro ao gerar PDF
```

### Teste 5: SLA Configuração
```
1. Acessar tab Configurações
2. Verificar que formulário renderiza
3. Adicionar nova regra SLA
4. Salvar configuração
5. Verificar que configuração persiste

✅ PASS: Configuração salva com sucesso
❌ FAIL: Erro ao salvar ou formulário não renderiza
```

---

## Arquivos Modificados (Resumo)

| Arquivo | Modificações | Prioridade |
|---------|-------------|------------|
| `complaints-page.tsx` | Remover `mounted` state, corrigir margens, adicionar debug | P1 |
| `complaints-page.tsx` | Corrigir overflow, adicionar ErrorBoundary | P2 |
| `dashboard-layout.tsx` | Verificar estilos conflitantes | P3 |
| `error-boundary.tsx` | Criar componente (novo arquivo) | P4 |

---

## HANDOFF

**Destinatários:**
- Frontend Implementer (avertum-frontend-builder)
- QA Team (quality-assurance-architect)
- DevOps (para monitorar logs em produção)

**Próximos Passos:**

### Implementação Imediata (15min)
1. [ ] Remover `mounted` state guard
2. [ ] Corrigir margens negativas
3. [ ] Adicionar debug logging
4. [ ] Testar /complaints no browser
5. [ ] Verificar console para erros

### Implementação Curto Prazo (1h)
6. [ ] Criar ErrorBoundary component
7. [ ] Adicionar Suspense em cada tab
8. [ ] Testar navegação entre tabs
9. [ ] Executar testes de aceitação
10. [ ] Validar drag-and-drop no Kanban

### Implementação Médio Prazo (2h)
11. [ ] Refatorar DashboardLayout se necessário
12. [ ] Adicionar testes unitários para ComplaintsPage
13. [ ] Documentar padrão de tabs para futuras features
14. [ ] Criar E2E tests com Playwright

**Artefatos Entregues:**
- ✅ `/docs/frontend/complaints-architecture-fix.md` (este arquivo)

**Dependências:**
- ✅ Nenhuma dependência de backend
- ✅ Nenhuma nova lib necessária
- ⚠️ Possível conflito com `dashboard-layout.tsx` (verificar)

**Riscos Identificados:**
1. **Hydration mismatch** - `mounted` state pode estar causando flash
2. **Layout conflicts** - DashboardLayout pode ter estilos conflitantes
3. **Headless UI version** - Verificar se Tab.Group está na versão correta
4. **React Query cache** - Verificar se cache não está stale

---

**Última Atualização:** 2025-11-01
**Autor:** Claude Code (Frontend Architect)
**Revisão:** Pendente
