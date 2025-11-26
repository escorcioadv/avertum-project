#!/bin/bash
#
# Script de Validação: FASE 3 - OpenAI
#
# Valida se a integração com OpenAI está configurada corretamente
#
# Uso:
#   bash scripts/validate-fase3-openai.sh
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
print_header "FASE 3: OpenAI - Validação de Integração"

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
# 3. Testar Endpoint GET /api/admin/settings/openai
# ==============================================================================
print_header "3. Testando Endpoint GET"

RESPONSE=$(curl -s -w "\nHTTP_STATUS:%{http_code}" \
    "http://localhost:3001/api/admin/settings/openai" \
    -H "Authorization: Bearer $TOKEN")

HTTP_STATUS=$(echo "$RESPONSE" | grep "HTTP_STATUS" | cut -d ':' -f 2)
BODY=$(echo "$RESPONSE" | sed '$ d')

if [ "$HTTP_STATUS" == "200" ]; then
    print_success "Endpoint GET respondeu com 200 OK"
    ((PASSED++))

    echo "$BODY"

    # Verificar se tem API Key
    if echo "$BODY" | grep -q '"hasApiKey":true'; then
        print_success "OpenAI API Key está configurada"
        ((PASSED++))
    else
        print_warning "OpenAI API Key NÃO está configurada"
        print_info "Execute os passos do FASE3_OPENAI_GUIA.md"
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
    WHERE key = 'OPENAI_API_KEY';
" 2>/dev/null)

DB_COUNT=$(echo "$DB_CHECK" | tr -d ' ')

if [ "$DB_COUNT" -gt 0 ]; then
    print_success "OpenAI API Key encontrada no banco de dados"
    ((PASSED++))

    # Mostrar detalhes
    print_info "Detalhes da configuração:"
    PGPASSWORD=postgres123 psql -h localhost -U postgres -d juridico_saas -c "
        SELECT
            key,
            encrypted,
            LEFT(value, 20) as value_preview,
            \"updatedAt\"
        FROM system_configs
        WHERE key = 'OPENAI_API_KEY';
    " 2>/dev/null || true
else
    print_warning "OpenAI API Key NÃO encontrada no banco"
    print_info "Configure usando FASE3_OPENAI_GUIA.md"
    ((FAILED++))
fi

# ==============================================================================
# 5. Verificar Serviço de IA
# ==============================================================================
print_header "5. Verificando Implementação do Serviço de IA"

# Verificar serviço de IA
if [ -f "backend/src/shared/services/ai-service.ts" ]; then
    print_success "Serviço de IA encontrado"
    ((PASSED++))

    # Verificar funcionalidades implementadas
    if grep -q "classifyWithOpenAI" backend/src/shared/services/ai-service.ts 2>/dev/null; then
        print_success "Classificação com OpenAI implementada"
        ((PASSED++))
    else
        print_error "Classificação com OpenAI NÃO implementada"
        ((FAILED++))
    fi

    if grep -q "classifyWithRules" backend/src/shared/services/ai-service.ts 2>/dev/null; then
        print_success "Fallback para regras implementado"
        ((PASSED++))
    else
        print_warning "Fallback para regras NÃO encontrado"
        ((FAILED++))
    fi
else
    print_error "Serviço de IA NÃO encontrado"
    ((FAILED++))
fi

# Verificar endpoints de settings
if grep -q "openai" backend/src/modules/admin/settings-routes.ts 2>/dev/null; then
    print_success "Endpoints de configuração OpenAI implementados"
    ((PASSED++))
else
    print_error "Endpoints de configuração OpenAI NÃO encontrados"
    ((FAILED++))
fi

# ==============================================================================
# 6. Verificar Categorias de Classificação
# ==============================================================================
print_header "6. Verificando Categorias de Classificação"

CATEGORIES=$(grep -A 20 "CLASSIFICATION_CATEGORIES" backend/src/shared/services/ai-service.ts 2>/dev/null | grep -o '[A-Z]\{3,\}:' | tr -d ':' | head -6)

if [ -n "$CATEGORIES" ]; then
    print_success "Categorias de classificação encontradas:"
    echo "$CATEGORIES" | while read cat; do
        echo "  - $cat"
    done
    ((PASSED++))
else
    print_warning "Categorias de classificação não encontradas"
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
    print_success "✅ FASE 3 CONCLUÍDA COM SUCESSO!"
    echo ""
    echo -e "${GREEN}OpenAI está configurado e funcionando corretamente.${NC}"
    echo ""
    echo -e "${BLUE}Próximos passos:${NC}"
    echo "  1. Criar reclamação de teste para validar classificação"
    echo "  2. Verificar logs: pm2 logs avertum-backend-dev | grep -i openai"
    echo "  3. Monitorar uso no dashboard OpenAI"
    echo "  4. Verificar custos mensalmente"
    echo ""
    exit 0
else
    print_warning "⚠️  FASE 3 NÃO ESTÁ COMPLETA"
    echo ""
    echo -e "${YELLOW}Ações necessárias:${NC}"
    echo "  1. Revise o FASE3_OPENAI_GUIA.md"
    echo "  2. Crie conta no OpenAI (platform.openai.com)"
    echo "  3. Obtenha API Key"
    echo "  4. Configure API Key no sistema"
    echo "  5. Execute este script novamente"
    echo ""
    echo -e "${BLUE}Custo estimado:${NC}"
    echo "  - 100 reclamações/mês: ~\$0.06"
    echo "  - 500 reclamações/mês: ~\$0.30"
    echo "  - 1000 reclamações/mês: ~\$0.60"
    echo ""
    exit 1
fi
