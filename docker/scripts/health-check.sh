#!/bin/bash

# Script de health check para todos os serviços
# Usage: ./health-check.sh

set -e

# Cores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}🏥 Juridico SaaS - Health Check${NC}"
echo "=================================="

# Função para verificar se um container está rodando
check_container() {
    local container_name=$1
    local service_name=$2

    if docker ps --format "table {{.Names}}" | grep -q "^${container_name}$"; then
        echo -e "${GREEN}✅ $service_name: Container rodando${NC}"
        return 0
    else
        echo -e "${RED}❌ $service_name: Container não encontrado${NC}"
        return 1
    fi
}

# Função para verificar health do PostgreSQL
check_postgres() {
    local container_name="juridico_postgres"

    if check_container $container_name "PostgreSQL"; then
        if docker exec $container_name pg_isready -U postgres > /dev/null 2>&1; then
            echo -e "${GREEN}✅ PostgreSQL: Banco respondendo${NC}"

            # Verificar conexões ativas
            local connections=$(docker exec $container_name psql -U postgres -d juridico_saas -t -c "SELECT COUNT(*) FROM pg_stat_activity;" 2>/dev/null | tr -d ' ' || echo "N/A")
            echo -e "${BLUE}   📊 Conexões ativas: $connections${NC}"

            return 0
        else
            echo -e "${RED}❌ PostgreSQL: Banco não está respondendo${NC}"
            return 1
        fi
    fi
    return 1
}

# Função para verificar health do Redis
check_redis() {
    local container_name="juridico_redis"

    if check_container $container_name "Redis"; then
        if docker exec $container_name redis-cli ping > /dev/null 2>&1; then
            echo -e "${GREEN}✅ Redis: Serviço respondendo${NC}"

            # Verificar uso de memória
            local memory=$(docker exec $container_name redis-cli info memory | grep "used_memory_human" | cut -d: -f2 | tr -d '\r' || echo "N/A")
            echo -e "${BLUE}   📊 Uso de memória: $memory${NC}"

            return 0
        else
            echo -e "${RED}❌ Redis: Serviço não está respondendo${NC}"
            return 1
        fi
    fi
    return 1
}

# Função para verificar health do MailHog
check_mailhog() {
    local container_name="juridico_mailhog"

    if check_container $container_name "MailHog"; then
        if docker exec $container_name wget --quiet --tries=1 --spider http://localhost:8025 > /dev/null 2>&1; then
            echo -e "${GREEN}✅ MailHog: Interface web acessível${NC}"
            return 0
        else
            echo -e "${RED}❌ MailHog: Interface web não está acessível${NC}"
            return 1
        fi
    fi
    return 1
}

# Função para verificar health do MinIO
check_minio() {
    local container_name="juridico_minio"

    if check_container $container_name "MinIO"; then
        if docker exec $container_name curl -f http://localhost:9000/minio/health/live > /dev/null 2>&1; then
            echo -e "${GREEN}✅ MinIO: API respondendo${NC}"
            return 0
        else
            echo -e "${RED}❌ MinIO: API não está respondendo${NC}"
            return 1
        fi
    fi
    return 1
}

# Função para verificar conectividade de rede
check_network() {
    local network_name="juridico-saas_juridico_network"

    if docker network ls | grep -q $network_name; then
        echo -e "${GREEN}✅ Network: $network_name ativa${NC}"
        return 0
    else
        echo -e "${RED}❌ Network: $network_name não encontrada${NC}"
        return 1
    fi
}

# Função para verificar volumes
check_volumes() {
    local volumes=("juridico-saas_postgres_data" "juridico-saas_redis_data" "juridico-saas_minio_data")
    local all_ok=true

    for volume in "${volumes[@]}"; do
        if docker volume ls | grep -q $volume; then
            echo -e "${GREEN}✅ Volume: $volume existe${NC}"
        else
            echo -e "${RED}❌ Volume: $volume não encontrado${NC}"
            all_ok=false
        fi
    done

    return $all_ok
}

# Executar todos os checks
echo -e "\n${YELLOW}🔍 Verificando containers...${NC}"
check_postgres
check_redis
check_mailhog
check_minio

echo -e "\n${YELLOW}🌐 Verificando rede...${NC}"
check_network

echo -e "\n${YELLOW}💾 Verificando volumes...${NC}"
check_volumes

# Status final
echo -e "\n${YELLOW}📋 Resumo dos serviços:${NC}"
echo "=================================="

# URLs de acesso
echo -e "\n${BLUE}🔗 URLs de acesso:${NC}"
echo "• PostgreSQL: localhost:5432"
echo "• Redis: localhost:6379"
echo "• MailHog UI: http://localhost:8025"
echo "• MinIO Console: http://localhost:9001"
echo "• Backend API: http://localhost:3001 (quando rodando)"
echo "• Frontend: http://localhost:5173 (quando rodando)"

echo -e "\n${GREEN}🎉 Health check concluído!${NC}"