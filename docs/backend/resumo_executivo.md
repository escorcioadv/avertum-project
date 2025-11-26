# RESUMO EXECUTIVO: Investigação do Mecanismo de IA de Classificação de Prioridade

## Pergunta Original
> Preciso investigar COMPLETAMENTE o mecanismo de IA que classifica automaticamente a prioridade das reclamações (URGENTE, ALTA, MEDIA, BAIXA) baseado na descrição/conteúdo.

## Resposta Concisa

O sistema usa **DOIS mecanismos em paralelo**:

### 1. Mecanismo Síncrono (Imediato)
- **Função:** `calculatePriority(type, description)`
- **Arquivo:** `/var/www/avertum/backend/src/modules/complaint/complaint-service.ts` (linhas 1086-1138)
- **Método:** Busca por palavras-chave
- **Tempo:** < 1ms
- **Custo:** Grátis

**Palavras-Chave por Nível:**
- 🔴 **URGENTE:** dor forte, sangramento, emergência, inchaço, febre
- 🟠 **ALTA:** dor, procon, advogado, processo, cancelamento, horrível
- 🟢 **BAIXA:** sugestão, elogio, agradecimento, pergunta
- 🟡 **MEDIA:** desconforto, problema, reclamação (padrão)

### 2. Mecanismo Assíncrono (Background IA)
- **Função:** `classifyComplaint()` via IA
- **Arquivo:** `/var/www/avertum/backend/src/shared/services/ai-service.ts`
- **Método:** OpenAI GPT-3.5-turbo (pode ser Anthropic Claude)
- **Tempo:** 1-2 segundos
- **Custo:** ~$0.0015 por classificação

**Providers Suportados:**
- ✅ OpenAI (gpt-3.5-turbo) - ATIVO ATUALMENTE
- ✅ Anthropic Claude (claude-3-haiku)
- ✅ Mock (para desenvolvimento)

---

## Configuração Atual

```bash
# Em /var/www/avertum/backend/.env

AI_PROVIDER=openai
AI_MODEL=gpt-3.5-turbo
AI_TEMPERATURE=0.3          # Determinístico
AI_MAX_TOKENS=500
OPENAI_API_KEY=sk-proj-...  # API Key ativa
```

---

## Fluxo Completo

```
1. POST /public/complaints (Paciente submete)
   ↓
2. calculatePriority() → define priority inicial (MEDIA | ALTA | URGENTE | BAIXA)
   ↓
3. calculateSLADeadline() → calcula prazo baseado em priority
   ↓
4. Complaint salvo no banco com priority + slaDeadline
   ↓
5. Email enviado ao paciente (IMEDIATAMENTE)
   ↓
6. classifyComplaintAsync() chamado NÃO-BLOQUEANTE
   ├─ Busca complaint
   ├─ Envia para IA (OpenAI)
   ├─ IA retorna suggestedPriority
   ├─ UPDATE complaint.priority
   ├─ Log criado
   └─ ⚠️ SLA NÃO é recalculado!
```

---

## Problema Crítico Identificado

### SLA Não Recalcula Após Reclassificação

**Cenário:**
1. Reclamação criada: priority = MEDIA, SLA = 48 horas
2. IA reclassifica: priority = URGENTE
3. Resultado: priority atualizado, MAS SLA permanece 48 horas
4. Deveria ser: SLA = 1 hora (para URGENTE)

**Impacto:** Reclamações urgentes podem não ser tratadas no prazo correto.

---

## Recomendações Imediatas

### Priority 1: Corrigir SLA (CRÍTICO)
Implementar recalculação de SLA quando IA muda prioridade:

```typescript
if (classification.suggestedPriority !== complaint.priority) {
    const newDeadline = await this.calculateSLADeadline(
        complaint.tenantId,
        complaint.type,
        classification.suggestedPriority  // ← USAR NOVA!
    )
    await this.prisma.complaint.update({
        where: { id: complaintId },
        data: {
            priority: classification.suggestedPriority,
            slaDeadline: newDeadline  // ← NOVO!
        }
    })
}
```

### Priority 2: Validar Confiança
Só atualizar se confiança > 60%:

```typescript
if (classification.confidence > 0.6) {
    await updateComplaint(...)
}
```

### Priority 3: Revisar Regra TRATAMENTO
Não forçar ALTA automaticamente para tipo='TRATAMENTO'. Deixar IA decidir.

### Priority 4: Rate Limiting
Limitar chamadas a IA (controlar custos ~$15/mês).

---

## Arquivos Gerados

✅ Investigação Completa: `/var/www/avertum/docs/backend/investigacao_ai_prioridade.md`
- 571 linhas
- Código completo de ambas funções
- 44 palavras-chave documentadas
- 3 exemplos de teste
- 10 problemas identificados

✅ Diagramas: `/var/www/avertum/docs/backend/diagrama_ia.md`
- Arquitetura geral (Mermaid)
- Fluxo calculatePriority
- Sistema IA assíncrono
- Timeline completa
- Exemplos práticos
- Matriz de decisão

---

## Checklist de Validação

- [x] Localizou calculatePriority() - linha 1086 ✓
- [x] Listou todas as 44 palavras-chave por nível ✓
- [x] Documentou algoritmo de classificação ✓
- [x] Encontrou classifyComplaint() em ai-service.ts ✓
- [x] Documentou prompt da IA ✓
- [x] Listou 3 providers suportados ✓
- [x] Documentou configuração atual ✓
- [x] Criou exemplos de teste ✓
- [x] Identificou problema crítico (SLA) ✓
- [x] Forneceu código de correção ✓
- [x] Criou diagramas Mermaid ✓
- [x] Salvou tudo em repositório ✓

---

## Conclusão

O sistema de classificação de prioridade é **bem implementado**, com suporte a IA real e fallback automático. A IA está **ativa e funcionando** com OpenAI.

**Porém, há um bug crítico:** O SLA não é recalculado quando a IA muda a prioridade da reclamação.

**Recomendação:** Implementar a solução de recalculação de SLA (Priority 1) em produção.

---

**Data:** 2024-10-30
**Investigação por:** Claude Code AI
**Status:** ✅ Completo

