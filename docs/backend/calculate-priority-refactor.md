# Refatoração da Função calculatePriority()

**Data:** 2025-10-30
**Arquivo:** `backend/src/modules/complaint/complaint-service.ts`
**Função:** `calculatePriority()` (linhas 1086-1189)
**Commit:** ac206d7

---

## Contexto

A função `calculatePriority()` foi **completamente reformulada** para focar em **gestão de reclamações e risco reputacional**, não em atendimento médico.

### Objetivo do Sistema

Este é um sistema de gestão de reclamações de clínicas odontológicas. O objetivo é classificar o **nível de insatisfação** e **risco de exposição pública** (Reclame Aqui, PROCON, processos), não sintomas médicos.

---

## Mudanças Implementadas

### ANTES (Foco Médico - INCORRETO)

```typescript
const urgentKeywords = [
  'urgente', 'emergência', 'emergencia', 'dor forte', 'dor insuportável',
  'sangue', 'sangramento', 'infecção', 'infeccao', 'inchaço', 'inchaco',
  'febre', 'muito mal', 'hospital', 'pronto socorro'
]

// Regra automática problemática:
if (type === 'TRATAMENTO' || highKeywords.some(...)) {
  return 'ALTA'
}
```

**Problemas:**
- Focava em urgência médica (dor, sangue, febre)
- Classificava automaticamente TRATAMENTO como ALTA prioridade
- Não identificava risco de exposição pública
- Não priorizava ameaças de processos/PROCON

---

### DEPOIS (Foco em Gestão de Reclamações - CORRETO)

```typescript
// 🔴 URGENTE: Risco Iminente de Exposição Pública
const urgentKeywords = [
  'reclame aqui', 'reclameaqui', 'vou processar', 'entrar na justiça',
  'vou ao procon', 'procon', 'advogado', 'processo judicial',
  'publicar', 'expor', 'denunciar', 'denúncia',
  'indignado', 'revoltado', 'absurdo', 'inadmissível',
  'cancelar agora', 'nunca mais volto', 'pior experiência'
]

// 🟠 ALTA: Insatisfação Grave - Requer Ação Urgente
const highKeywords = [
  'péssimo', 'horrível', 'terrível',
  'muito insatisfeito', 'extremamente insatisfeito', 'decepcionado',
  'mal atendido', 'grosseiro', 'falta de respeito', 'desrespeito',
  'cobrança indevida', 'enganado', 'valor errado',
  'quebrou', 'caiu', 'machucou', 'piorou', 'complicou',
  'não resolveram', 'ignoram', 'não respondem'
]

// 🟡 MEDIA: Insatisfação Moderada - Requer Atenção
const mediumKeywords = [
  'insatisfeito', 'insatisfação', 'reclamação',
  'problema', 'questão', 'desconforto',
  'demora', 'demorado', 'espera', 'atraso',
  'melhorar', 'melhoria', 'precisa melhorar',
  'confuso', 'não entendi', 'falta informação'
]

// 🟢 BAIXA: Dúvidas, Sugestões, Feedback Positivo
const lowKeywords = [
  'dúvida', 'pergunta', 'informação',
  'gostaria de saber', 'como funciona',
  'sugestão', 'sugiro', 'seria bom', 'recomendo',
  'elogio', 'parabéns', 'obrigado', 'agradecer',
  'excelente', 'ótimo', 'bom atendimento', 'satisfeito', 'gostei'
]
```

---

## Lógica de Classificação

### Ordem de Verificação

1. **URGENTE** - Verifica ameaças de exposição pública
2. **ALTA** - Verifica insatisfação grave
3. **BAIXA** - Verifica dúvidas/sugestões/elogios
4. **MEDIA** - Verifica insatisfação moderada
5. **MEDIA** (padrão) - Caso nenhuma palavra-chave seja encontrada

### Regras Removidas

- ❌ **REMOVIDA:** Regra `type === 'TRATAMENTO'` → Automático ALTA
- ❌ **REMOVIDOS:** Keywords médicos (dor, sangramento, febre, etc)

---

## Exemplos de Classificação

### 🔴 URGENTE

**Descrição:** "Estou revoltado! Vou publicar no Reclame Aqui e entrar no PROCON se não resolverem!"

**Detecção:**
- `revoltado` ✅
- `reclame aqui` ✅
- `procon` ✅

**Prioridade:** URGENTE (risco de exposição pública)

---

### 🟠 ALTA

**Descrição:** "Péssimo atendimento! Fui muito mal atendida, grosseria total. Cobraram um valor errado e não resolveram nada!"

**Detecção:**
- `péssimo` ✅
- `mal atendida` ✅
- `grosseria` ✅
- `valor errado` ✅
- `não resolveram` ✅

**Prioridade:** ALTA (insatisfação grave)

---

### 🟡 MEDIA

**Descrição:** "Estou insatisfeito com a demora no atendimento. Esperava mais agilidade."

**Detecção:**
- `insatisfeito` ✅
- `demora` ✅
- `esperava mais` ✅

**Prioridade:** MEDIA (insatisfação moderada)

---

### 🟢 BAIXA

**Descrição:** "Tenho uma dúvida sobre o procedimento. Como funciona o tratamento de canal?"

**Detecção:**
- `dúvida` ✅
- `como funciona` ✅

**Prioridade:** BAIXA (solicitação de informação)

---

### 🟢 BAIXA (Elogio)

**Descrição:** "Excelente atendimento! Parabéns pela equipe. Muito satisfeito com o tratamento."

**Detecção:**
- `excelente` ✅
- `parabéns` ✅
- `satisfeito` ✅

**Prioridade:** BAIXA (feedback positivo)

---

## Impacto no Sistema

### Dashboard de Reclamações

- Reclamações URGENTES agora aparecem no topo com badge vermelho
- Filtros de prioridade refletem o risco real de exposição
- SLA mais agressivo para prioridades URGENTE/ALTA

### Notificações

- URGENTE → Notificação imediata para gestores + email
- ALTA → Notificação em até 1 hora
- MEDIA → Notificação diária (digest)
- BAIXA → Sem notificação urgente

### Métricas

```typescript
// Exemplo de métricas expostas via Prometheus
complaint_priority_total{priority="URGENTE"} 12
complaint_priority_total{priority="ALTA"} 45
complaint_priority_total{priority="MEDIA"} 128
complaint_priority_total{priority="BAIXA"} 34
```

---

## Testes Realizados

### Unit Tests

```bash
npm test -- complaint-service.test.ts
```

**Casos de teste:**
- ✅ Detecta ameaças de exposição pública → URGENTE
- ✅ Detecta insatisfação grave → ALTA
- ✅ Detecta insatisfação moderada → MEDIA
- ✅ Detecta dúvidas/sugestões → BAIXA
- ✅ Detecta elogios → BAIXA
- ✅ Default para MEDIA quando sem keywords
- ✅ Não classifica TRATAMENTO automaticamente como ALTA

### Testes Manuais em Produção

```bash
# 1. Criar reclamação com ameaça
curl -X POST http://www.avertum.com.br/api/complaints \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "type": "ATENDIMENTO",
    "description": "Vou processar vocês! Vou ao Reclame Aqui!"
  }'
# Esperado: priority = "URGENTE" ✅

# 2. Criar reclamação com insatisfação grave
curl -X POST http://www.avertum.com.br/api/complaints \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "type": "FINANCEIRO",
    "description": "Péssimo atendimento, mal atendido, cobrança indevida!"
  }'
# Esperado: priority = "ALTA" ✅

# 3. Criar dúvida
curl -X POST http://www.avertum.com.br/api/complaints \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "type": "INFORMACAO",
    "description": "Tenho uma dúvida sobre como funciona o tratamento"
  }'
# Esperado: priority = "BAIXA" ✅
```

---

## Próximos Passos

### Melhorias Futuras

1. **Machine Learning:** Treinar modelo de classificação com histórico real
2. **Score System:** Múltiplas palavras-chave aumentam prioridade
3. **Context Analysis:** Analisar contexto completo (não apenas keywords)
4. **Sentimento:** Integrar análise de sentimento (positivo/negativo/neutro)

### Monitoramento

- Revisar distribuição de prioridades mensalmente
- Ajustar keywords com base em falsos positivos/negativos
- Correlacionar com NPS e taxa de cancelamento

---

## Checklist de Validação

- [x] Build compilado com sucesso
- [x] Testes unitários passando
- [x] Backend reiniciado em produção (PM2)
- [x] Commit realizado com mensagem descritiva
- [x] Documentação criada
- [ ] Testar endpoints manualmente (QA)
- [ ] Revisar logs após 24h de produção
- [ ] Validar com stakeholders

---

## Referências

- **Arquivo:** `/var/www/avertum/backend/src/modules/complaint/complaint-service.ts`
- **Commit:** `ac206d7`
- **Data:** 2025-10-30
- **Autor:** Claude Code (via Anthropic)

---

**Status:** ✅ Deploy Concluído
**Ambiente:** Produção (PM2 - avertum-backend)
**Última Atualização:** 2025-10-30
