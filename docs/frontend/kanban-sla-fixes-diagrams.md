# Diagramas - Correções SLA do Kanban

**Data:** 2025-10-29

---

## 1. Fluxo de Cálculo SLA Badge (ANTES vs DEPOIS)

### ANTES (Threshold Fixo)

```mermaid
flowchart TD
    Start([Renderizar SLA Badge]) --> CheckViolated{slaViolated?}
    CheckViolated -->|Sim| ReturnViolated[VIOLATED]
    CheckViolated -->|Não| CheckDeadline{slaDeadline existe?}
    CheckDeadline -->|Não| ReturnOK[OK]
    CheckDeadline -->|Sim| CalcHoursLeft[Calcular hoursLeft]
    CalcHoursLeft --> CheckNegative{hoursLeft < 0?}
    CheckNegative -->|Sim| ReturnViolated
    CheckNegative -->|Não| CheckFixed{hoursLeft < 6?}
    CheckFixed -->|Sim| ReturnWarning[WARNING]
    CheckFixed -->|Não| ReturnOK

    ReturnViolated --> RenderBadge[Renderizar badge com cor/label]
    ReturnWarning --> RenderBadge
    ReturnOK --> RenderBadge

    style CheckFixed fill:#ff9999,stroke:#cc0000,stroke-width:3px
    style CheckFixed stroke-dasharray: 5 5
```

**Problema:** `hoursLeft < 6` é FIXO, ignora prazo total da complaint.

---

### DEPOIS (Threshold Dinâmico 20%)

```mermaid
flowchart TD
    Start([Renderizar SLA Badge]) --> CheckViolated{slaViolated?}
    CheckViolated -->|Sim| ReturnViolated[VIOLATED]
    CheckViolated -->|Não| CheckDeadline{slaDeadline existe?}
    CheckDeadline -->|Não| ReturnOK[OK]
    CheckDeadline -->|Sim| CalcTimes[Calcular tempos]

    CalcTimes --> CalcHoursLeft[hoursLeft = deadline - now]
    CalcHoursLeft --> CheckNegative{hoursLeft < 0?}
    CheckNegative -->|Sim| ReturnViolated

    CheckNegative -->|Não| CalcTotalHours[totalHours = deadline - createdAt]
    CalcTotalHours --> CalcThreshold[warningThreshold = totalHours * 0.20]
    CalcThreshold --> CheckDynamic{hoursLeft < threshold?}

    CheckDynamic -->|Sim| ReturnWarning[WARNING]
    CheckDynamic -->|Não| ReturnOK[OK]

    ReturnViolated --> RenderBadge[Renderizar badge com cor/label]
    ReturnWarning --> RenderBadge
    ReturnOK --> RenderBadge

    style CalcThreshold fill:#99ff99,stroke:#00cc00,stroke-width:3px
    style CheckDynamic fill:#99ff99,stroke:#00cc00,stroke-width:3px
```

**Solução:** Threshold é calculado como 20% do prazo total (deadline - createdAt).

---

## 2. Fluxo de Renderização do Card (Estilos Condicionais)

```mermaid
flowchart TD
    Start([Renderizar ComplaintCardV2]) --> GetConfig[Obter config de prioridade]
    GetConfig --> CheckViolated{slaViolated?}

    CheckViolated -->|Sim| ApplyViolated[violatedStyles = border border-red-500 bg-red-50]
    CheckViolated -->|Não| ApplyPriority[violatedStyles = config.bg + config.border]

    ApplyViolated --> BuildClasses[Construir className]
    ApplyPriority --> BuildClasses

    BuildClasses --> AddBase[+ bg-white rounded-lg shadow-sm...]
    AddBase --> CheckDragging{isDragging?}

    CheckDragging -->|Sim| AddOpacity[+ opacity-80 cursor-grabbing]
    CheckDragging -->|Não| SkipOpacity[Sem opacity]

    AddOpacity --> BuildAriaLabel[Construir aria-label]
    SkipOpacity --> BuildAriaLabel

    BuildAriaLabel --> CheckViolatedLabel{slaViolated?}
    CheckViolatedLabel -->|Sim| AriaViolated[aria-label = protocolo + SLA VIOLADO + prioridade]
    CheckViolatedLabel -->|Não| AriaNormal[aria-label = protocolo + prioridade]

    AriaViolated --> RenderCard[Renderizar div com classes + aria]
    AriaNormal --> RenderCard

    style ApplyViolated fill:#ffcccc,stroke:#cc0000,stroke-width:2px
    style AriaViolated fill:#ffcccc,stroke:#cc0000,stroke-width:2px
```

---

## 3. Hierarquia de Prioridade de Estilos

```mermaid
graph TD
    A[Estilos do Card] --> B{slaViolated?}

    B -->|true| C[Estilos VIOLADO]
    B -->|false| D[Estilos PRIORIDADE]

    C --> C1[border: red completa 1px]
    C --> C2[bg: red-50]
    C --> C3[Sobrescreve prioridade]

    D --> D1[border-l: cor da prioridade 4px]
    D --> D2[bg: cor da prioridade -50]

    C1 --> E[Classes Aplicadas]
    C2 --> E
    D1 --> E
    D2 --> E

    E --> F[bg-white rounded-lg shadow-sm hover:shadow-md...]

    style C fill:#ff9999,stroke:#cc0000
    style C1 fill:#ff9999
    style C2 fill:#ff9999
    style C3 fill:#ff9999,stroke:#cc0000,stroke-width:3px
```

**Ordem de Precedência:**
1. `slaViolated === true` → Sempre usa vermelho (ignora prioridade)
2. `slaViolated === false` → Usa cores da prioridade
3. Classes base (bg-white, rounded-lg, etc.) aplicadas por último

---

## 4. Matriz de Estados SLA Badge

```mermaid
stateDiagram-v2
    [*] --> OK: slaDeadline existe
    OK --> WARNING: hoursLeft < 20% totalHours
    WARNING --> VIOLATED: hoursLeft < 0 OU slaViolated=true
    OK --> VIOLATED: hoursLeft < 0 OU slaViolated=true
    [*] --> VIOLATED: slaViolated=true (direto)
    [*] --> OK: sem slaDeadline

    OK: ✅ OK<br/>Verde<br/>No prazo
    WARNING: ⚠️ WARNING<br/>Amarelo<br/>Xh restantes
    VIOLATED: ❌ VIOLATED<br/>Vermelho<br/>Vencido
```

---

## 5. Exemplo de Cálculo de Threshold (20%)

```mermaid
gantt
    title Exemplo: Complaint URGENTE (2h de prazo)
    dateFormat HH:mm
    axisFormat %Hh%M

    section Linha do Tempo
    Criação          :milestone, m1, 08:00, 0min
    80% do prazo (OK)     :active, ok, 08:00, 96min
    20% do prazo (WARNING) :crit, warn, 09:36, 24min
    Deadline         :milestone, m2, 10:00, 0min
    VIOLATED         :done, viol, after m2, 60min
```

**Cálculo:**
- Criação: 08:00
- Deadline: 10:00 (2h depois)
- totalHours = 2h
- warningThreshold = 2h * 0.20 = 0.4h = 24min
- WARNING inicia: 10:00 - 0:24 = 09:36 (quando restar 24min)

---

## 6. Comparação Visual: Card Normal vs Violado

```mermaid
graph LR
    subgraph Normal[Card Normal - Prioridade ALTA]
        A1[Borda ESQUERDA<br/>laranja 4px]
        A2[Fundo laranja-50]
        A3[Texto preto]
        A4[Badge SLA OK/WARNING]
    end

    subgraph Violado[Card Violado - Qualquer Prioridade]
        B1[Borda COMPLETA<br/>vermelha 1px]
        B2[Fundo red-50]
        B3[Texto preto<br/>sem alteração]
        B4[Badge SLA VIOLATED]
    end

    style Normal fill:#fff7e6,stroke:#ff9900,stroke-width:4px
    style Violado fill:#ffe6e6,stroke:#cc0000,stroke-width:1px
```

---

## 7. Fluxo de Decisão Modal: Título vs Descrição

```mermaid
flowchart TD
    Start([Renderizar Dialog.Title]) --> CheckDesc{description existe?}

    CheckDesc -->|Sim| TruncateDesc[Truncar a 100 chars]
    CheckDesc -->|Não| CheckTitle{title existe?}

    TruncateDesc --> RenderDesc[Exibir descrição]

    CheckTitle -->|Sim| RenderTitle[Exibir título]
    CheckTitle -->|Não| RenderFallback[Exibir Sem descrição]

    RenderDesc --> End([Renderizar no DOM])
    RenderTitle --> End
    RenderFallback --> End

    style CheckDesc fill:#99ff99,stroke:#00cc00,stroke-width:2px
    style TruncateDesc fill:#99ff99
    style RenderDesc fill:#99ff99,stroke:#00cc00,stroke-width:3px
```

**Lógica:**
```typescript
{complaint?.description.substring(0, 100) || complaint?.title || 'Sem descrição'}
```

---

## 8. Timeline de Implementação

```mermaid
gantt
    title Cronograma de Implementação
    dateFormat mm
    axisFormat %M min

    section Problema 1
    Modal título/desc :done, p1, 00, 5min

    section Problema 2
    SLA Badge cálculo :active, p2, 05, 20min

    section Problema 3
    Card violado estilos :p3, 25, 15min

    section Testes
    Testes unitários :test, 40, 30min
    QA manual :qa, 70, 20min

    section Deploy
    Build & commit :deploy, 90, 10min
```

**Total:** 1h 30min

---

## 9. Arquitetura de Componentes Impactados

```mermaid
graph TD
    A[KanbanBoard] --> B[ComplaintCardV2]
    A --> C[ComplaintDetailModal]

    B --> D[SLAStatusBadge]
    B --> E[AssigneeAvatar]
    B --> F[DaysOpenBadge]

    C --> D
    C --> G[Timeline]

    D --> H[useSLASettings hook]

    style B fill:#ffcccc,stroke:#cc0000,stroke-width:2px
    style C fill:#ffcccc,stroke:#cc0000,stroke-width:2px
    style D fill:#ffcccc,stroke:#cc0000,stroke-width:2px

    style H stroke-dasharray: 5 5
```

**Legenda:**
- ⬛ Vermelho: Componentes ALTERADOS
- ⬛ Tracejado: Não usado na Fase 1 (futuro)

---

## 10. Fluxo de Dados: Complaint → Badge

```mermaid
sequenceDiagram
    participant Card as ComplaintCardV2
    participant Badge as SLAStatusBadge
    participant Calc as getSLAStatus()

    Card->>Badge: props: { complaint }
    Badge->>Calc: complaint.slaViolated
    Calc-->>Badge: return 'VIOLATED'

    alt slaViolated=false
        Badge->>Calc: complaint.slaDeadline
        Calc->>Calc: calcular hoursLeft
        Calc->>Calc: calcular totalHours
        Calc->>Calc: calcular warningThreshold (20%)

        alt hoursLeft < warningThreshold
            Calc-->>Badge: return 'WARNING'
        else
            Calc-->>Badge: return 'OK'
        end
    end

    Badge->>Badge: Aplicar cores/ícones/labels
    Badge-->>Card: Renderizar badge
```

---

## Resumo dos Diagramas

| # | Diagrama | Tipo | Propósito |
|---|----------|------|-----------|
| 1 | Cálculo SLA Badge (ANTES vs DEPOIS) | Flowchart | Comparar lógica antiga vs nova |
| 2 | Renderização Card | Flowchart | Mostrar lógica de estilos condicionais |
| 3 | Hierarquia de Estilos | Graph | Prioridade violado > prioridade |
| 4 | Estados SLA Badge | State Diagram | Transições entre OK/WARNING/VIOLATED |
| 5 | Cálculo de Threshold | Gantt | Exemplo visual do 20% |
| 6 | Comparação Visual Card | Graph | Normal vs Violado |
| 7 | Modal Título/Descrição | Flowchart | Lógica de fallback |
| 8 | Timeline Implementação | Gantt | Cronograma de tarefas |
| 9 | Arquitetura de Componentes | Graph | Hierarquia de componentes |
| 10 | Fluxo de Dados | Sequence | Interação Complaint → Badge |

---

**Próximos Passos:**
- Usar esses diagramas como referência durante implementação
- Atualizar se necessário após testes
- Incluir em documentação final do projeto
