# Plano de Arquitetura: Correções SLA do Kanban

**Data:** 2025-10-29
**Versão:** 1.0
**Responsável:** Frontend Architect Agent

---

## Executive Summary

**Objetivo:** Corrigir 3 problemas críticos relacionados à visualização e regras SLA no Kanban de reclamações.

- **Problema 1:** Modal exibe título (opcional) ao invés de descrição (obrigatória)
- **Problema 2:** Badge SLA usa threshold fixo de 6h, ignorando configurações específicas por prioridade
- **Problema 3:** Cards com SLA violado não têm destaque visual adequado

**Impacto:** Alta prioridade - afeta UX e precisão das informações críticas de SLA

**Complexidade:** Baixa a Média (alterações pontuais em 3 componentes)

**Tecnologias:** React 18, TypeScript, TailwindCSS, React Query

---

## 1. Análise dos Problemas

### Problema 1: Modal - Título vs Descrição

**Arquivo:** `/var/www/avertum/frontend/src/features/complaints/complaint-detail-modal.tsx`
**Linha:** 79

**Código Atual:**
```typescript
<Dialog.Title className="text-xl font-semibold text-gray-900 dark:text-white">
  {complaint?.title || complaint?.description.substring(0, 100)}
</Dialog.Title>
```

**Análise:**
- `title` é opcional no schema da Complaint (linha 61 do `/types/complaint.ts`)
- `description` é obrigatória (linha 62)
- Lógica invertida: mostra título (que pode não existir) e usa descrição como fallback
- **Resultado:** Modal pode mostrar apenas os primeiros 100 caracteres da descrição quando não há título

**Impacto:** Baixo - UX inconsistente, mas não quebra funcionalidade

---

### Problema 2: SLA Badge - Threshold Fixo de 6 Horas

**Arquivo:** `/var/www/avertum/frontend/src/features/complaints/components/sla-status-badge.tsx`
**Linha:** 20

**Código Atual:**
```typescript
const getSLAStatus = (): 'OK' | 'WARNING' | 'VIOLATED' => {
  if (complaint.slaViolated) return 'VIOLATED'
  if (!complaint.slaDeadline) return 'OK'

  const now = new Date()
  const deadline = new Date(complaint.slaDeadline)
  const timeLeft = deadline.getTime() - now.getTime()
  const hoursLeft = timeLeft / (1000 * 60 * 60)

  if (hoursLeft < 0) return 'VIOLATED'
  if (hoursLeft < 6) return 'WARNING'  // ❌ FIXO 6 HORAS
  return 'OK'
}
```

**Dados Disponíveis:**

**Complaint Model:**
```typescript
interface Complaint {
  slaDeadline?: string     // ✅ Disponível
  slaViolated: boolean     // ✅ Disponível
  createdAt: string        // ✅ Disponível
  priority: ComplaintPriority  // ✅ Disponível
  type: ComplaintType      // ✅ Disponível
  // ❌ NÃO TEM: warningHours
}
```

**SLA Settings (via hook):**
```typescript
interface SLARuleData {
  type: ComplaintType | 'ALL'
  priority: ComplaintPriority | 'ALL'
  deadlineHours: number          // ✅ Prazo total
  warningHours?: number          // ✅ Horas de warning específicas
  description?: string
}

interface SLASettingsData {
  rules: SLARuleData[]           // ✅ Array de regras
  // ... outras configs
}
```

**Análise do Problema:**

1. **Regras SLA têm `warningHours` específicas:**
   - URGENTE: 2h de deadline, warning pode ser 0.5h
   - ALTA: 12h de deadline, warning pode ser 2h
   - MÉDIA: 24h de deadline, warning pode ser 4h
   - BAIXA: 72h de deadline, warning pode ser 12h

2. **Badge atual ignora essas configurações:**
   - Usa 6h fixas para todos os casos
   - URGENTE (prazo 2h) NUNCA entra em WARNING (precisa < 6h, mas prazo total é 2h)
   - BAIXA (prazo 72h) entra em WARNING cedo demais (6h antes de 72h)

3. **Dados NÃO disponíveis na Complaint:**
   - `warningHours` não está armazenado no model
   - Precisamos buscar via `useSLASettings()` e fazer match

**Impacto:** Alto - Informação incorreta de SLA crítica para operação

---

### Problema 3: Cards Violados - Visual Pouco Destacado

**Arquivo:** `/var/www/avertum/frontend/src/features/complaints/complaint-card-v2.tsx`
**Linhas:** 104-109

**Código Atual:**
```typescript
className={`
  ${config.bg} ${config.border}  // ← config baseado em PRIORIDADE
  bg-white dark:bg-gray-800 rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200 cursor-grab
  ${dndIsDragging || isDragging ? 'opacity-80 cursor-grabbing' : ''}
  text-left w-full
`}
```

**Análise:**
- `config` vem de `priorityConfig[complaint.priority]` (linhas 19-48)
- Aplica cores baseadas em prioridade (verde/amarelo/laranja/vermelho)
- **NÃO considera** `complaint.slaViolated`
- Cards violados não têm destaque visual especial

**Requisitos de Design:**
- Borda vermelha completa (não só lateral) quando `slaViolated === true`
- Fundo vermelho clarinho
- Textos em vermelho
- Sobrescrever estilos de prioridade

**Impacto:** Médio - UX prejudicada, dificulta identificar violações críticas

---

## 2. Soluções Propostas

### Solução 1: Modal - Inverter Ordem Título/Descrição

**Estratégia:** Simples inversão de prioridade

**Código Proposto:**
```typescript
<Dialog.Title className="text-xl font-semibold text-gray-900 dark:text-white">
  {complaint?.description.substring(0, 100) || complaint?.title || 'Sem descrição'}
</Dialog.Title>
```

**Justificativa:**
- Descrição é obrigatória, sempre existe
- Título é opcional, pode não existir
- Exibir descrição (truncada a 100 chars) garante informação relevante
- Fallback para título se descrição estiver vazia (edge case)

**Complexidade:** Trivial (1 linha)

**Acessibilidade:** Sem impacto (mantém estrutura semântica)

---

### Solução 2: SLA Badge - Cálculo Dinâmico de Warning

**Estratégia:** Calcular warning como percentual do prazo total (20%)

**Por que percentual e não buscar settings?**

| Abordagem | Prós | Contras |
|-----------|------|---------|
| **Buscar `useSLASettings()` e fazer match** | Usa `warningHours` exato configurado | Adiciona chamada de hook, complexidade de match type+priority, performance |
| **Usar % do prazo total (20%)** | Simples, performático, sem dependências extras | Não reflete `warningHours` customizado |
| **Híbrido: % com override por settings** | Flexível, preciso | Complexidade alta |

**Decisão:** Usar **20% do prazo total** por simplicidade e performance.

**Fórmula de Cálculo:**
```typescript
// Prazo total em horas
const totalHours = (deadline.getTime() - createdAt.getTime()) / (1000 * 60 * 60)

// Warning quando restar menos de 20% do prazo
const warningThreshold = totalHours * 0.20

// Horas restantes
const hoursLeft = (deadline.getTime() - now.getTime()) / (1000 * 60 * 60)

// Status
if (hoursLeft < 0) return 'VIOLATED'
if (hoursLeft < warningThreshold) return 'WARNING'
return 'OK'
```

**Exemplos Práticos:**

| Prioridade | Prazo Total | Warning Threshold (20%) | Horas Restantes | Status |
|------------|-------------|-------------------------|-----------------|--------|
| URGENTE    | 2h          | 0.4h (24min)            | 0.3h            | WARNING |
| URGENTE    | 2h          | 0.4h (24min)            | 1h              | OK |
| ALTA       | 12h         | 2.4h                    | 2h              | WARNING |
| MÉDIA      | 24h         | 4.8h                    | 5h              | OK |
| BAIXA      | 72h         | 14.4h                   | 10h             | WARNING |

**Código Proposto:**
```typescript
// sla-status-badge.tsx
const getSLAStatus = (): 'OK' | 'WARNING' | 'VIOLATED' => {
  if (complaint.slaViolated) return 'VIOLATED'
  if (!complaint.slaDeadline) return 'OK'

  const now = new Date()
  const deadline = new Date(complaint.slaDeadline)
  const createdAt = new Date(complaint.createdAt)

  // Tempo restante
  const timeLeft = deadline.getTime() - now.getTime()
  const hoursLeft = timeLeft / (1000 * 60 * 60)

  if (hoursLeft < 0) return 'VIOLATED'

  // Calcular prazo total (deadline - criação)
  const totalTime = deadline.getTime() - createdAt.getTime()
  const totalHours = totalTime / (1000 * 60 * 60)

  // WARNING quando restar menos de 20% do prazo total
  const warningThreshold = totalHours * 0.20

  if (hoursLeft < warningThreshold) return 'WARNING'
  return 'OK'
}
```

**Considerações:**
- **Timezone:** Datas são strings ISO, `new Date()` lida corretamente
- **Precisão:** Cálculo em milissegundos garante precisão
- **Performance:** Cálculos simples, sem chamadas de API extras
- **Manutenibilidade:** Lógica auto-contida, fácil de testar

**Complexidade:** Baixa (5-10 linhas)

**Alternativa Futura (Fase 2):**
Se necessário usar `warningHours` exatas:
```typescript
// Buscar settings via hook no componente pai e passar como prop
const { data: slaSettings } = useSLASettings()
const warningHours = findMatchingRule(slaSettings, complaint)?.warningHours

<SLAStatusBadge complaint={complaint} warningHours={warningHours} />
```

---

### Solução 3: Card - Destaque Visual para SLA Violado

**Estratégia:** Classes condicionais com prioridade de violação > prioridade

**Código Proposto:**

```typescript
// complaint-card-v2.tsx (linhas 95-110)

const hasAttachments = complaint.attachments && complaint.attachments.length > 0
const config = priorityConfig[complaint.priority]

// ✅ NOVO: Classes para card violado
const violatedStyles = complaint.slaViolated
  ? 'border border-red-500 dark:border-red-400 bg-red-50 dark:bg-red-950/30'
  : `${config.bg} ${config.border}`

return (
  <div
    ref={setNodeRef}
    style={style}
    {...listeners}
    {...attributes}
    className={`
      ${violatedStyles}
      bg-white dark:bg-gray-800 rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200 cursor-grab
      ${dndIsDragging || isDragging ? 'opacity-80 cursor-grabbing' : ''}
      text-left w-full
    `}
  >
    {/* Card content */}
  </div>
)
```

**Classes Tailwind Aplicadas:**

| Propriedade | Valor Normal | Valor Violado |
|-------------|--------------|---------------|
| Borda | `border-l-4 border-l-{color}` (prioridade) | `border border-red-500` (completa) |
| Background | `bg-{color}-50` (prioridade) | `bg-red-50` (sempre vermelho) |
| Cantos | `rounded-lg` (herda) | `rounded-lg` (herda) |
| Texto | Preto/branco | **Não altera** (mantém legibilidade) |

**Dark Mode:**
```typescript
const violatedStyles = complaint.slaViolated
  ? 'border border-red-500 dark:border-red-400 bg-red-50 dark:bg-red-950/30'
  : `${config.bg} ${config.border}`
```

**Acessibilidade:**
```typescript
// Adicionar aria-label no card quando violado
<div
  ref={setNodeRef}
  style={style}
  {...listeners}
  {...attributes}
  className={`${violatedStyles} ...`}
  role="article"
  aria-label={
    complaint.slaViolated
      ? `Reclamação ${complaint.protocol} - SLA VIOLADO - ${config.label} prioridade`
      : `Reclamação ${complaint.protocol} - ${config.label} prioridade`
  }
>
```

**Ordem de Aplicação de Classes:**
1. `violatedStyles` (condicional) - contém border + bg
2. `bg-white dark:bg-gray-800` - **sobrescrito** por `bg-red-50` se violado
3. `rounded-lg shadow-sm hover:shadow-md` - aplicados sempre
4. Opacity/cursor - estado de dragging

**Complexidade:** Baixa (3-5 linhas)

**Resultado Visual:**

```
┌─────────────────────────────────────┐
│  NORMAL (Prioridade Alta)           │
│  ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓ │
│  ┃ 🟠 #REC-123  [2h restantes]    ┃ │
│  ┃ Título da reclamação...         ┃ │
│  ┃ 👤 João Silva                   ┃ │
│  ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛ │
│  Borda laranja esquerda (4px)       │
│  Fundo laranja claro                │
└─────────────────────────────────────┘

┌─────────────────────────────────────┐
│  VIOLADO (qualquer prioridade)      │
│  ┌─────────────────────────────────┐ │
│  │ 🔴 #REC-456  [Vencido]          │ │
│  │ Título da reclamação...         │ │
│  │ 👤 Maria Santos                 │ │
│  └─────────────────────────────────┘ │
│  Borda vermelha completa (1px)      │
│  Fundo vermelho claro               │
│  Cantos arredondados                │
└─────────────────────────────────────┘
```

---

## 3. Considerações de UX/Acessibilidade

### Problema 1: Modal

**UX:**
- ✅ Exibir descrição (obrigatória) garante informação relevante sempre visível
- ✅ Truncamento a 100 chars evita título excessivamente longo
- ⚠️ Se descrição for muito curta (< 10 chars), considerar fallback para "Detalhes da reclamação"

**Acessibilidade:**
- ✅ `<Dialog.Title>` mantém estrutura semântica ARIA
- ✅ Nenhum impacto em leitores de tela

---

### Problema 2: SLA Badge

**UX:**
- ✅ Warning dinâmico (20% do prazo) é proporcional à urgência
- ✅ URGENTE (2h) entra em warning com 24min restantes (mais sensível)
- ✅ BAIXA (72h) entra em warning com 14h restantes (menos alarmes falsos)
- ⚠️ Label "Xh restantes" pode mostrar frações (ex: "0.3h") - considerar arredondar ou formatar como "18min"

**Acessibilidade:**
- ✅ `role="status"` e `aria-live="polite"` já implementados
- ✅ `aria-label` descreve status completo
- ⚠️ Cores não são única forma de comunicação (ícones incluídos)

**Melhorias Futuras:**
```typescript
// Formatar horas restantes de forma amigável
const formatHoursLeft = (hours: number): string => {
  if (hours < 1) {
    const minutes = Math.round(hours * 60)
    return `${minutes}min`
  }
  if (hours < 24) {
    return `${Math.round(hours)}h`
  }
  const days = Math.floor(hours / 24)
  return `${days}d`
}
```

---

### Problema 3: Card Violado

**UX:**
- ✅ Borda vermelha completa é mais visível que borda lateral
- ✅ Fundo vermelho clarinho (red-50) mantém legibilidade
- ⚠️ Não alterar cor do texto (manter preto/branco) para legibilidade
- ✅ Badge SLA "Vencido" já indica status, borda é reforço visual

**Acessibilidade:**
- ✅ `aria-label` descreve status de violação
- ✅ Contraste de cores atende WCAG 2.1 AA:
  - `bg-red-50` + `text-gray-900` = contraste > 7:1
  - `dark:bg-red-950/30` + `dark:text-white` = contraste > 7:1
- ✅ Informação não depende só de cor (badge textual "Vencido")

**Keyboard Navigation:**
- ✅ Card mantém `cursor-grab` e atributos de drag-and-drop
- ✅ Botões "Ver resumo" e "Detalhes" permanecem focáveis

---

## 4. Pseudo-Código das Implementações

### Implementação 1: Modal

```typescript
// FILE: /var/www/avertum/frontend/src/features/complaints/complaint-detail-modal.tsx
// LINE: 79

// BEFORE:
{complaint?.title || complaint?.description.substring(0, 100)}

// AFTER:
{complaint?.description.substring(0, 100) || complaint?.title || 'Sem descrição'}
```

---

### Implementação 2: SLA Badge

```typescript
// FILE: /var/www/avertum/frontend/src/features/complaints/components/sla-status-badge.tsx
// LINE: 10-22

// BEFORE:
const getSLAStatus = (): 'OK' | 'WARNING' | 'VIOLATED' => {
  if (complaint.slaViolated) return 'VIOLATED'
  if (!complaint.slaDeadline) return 'OK'

  const now = new Date()
  const deadline = new Date(complaint.slaDeadline)
  const timeLeft = deadline.getTime() - now.getTime()
  const hoursLeft = timeLeft / (1000 * 60 * 60)

  if (hoursLeft < 0) return 'VIOLATED'
  if (hoursLeft < 6) return 'WARNING'  // ❌ FIXO
  return 'OK'
}

// AFTER:
const getSLAStatus = (): 'OK' | 'WARNING' | 'VIOLATED' => {
  if (complaint.slaViolated) return 'VIOLATED'
  if (!complaint.slaDeadline) return 'OK'

  const now = new Date()
  const deadline = new Date(complaint.slaDeadline)
  const createdAt = new Date(complaint.createdAt)

  // Calcular tempo restante
  const timeLeft = deadline.getTime() - now.getTime()
  const hoursLeft = timeLeft / (1000 * 60 * 60)

  if (hoursLeft < 0) return 'VIOLATED'

  // Calcular prazo total (deadline - criação)
  const totalTime = deadline.getTime() - createdAt.getTime()
  const totalHours = totalTime / (1000 * 60 * 60)

  // WARNING quando restar menos de 20% do prazo total
  const warningThreshold = totalHours * 0.20

  if (hoursLeft < warningThreshold) return 'WARNING'
  return 'OK'
}

// OPCIONAL: Melhorar label de horas restantes
const labels = {
  OK: 'No prazo',
  WARNING: complaint.slaDeadline
    ? formatHoursLeft(Math.floor((new Date(complaint.slaDeadline).getTime() - Date.now()) / (1000 * 60 * 60)))
    : 'Próximo do prazo',
  VIOLATED: 'Vencido',
}

// Helper function
const formatHoursLeft = (hours: number): string => {
  if (hours < 1) {
    const minutes = Math.round(hours * 60)
    return `${minutes}min restantes`
  }
  if (hours < 24) {
    return `${Math.round(hours)}h restantes`
  }
  const days = Math.floor(hours / 24)
  const remainingHours = hours % 24
  return remainingHours > 0 ? `${days}d ${Math.round(remainingHours)}h` : `${days}d restantes`
}
```

---

### Implementação 3: Card Violado

```typescript
// FILE: /var/www/avertum/frontend/src/features/complaints/complaint-card-v2.tsx
// LINES: 95-110

// BEFORE:
const hasAttachments = complaint.attachments && complaint.attachments.length > 0
const config = priorityConfig[complaint.priority]

return (
  <div
    ref={setNodeRef}
    style={style}
    {...listeners}
    {...attributes}
    className={`
      ${config.bg} ${config.border}
      bg-white dark:bg-gray-800 rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200 cursor-grab
      ${dndIsDragging || isDragging ? 'opacity-80 cursor-grabbing' : ''}
      text-left w-full
    `}
  >

// AFTER:
const hasAttachments = complaint.attachments && complaint.attachments.length > 0
const config = priorityConfig[complaint.priority]

// ✅ Classes condicionais para SLA violado
const violatedStyles = complaint.slaViolated
  ? 'border border-red-500 dark:border-red-400 bg-red-50 dark:bg-red-950/30'
  : `${config.bg} ${config.border}`

// ✅ aria-label dinâmico
const cardLabel = complaint.slaViolated
  ? `Reclamação ${complaint.protocol} - SLA VIOLADO - ${config.label} prioridade`
  : `Reclamação ${complaint.protocol} - ${config.label} prioridade`

return (
  <div
    ref={setNodeRef}
    style={style}
    {...listeners}
    {...attributes}
    className={`
      ${violatedStyles}
      bg-white dark:bg-gray-800 rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200 cursor-grab
      ${dndIsDragging || isDragging ? 'opacity-80 cursor-grabbing' : ''}
      text-left w-full
    `}
    role="article"
    aria-label={cardLabel}
  >
```

---

## 5. Plano de Testes

### Teste 1: Modal - Título/Descrição

**Cenários:**

| # | Complaint.title | Complaint.description | Esperado no Modal |
|---|-----------------|----------------------|-------------------|
| 1 | "Título curto" | "Descrição longa..." | "Descrição longa... (100 chars)" |
| 2 | null | "Descrição longa..." | "Descrição longa... (100 chars)" |
| 3 | "Título" | "Desc" | "Desc" |
| 4 | null | "" (vazio) | "Sem descrição" |

**Método:** Teste unitário com React Testing Library
```typescript
it('deve mostrar descrição como título no modal', () => {
  const complaint = {
    ...mockComplaint,
    title: null,
    description: 'Esta é uma descrição longa que deve aparecer no modal'
  }

  render(<ComplaintDetailModal complaint={complaint} isOpen={true} onClose={jest.fn()} />)

  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Esta é uma descrição longa')
})
```

---

### Teste 2: SLA Badge - Cálculo Dinâmico

**Cenários:**

| # | Prazo Total | Horas Restantes | % Restante | Esperado |
|---|-------------|-----------------|------------|----------|
| 1 | 2h (URGENTE) | 0.3h (18min) | 15% | WARNING |
| 2 | 2h (URGENTE) | 1h | 50% | OK |
| 3 | 12h (ALTA) | 2h | 16.6% | WARNING |
| 4 | 12h (ALTA) | 5h | 41.6% | OK |
| 5 | 72h (BAIXA) | 10h | 13.8% | WARNING |
| 6 | 72h (BAIXA) | 20h | 27.7% | OK |
| 7 | Qualquer | -1h | - | VIOLATED |
| 8 | Qualquer | - (slaViolated=true) | - | VIOLATED |

**Método:** Teste unitário
```typescript
describe('SLAStatusBadge - cálculo dinâmico', () => {
  it('deve mostrar WARNING quando restar < 20% do prazo', () => {
    const now = new Date('2025-10-29T10:00:00Z')
    const createdAt = new Date('2025-10-29T08:00:00Z') // 2h atrás
    const deadline = new Date('2025-10-29T10:18:00Z')  // 18min no futuro (15% de 2h)

    jest.setSystemTime(now)

    const complaint = {
      ...mockComplaint,
      createdAt: createdAt.toISOString(),
      slaDeadline: deadline.toISOString(),
      slaViolated: false
    }

    render(<SLAStatusBadge complaint={complaint} />)

    expect(screen.getByText(/restantes/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Status do SLA: /i)).toHaveClass('text-amber-700')
  })
})
```

---

### Teste 3: Card Violado - Estilos

**Cenários:**

| # | slaViolated | Esperado |
|---|-------------|----------|
| 1 | true | `border-red-500 bg-red-50` |
| 2 | false (URGENTE) | `border-l-red-500 bg-red-50` (prioridade) |
| 3 | false (BAIXA) | `border-l-green-500 bg-green-50` (prioridade) |

**Método:** Snapshot test + classe CSS
```typescript
it('deve aplicar estilos de violação quando slaViolated=true', () => {
  const complaint = {
    ...mockComplaint,
    slaViolated: true,
    priority: ComplaintPriority.BAIXA // Mesmo sendo baixa, deve ser vermelho
  }

  const { container } = render(<ComplaintCardV2 complaint={complaint} />)
  const card = container.firstChild

  expect(card).toHaveClass('border-red-500')
  expect(card).toHaveClass('bg-red-50')
  expect(card).not.toHaveClass('bg-green-50') // NÃO usa cor da prioridade
})
```

---

## 6. Riscos e Mitigações

| Risco | Probabilidade | Impacto | Mitigação |
|-------|--------------|---------|-----------|
| **Cálculo de % não reflete configurações exatas** | Alta | Médio | Documentar decisão; planejar Fase 2 com hook settings |
| **Formatação de horas "0.3h" confusa para usuário** | Média | Baixo | Implementar `formatHoursLeft()` helper |
| **Dark mode não testado** | Baixa | Médio | Adicionar testes com theme provider |
| **Conflito de classes Tailwind (bg-red vs bg-white)** | Baixa | Baixo | Ordem de classes correta (violatedStyles primeiro) |
| **Performance degradada ao buscar SLA settings** | Baixa (não aplicável) | N/A | Não aplicável (não busca settings) |

---

## 7. Checklist de Implementação

### Problema 1: Modal

- [ ] Alterar linha 79 de `complaint-detail-modal.tsx`
- [ ] Inverter ordem para `description || title`
- [ ] Adicionar fallback "Sem descrição"
- [ ] Testar com title null
- [ ] Testar com description vazia
- [ ] Verificar truncamento a 100 chars

### Problema 2: SLA Badge

- [ ] Adicionar cálculo de `createdAt` na função `getSLAStatus()`
- [ ] Calcular `totalHours` (deadline - criação)
- [ ] Calcular `warningThreshold` (20% de totalHours)
- [ ] Substituir `hoursLeft < 6` por `hoursLeft < warningThreshold`
- [ ] (Opcional) Implementar `formatHoursLeft()` helper
- [ ] (Opcional) Atualizar label para usar formato amigável
- [ ] Testar com URGENTE (2h)
- [ ] Testar com ALTA (12h)
- [ ] Testar com BAIXA (72h)
- [ ] Verificar timezone e precisão

### Problema 3: Card Violado

- [ ] Criar variável `violatedStyles` com condição `slaViolated`
- [ ] Substituir `${config.bg} ${config.border}` por `${violatedStyles}`
- [ ] Adicionar classes: `border border-red-500 bg-red-50`
- [ ] Adicionar dark mode: `dark:border-red-400 dark:bg-red-950/30`
- [ ] Criar variável `cardLabel` dinâmica
- [ ] Adicionar `role="article"` e `aria-label={cardLabel}`
- [ ] Testar com slaViolated=true (qualquer prioridade)
- [ ] Testar com slaViolated=false (manter cores de prioridade)
- [ ] Verificar contraste de cores (WCAG AA)
- [ ] Testar dark mode

### Testes

- [ ] Escrever teste unitário para Modal (título/descrição)
- [ ] Escrever testes para SLA Badge (6 cenários)
- [ ] Escrever teste de snapshot para Card violado
- [ ] Testar integração no Kanban completo
- [ ] Validar acessibilidade com leitor de tela

### QA

- [ ] Verificar funcionamento em Chrome/Firefox/Safari
- [ ] Testar responsividade mobile
- [ ] Validar dark mode
- [ ] Verificar drag-and-drop não quebrou
- [ ] Testar performance (não degradou)

---

## 8. Arquivos Impactados

| Arquivo | Linhas Alteradas | Tipo de Mudança |
|---------|------------------|-----------------|
| `/var/www/avertum/frontend/src/features/complaints/complaint-detail-modal.tsx` | 79 | Modificação |
| `/var/www/avertum/frontend/src/features/complaints/components/sla-status-badge.tsx` | 10-45 | Modificação + opcional helper |
| `/var/www/avertum/frontend/src/features/complaints/complaint-card-v2.tsx` | 95-110 | Modificação |

**Total:** 3 arquivos, ~15-25 linhas alteradas

---

## 9. Cronograma Estimado

| Tarefa | Tempo Estimado | Dependências |
|--------|----------------|--------------|
| Implementação 1 (Modal) | 5min | - |
| Implementação 2 (SLA Badge) | 20min | - |
| Implementação 3 (Card Violado) | 15min | - |
| Testes unitários | 30min | Implementações concluídas |
| Testes manuais + QA | 20min | Testes unitários ok |
| **TOTAL** | **1h 30min** | - |

---

## 10. Alternativas Consideradas

### Alternativa 1: Buscar `warningHours` via `useSLASettings()`

**Prós:**
- Usa configuração exata do admin
- Mais preciso

**Contras:**
- Adiciona hook no componente Badge
- Complexidade de match (type + priority + regra ALL)
- Performance: chamada de API extra (cache React Query ajuda, mas ainda há overhead)
- Propagação de props ou context

**Decisão:** Rejeitada para Fase 1 (usar % 20%)

**Implementação (referência futura):**
```typescript
// Parent component (KanbanBoard ou ComplaintList)
const { data: slaSettings } = useSLASettings()

// Helper function
const findMatchingRule = (
  settings: SLASettingsData | undefined,
  complaint: Complaint
): SLARuleData | undefined => {
  if (!settings?.rules) return undefined

  // 1. Buscar regra exata (type + priority)
  let rule = settings.rules.find(
    r => r.type === complaint.type && r.priority === complaint.priority
  )

  // 2. Fallback: type específico + priority ALL
  if (!rule) {
    rule = settings.rules.find(
      r => r.type === complaint.type && r.priority === 'ALL'
    )
  }

  // 3. Fallback: type ALL + priority específica
  if (!rule) {
    rule = settings.rules.find(
      r => r.type === 'ALL' && r.priority === complaint.priority
    )
  }

  // 4. Fallback: ALL + ALL
  if (!rule) {
    rule = settings.rules.find(
      r => r.type === 'ALL' && r.priority === 'ALL'
    )
  }

  return rule
}

// Pass to Badge
<SLAStatusBadge
  complaint={complaint}
  warningHours={findMatchingRule(slaSettings, complaint)?.warningHours}
/>
```

---

### Alternativa 2: Alterar Texto do Card Violado (ao invés de só borda)

**Proposta:** Mudar cor do texto para vermelho quando violado

**Prós:**
- Reforço visual adicional

**Contras:**
- **Quebra de acessibilidade:** Contraste pode ficar ruim (red-700 sobre red-50)
- Inconsistência com dark mode
- Texto já tem badge "Vencido"

**Decisão:** Rejeitada (manter texto preto/branco para legibilidade)

---

## 11. Definição de Sucesso

As correções serão consideradas bem-sucedidas quando:

- ✅ Modal SEMPRE exibe descrição (truncada) como título
- ✅ SLA Badge mostra WARNING baseado em 20% do prazo total
- ✅ Cards violados têm borda vermelha completa + fundo vermelho clarinho
- ✅ Todos os testes unitários passam
- ✅ Acessibilidade WCAG 2.1 AA mantida
- ✅ Dark mode funciona corretamente
- ✅ Performance não degradou (< 100ms render time)
- ✅ Drag-and-drop não foi afetado
- ✅ Documentação atualizada

---

## 12. Próximos Passos (Pós-Implementação)

### Fase 2 - Melhorias Futuras

1. **SLA Badge com `warningHours` exatas:**
   - Implementar `findMatchingRule()` helper
   - Adicionar prop `warningHours` ao Badge
   - Testar performance com hook `useSLASettings()`

2. **Formatação de tempo amigável:**
   - Implementar `formatHoursLeft()` para labels
   - Mostrar "18min" ao invés de "0.3h"
   - Mostrar "2d 5h" ao invés de "53h"

3. **Animação de transição:**
   - Adicionar animação suave quando card muda para violado
   - Pulse effect na borda vermelha

4. **Notificação visual:**
   - Toast quando card entra em WARNING
   - Badge de contagem de cards violados no header do Kanban

---

[HANDOFF]
→ Destinatários: Frontend Implementer, QA Team, Product Owner

Próximos passos:
- [ ] Implementar correção 1 (Modal) - 5min
- [ ] Implementar correção 2 (SLA Badge) - 20min
- [ ] Implementar correção 3 (Card Violado) - 15min
- [ ] Escrever testes unitários - 30min
- [ ] Executar testes manuais + QA - 20min
- [ ] Build e commit das alterações
- [ ] Deploy para staging
- [ ] Validação com Product Owner

Artefatos entregues:
- `/docs/frontend/kanban-sla-fixes-plan.md` - Este documento

Dependências:
- Nenhuma dependência de backend (mudanças apenas frontend)
- Nenhuma dependência de design (usa cores do Tailwind existentes)
- React Query hook `useSLASettings()` já existe (não usado na Fase 1)

Riscos conhecidos:
- Cálculo de 20% pode não refletir `warningHours` configurado (planejado para Fase 2)
- Formatação de horas pode ser confusa (helper opcional implementado no pseudo-código)

Aprovações necessárias:
- Product Owner: Validar critério de 20% para warning
- Design Team: Aprovar visual de borda vermelha completa
- QA Team: Validar testes de acessibilidade

Tempo total estimado: 1h 30min
