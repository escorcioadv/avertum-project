# 📊 FASE 2: Implementar Relatórios com Dados Reais

## 📋 Visão Geral

**Objetivo**: Substituir dados mockados por dados reais vindos da API nos relatórios e dashboards da página de reclamações.

**Componente Alvo**: `/frontend/src/features/complaints/complaint-reports.tsx`

**Endpoint Principal**: `/api/complaints/stats` (já existente, precisa melhorias)

---

## 🎯 Escopo Detalhado

### Dados Mockados Atualmente

```typescript
// 1. Estatísticas Gerais (mockStats)
{
  totalComplaints: 156,
  openComplaints: 23,
  resolvedComplaints: 118,
  overdueComplaints: 15,
  averageResponseTime: '2.4h',
  resolutionRate: 75.6,
  slaComplianceRate: 85.2,
}

// 2. Evolução Mensal (mockMonthlyData)
[
  { month: 'Jan', total: 12, resolvidas: 10, slaEstourado: 2 },
  // ... 6 meses
]

// 3. Reclamações por Tipo (mockComplaintsByType)
[
  { name: 'Atendimento', value: 45 },
  { name: 'Tratamento', value: 38 },
  // ... outros tipos
]

// 4. Reclamações por Status (mockComplaintsByStatus)
[
  { name: 'Resolvidas', value: 118, color: '#10b981' },
  { name: 'Em Análise', value: 18, color: '#f59e0b' },
  // ... outros status
]
```

---

## 🏗️ Arquitetura da Solução

### Backend (API)

#### 2.1. Melhorias no Endpoint `/api/complaints/stats`

**Arquivo**: `/var/www/avertum/backend/src/modules/complaint/complaint-routes.ts`

**Status Atual**: ✅ Endpoint existe (linhas 922-1005)

**Melhorias Necessárias**:

1. ✅ **Já Implementado**:
   - Total de reclamações
   - Reclamações abertas (ABERTA + EM_ANALISE)
   - Reclamações resolvidas
   - SLA violados (count where slaViolated = true)
   - Reclamações por tipo (groupBy)
   - Tendência mensal (últimos 12 meses)

2. ❌ **A Implementar**:
   - **Tempo médio de resposta** (atualmente hardcoded = 48)
   - **Tempo médio de resolução**
   - **Taxa de resolução** (%)
   - **Taxa de compliance SLA** (%)
   - **Comparação com período anterior** (+X% vs mês anterior)
   - **Distribuição por status** (count por status)
   - **SLA estourados no monthly trend**
   - **Filtros de timeframe** (week, month, year)

#### 2.2. Nova Interface de Resposta

```typescript
interface ComplaintStatsResponse {
  // Período da consulta
  period: {
    start: Date
    end: Date
    type: 'week' | 'month' | 'year'
  }

  // Estatísticas principais
  stats: {
    totalComplaints: number
    openComplaints: number
    resolvedComplaints: number
    closedComplaints: number
    slaViolations: number

    // Métricas de tempo (em horas)
    averageResponseTime: number
    averageResolutionTime: number

    // Taxas (%)
    resolutionRate: number
    slaComplianceRate: number
  }

  // Comparação com período anterior
  comparison: {
    totalComplaints: { value: number, percentChange: number }
    resolutionRate: { value: number, percentChange: number }
    averageResponseTime: { value: number, percentChange: number }
    slaComplianceRate: { value: number, percentChange: number }
  }

  // Distribuições
  byType: Array<{ name: string, value: number }>
  byStatus: Array<{ name: string, value: number }>
  byPriority: Array<{ name: string, value: number }>

  // Tendência temporal
  monthlyTrend: Array<{
    month: string
    total: number
    resolved: number
    slaViolated: number
  }>
}
```

### Frontend (UI)

#### 2.3. Serviço de Relatórios

**Arquivo a criar**: `/var/www/avertum/frontend/src/services/complaint-reports.ts`

```typescript
export interface TimeframeType = 'week' | 'month' | 'year'

export class ComplaintReportsService {
  async getStats(timeframe: TimeframeType): Promise<ComplaintStatsResponse>
}

export const reportService = new ComplaintReportsService()
```

#### 2.4. Hook React Query

**Arquivo a criar**: `/var/www/avertum/frontend/src/hooks/useComplaintStats.ts`

```typescript
export function useComplaintStats(timeframe: TimeframeType) {
  return useQuery({
    queryKey: ['complaint-stats', timeframe],
    queryFn: () => reportService.getStats(timeframe),
    staleTime: 1000 * 60 * 5, // 5 minutos
  })
}
```

#### 2.5. Atualização do Componente

**Arquivo**: `/var/www/avertum/frontend/src/features/complaints/complaint-reports.tsx`

**Mudanças**:
1. Remover todos os dados mockados
2. Adicionar `useComplaintStats(timeframe)` hook
3. Adicionar loading skeleton
4. Adicionar error states
5. Conectar dados reais aos gráficos

---

## 📝 Plano de Implementação Detalhado

### **STEP 1: Backend - Melhorar Cálculo de Métricas**

**Arquivo**: `backend/src/modules/complaint/complaint-routes.ts`

**Tarefas**:

1.1. **Calcular Tempo Médio de Resposta**
```typescript
// Query para calcular tempo médio entre criação e primeira ação
const avgResponseTime = await fastify.prisma.$queryRaw`
  SELECT AVG(
    EXTRACT(EPOCH FROM (a."createdAt" - c."createdAt")) / 3600
  )::numeric as avg_hours
  FROM complaints c
  INNER JOIN complaint_actions a ON a."complaintId" = c.id
  WHERE c."tenantId" = ${tenantId}
    AND c."createdAt" >= ${startDate}
    AND c."createdAt" <= ${endDate}
    AND a."type" IN ('COMMENT', 'STATUS_CHANGE')
    AND a."createdAt" = (
      SELECT MIN("createdAt")
      FROM complaint_actions
      WHERE "complaintId" = c.id
    )
`
```

1.2. **Calcular Tempo Médio de Resolução**
```typescript
// Query para calcular tempo médio entre criação e resolução
const avgResolutionTime = await fastify.prisma.$queryRaw`
  SELECT AVG(
    EXTRACT(EPOCH FROM ("resolvedAt" - "createdAt")) / 3600
  )::numeric as avg_hours
  FROM complaints
  WHERE "tenantId" = ${tenantId}
    AND status = 'RESOLVIDA'
    AND "resolvedAt" IS NOT NULL
    AND "createdAt" >= ${startDate}
    AND "createdAt" <= ${endDate}
`
```

1.3. **Calcular Taxas**
```typescript
const resolutionRate = totalComplaints > 0
  ? (resolvedComplaints / totalComplaints) * 100
  : 0

const slaComplianceRate = totalComplaints > 0
  ? ((totalComplaints - slaViolations) / totalComplaints) * 100
  : 0
```

1.4. **Adicionar Distribuição por Status**
```typescript
const byStatus = await fastify.prisma.complaint.groupBy({
  by: ['status'],
  where: { tenantId, createdAt: { gte: startDate, lte: endDate } },
  _count: { status: true },
})
```

1.5. **Melhorar Monthly Trend (adicionar SLA estourados)**
```typescript
const monthlyTrendRaw = await fastify.prisma.$queryRaw`
  SELECT
    TO_CHAR("createdAt", 'YYYY-MM') as month,
    COUNT(*)::bigint as total,
    SUM(CASE WHEN status = 'RESOLVIDA' THEN 1 ELSE 0 END)::bigint as resolved,
    SUM(CASE WHEN "slaViolated" = true THEN 1 ELSE 0 END)::bigint as sla_violated
  FROM complaints
  WHERE "tenantId" = ${tenantId}
    AND "createdAt" >= NOW() - INTERVAL '12 months'
  GROUP BY TO_CHAR("createdAt", 'YYYY-MM')
  ORDER BY month
`
```

1.6. **Adicionar Comparação com Período Anterior**
```typescript
// Calcular datas do período anterior
const periodLength = endDate.getTime() - startDate.getTime()
const prevStartDate = new Date(startDate.getTime() - periodLength)
const prevEndDate = new Date(startDate)

// Buscar stats do período anterior
const prevStats = await getPeriodStats(tenantId, prevStartDate, prevEndDate)

// Calcular % de mudança
const comparison = {
  totalComplaints: {
    value: prevStats.totalComplaints,
    percentChange: calculatePercentChange(
      prevStats.totalComplaints,
      totalComplaints
    ),
  },
  // ... outras métricas
}

function calculatePercentChange(oldValue: number, newValue: number): number {
  if (oldValue === 0) return newValue > 0 ? 100 : 0
  return ((newValue - oldValue) / oldValue) * 100
}
```

1.7. **Adicionar Parâmetro de Timeframe**
```typescript
interface StatsQueryParams {
  timeframe?: 'week' | 'month' | 'year'
}

// Calcular datas baseado no timeframe
function getTimeframeDates(timeframe: 'week' | 'month' | 'year') {
  const now = new Date()
  let startDate: Date

  switch (timeframe) {
    case 'week':
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      break
    case 'month':
      startDate = new Date(now.getFullYear(), now.getMonth(), 1)
      break
    case 'year':
      startDate = new Date(now.getFullYear(), 0, 1)
      break
  }

  return { startDate, endDate: now }
}
```

### **STEP 2: Frontend - Criar Serviço de API**

**Arquivo a criar**: `frontend/src/services/complaint-reports.ts`

```typescript
import type { ComplaintType, Priority, Status } from '../types/complaint'
import { apiClient } from './api'

export type TimeframeType = 'week' | 'month' | 'year'

export interface ComplaintStatsResponse {
  period: {
    start: string
    end: string
    type: TimeframeType
  }
  stats: {
    totalComplaints: number
    openComplaints: number
    resolvedComplaints: number
    closedComplaints: number
    slaViolations: number
    averageResponseTime: number
    averageResolutionTime: number
    resolutionRate: number
    slaComplianceRate: number
  }
  comparison: {
    totalComplaints: { value: number; percentChange: number }
    resolutionRate: { value: number; percentChange: number }
    averageResponseTime: { value: number; percentChange: number }
    slaComplianceRate: { value: number; percentChange: number }
  }
  byType: Array<{ name: string; value: number }>
  byStatus: Array<{ name: string; value: number }>
  byPriority: Array<{ name: string; value: number }>
  monthlyTrend: Array<{
    month: string
    total: number
    resolved: number
    slaViolated: number
  }>
}

export class ComplaintReportsService {
  async getStats(timeframe: TimeframeType = 'month'): Promise<ComplaintStatsResponse> {
    const response = await apiClient.get<ComplaintStatsResponse>(
      '/api/complaints/stats',
      { params: { timeframe } }
    )
    return response.data
  }
}

export const reportService = new ComplaintReportsService()
```

### **STEP 3: Frontend - Criar Hook React Query**

**Arquivo a criar**: `frontend/src/hooks/useComplaintStats.ts`

```typescript
import { useQuery } from '@tanstack/react-query'
import { reportService, type TimeframeType } from '../services/complaint-reports'

export function useComplaintStats(timeframe: TimeframeType = 'month') {
  return useQuery({
    queryKey: ['complaint-stats', timeframe],
    queryFn: () => reportService.getStats(timeframe),
    staleTime: 1000 * 60 * 5, // 5 minutos
    refetchOnWindowFocus: false,
  })
}
```

### **STEP 4: Frontend - Atualizar Componente de Relatórios**

**Arquivo**: `frontend/src/features/complaints/complaint-reports.tsx`

**Mudanças**:

4.1. **Remover dados mockados**
```typescript
// DELETAR estas linhas:
const mockStats = { ... }
const mockMonthlyData = [ ... ]
const mockComplaintsByType = [ ... ]
const mockComplaintsByStatus = [ ... ]
```

4.2. **Adicionar hook e estados**
```typescript
import { useComplaintStats } from '../../hooks/useComplaintStats'

export const ComplaintReports: React.FC = () => {
  const [timeframe, setTimeframe] = useState<'week' | 'month' | 'year'>('month')

  // Buscar dados reais
  const { data, isLoading, isError, error } = useComplaintStats(timeframe)
```

4.3. **Adicionar Loading State**
```typescript
if (isLoading) {
  return (
    <div className="w-full h-auto overflow-x-hidden">
      <div className="group relative w-full p-4 sm:p-6 lg:p-8">
        {/* Loading skeleton */}
        <div className="animate-pulse space-y-6">
          <div className="h-32 bg-gray-200 dark:bg-gray-700 rounded-xl"></div>
          <div className="grid grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-24 bg-gray-200 dark:bg-gray-700 rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
```

4.4. **Adicionar Error State**
```typescript
if (isError) {
  return (
    <div className="w-full h-auto overflow-x-hidden">
      <div className="group relative w-full p-4 sm:p-6 lg:p-8">
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-6">
          <p className="text-red-800 dark:text-red-200">
            Erro ao carregar relatórios: {error?.message}
          </p>
        </div>
      </div>
    </div>
  )
}
```

4.5. **Conectar dados reais aos cards de estatísticas**
```typescript
// Substituir mockStats por data.stats
<p className="text-2xl font-bold text-blue-900 dark:text-blue-100 mt-1">
  {data.stats.totalComplaints}
</p>

// Adicionar comparação com período anterior
<div className="flex items-center gap-1 mt-2 text-xs text-blue-600 dark:text-blue-400">
  {data.comparison.totalComplaints.percentChange > 0 ? (
    <ArrowTrendingUpIcon className="h-3 w-3" />
  ) : (
    <ArrowTrendingDownIcon className="h-3 w-3" />
  )}
  <span>
    {data.comparison.totalComplaints.percentChange > 0 ? '+' : ''}
    {data.comparison.totalComplaints.percentChange.toFixed(1)}% vs período anterior
  </span>
</div>
```

4.6. **Conectar dados aos gráficos**
```typescript
// Evolução Mensal - substituir mockMonthlyData
<LineChart data={data.monthlyTrend}>
  {/* ... */}
</LineChart>

// Por Tipo - substituir mockComplaintsByType
<BarChart data={data.byType}>
  {/* ... */}
</BarChart>

// Por Status - substituir mockComplaintsByStatus
<PieChart>
  <Pie data={data.byStatus} {/* ... */}>
    {data.byStatus.map((entry, index) => (
      <Cell key={`cell-${index}`} fill={getStatusColor(entry.name)} />
    ))}
  </Pie>
</PieChart>
```

4.7. **Adicionar helper para cores dos status**
```typescript
function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    'RESOLVIDA': '#10b981',
    'EM_ANALISE': '#f59e0b',
    'ABERTA': '#ef4444',
    'ENCERRADA': '#6b7280',
  }
  return colors[status] || '#9ca3af'
}
```

4.8. **Formatar tempo de resposta**
```typescript
function formatTime(hours: number): string {
  if (hours < 1) {
    return `${Math.round(hours * 60)}min`
  }
  if (hours < 24) {
    return `${hours.toFixed(1)}h`
  }
  const days = Math.floor(hours / 24)
  const remainingHours = Math.round(hours % 24)
  return `${days}d ${remainingHours}h`
}

// Usar no componente:
<p className="text-2xl font-bold text-yellow-900 dark:text-yellow-100 mt-1">
  {formatTime(data.stats.averageResponseTime)}
</p>
```

---

## ✅ Checklist de Implementação

### Backend
- [ ] Adicionar parâmetro `timeframe` ao endpoint stats
- [ ] Implementar função `getTimeframeDates()`
- [ ] Calcular tempo médio de resposta (query com JOIN)
- [ ] Calcular tempo médio de resolução (query com resolvedAt)
- [ ] Calcular taxa de resolução (%)
- [ ] Calcular taxa de compliance SLA (%)
- [ ] Adicionar distribuição por status (groupBy)
- [ ] Adicionar distribuição por prioridade (groupBy)
- [ ] Melhorar monthly trend (incluir slaViolated)
- [ ] Implementar comparação com período anterior
- [ ] Criar interface TypeScript completa
- [ ] Testar endpoint com diferentes timeframes
- [ ] Documentar response schema

### Frontend
- [ ] Criar `complaint-reports.ts` service
- [ ] Criar `useComplaintStats.ts` hook
- [ ] Remover todos os dados mockados
- [ ] Adicionar loading skeleton
- [ ] Adicionar error state
- [ ] Conectar stats cards aos dados reais
- [ ] Adicionar comparações com período anterior
- [ ] Conectar gráfico de evolução mensal
- [ ] Conectar gráfico de distribuição por tipo
- [ ] Conectar gráfico de distribuição por status
- [ ] Adicionar gráfico de distribuição por prioridade
- [ ] Implementar helper `formatTime()`
- [ ] Implementar helper `getStatusColor()`
- [ ] Testar com dados reais
- [ ] Verificar responsividade

### Testes
- [ ] Testar endpoint stats vazio (sem reclamações)
- [ ] Testar timeframe=week
- [ ] Testar timeframe=month
- [ ] Testar timeframe=year
- [ ] Verificar cálculo de percentChange quando período anterior = 0
- [ ] Testar loading states no frontend
- [ ] Testar error states no frontend
- [ ] Verificar performance com grande volume de dados

### Finalização
- [ ] Executar `npm run build` no backend
- [ ] Executar `npm run build` no frontend
- [ ] Restart backend (pm2 restart)
- [ ] Testar integração completa
- [ ] Commit das mudanças

---

## 🔧 Comandos Úteis

```bash
# Backend
cd /var/www/avertum/backend
npm run type-check
npm run build

# Frontend
cd /var/www/avertum/frontend
npm run type-check
npm run build

# Restart
pm2 restart avertum-backend-dev

# Test endpoint
curl -H "Authorization: Bearer <token>" \
  "http://localhost:3001/api/complaints/stats?timeframe=month"
```

---

## 📊 Exemplo de Resposta da API

```json
{
  "period": {
    "start": "2025-01-01T00:00:00.000Z",
    "end": "2025-01-16T23:59:59.999Z",
    "type": "month"
  },
  "stats": {
    "totalComplaints": 156,
    "openComplaints": 23,
    "resolvedComplaints": 118,
    "closedComplaints": 15,
    "slaViolations": 12,
    "averageResponseTime": 2.4,
    "averageResolutionTime": 18.5,
    "resolutionRate": 75.6,
    "slaComplianceRate": 92.3
  },
  "comparison": {
    "totalComplaints": { "value": 140, "percentChange": 11.4 },
    "resolutionRate": { "value": 72.1, "percentChange": 4.9 },
    "averageResponseTime": { "value": 2.9, "percentChange": -17.2 },
    "slaComplianceRate": { "value": 88.5, "percentChange": 4.3 }
  },
  "byType": [
    { "name": "ATENDIMENTO", "value": 45 },
    { "name": "TRATAMENTO", "value": 38 },
    { "name": "FINANCEIRO", "value": 28 },
    { "name": "ESTRUTURA", "value": 25 },
    { "name": "GERAL", "value": 20 }
  ],
  "byStatus": [
    { "name": "RESOLVIDA", "value": 118 },
    { "name": "EM_ANALISE", "value": 18 },
    { "name": "ABERTA", "value": 15 },
    { "name": "ENCERRADA", "value": 5 }
  ],
  "byPriority": [
    { "name": "BAIXA", "value": 40 },
    { "name": "MEDIA", "value": 65 },
    { "name": "ALTA", "value": 38 },
    { "name": "URGENTE", "value": 13 }
  ],
  "monthlyTrend": [
    { "month": "2024-08", "total": 12, "resolved": 10, "slaViolated": 1 },
    { "month": "2024-09", "total": 18, "resolved": 15, "slaViolated": 2 },
    { "month": "2024-10", "total": 24, "resolved": 20, "slaViolated": 3 },
    { "month": "2024-11", "total": 20, "resolved": 16, "slaViolated": 1 },
    { "month": "2024-12", "total": 28, "resolved": 22, "slaViolated": 4 },
    { "month": "2025-01", "total": 54, "resolved": 35, "slaViolated": 1 }
  ]
}
```

---

## 🎨 Melhorias Visuais Adicionais (Opcional)

1. **Auto-refresh**: Adicionar botão para atualizar dados
2. **Export**: Permitir download dos gráficos como PNG
3. **Drill-down**: Clicar no gráfico para ver detalhes
4. **Filtros avançados**: Por tipo, prioridade, período customizado
5. **Alertas**: Notificar quando SLA compliance < 80%
6. **Comparativo**: Mostrar evolução em sparklines nos cards

---

**Estimativa de Tempo**: 4-6 horas
**Complexidade**: Média-Alta
**Prioridade**: Alta (dados essenciais para gestão)
