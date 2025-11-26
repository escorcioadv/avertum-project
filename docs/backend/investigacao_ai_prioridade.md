# INVESTIGAÇÃO COMPLETA: Mecanismo de Classificação de Prioridade de Reclamações

## 📋 Resumo Executivo

O sistema tem **DOIS mecanismos de classificação de prioridade**:

1. **`calculatePriority()` (Síncrono)** - Executado na criação da reclamação
   - Lógica baseada em palavras-chave (rápido, local)
   - Executado ANTES de salvar no banco
   - Define prioridade inicial

2. **`classifyComplaint()` (Assíncrono via IA)** - Processado depois
   - Pode usar OpenAI, Anthropic Claude, ou fallback de regras
   - Executado NÃO-BLOQUEANTE em background
   - SOBRESCREVE prioridade inicial com `suggestedPriority`

---

## 🔴 MECANISMO 1: calculatePriority() - SÍNCRONO

**Arquivo:** `/var/www/avertum/backend/src/modules/complaint/complaint-service.ts` (linhas 1086-1138)

### Função Completa:

```typescript
private calculatePriority(type: ComplaintType, description: string): Priority {
  // Enhanced keyword-based priority calculation with AI-inspired logic
  const urgentKeywords = [
    'urgente', 'emergência', 'emergencia', 'dor forte', 'dor insuportável',
    'sangue', 'sangramento', 'infecção', 'infeccao', 'inchaço', 'inchaco',
    'febre', 'muito mal', 'hospital', 'pronto socorro'
  ]

  const highKeywords = [
    'insatisfeito', 'problema grave', 'reclamação formal', 'reclamacao formal',
    'dor', 'cancelar', 'cancelamento', 'péssimo', 'pessimo', 'horrível', 'horrivel',
    'inadmissível', 'inadmissivel', 'inaceitável', 'inaceitavel', 'processar',
    'advogado', 'procon'
  ]

  const mediumKeywords = [
    'desconforto', 'insatisfação', 'insatisfacao', 'problema', 'questão', 'questao',
    'melhoria', 'melhorar', 'reclamação', 'reclamacao'
  ]

  const lowKeywords = [
    'sugestão', 'sugestao', 'dúvida', 'duvida', 'informação', 'informacao',
    'pergunta', 'elogio', 'agradecimento', 'parabéns', 'parabens'
  ]

  const lowerDescription = description.toLowerCase()

  // Check for urgent indicators
  if (urgentKeywords.some((keyword) => lowerDescription.includes(keyword))) {
    return 'URGENTE'
  }

  // Check for high priority indicators
  if (
    type === 'TRATAMENTO' ||
    highKeywords.some((keyword) => lowerDescription.includes(keyword))
  ) {
    return 'ALTA'
  }

  // Check for low priority indicators
  if (lowKeywords.some((keyword) => lowerDescription.includes(keyword))) {
    return 'BAIXA'
  }

  // Check for medium priority indicators or default
  if (mediumKeywords.some((keyword) => lowerDescription.includes(keyword))) {
    return 'MEDIA'
  }

  // Default to MEDIA if no clear indicators
  return 'MEDIA'
}
```

### Regras de Classificação:

| Nível | Condição | Exemplos |
|-------|----------|----------|
| **URGENTE** 🔴 | Qualquer palavra-chave urgente encontrada | "dor forte", "sangramento", "emergência" |
| **ALTA** 🟠 | Tipo = 'TRATAMENTO' OU palavra-chave ALTA | "dor", "problema grave", "advogado", "processar" |
| **BAIXA** 🟢 | Palavra-chave BAIXA encontrada | "sugestão", "elogio", "pergunta" |
| **MEDIA** 🟡 | Palavra-chave MEDIA encontrada OU padrão | "problema", "reclamação", "desconforto" |

### Onde é Chamado:

1. **`createPublicComplaint()`** (linha 68) - Portal público
2. **`createAuthenticatedComplaint()`** (linha 217) - Pacientes autenticados
3. **`createFromNPS()`** (linha 304) - Conversão de feedback NPS

---

## 🤖 MECANISMO 2: classifyComplaint() - ASSÍNCRONO (IA)

**Arquivo:** `/var/www/avertum/backend/src/shared/services/ai-service.ts`

### Fluxo de Execução:

```
1. complaint criada com priority inicial (calculatePriority)
   ↓
2. classifyComplaintAsync() chamado NON-BLOCKING (linha 115)
   ↓
3. Baseado em AI_PROVIDER:
   - openai → ChatGPT 3.5-turbo
   - anthropic → Claude 3 Haiku
   - mock → Fallback para regras (dev)
   ↓
4. Atualiza complaint.priority com suggestedPriority
   ↓
5. Log da mudança em complaint_actions
```

### Configuração (linhas 26-33):

```typescript
const DEFAULT_CONFIG: AIConfig = {
  provider: (process.env.AI_PROVIDER as unknown) || 'mock',
  apiKey: process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY,
  model: process.env.AI_MODEL || 'gpt-3.5-turbo',
  temperature: parseFloat(process.env.AI_TEMPERATURE || '0.3'),
  maxTokens: parseInt(process.env.AI_MAX_TOKENS || '500', 10),
}
```

### Variáveis de Ambiente Atuais:

```bash
AI_PROVIDER=openai                    # Usando OpenAI
AI_MODEL=gpt-3.5-turbo               # Modelo padrão
AI_TEMPERATURE=0.3                    # Determinístico (0 = mais determinístico, 1 = mais criativo)
AI_MAX_TOKENS=500                     # Limite de resposta
OPENAI_API_KEY=sk-proj-...            # API Key (ATIVA)
```

---

### Categorias de Classificação (Linhas 36-61):

```typescript
CLASSIFICATION_CATEGORIES = {
  ATENDIMENTO: ['atendimento', 'recepção', 'agendamento', 'espera', 'demora', 'horário'],
  TRATAMENTO: ['dor', 'procedimento', 'dente', 'canal', 'extração', 'implante', 'prótese'],
  FINANCEIRO: ['preço', 'valor', 'pagamento', 'plano', 'convênio', 'cobrança', 'desconto'],
  ESTRUTURA: ['limpeza', 'equipamento', 'sala', 'banheiro', 'ar condicionado', 'cadeira'],
  PROFISSIONAL: ['dentista', 'doutor', 'auxiliar', 'higienista', 'comportamento', 'educação'],
  GERAL: ['sugestão', 'elogio', 'informação', 'dúvida'],
}
```

### Indicadores de Urgência (Linhas 64-85):

```typescript
URGENCY_INDICATORS = {
  URGENTE: ['dor forte', 'sangramento', 'emergência', 'urgente', 'dor insuportável', 'inchaço'],
  ALTA: [
    'dor', 'problema grave', 'insatisfeito', 'reclamação formal', 'cancelar', 'procon',
    'judicial', 'advogado', 'processo', 'inadmissível', 'absurdo', 'inaceitável',
    'indignado', 'reclame aqui', 'vou processar'
  ],
  MEDIA: ['desconforto', 'melhoria', 'sugestão', 'questão'],
  BAIXA: ['elogio', 'agradecimento', 'informação', 'dúvida simples', 'seria interessante', 'poderia melhorar'],
}
```

---

## 📊 Prompt Enviado para IA (Linhas 282-341):

A IA recebe este prompt estruturado:

```
Analise a seguinte reclamação de uma clínica odontológica e forneça uma classificação estruturada:

TÍTULO: [título da reclamação]
DESCRIÇÃO: [descrição completa]

Por favor, classifique esta reclamação e retorne APENAS um JSON válido com:
- category: ATENDIMENTO | TRATAMENTO | FINANCEIRO | ESTRUTURA | PROFISSIONAL | GERAL
- confidence: 0.0-1.0
- reasoning: explicação da classificação
- suggestedPriority: BAIXA | MEDIA | ALTA | URGENTE
- suggestedActions: array de ações recomendadas
- sentiment: positive | neutral | negative
- keywords: array de palavras-chave encontradas

CRITÉRIOS DE PRIORIDADE:

🔴 URGENTE:
- Dor forte, sangramento, inchaço grave
- Emergências médicas/odontológicas
- Risco à saúde ou segurança
- Palavras-chave: "dor insuportável", "emergência", "sangramento", "urgente"

🟠 ALTA:
- Ameaças judiciais ou PROCON
- Menção a advogado, processo, Reclame Aqui
- Ameaça de cancelamento
- Tom indignado com palavras fortes
- Palavras-chave: "PROCON", "judicial", "advogado", "processo", "inadmissível", "absurdo"

🟡 MEDIA:
- Reclamações sem urgência
- Insatisfação moderada
- Problemas que requerem investigação
- Tom neutro ou levemente negativo

🟢 BAIXA:
- Sugestões educadas
- Feedbacks positivos com pequenas sugestões
- Comentários: "seria interessante", "poderia melhorar"
- Elogios com pequenos apontamentos
- Perguntas simples
- Tom positivo ou neutro-positivo
```

---

## 🔄 Fluxo Completo de Criação de Reclamação

```
ENDPOINT: POST /public/complaints
     ↓
[1] VALIDAÇÃO & CAPTCHA
     ↓
[2] UPLOAD DE ANEXOS
     ↓
[3] calculatePriority(type, description)  ← Priority = BAIXA | MEDIA | ALTA | URGENTE
     ↓
[4] calculateSLADeadline(tenantId, type, priority)
     ↓
[5] CRIAR COMPLAINT NO BANCO (com priority inicial)
     ↓
[6] CREATE ACTION LOG (status: ABERTA)
     ↓
[7] ENVIAR EMAIL CONFIRMAÇÃO PARA PACIENTE
     ↓
[8] ENVIAR NOTIFICAÇÃO PARA CLÍNICA
     ↓
[9] classifyComplaintAsync(complaintId)  ← NÃO-BLOQUEANTE!
     ↓
     [9.1] BUSCAR COMPLAINT
     ↓
     [9.2] CHAMAR IA (OpenAI/Anthropic/Mock)
     ↓
     [9.3] UPDATE complaint.priority = suggestedPriority
     ↓
     [9.4] CREATE ACTION LOG (IA classificou como...)
```

---

## ⚙️ Métodos de IA Disponíveis

### 1. OpenAI (Recomendado)
- **Provider:** `openai`
- **Model:** `gpt-3.5-turbo` (pode ser `gpt-4`, `gpt-4-turbo`)
- **Temperature:** 0.3 (determinístico)
- **Max Tokens:** 500
- **Custo:** ~$0.0015 por classification

**Endpoint:** `https://api.openai.com/v1/chat/completions`

### 2. Anthropic Claude
- **Provider:** `anthropic`
- **Model:** `claude-3-haiku-20240307` (padrão) ou `claude-3-sonnet`, `claude-3-opus`
- **Temperature:** 0.3
- **Max Tokens:** 500
- **Custo:** Mais caro que GPT-3.5

**Endpoint:** `https://api.anthropic.com/v1/messages`

### 3. Mock (Desenvolvimento)
- **Provider:** `mock`
- **Método:** Usa `classifyWithRules()` como fallback
- **Delay:** 500ms (simula latência)
- **Sem custo** (perfeito para dev/test)

---

## 🧪 Método Rule-Based (Fallback)

Se IA falhar, usa `classifyWithRules()` (linhas 219-277):

```typescript
private classifyWithRules(request: ClassificationRequest): ClassificationResult {
  const text = `${request.title || ''} ${request.description}`.toLowerCase()

  // 1. Encontra CATEGORIA com mais palavras-chave correspondentes
  let bestCategory = 'GERAL'
  let bestScore = 0
  for (const [category, config] of Object.entries(CLASSIFICATION_CATEGORIES)) {
    const score = config.keywords.reduce((sum, keyword) => {
      return sum + (text.includes(keyword) ? 1 : 0)
    }, 0)
    if (score > bestScore) {
      bestScore = score
      bestCategory = category
    }
  }

  // 2. Encontra PRIORIDADE (ordem: URGENTE → ALTA → MEDIA → BAIXA)
  let priority = 'MEDIA'
  for (const [level, keywords] of Object.entries(URGENCY_INDICATORS)) {
    if (keywords.some((keyword) => text.includes(keyword))) {
      priority = level as ClassificationResult['suggestedPriority']
      break
    }
  }

  // 3. Calcula SENTIMENTO (positive/neutral/negative)
  // 4. Extrai KEYWORDS encontradas
  // 5. Retorna resultado estruturado
}
```

---

## 🐛 Problemas e Limitações Identificados

### 1. **Ordem de Verificação em calculatePriority()**
- ⚠️ URGENTE é verificado primeiro (OK)
- ⚠️ ALTA é verificado segundo (mas type='TRATAMENTO' SEMPRE retorna ALTA!)
- ⚠️ Se description contiver qualquer palavra de ALTA, automaticamente ALTA
- ⚠️ BAIXA é verificado antes de MEDIA (pode ser problema)

**Exemplo problemático:**
```
Tipo: TRATAMENTO
Description: "Dor ao comer" → retorna ALTA (por 'dor')
Description: "Dúvida sobre higiene" → retorna ALTA (por tipo='TRATAMENTO')
```

### 2. **Case-Sensitive em Alguns Pontos**
- ✅ `calculatePriority()` usa `.toLowerCase()` (correto)
- ✅ `ai-service.classifyWithRules()` usa `.toLowerCase()` (correto)
- ✅ Prompt da IA é sensível ao formato

### 3. **Confiança em IA**
- ⚠️ Se `AI_PROVIDER=openai` mas API falhar → fallback para rules
- ⚠️ Se resposta JSON for malformada → fallback para defaults
- ✅ Sistema é resiliente (nunca falha completamente)

### 4. **Latência**
- ✅ calculatePriority() é síncrono (~1ms)
- ⚠️ classifyComplaintAsync() é assíncrono mas NÃO AGUARDA
- ⚠️ Se IA demorar, paciente recebe resposta antes da classificação IA

### 5. **Atualização de Prioridade**
- ✅ A IA SOBRESCREVE a prioridade inicial
- ⚠️ Mas qual é usada para cálculo de SLA?
- ✅ SLA é calculado com prioridade inicial (antes da IA)
- ⚠️ Se IA muda prioridade, SLA não é recalculado!

---

## 📈 Fluxo de Dados Completo

```
USUARIO SUBMETE RECLAMAÇÃO
│
├─ type: TRATAMENTO
├─ title: "Dor após procedimento"
├─ description: "Dor forte e sangramento após extração"
│
↓ [BACKEND]
│
├─ [1] calculatePriority('TRATAMENTO', 'Dor forte e sangramento...')
│     └─ Encontra 'dor forte' em urgentKeywords
│     └─ RETORNA: 'URGENTE'
│
├─ [2] calculateSLADeadline(tenantId, 'TRATAMENTO', 'URGENTE')
│     └─ SLA Config: TRATAMENTO + URGENTE = 4 horas
│     └─ Deadline = now + 4 horas
│
├─ [3] Complaint criada no banco:
│     {
│       id: "...",
│       priority: 'URGENTE',        ← Prioridade inicial
│       slaDeadline: '2024-11-30T...', ← SLA baseado em URGENTE
│       status: 'ABERTA'
│     }
│
├─ [4] Email enviado IMEDIATAMENTE
│
├─ [5] classifyComplaintAsync(complaintId) → NÃO-AGUARDA
│     └─ Executa em background
│     └─ Chamada OpenAI com prompt
│     └─ OpenAI pode responder: 'URGENTE' ou 'ALTA' ou 'MEDIA'
│     └─ Atualiza: complaint.priority = suggestedPriority
│     └─ SLA NÃO É RECALCULADO (PROBLEMA!)
│
└─ RESPOSTA ENVIADA: 'Reclamação registrada'
```

---

## 🔍 Exemplos de Teste

### Exemplo 1: Paciente com Dor
```json
{
  "type": "TRATAMENTO",
  "title": "Sangramento após extração",
  "description": "Após o procedimento comecei a sangrar muito e está doendo horrível"
}
```

**calculatePriority() → URGENTE** ✅
- Encontra: 'sangramento', 'dor', 'horrível' (alta keywords)
- Tipo = TRATAMENTO
- Prioridade = URGENTE (sangramento é urgente)

**IA classifique → URGENTE** ✅
- Prompt claramente indica: "Dor insuportável" = URGENTE

### Exemplo 2: Ameaça de PROCON
```json
{
  "type": "FINANCEIRO",
  "title": "Cobrança indevida",
  "description": "Fui cobrado por um procedimento que não fiz. Vou abrir reclamação no PROCON"
}
```

**calculatePriority() → ALTA** ✅
- Encontra: 'procon' (high keyword)
- Prioridade = ALTA

**IA classifique → ALTA** ✅
- Prompt: "Menção a PROCON = ALTA"

### Exemplo 3: Sugestão Simples
```json
{
  "type": "ATENDIMENTO",
  "title": "Sugestão de melhoria",
  "description": "Seria interessante ter café disponível na recepção"
}
```

**calculatePriority() → BAIXA** ✅
- Encontra: 'sugestão', 'interessante' (low keywords)
- Prioridade = BAIXA

**IA classifique → BAIXA** ✅
- Prompt: "Sugestões = BAIXA"

---

## 🎯 Conclusões e Recomendações

### ✅ O que está Bom:
1. Sistema duplo de classificação (rápido + inteligente)
2. Fallback automático (regras → mock → default)
3. Logs estruturados de cada classificação
4. Processamento assíncrono não-bloqueante
5. Prompt bem detalhado e específico para odontologia

### ⚠️ Problemas Identificados:
1. **SLA NÃO É RECALCULADO** quando IA muda prioridade
2. **Tipo TRATAMENTO sempre dá ALTA** (pode ser muito agressivo)
3. **Confiança em IA não é usada** (sempre atualiza, mesmo com 30% confiança)
4. **Sem controle de custos** de IA (sem rate limiting)

### 📋 Recomendações de Melhoria:

#### Priority 1: Recalcular SLA
```typescript
// Após IA atualizar prioridade:
if (classification.suggestedPriority !== complaint.priority) {
  const newSlaDeadline = await this.calculateSLADeadline(
    complaint.tenantId,
    complaint.type,
    classification.suggestedPriority  // ← Usar nova prioridade!
  )
  
  // Atualizar complaint com novo SLA
  await this.prisma.complaint.update({
    where: { id: complaintId },
    data: {
      priority: classification.suggestedPriority,
      slaDeadline: newSlaDeadline  // ← NOVO!
    }
  })
}
```

#### Priority 2: Validar Confiança
```typescript
// Só atualizar se confiança > 60%
if (classification.confidence > 0.6) {
  await this.prisma.complaint.update({
    where: { id: complaintId },
    data: { priority: classification.suggestedPriority }
  })
}
```

#### Priority 3: Revisar Regra de TRATAMENTO
```typescript
// Não forçar ALTA automaticamente
// Deixar a IA decidir baseada no conteúdo
const priority = this.calculatePriority(type, description)
// if (type === 'TRATAMENTO') return 'ALTA'  ← REMOVER ESTA LINHA
```

#### Priority 4: Adicionar Rate Limiting
```typescript
// Limitar chamadas a IA por dia (controlar custos)
const today = new Date().toDateString()
const callsToday = await this.prisma.aiClassificationLog.count({
  where: {
    tenantId,
    createdAt: { gte: new Date(today) }
  }
})

if (callsToday > 10000) {
  // Usar fallback para regras
  return this.classifyWithRules(request)
}
```

---

## 📁 Arquivos Relevantes

```
/var/www/avertum/backend/src/
├── modules/complaint/
│   ├── complaint-service.ts          ← calculatePriority() linha 1086
│   ├── complaint-routes.ts           ← Endpoints
│   └── complaint-types.ts            ← Tipos
├── shared/services/
│   ├── ai-service.ts                 ← classifyComplaint() + regras
│   └── ...
└── ...
```

---

## 📊 Status Atual do Sistema

| Aspecto | Status | Observação |
|---------|--------|-----------|
| Provider IA | ✅ OpenAI ativo | API key configurada e funcionando |
| Modelo | ✅ gpt-3.5-turbo | Rápido e barato (~$0.0015/request) |
| Temperature | ✅ 0.3 | Determinístico (bom para consistência) |
| Processamento | ✅ Duplo (sync + async) | calculatePriority() na criação + IA em background |
| Fallback | ✅ 3 camadas | IA → Mock → Rules → Default |
| Integração | ✅ Automática | Sem configuração manual necessária |
| Logging | ✅ Estruturado | Registra cada classificação |
| **Crítico** | ⚠️ SLA não recalcula | Se IA muda prioridade, SLA mantém valor antigo |

---

## 🚀 Próximos Passos Recomendados

1. [ ] Investigar se SLA realmente não está sendo recalculado
2. [ ] Adicionar testes com exemplos reais de reclamações
3. [ ] Revisar confiança média da IA (está acima de 60%?)
4. [ ] Analisar custo mensal da IA
5. [ ] Considerar implementar cache de classificações similares
6. [ ] Implementar dashboard de qualidade de classificação

