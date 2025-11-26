# DIAGRAMA VISUAL: Sistema de Classificação de Prioridade

## 1️⃣ Arquitetura Geral

```mermaid
graph TD
    A["🌐 Cliente Submete Reclamação<br/>POST /public/complaints"] 
    B["✅ Validação + Captcha"]
    C["📎 Upload de Anexos"]
    D["⚡ calculatePriority<br/>Síncrono"]
    E["📅 calculateSLADeadline"]
    F["💾 Salvar no Banco<br/>priority = MEDIA | ALTA | URGENTE | BAIXA<br/>slaDeadline = now + X horas"]
    G["📧 Enviar Emails"]
    H["🤖 classifyComplaintAsync<br/>NÃO-BLOQUEANTE"]
    I["🔄 IA (OpenAI/Anthropic/Rules)"]
    J["🔄 UPDATE complaint.priority"]
    K["📝 Log da Reclassificação"]
    L["✨ Resposta ao Cliente"]

    A → B → C → D → E → F → G → H → L
    H → I → J → K
    
    style A fill:#e1f5ff
    style D fill:#fff9c4
    style H fill:#f3e5f5
    style I fill:#e8f5e9
    style J fill:#ffe0b2
    style F fill:#c8e6c9
    style L fill:#c8e6c9
```

---

## 2️⃣ Fluxo de calculatePriority()

```mermaid
graph TD
    A["Recibe: type + description"]
    B["Convert to lowercase"]
    C{"Tem urgentKeywords?<br/>dor forte, sangramento, emergência"}
    D["✅ return URGENTE"]
    E{"Type == TRATAMENTO<br/>OU tem highKeywords?"}
    F["✅ return ALTA"]
    G{"Tem lowKeywords?<br/>sugestão, elogio"}
    H["✅ return BAIXA"]
    I{"Tem mediumKeywords?<br/>problema, reclamação"}
    J["✅ return MEDIA"]
    K["✅ return MEDIA<br/>padrão"]

    A → B → C
    C -->|SIM| D
    C -->|NÃO| E
    E -->|SIM| F
    E -->|NÃO| G
    G -->|SIM| H
    G -->|NÃO| I
    I -->|SIM| J
    I -->|NÃO| K

    style D fill:#ffcdd2
    style F fill:#ffe0b2
    style H fill:#c8e6c9
    style J fill:#fff9c4
    style K fill:#fff9c4
```

---

## 3️⃣ Palavras-Chave por Nível

```mermaid
graph LR
    subgraph URG["🔴 URGENTE"]
        U1["dor forte<br/>emergência<br/>sangramento<br/>inchaço<br/>febre<br/>hospital"]
    end

    subgraph ALT["🟠 ALTA"]
        A1["dor<br/>problema grave<br/>cancelamento<br/>procon<br/>advogado<br/>processar<br/>horrível<br/>inadmissível"]
    end

    subgraph MED["🟡 MEDIA"]
        M1["desconforto<br/>insatisfação<br/>problema<br/>questão<br/>melhoria<br/>reclamação"]
    end

    subgraph BAI["🟢 BAIXA"]
        B1["sugestão<br/>elogio<br/>agradecimento<br/>pergunta<br/>informação<br/>parabéns"]
    end

    URG -.-> ALT -.-> MED -.-> BAI
```

---

## 4️⃣ Sistema de IA (Assíncrono)

```mermaid
graph TD
    A["📥 classifyComplaintAsync<br/>recebe complaintId"]
    B["🔍 Busca complaint no banco"]
    C{"AI_PROVIDER?"}
    D["🌐 OpenAI<br/>gpt-3.5-turbo"]
    E["🌐 Anthropic<br/>claude-3-haiku"]
    F["🎮 Mock<br/>classifyWithRules"]
    G["📝 Construir Prompt<br/>com title + description"]
    H["🚀 Enviar para IA"]
    I["⏳ Aguardar resposta"]
    J{"Resposta OK?"}
    K["❌ Erro → Fallback Rules"]
    L["📦 Parse JSON<br/>category, priority, confidence..."]
    M{"Confidence > 60%?"}
    N["✅ Atualizar priority"]
    O["❌ Manter priority antiga"]
    P["📝 Log da mudança"]

    A → B → C
    C -->|openai| D → G
    C -->|anthropic| E → G
    C -->|mock| F → G
    G → H → I → J
    J -->|NÃO| K → L
    J -->|SIM| L → M
    M -->|SIM| N → P
    M -->|NÃO| O → P

    style A fill:#f3e5f5
    style N fill:#ffe0b2
    style O fill:#ffccbc
    style P fill:#e8f5e9
```

---

## 5️⃣ Estrutura de Resposta da IA

```json
{
  "category": "TRATAMENTO | ATENDIMENTO | FINANCEIRO | ESTRUTURA | PROFISSIONAL | GERAL",
  "confidence": 0.0-1.0,
  "reasoning": "Explicação da classificação",
  "suggestedPriority": "BAIXA | MEDIA | ALTA | URGENTE",
  "suggestedActions": [
    "Ação recomendada 1",
    "Ação recomendada 2"
  ],
  "sentiment": "positive | neutral | negative",
  "keywords": ["palavra-chave1", "palavra-chave2"]
}
```

---

## 6️⃣ Timeline Completa da Reclamação

```mermaid
timeline
    title Timeline de Uma Reclamação
    section T=0s
        : Paciente submete reclamação
        : POST /public/complaints
    
    section T=100ms
        : validateInput()
        : verifyCaptcha()
    
    section T=150ms
        : uploadAttachments()
    
    section T=200ms
        : calculatePriority()
        : → ALTA ou MEDIA ou URGENTE
    
    section T=250ms
        : calculateSLADeadline()
        : → deadline = now + 24/12/4/1 horas
    
    section T=300ms
        : Complaint criada no banco
        : priority e slaDeadline salvos
    
    section T=350ms
        : createAction() - log inicial
    
    section T=400ms
        : sendPatientConfirmationEmail()
        : sendClinicNotificationEmail()
    
    section T=500ms
        : ✅ RESPOSTA ENVIADA ao cliente
        : Protocolo R-2024-000123
    
    section T=550ms (Background)
        : classifyComplaintAsync() inicia
        : Chamada para OpenAI
    
    section T=1-2s
        : OpenAI responde com classification
        : priority pode ser atualizada
    
    section T=2.5s
        : Complaint atualizado com novo priority
        : Novo log criado
        : ⚠️ SLA NÃO é recalculado!
```

---

## 7️⃣ Comparação: calculatePriority vs IA

```mermaid
graph TD
    subgraph SYNC["⚡ calculatePriority (Síncrono)"]
        S1["Executado ANTES de salvar"]
        S2["Baseado em palavras-chave"]
        S3["Rápido (< 1ms)"]
        S4["Define priority inicial"]
        S5["Sem custo"]
        S6["Determinístico"]
    end

    subgraph ASYNC["🤖 classifyComplaint (Assíncrono)"]
        A1["Executado DEPOIS de salvar"]
        A2["Usa IA (OpenAI/Anthropic)"]
        A3["Mais lento (1-2s)"]
        A4["SOBRESCREVE priority"]
        A5["Custa $0.0015 por call"]
        A6["Pode variar (temperature=0.3)"]
    end

    SYNC ==> "Pode ser<br/>sobrescrito por" ==> ASYNC

    style SYNC fill:#fff9c4
    style ASYNC fill:#f3e5f5
```

---

## 8️⃣ Exemplos de Classificação

### Exemplo 1: Emergência
```
Input:
- type: TRATAMENTO
- title: "Sangramento após extração"
- description: "Após o procedimento comecei a sangrar muito"

calculatePriority() → URGENTE
└─ Match: "sangramento" em urgentKeywords

calculateSLADeadline() → now + 1 hora
└─ TRATAMENTO + URGENTE = 1 hora SLA

classifyComplaint() → suggestedPriority: URGENTE
└─ Confidence: 0.98
└─ Category: TRATAMENTO
└─ Sentiment: negative
```

### Exemplo 2: Ameaça PROCON
```
Input:
- type: FINANCEIRO
- title: "Cobrança indevida"
- description: "Vou reclamar no PROCON se não resolverem"

calculatePriority() → ALTA
└─ Match: "procon" em highKeywords

calculateSLADeadline() → now + 12 horas
└─ FINANCEIRO + ALTA = 12 horas SLA

classifyComplaint() → suggestedPriority: ALTA
└─ Confidence: 0.95
└─ Category: FINANCEIRO
└─ Sentiment: negative
```

### Exemplo 3: Sugestão Simples
```
Input:
- type: ATENDIMENTO
- title: "Sugestão de melhoria"
- description: "Seria interessante ter café na recepção"

calculatePriority() → BAIXA
└─ Match: "interessante" em lowKeywords

calculateSLADeadline() → now + 72 horas
└─ ATENDIMENTO + BAIXA = 72 horas SLA

classifyComplaint() → suggestedPriority: BAIXA
└─ Confidence: 0.92
└─ Category: ATENDIMENTO
└─ Sentiment: positive
```

---

## 9️⃣ Problema: SLA Não Recalcula

```mermaid
graph TD
    A["🔴 Reclamação criada"]
    B["calculatePriority() → MEDIA"]
    C["SLA = now + 48 horas"]
    D["💾 Salva no banco"]
    E["🤖 IA reclassifica → URGENTE"]
    F["priority UPDATE para URGENTE"]
    G["❌ SLA PERMANECE: now + 48 horas"]
    H["😱 Deveria ser: now + 1 hora"]

    A → B → C → D → E → F → G → H

    style G fill:#ffcdd2
    style H fill:#ffcdd2
```

### Solução:
```typescript
// Após IA reclassificar:
if (classification.suggestedPriority !== complaint.priority) {
    const newDeadline = await calculateSLADeadline(
        complaint.tenantId,
        complaint.type,
        classification.suggestedPriority  // ← USAR NOVA!
    )
    
    await updateComplaint({
        priority: classification.suggestedPriority,
        slaDeadline: newDeadline  // ← RECALCULAR!
    })
}
```

---

## 🔟 Matriz de Decisão: Qual Priority?

| Tipo | Descrição | calculatePriority() | IA | Final |
|------|-----------|---------------------|----|----|
| TRATAMENTO | "Dor forte" | ALTA | URGENTE | URGENTE |
| TRATAMENTO | "Dúvida sobre higiene" | ALTA | MEDIA | MEDIA |
| FINANCEIRO | "PROCON" | ALTA | ALTA | ALTA |
| ATENDIMENTO | "Sugestão" | BAIXA | BAIXA | BAIXA |
| ESTRUTURA | "Limpeza" | MEDIA | MEDIA | MEDIA |
| GERAL | (default) | MEDIA | MEDIA | MEDIA |

---

## Configuração Recomendada

```bash
# Development (teste com falsos positivos)
AI_PROVIDER=mock
AI_MODEL=gpt-3.5-turbo
AI_TEMPERATURE=0.3

# Production (IA real, custo ~$15/mês)
AI_PROVIDER=openai
AI_MODEL=gpt-3.5-turbo
AI_TEMPERATURE=0.1  # Mais determinístico
AI_MAX_TOKENS=500
OPENAI_API_KEY=sk-proj-...

# Ou: Anthropic (mais caro, melhor qualidade)
AI_PROVIDER=anthropic
AI_MODEL=claude-3-haiku-20240307
ANTHROPIC_API_KEY=sk-ant-...
```

