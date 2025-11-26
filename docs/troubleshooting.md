# 🔧 Guia de Solução de Problemas - SaaS Jurídico

Este guia ajuda a diagnosticar e resolver problemas comuns no sistema SaaS Jurídico Preventivo.

## 📋 Como Usar Este Guia

1. **Identifique** o tipo de problema
2. **Siga** os passos de diagnóstico
3. **Aplique** a solução sugerida
4. **Teste** se o problema foi resolvido
5. **Contate suporte** se persistir

## 🚨 Problemas Críticos

### Sistema Fora do Ar

**Sintomas**:
- Página não carrega
- Erro 503 ou 502
- Timeout de conexão

**Diagnóstico**:
```bash
# Verificar status do serviço
curl -I https://juridico.escorcio.com.br/health

# Verificar DNS
nslookup juridico.escorcio.com.br

# Testar conectividade
ping juridico.escorcio.com.br
```

**Soluções**:
1. **Aguarde 5 minutos** - pode ser manutenção programada
2. **Limpe cache** do navegador (Ctrl+F5)
3. **Teste outro navegador** ou dispositivo
4. **Verifique status** em https://status.escorcio.com.br
5. **Contate suporte** se persistir

**Contato Emergencial**: (11) 99999-9999

### Perda de Dados

**Sintomas**:
- Dados não aparecem mais
- Registros deletados sem ação
- Informações incorretas

**Ações Imediatas**:
1. **NÃO FECHE** o navegador
2. **TIRE SCREENSHOT** da tela
3. **ANOTE** o que estava fazendo
4. **CONTATE** suporte imediatamente

**Informações para Suporte**:
- Horário exato do problema
- Ações realizadas antes
- Dados que sumiram
- Screenshots da situação

---

## 🔐 Problemas de Acesso

### Não Consigo Fazer Login

**Erro: "Credenciais inválidas"**

**Verificações**:
1. **Email correto**: Sem espaços extras
2. **Senha correta**: Atenção ao Caps Lock
3. **Conta ativa**: Verifique email de confirmação
4. **Tentativas**: Aguarde se excedeu limite

**Soluções**:
```
1. Redefinir senha:
   - Clique em "Esqueci minha senha"
   - Verifique spam/lixo eletrônico
   - Link válido por 1 hora

2. Verificar conta:
   - Confirme email de cadastro
   - Contate administrador da clínica
   - Verifique se não foi desativada
```

### Token Expirou

**Sintomas**:
- Mensagem "Token expirado"
- Redirecionamento para login
- Erro 401 em requisições

**Soluções**:
1. **Faça logout** completo
2. **Limpe cache** do navegador
3. **Faça login** novamente
4. **Desative extensões** que podem interferir

### Dois Fatores (2FA) Não Funciona

**Problemas Comuns**:

**Código sempre inválido**:
```
Causas:
- Relógio do celular dessincronizado
- App autenticador incorreto
- Código expirado

Soluções:
- Sincronize relógio automaticamente
- Use Google Authenticator ou Authy
- Digite código rapidamente
```

**Perdeu o celular**:
```
Processo de recuperação:
1. Contate suporte com documentos
2. Verifique identidade
3. Desative 2FA temporariamente
4. Configure novo dispositivo
5. Reative proteção
```

---

## 🌐 Problemas de Navegador

### Página Carrega Lenta

**Diagnóstico**:
```javascript
// Console do navegador (F12)
console.time('pageLoad');
window.addEventListener('load', () => {
    console.timeEnd('pageLoad');
});

// Verificar recursos lentos
// Aba Network > ordenar por tempo
```

**Otimizações**:
1. **Limpar cache**: Ctrl+Shift+Del
2. **Desativar extensões**: Modo incógnito
3. **Verificar conexão**: Teste velocidade
4. **Atualizar navegador**: Versão mais recente
5. **Fechar abas**: Reduzir uso de memória

### JavaScript Não Funciona

**Sintomas**:
- Botões não respondem
- Formulários não enviam
- Páginas não carregam completamente

**Verificações**:
```javascript
// Console do navegador (F12)
// Verificar erros JavaScript

// Erros comuns:
"Uncaught TypeError" - Problema de compatibilidade
"Network Error" - Problema de conectividade
"CORS Error" - Problema de configuração
```

**Soluções**:
1. **Habilitar JavaScript**: Configurações do navegador
2. **Desativar bloqueadores**: AdBlock, uBlock
3. **Permitir cookies**: Necessários para funcionamento
4. **Atualizar navegador**: Compatibilidade
5. **Testar modo incógnito**: Sem extensões

### Problemas de CSS/Layout

**Sintomas**:
- Layout quebrado
- Cores erradas
- Elementos sobrepostos

**Diagnóstico**:
```javascript
// Console do navegador
// Verificar se CSS carregou
document.styleSheets.length

// Verificar erros de carregamento
// Aba Network > filtrar CSS
```

**Soluções**:
1. **Força refresh**: Ctrl+F5
2. **Limpar cache**: Específico do site
3. **Desativar modo escuro**: Do navegador
4. **Zoom 100%**: Resetar zoom
5. **Atualizar página**: F5

---

## 📱 Problemas Mobile

### App Não Carrega no Celular

**Verificações**:
- **Conexão**: WiFi ou dados móveis estáveis
- **Navegador**: Chrome ou Safari atualizados
- **Cache**: Limpar dados do navegador
- **Espaço**: Memória suficiente no dispositivo

**Otimizações Mobile**:
```
1. Feche outros aplicativos
2. Reinicie o navegador
3. Use WiFi quando possível
4. Mantenha tela ligada durante uso
5. Desative modo economia
```

### Formulários Difíceis de Preencher

**Problemas Comuns**:
- Zoom automático em inputs
- Teclado sobrepondo campos
- Botões muito pequenos

**Soluções**:
1. **Modo paisagem**: Para formulários longos
2. **Zoom manual**: Pinça para ampliar
3. **Rolagem**: Após abrir teclado
4. **Paciência**: Aguarde carregamento completo

---

## 🔑 Problemas por Módulo

### Reclamações

**Portal Público Não Abre**

**Verificações**:
```
URL correta:
https://juridico.escorcio.com.br/public/complaints/{clinica-id}

Possíveis problemas:
- ID da clínica incorreto
- Portal desativado
- Manutenção programada
```

**Soluções**:
1. **Verifique URL**: Copie do painel admin
2. **Teste em navegador**: Diferente
3. **Contate clínica**: Confirme se está ativo
4. **Aguarde**: Pode estar em manutenção

**Anexos Não Sobem**

**Limitações**:
- Tamanho máximo: 10MB por arquivo
- Tipos permitidos: PDF, JPG, PNG, DOC, DOCX
- Total por reclamação: 50MB

**Soluções**:
```
1. Reduzir tamanho:
   - Compactar imagens
   - Converter para PDF
   - Dividir arquivos grandes

2. Verificar formato:
   - Extensão suportada
   - Arquivo não corrompido
   - Nome sem caracteres especiais
```

**SLA Não Calcula Corretamente**

**Verificações**:
- **Feriados**: Configurados no sistema
- **Horário comercial**: 8h-18h, seg-sex
- **Categoria**: SLA definido para tipo
- **Status**: Pausado em alguns status

### Documentos

**PDF Não Gera**

**Causas Comuns**:
```
1. Template corrompido
2. Campos obrigatórios vazios
3. Caracteres especiais no texto
4. Template muito grande (>5MB)
```

**Soluções**:
1. **Reenvie template**: Arquivo original
2. **Preencha todos campos**: Obrigatórios
3. **Evite caracteres**: Especiais (#, %, &)
4. **Otimize PDF**: Reduza tamanho
5. **Tente novamente**: Após alguns minutos

**Link de Preenchimento Expirado**

**Configurações**:
- **Validade padrão**: 7 dias
- **Máximo**: 30 dias
- **Mínimo**: 1 dia

**Soluções**:
1. **Gerar novo link**: No painel admin
2. **Configurar validade**: Maior prazo
3. **Notificar paciente**: Novo link
4. **Verificar configuração**: Auto-renovação

**Assinatura Digital Falha**

**Problemas DocuSign/ClickSign**:
```
1. Credenciais expiradas
2. Conta suspensa
3. Limite atingido
4. Documento inválido
```

**Verificações**:
1. **Status da integração**: Painel → Integrações
2. **Saldo da conta**: DocuSign/ClickSign
3. **Documentos válidos**: PDF não protegido
4. **Contato suporte**: Provedor de assinatura

### NPS

**Pesquisa Não Envia**

**Verificações**:
- **Lista de emails**: Válidos e únicos
- **Template ativo**: Configurado
- **Limite de envio**: Não excedido
- **Integração email**: Funcionando

**Logs de Envio**:
```
Acesse: NPS → Pesquisas → [Pesquisa] → Logs

Status possíveis:
- Enviado: Sucesso
- Falha: Erro temporário
- Rejeitado: Email inválido
- Bounce: Email não existe
```

**Taxa de Resposta Baixa**

**Otimizações**:
1. **Timing**: Logo após atendimento
2. **Personalização**: Nome do paciente
3. **Simplicidade**: Menos perguntas
4. **Incentivo**: Pequeno brinde
5. **Follow-up**: Lembrete em 3 dias

### Educacional

**Vídeo Não Reproduz**

**Problemas Comuns**:
- Conexão lenta
- Navegador desatualizado
- Bloqueador de anúncios
- JavaScript desabilitado

**Soluções**:
1. **Pause outros downloads**: Otimize banda
2. **Atualize navegador**: Versão recente
3. **Desative bloqueadores**: Temporariamente
4. **Teste outro navegador**: Chrome/Firefox
5. **Reinicie roteador**: Se necessário

**Certificado Não Gera**

**Requisitos**:
- Curso 100% assistido
- Quiz com 80%+ de acerto
- Todas as perguntas respondidas

**Verificações**:
1. **Progresso completo**: Barra 100%
2. **Quiz aprovado**: Nota suficiente
3. **Aguarde**: Geração automática
4. **Verifique email**: Pode estar no spam

---

## ⚙️ Problemas de Configuração

### Integração com Terceiros

**API Não Responde**

**Diagnóstico**:
```bash
# Teste de conectividade
curl -X GET "https://api.exemplo.com/health" \
  -H "Authorization: Bearer SEU_TOKEN"

# Verificar rate limit
curl -I "https://api.exemplo.com/endpoint"
```

**Soluções**:
1. **Verifique credenciais**: Token válido
2. **Teste conectividade**: Comando curl
3. **Verifique limite**: Rate limiting
4. **Contate provedor**: Se problema persistir

**Webhook Não Funciona**

**Verificações**:
- **URL acessível**: Publicamente
- **HTTPS obrigatório**: Certificado válido
- **Response 200**: Endpoint deve retornar
- **Timeout**: Máximo 30 segundos

**Debug**:
```json
// Payload exemplo webhook
{
  "event": "complaint.created",
  "data": {
    "id": "complaint-123",
    "protocol": "2024-001",
    "tenantId": "tenant-456"
  },
  "timestamp": "2024-01-15T10:30:00Z"
}
```

### Email Não Enviado

**SendGrid/SMTP**

**Verificações**:
1. **Credenciais**: API key válida
2. **Domínio**: Verificado no provedor
3. **Limite**: Cota não excedida
4. **Status**: Conta não suspensa

**Logs de Email**:
```
Acesse: Configurações → Integrações → Email → Logs

Status possíveis:
- Delivered: Entregue com sucesso
- Bounce: Email não existe
- Dropped: Bloqueado por política
- Deferred: Tentativa posterior
```

---

## 🛠️ Ferramentas de Diagnóstico

### Console do Navegador

**Como Acessar**:
- **Chrome**: F12 ou Ctrl+Shift+I
- **Firefox**: F12 ou Ctrl+Shift+K
- **Safari**: Cmd+Option+I (Mac)
- **Edge**: F12 ou Ctrl+Shift+I

**Comandos Úteis**:
```javascript
// Verificar erros JavaScript
console.log('System check');

// Verificar variáveis de sessão
localStorage.getItem('accessToken');

// Limpar cache do site
localStorage.clear();
sessionStorage.clear();

// Verificar conectividade
fetch('/api/health')
  .then(response => console.log('API Status:', response.status))
  .catch(error => console.error('API Error:', error));
```

### Testes de Conectividade

**URLs de Teste**:
```bash
# Status geral do sistema
https://juridico.escorcio.com.br/health

# API de desenvolvimento
https://api-dev.escorcio.com.br/health

# CDN de assets
https://cdn.escorcio.com.br/juridico/health
```

### Logs do Sistema

**Onde Encontrar**:
1. **Painel Admin**: Menu → Logs → Sistema
2. **Por usuário**: Filtro específico
3. **Por módulo**: Reclamações, Documentos, etc.
4. **Por período**: Últimas 24h, 7 dias, 30 dias

**Tipos de Log**:
- **INFO**: Informações normais
- **WARN**: Avisos importantes
- **ERROR**: Erros que precisam atenção
- **DEBUG**: Detalhes técnicos

---

## 📞 Quando Contatar o Suporte

### Problemas que Você Pode Resolver

- Login e senha
- Cache do navegador
- Configurações básicas
- Dúvidas de uso
- Problemas de conectividade local

### Problemas para o Suporte

- Sistema fora do ar
- Perda de dados
- Bugs confirmados
- Integrações não funcionam
- Performance muito lenta
- Problemas de segurança

### Informações para Enviar

**Sempre Inclua**:
```
1. Descrição detalhada do problema
2. Passos para reproduzir
3. Mensagens de erro (texto completo)
4. Screenshots da situação
5. Navegador e versão
6. Sistema operacional
7. Horário do problema
8. ID do usuário/clínica
```

**Dados Técnicos**:
```javascript
// Execute no console e envie resultado
{
  userAgent: navigator.userAgent,
  url: window.location.href,
  timestamp: new Date().toISOString(),
  localStorage: Object.keys(localStorage),
  errors: console.errors || 'none'
}
```

### Canais de Suporte

**Por Prioridade**:

**🔴 Crítico** (Sistema parado):
- WhatsApp: (11) 99999-9999
- Telefone: (11) 3090-0909

**🟡 Urgente** (Funcionalidade importante):
- Chat online: No sistema
- Email: suporte@escorcio.com.br

**🟢 Normal** (Dúvidas e melhorias):
- Central de ajuda: https://suporte.escorcio.com.br
- Email: suporte@escorcio.com.br

### SLA de Atendimento

| Prioridade | Primeira Resposta | Resolução |
|------------|------------------|-----------|
| Crítica | 1 hora | 4 horas |
| Alta | 4 horas | 1 dia |
| Normal | 8 horas | 3 dias |
| Baixa | 24 horas | 5 dias |

---

## 🔄 Manutenções e Atualizações

### Manutenções Programadas

**Quando**:
- **Quintas-feiras**: 22h-2h (baixo uso)
- **Comunicação**: 48h de antecedência
- **Duração**: Máximo 4 horas
- **Frequência**: Quinzenal

**Durante Manutenção**:
- Sistema pode ficar indisponível
- Dados são preservados
- Backup automático antes
- Rollback disponível se necessário

### Atualizações Automáticas

**Tipos**:
- **Correções**: Aplicadas automaticamente
- **Melhorias**: Notificação prévia
- **Novas funcionalidades**: Comunicação detalhada
- **Breaking changes**: Planejamento conjunto

### Verificar Versão

**No Sistema**:
1. **Acesse**: Menu → Ajuda → Sobre
2. **Verifique**: Número da versão
3. **Compare**: Com changelog público
4. **Atualize**: Se necessário

---

## 📊 Monitoramento Próprio

### Status Page

**Acesse**: https://status.escorcio.com.br

**Informações**:
- Status em tempo real
- Histórico de incidentes
- Manutenções programadas
- Métricas de performance

### Verificações Internas

**Script de Teste** (para clínicas técnicas):
```bash
#!/bin/bash

# Teste básico de conectividade
echo "Testando conectividade..."
curl -f https://juridico.escorcio.com.br/health || echo "FALHA: API indisponível"

# Teste de autenticação
echo "Testando autenticação..."
curl -f -H "Authorization: Bearer $TOKEN" \
  https://juridico.escorcio.com.br/api/auth/verify || echo "FALHA: Auth"

# Teste de resposta
echo "Tempo de resposta:"
curl -w "%{time_total}s\n" -s -o /dev/null https://juridico.escorcio.com.br/
```

---

**Última atualização**: Janeiro 2024
**Versão do guia**: 1.2

Para problemas não cobertos neste guia, contate nosso suporte técnico.