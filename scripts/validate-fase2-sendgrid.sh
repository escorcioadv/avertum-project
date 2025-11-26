#!/bin/bash
#
# Script de Validação: FASE 2 - SendGrid
#
# Valida se a integração com SendGrid está configurada corretamente
#
# Uso:
#   bash scripts/validate-fase2-sendgrid.sh
#
# Autor: Claude Code
# Data: 2025-10-20
#

set -e

# Cores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Função para imprimir headers
print_header() {
    echo ""
    echo -e "${BLUE}===================================================${NC}"
    echo -e "${BLUE} $1${NC}"
    echo -e "${BLUE}===================================================${NC}"
    echo ""
}

# Função para imprimir sucesso
print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

# Função para imprimir erro
print_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Função para imprimir warning
print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

# Função para imprimir info
print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

# Contadores
PASSED=0
FAILED=0

# Iniciar validação
print_header "FASE 2: SendGrid - Validação de Integração"

# ==============================================================================
# 1. Verificar Backend
# ==============================================================================
print_header "1. Verificando Backend"

if pm2 status avertum-backend-dev | grep -q "online"; then
    print_success "Backend está online"
    ((PASSED++))
else
    print_error "Backend não está rodando"
    print_info "Execute: pm2 restart avertum-backend-dev"
    ((FAILED++))
    exit 1
fi

# ==============================================================================
# 2. Gerar Token de Autenticação
# ==============================================================================
print_header "2. Gerando Token de Autenticação"

JWT_SECRET=$(grep JWT_SECRET backend/.env | cut -d '"' -f 2)

if [ -z "$JWT_SECRET" ]; then
    print_error "JWT_SECRET não encontrado no .env"
    ((FAILED++))
    exit 1
fi

TOKEN=$(node -e "
const jwt = require('jsonwebtoken');
const secret = '$JWT_SECRET';
const token = jwt.sign(
  {
    userId: '8fedc6e8-70e0-4259-a0ea-a526f6e08bd5',
    email: 'admin@sorribem.com.br',
    name: 'Super Administrador',
    role: 'SUPER_ADMIN',
    tenantId: null
  },
  secret,
  {
    expiresIn: '1h',
    audience: 'juridico-saas-users',
    issuer: 'juridico-saas'
  }
);
console.log(token);
")

if [ -n "$TOKEN" ]; then
    print_success "Token gerado com sucesso"
    ((PASSED++))
else
    print_error "Falha ao gerar token"
    ((FAILED++))
    exit 1
fi

# ==============================================================================
# 3. Testar Endpoint GET /api/admin/settings/sendgrid
# ==============================================================================
print_header "3. Testando Endpoint GET"

RESPONSE=$(curl -s -w "\nHTTP_STATUS:%{http_code}" \
    "http://localhost:3001/api/admin/settings/sendgrid" \
    -H "Authorization: Bearer $TOKEN")

HTTP_STATUS=$(echo "$RESPONSE" | grep "HTTP_STATUS" | cut -d ':' -f 2)
BODY=$(echo "$RESPONSE" | sed '$ d')

if [ "$HTTP_STATUS" == "200" ]; then
    print_success "Endpoint GET respondeu com 200 OK"
    ((PASSED++))

    echo "$BODY"

    # Verificar se tem API Key
    if echo "$BODY" | grep -q '"hasApiKey":true'; then
        print_success "SendGrid API Key está configurada"
        ((PASSED++))
    else
        print_warning "SendGrid API Key NÃO está configurada"
        print_info "Execute os passos do FASE2_SENDGRID_GUIA.md"
        ((FAILED++))
    fi

    # Verificar se tem Verified Sender
    if echo "$BODY" | grep -q '"verifiedSender":[^null]'; then
        SENDER=$(echo "$BODY" | grep -o '"verifiedSender":"[^"]*"' | cut -d '"' -f 4)
        print_success "Verified Sender configurado: $SENDER"
        ((PASSED++))
    else
        print_warning "Verified Sender NÃO está configurado"
        ((FAILED++))
    fi
else
    print_error "Endpoint GET falhou com status $HTTP_STATUS"
    echo "$BODY"
    ((FAILED++))
fi

# ==============================================================================
# 4. Verificar Banco de Dados
# ==============================================================================
print_header "4. Verificando Banco de Dados"

DB_CHECK=$(PGPASSWORD=postgres123 psql -h localhost -U postgres -d juridico_saas -t -c "
    SELECT COUNT(*)
    FROM system_configs
    WHERE key IN ('SENDGRID_API_KEY', 'SENDGRID_VERIFIED_SENDER');
" 2>/dev/null)

DB_COUNT=$(echo "$DB_CHECK" | tr -d ' ')

if [ "$DB_COUNT" -gt 0 ]; then
    print_success "$DB_COUNT configuração(ões) SendGrid no banco de dados"
    ((PASSED++))

    # Mostrar detalhes
    print_info "Detalhes das configurações:"
    PGPASSWORD=postgres123 psql -h localhost -U postgres -d juridico_saas -c "
        SELECT
            key,
            encrypted,
            LEFT(value, 15) as value_preview,
            \"updatedAt\"
        FROM system_configs
        WHERE key LIKE '%SENDGRID%'
        ORDER BY key;
    " 2>/dev/null || true
else
    print_warning "Nenhuma configuração SendGrid no banco de dados"
    print_info "Configure usando FASE2_SENDGRID_GUIA.md"
    ((FAILED++))
fi

# ==============================================================================
# 5. Verificar Serviços de E-mail
# ==============================================================================
print_header "5. Verificando Implementação dos Serviços"

# Verificar serviço legado
if [ -f "backend/src/shared/services/email-service.ts" ]; then
    print_success "Serviço legado de e-mail encontrado"
    ((PASSED++))
else
    print_error "Serviço legado de e-mail NÃO encontrado"
    ((FAILED++))
fi

# Verificar serviço novo
if [ -f "backend/src/modules/integrations/email/services/email-service.ts" ]; then
    print_success "Serviço moderno de e-mail encontrado"
    ((PASSED++))
else
    print_warning "Serviço moderno de e-mail NÃO encontrado"
    ((FAILED++))
fi

# Verificar endpoints de settings
if grep -q "sendgrid" backend/src/modules/admin/settings-routes.ts 2>/dev/null; then
    print_success "Endpoints de configuração SendGrid implementados"
    ((PASSED++))
else
    print_error "Endpoints de configuração SendGrid NÃO encontrados"
    ((FAILED++))
fi

# ==============================================================================
# RESULTADO FINAL
# ==============================================================================
print_header "RESULTADO FINAL"

TOTAL=$((PASSED + FAILED))
PERCENTAGE=$((PASSED * 100 / TOTAL))

echo ""
echo -e "Total de testes: ${BLUE}$TOTAL${NC}"
echo -e "Passou: ${GREEN}$PASSED${NC}"
echo -e "Falhou: ${RED}$FAILED${NC}"
echo -e "Percentual: ${BLUE}$PERCENTAGE%${NC}"
echo ""

if [ $FAILED -eq 0 ]; then
    print_success "✅ FASE 2 CONCLUÍDA COM SUCESSO!"
    echo ""
    echo -e "${GREEN}SendGrid está configurado e funcionando corretamente.${NC}"
    echo ""
    echo -e "${BLUE}Próximos passos:${NC}"
    echo "  1. Testar recuperação de senha manualmente"
    echo "  2. Verificar Dashboard do SendGrid"
    echo "  3. Monitorar deliverability"
    echo "  4. Considerar Fase 3: OpenAI"
    echo ""
    exit 0
else
    print_warning "⚠️  FASE 2 NÃO ESTÁ COMPLETA"
    echo ""
    echo -e "${YELLOW}Ações necessárias:${NC}"
    echo "  1. Revise o FASE2_SENDGRID_GUIA.md"
    echo "  2. Configure API Key do SendGrid"
    echo "  3. Configure Verified Sender"
    echo "  4. Execute este script novamente"
    echo ""
    exit 1
fi
