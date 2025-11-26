# Complaints Page - Diagramas de Fluxo de Estado

**Data:** 2025-11-01
**Objetivo:** Visualizar fluxo de estado e possíveis pontos de falha

---

## 1. Ciclo de Vida do ComplaintsPage

```mermaid
sequenceDiagram
    participant U as Usuário
    participant R as React Router
    participant CP as ComplaintsPage
    participant TG as Tab.Group
    participant CK as ComplaintKanban
    participant RQ as React Query
    participant API as Backend API

    U->>R: Acessa /complaints
    R->>CP: Renderiza ComplaintsPage

    Note over CP: ⚠️ PONTO DE FALHA 1<br/>mounted state guard

    CP->>CP: setMounted(false)
    CP->>CP: useEffect → setMounted(true)

    alt mounted === false
        CP-->>U: Loading spinner infinito
        Note over CP: 🔴 PROBLEMA AQUI
    else mounted === true
        CP->>TG: Renderiza Tab.Group
        TG->>TG: selectedIndex = 0 (Kanban)
        TG->>CK: Renderiza ComplaintKanban

        Note over CK: ⚠️ PONTO DE FALHA 2<br/>useComplaints hook

        CK->>RQ: useComplaints({}, 1, 100)
        RQ->>API: GET /api/complaints

        alt API Success
            API-->>RQ: { complaints: [...], total: 50 }
            RQ-->>CK: data loaded
            CK-->>U: Kanban renderizado
        else API Error
            API-->>RQ: 401/500 error
            RQ-->>CK: error state
            CK-->>U: Error message
        end
    end
```

---

## 2. Fluxo de Navegação entre Tabs

```mermaid
stateDiagram-v2
    [*] --> MountedCheck

    MountedCheck --> Loading : mounted = false
    MountedCheck --> TabKanban : mounted = true

    Loading --> Loading : ⚠️ LOOP INFINITO?

    state "Tab System" as TabSystem {
        TabKanban --> TabLista : click "Lista"
        TabKanban --> TabRelatorios : click "Relatórios"
        TabKanban --> TabSLA : click "Configurações"

        TabLista --> TabKanban : click "Kanban"
        TabLista --> TabRelatorios : click "Relatórios"
        TabLista --> TabSLA : click "Configurações"

        TabRelatorios --> TabKanban : click "Kanban"
        TabRelatorios --> TabLista : click "Lista"
        TabRelatorios --> TabSLA : click "Configurações"

        TabSLA --> TabKanban : click "Kanban"
        TabSLA --> TabLista : click "Lista"
        TabSLA --> TabRelatorios : click "Relatórios"
    }

    TabKanban --> [*] : Navega para outra rota
    TabLista --> [*] : Navega para outra rota
    TabRelatorios --> [*] : Navega para outra rota
    TabSLA --> [*] : Navega para outra rota

    note right of Loading
        🔴 Se mounted nunca vira true,
        fica travado aqui
    end note
```

---

## 3. Fluxo de Layout e Estilos

```mermaid
graph TD
    subgraph "Viewport"
        VP[Viewport Container]
    end

    subgraph "DashboardLayout Wrapper"
        DL[DashboardLayout]
        DLINNER[Inner padding/margin]
    end

    subgraph "ComplaintsPage Container"
        CPOUTER[div: -mx-4 sm:-mx-6 lg:-mx-8 -mt-6]
        CPINNER[div: overflow-x-hidden]
    end

    subgraph "Tab.Group"
        TABLIST[Tab.List: px-4 sm:px-6 lg:px-8]
        TABPANELS[Tab.Panels: overflow-x-hidden]
    end

    subgraph "Tab Content"
        KANBAN[ComplaintKanban<br/>height: calc 100vh - 180px]
        LIST[ComplaintList<br/>auto height]
        REPORTS[ComplaintReports<br/>auto height]
        SLA[SLASettings<br/>auto height]
    end

    VP --> DL
    DL --> DLINNER
    DLINNER --> CPOUTER

    CPOUTER -.Margens negativas extremas.-> CPINNER

    Note1["⚠️ PROBLEMA POTENCIAL:<br/>-mx-8 pode empurrar<br/>conteúdo para fora"]

    CPOUTER --> Note1

    CPINNER --> TABLIST
    CPINNER --> TABPANELS

    TABLIST -.Adiciona padding novamente.-> TABPANELS

    Note2["⚠️ CONFLITO:<br/>Margens negativas + padding<br/>= layout quebrado?"]

    TABLIST --> Note2

    TABPANELS --> KANBAN
    TABPANELS --> LIST
    TABPANELS --> REPORTS
    TABPANELS --> SLA

    style Note1 fill:#ff6b6b,color:#fff
    style Note2 fill:#ff6b6b,color:#fff
```

---

## 4. Fluxo de Dados (Kanban Drag-and-Drop)

```mermaid
sequenceDiagram
    participant U as Usuário
    participant KC as KanbanCard
    participant CK as ComplaintKanban
    participant DND as DndContext
    participant RQ as React Query
    participant API as Backend API
    participant CACHE as QueryClient Cache

    U->>KC: Arrasta card
    KC->>DND: onDragStart(event)
    DND->>CK: setDraggedComplaint(complaint)

    Note over CK: Complaint em estado "dragging"

    U->>DND: Solta em nova coluna
    DND->>CK: onDragEnd(event)

    alt Soltou em coluna válida
        CK->>CK: Valida novo status
        CK->>CACHE: Optimistic update (setQueryData)

        Note over CACHE: Cache atualizado ANTES da API

        CK->>RQ: updateComplaintMutation.mutate()
        RQ->>API: PUT /api/complaints/:id

        alt API Success
            API-->>RQ: { complaint: {...updated} }
            RQ-->>CK: onSuccess
            CK->>U: Toast "Movido com sucesso"
        else API Error
            API-->>RQ: 401/500 error
            RQ-->>CK: onError
            CK->>CACHE: Rollback (setQueryData previousData)

            Note over CACHE: Cache volta ao estado anterior

            CK->>U: Toast "Erro ao mover"
        end
    else Soltou fora de coluna
        CK->>U: Sem ação
    end

    CK->>CK: setDraggedComplaint(null)
```

---

## 5. Árvore de Estado Completa

```mermaid
graph TB
    subgraph "ComplaintsPage State"
        MOUNTED[mounted: boolean]
    end

    subgraph "Tab.Group State (Headless UI)"
        SELECTED[selectedIndex: number]
    end

    subgraph "ComplaintKanban State"
        DRAGGED[draggedComplaint: Complaint | null]
        EXPANDED[expandedCardId: string | null]
        DETAIL[selectedComplaintId: string | null]
    end

    subgraph "ComplaintList State"
        FILTERS[filters: ComplaintFilters]
        PAGE[page: number]
        SELECTED_LIST[selectedComplaints: string array]
        SORT[sortField: SortField | null]
        ORDER[sortOrder: asc/desc]
        EXPANDED_ROWS[expandedRowIds: string array]
    end

    subgraph "ComplaintReports State"
        TIMEFRAME[timeframe: week/month/year]
    end

    subgraph "SLASettings State"
        SHOW_EMAIL[showEmailForm: boolean]
        NEW_EMAIL[newEmail: string]
        SHOW_DIALOG[showRecalculateDialog: boolean]
        FORM_STATE[React Hook Form state]
    end

    subgraph "React Query State"
        KANBAN_Q[useComplaints Kanban]
        LIST_Q[useComplaints List]
        STATS_Q[useComplaintStats]
        SLA_Q[useSLASettings]
    end

    MOUNTED --> SELECTED
    SELECTED --> DRAGGED
    SELECTED --> FILTERS
    SELECTED --> TIMEFRAME
    SELECTED --> SHOW_EMAIL

    DRAGGED --> KANBAN_Q
    FILTERS --> LIST_Q
    TIMEFRAME --> STATS_Q
    SHOW_EMAIL --> SLA_Q

    style MOUNTED fill:#ff6b6b,color:#fff
    style KANBAN_Q fill:#51cf66,color:#000
    style LIST_Q fill:#51cf66,color:#000
    style STATS_Q fill:#51cf66,color:#000
    style SLA_Q fill:#51cf66,color:#000
```

---

## 6. Pontos de Falha Identificados

```mermaid
graph LR
    subgraph "Inicialização"
        P1[1. mounted state stuck]
        P2[2. DashboardLayout overflow]
        P3[3. Margens negativas extremas]
    end

    subgraph "Rendering"
        P4[4. Tab.Group não renderiza]
        P5[5. Tab.Panel overflow-x-hidden]
        P6[6. LoadingSpinner sem fallback]
    end

    subgraph "Data Loading"
        P7[7. useComplaints API error]
        P8[8. React Query cache stale]
        P9[9. Auth token expired]
    end

    subgraph "Componentes"
        P10[10. ComplaintKanban DndContext trava]
        P11[11. ComplaintList tabela não renderiza]
        P12[12. ComplaintReports charts falham]
        P13[13. SLASettings form error]
    end

    P1 -.Causa.-> P6
    P2 -.Causa.-> P3
    P3 -.Causa.-> P4
    P5 -.Causa.-> P10
    P7 -.Causa.-> P8
    P8 -.Causa.-> P9

    style P1 fill:#ff6b6b,color:#fff
    style P2 fill:#ff6b6b,color:#fff
    style P3 fill:#ff6b6b,color:#fff
    style P7 fill:#ffd43b,color:#000
    style P10 fill:#ffd43b,color:#000
```

---

## 7. Ordem de Prioridade de Correções

```mermaid
graph TD
    START[Início do Debug]

    START --> CHECK1{Console tem erros?}

    CHECK1 -->|Sim| FIX1[Corrigir erros JavaScript]
    CHECK1 -->|Não| CHECK2{Página carrega?}

    FIX1 --> CHECK2

    CHECK2 -->|Não| FIX2[Remover mounted state]
    CHECK2 -->|Sim| CHECK3{Tabs aparecem?}

    FIX2 --> CHECK3

    CHECK3 -->|Não| FIX3[Corrigir margens negativas]
    CHECK3 -->|Sim| CHECK4{Tabs navegam?}

    FIX3 --> CHECK4

    CHECK4 -->|Não| FIX4[Verificar Tab.Group]
    CHECK4 -->|Sim| CHECK5{Kanban renderiza?}

    FIX4 --> CHECK5

    CHECK5 -->|Não| FIX5[Debug ComplaintKanban]
    CHECK5 -->|Sim| CHECK6{Lista renderiza?}

    FIX5 --> CHECK6

    CHECK6 -->|Não| FIX6[Debug ComplaintList]
    CHECK6 -->|Sim| CHECK7{Relatórios renderizam?}

    FIX6 --> CHECK7

    CHECK7 -->|Não| FIX7[Debug ComplaintReports]
    CHECK7 -->|Sim| CHECK8{SLA renderiza?}

    FIX7 --> CHECK8

    CHECK8 -->|Não| FIX8[Debug SLASettings]
    CHECK8 -->|Sim| SUCCESS[✅ Tudo funcionando!]

    FIX8 --> SUCCESS

    style START fill:#339af0,color:#fff
    style SUCCESS fill:#51cf66,color:#000
    style FIX1 fill:#ff6b6b,color:#fff
    style FIX2 fill:#ff6b6b,color:#fff
    style FIX3 fill:#ffd43b,color:#000
    style FIX4 fill:#ffd43b,color:#000
    style FIX5 fill:#ffa94d,color:#000
    style FIX6 fill:#ffa94d,color:#000
    style FIX7 fill:#ffa94d,color:#000
    style FIX8 fill:#ffa94d,color:#000
```

---

## 8. Cenários de Teste (Behavior Driven)

### Cenário 1: Happy Path
```gherkin
Feature: Complaints Page Navigation

  Scenario: Usuário navega entre todos os tabs
    Given o usuário está autenticado
    And o usuário acessa "/complaints"
    When a página carrega
    Then o tab "Kanban" deve estar selecionado por padrão
    And o Kanban board deve renderizar com 4 colunas

    When o usuário clica no tab "Lista"
    Then a tabela de reclamações deve aparecer
    And os filtros devem estar visíveis

    When o usuário clica no tab "Relatórios"
    Then os gráficos devem renderizar
    And as estatísticas devem estar visíveis

    When o usuário clica no tab "Configurações"
    Then o formulário SLA deve aparecer
    And as regras SLA devem estar visíveis
```

### Cenário 2: Error Path - mounted stuck
```gherkin
Feature: Complaints Page Loading

  Scenario: mounted state nunca vira true
    Given o componente ComplaintsPage está renderizando
    And mounted = false
    When useEffect é executado
    Then mounted DEVERIA virar true

    If mounted NÃO vira true:
      Then LoadingSpinner renderiza infinitamente
      And usuário vê "Carregando..." permanentemente
      And nenhum tab aparece
```

### Cenário 3: Error Path - Layout overflow
```gherkin
Feature: Complaints Page Layout

  Scenario: Margens negativas empurram conteúdo
    Given ComplaintsPage renderiza com margens negativas extremas
    And DashboardLayout tem padding padrão
    When o container tem -mx-8 e -mt-6
    And Tab.List tem px-8
    Then o conteúdo pode ficar FORA da viewport
    And usuário não consegue ver os tabs
```

### Cenário 4: Error Path - API failure
```gherkin
Feature: Complaints Data Loading

  Scenario: API retorna 401 Unauthorized
    Given o usuário está na página /complaints
    And o tab Kanban está selecionado
    When useComplaints executa
    And API retorna 401
    Then React Query entra em estado de error
    And ComplaintKanban renderiza mensagem de erro
    But outros tabs ainda devem funcionar
```

---

## 9. Métricas de Saúde da Página

```mermaid
graph LR
    subgraph "Métricas de Performance"
        M1[Time to Interactive < 2s]
        M2[First Contentful Paint < 1s]
        M3[API Response Time < 500ms]
    end

    subgraph "Métricas de Confiabilidade"
        M4[Error Rate < 1%]
        M5[API Success Rate > 99%]
        M6[Tab Navigation Success > 99.9%]
    end

    subgraph "Métricas de UX"
        M7[Tab Switch Time < 100ms]
        M8[Drag-Drop Response < 50ms]
        M9[Loading State Max 3s]
    end

    M1 --> HEALTH[Saúde da Página]
    M2 --> HEALTH
    M3 --> HEALTH
    M4 --> HEALTH
    M5 --> HEALTH
    M6 --> HEALTH
    M7 --> HEALTH
    M8 --> HEALTH
    M9 --> HEALTH

    HEALTH --> STATUS{Status}

    STATUS -->|Todas verdes| OK[✅ Saudável]
    STATUS -->|Alguma amarela| WARN[⚠️ Atenção]
    STATUS -->|Alguma vermelha| CRITICAL[🔴 Crítico]

    style OK fill:#51cf66,color:#000
    style WARN fill:#ffd43b,color:#000
    style CRITICAL fill:#ff6b6b,color:#fff
```

---

**Última Atualização:** 2025-11-01
**Autor:** Claude Code (Frontend Architect)
