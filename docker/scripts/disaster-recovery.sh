#!/bin/bash

# Script de Disaster Recovery para Jurídico SaaS
# Usage: ./disaster-recovery.sh [action]

set -e

# Configurações
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RECOVERY_LOG="/var/log/juridico-recovery.log"
BACKUP_DIR="/backups"
RECOVERY_DIR="/recovery"

# Cores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
NC='\033[0m' # No Color

# Função de logging
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$RECOVERY_LOG"
}

# Função para verificar pré-requisitos
check_prerequisites() {
    log "🔍 Verificando pré-requisitos do sistema"

    # Verificar Docker
    if ! command -v docker >/dev/null 2>&1; then
        log "❌ Docker não encontrado"
        return 1
    fi

    # Verificar Docker Compose
    if ! command -v docker-compose >/dev/null 2>&1; then
        log "❌ Docker Compose não encontrado"
        return 1
    fi

    # Verificar espaço em disco
    local available_space=$(df /tmp | awk 'NR==2 {print $4}')
    if [ "$available_space" -lt 1048576 ]; then  # Menos que 1GB
        log "⚠️ Pouco espaço em disco disponível: ${available_space}KB"
    fi

    # Verificar conectividade de rede
    if ! ping -c 1 8.8.8.8 >/dev/null 2>&1; then
        log "⚠️ Problemas de conectividade de rede detectados"
    fi

    log "✅ Pré-requisitos verificados"
}

# Função para parar todos os serviços
stop_services() {
    log "🛑 Parando todos os serviços"

    # Parar containers de produção
    docker-compose --profile production down || true

    # Parar containers de desenvolvimento
    docker-compose down || true

    # Parar containers órfãos
    docker stop $(docker ps -aq) 2>/dev/null || true

    log "✅ Serviços parados"
}

# Função para backup de emergência antes do recovery
emergency_backup() {
    log "🚨 Executando backup de emergência antes do recovery"

    local emergency_dir="$BACKUP_DIR/emergency_$(date +%Y%m%d_%H%M%S)"
    mkdir -p "$emergency_dir"

    # Backup rápido do banco se ainda estiver acessível
    if docker ps | grep -q juridico_postgres; then
        log "💾 Tentando backup de emergência do banco"
        docker exec juridico_postgres pg_dump -U postgres juridico_saas > "$emergency_dir/emergency_db.sql" || true
    fi

    # Backup de volumes Docker
    log "📦 Fazendo backup dos volumes Docker"
    for volume in $(docker volume ls -q | grep juridico); do
        docker run --rm -v "$volume:/data" -v "$emergency_dir:/backup" alpine tar czf "/backup/${volume}.tar.gz" -C /data . || true
    done

    log "✅ Backup de emergência concluído em: $emergency_dir"
}

# Função para restaurar banco de dados
restore_database() {
    local backup_file="$1"

    if [ -z "$backup_file" ]; then
        # Encontrar o backup mais recente
        backup_file=$(ls -t "$BACKUP_DIR"/backup_juridico_saas_*.sql.gz 2>/dev/null | head -1)
    fi

    if [ -z "$backup_file" ] || [ ! -f "$backup_file" ]; then
        log "❌ Arquivo de backup não encontrado: $backup_file"
        return 1
    fi

    log "🗄️ Restaurando banco de dados do backup: $(basename "$backup_file")"

    # Iniciar apenas o PostgreSQL
    docker-compose up -d postgres

    # Aguardar o banco ficar pronto
    log "⏳ Aguardando PostgreSQL ficar pronto..."
    local timeout=60
    while [ $timeout -gt 0 ]; do
        if docker exec juridico_postgres pg_isready -U postgres >/dev/null 2>&1; then
            break
        fi
        sleep 2
        ((timeout-=2))
    done

    if [ $timeout -le 0 ]; then
        log "❌ Timeout aguardando PostgreSQL"
        return 1
    fi

    # Restaurar backup
    log "📥 Restaurando dados do banco"
    if [[ "$backup_file" == *.gz ]]; then
        gunzip -c "$backup_file" | docker exec -i juridico_postgres psql -U postgres
    else
        docker exec -i juridico_postgres psql -U postgres < "$backup_file"
    fi

    log "✅ Banco de dados restaurado com sucesso"
}

# Função para restaurar arquivos
restore_files() {
    log "📁 Restaurando arquivos do sistema"

    # Encontrar backup de uploads mais recente
    local uploads_backup=$(ls -t "$BACKUP_DIR"/uploads_*.tar.gz 2>/dev/null | head -1)
    if [ -n "$uploads_backup" ]; then
        log "📤 Restaurando uploads do backup: $(basename "$uploads_backup")"
        mkdir -p "./backend/uploads"
        tar -xzf "$uploads_backup" -C "./backend/"
    fi

    # Encontrar backup de configurações mais recente
    local configs_backup=$(ls -t "$BACKUP_DIR"/configs_*.tar.gz 2>/dev/null | head -1)
    if [ -n "$configs_backup" ]; then
        log "⚙️ Restaurando configurações do backup: $(basename "$configs_backup")"
        tar -xzf "$configs_backup" -C "./"
    fi

    log "✅ Arquivos restaurados"
}

# Função para restaurar volumes Docker
restore_volumes() {
    log "🗂️ Restaurando volumes Docker"

    local volumes_dir="$BACKUP_DIR/volumes"
    if [ -d "$volumes_dir" ]; then
        for volume_backup in "$volumes_dir"/*.tar.gz; do
            if [ -f "$volume_backup" ]; then
                local volume_name=$(basename "$volume_backup" .tar.gz)
                log "📦 Restaurando volume: $volume_name"

                # Remover volume existente se houver
                docker volume rm "$volume_name" 2>/dev/null || true

                # Criar novo volume
                docker volume create "$volume_name"

                # Restaurar dados
                docker run --rm -v "$volume_name:/data" -v "$volume_backup:/backup.tar.gz" alpine sh -c "cd /data && tar xzf /backup.tar.gz"
            fi
        done
    fi

    log "✅ Volumes Docker restaurados"
}

# Função para validação pós-recovery
post_recovery_validation() {
    log "🔍 Executando validação pós-recovery"

    # Iniciar serviços essenciais
    docker-compose up -d postgres redis

    # Aguardar serviços ficarem prontos
    sleep 30

    # Verificar conectividade do banco
    if docker exec juridico_postgres pg_isready -U postgres >/dev/null 2>&1; then
        log "✅ PostgreSQL está funcionando"
    else
        log "❌ PostgreSQL não está respondendo"
        return 1
    fi

    # Verificar conectividade do Redis
    if docker exec juridico_redis redis-cli ping >/dev/null 2>&1; then
        log "✅ Redis está funcionando"
    else
        log "❌ Redis não está respondendo"
        return 1
    fi

    # Verificar integridade dos dados
    local user_count=$(docker exec juridico_postgres psql -U postgres -d juridico_saas -t -c "SELECT COUNT(*) FROM users;" 2>/dev/null | xargs)
    if [ -n "$user_count" ] && [ "$user_count" -gt 0 ]; then
        log "✅ Dados do banco parecem íntegros ($user_count usuários)"
    else
        log "⚠️ Possível problema com dados do banco"
    fi

    log "✅ Validação pós-recovery concluída"
}

# Função para recovery completo
full_recovery() {
    local backup_file="$1"

    log "🚨 INICIANDO DISASTER RECOVERY COMPLETO"
    log "======================================"

    # Verificar pré-requisitos
    check_prerequisites

    # Backup de emergência
    emergency_backup

    # Parar serviços
    stop_services

    # Restaurar banco de dados
    restore_database "$backup_file"

    # Restaurar arquivos
    restore_files

    # Restaurar volumes (se existirem)
    restore_volumes

    # Validação pós-recovery
    post_recovery_validation

    # Iniciar todos os serviços
    log "🚀 Iniciando todos os serviços"
    docker-compose --profile production up -d

    log "🎉 DISASTER RECOVERY CONCLUÍDO COM SUCESSO"
    log "=========================================="

    # Relatório final
    generate_recovery_report
}

# Função para recovery apenas do banco
database_only_recovery() {
    local backup_file="$1"

    log "🗄️ INICIANDO RECOVERY APENAS DO BANCO DE DADOS"

    check_prerequisites
    emergency_backup
    restore_database "$backup_file"
    post_recovery_validation

    log "✅ Recovery do banco de dados concluído"
}

# Função para gerar relatório de recovery
generate_recovery_report() {
    local report_file="/tmp/recovery_report_$(date +%Y%m%d_%H%M%S).txt"

    cat > "$report_file" << EOF
RELATÓRIO DE DISASTER RECOVERY
==============================
Data: $(date)
Servidor: $(hostname)

SERVIÇOS VERIFICADOS:
====================
$(docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}")

STATUS DOS VOLUMES:
==================
$(docker volume ls | grep juridico)

LOGS RECENTES:
=============
$(tail -10 "$RECOVERY_LOG")

PRÓXIMOS PASSOS:
===============
1. Verificar funcionamento da aplicação
2. Testar login de usuários
3. Verificar integridade dos dados
4. Monitorar logs por 24h
5. Comunicar usuários sobre restore

EOF

    log "📋 Relatório de recovery gerado: $report_file"
    cat "$report_file"
}

# Função para teste de recovery (dry-run)
test_recovery() {
    log "🧪 EXECUTANDO TESTE DE DISASTER RECOVERY"

    # Criar ambiente temporário
    local test_env="/tmp/recovery_test_$(date +%s)"
    mkdir -p "$test_env"
    cd "$test_env"

    # Copiar arquivos de configuração
    cp -r "$SCRIPT_DIR/../.." ./

    # Simular recovery sem afetar produção
    log "🔄 Simulando procedimentos de recovery..."

    # Verificar existência de backups
    local latest_backup=$(ls -t "$BACKUP_DIR"/backup_juridico_saas_*.sql.gz 2>/dev/null | head -1)
    if [ -n "$latest_backup" ]; then
        log "✅ Backup disponível: $(basename "$latest_backup")"
    else
        log "❌ Nenhum backup encontrado"
        return 1
    fi

    # Testar descompressão
    if gunzip -t "$latest_backup"; then
        log "✅ Backup íntegro"
    else
        log "❌ Backup corrompido"
        return 1
    fi

    # Limpeza
    cd - >/dev/null
    rm -rf "$test_env"

    log "✅ Teste de recovery concluído com sucesso"
}

# Menu principal
case "${1:-help}" in
    "full")
        full_recovery "$2"
        ;;
    "database")
        database_only_recovery "$2"
        ;;
    "test")
        test_recovery
        ;;
    "check")
        check_prerequisites
        ;;
    "report")
        generate_recovery_report
        ;;
    "help"|*)
        echo -e "${BLUE}🚨 Jurídico SaaS - Disaster Recovery${NC}"
        echo "=================================="
        echo
        echo "Uso: $0 [ação] [arquivo_backup]"
        echo
        echo "Ações disponíveis:"
        echo "  full      - Recovery completo do sistema"
        echo "  database  - Recovery apenas do banco de dados"
        echo "  test      - Teste de recovery (dry-run)"
        echo "  check     - Verificar pré-requisitos"
        echo "  report    - Gerar relatório de status"
        echo "  help      - Mostrar esta ajuda"
        echo
        echo "Exemplos:"
        echo "  $0 full"
        echo "  $0 database /backups/backup_juridico_saas_20231201_020000.sql.gz"
        echo "  $0 test"
        ;;
esac