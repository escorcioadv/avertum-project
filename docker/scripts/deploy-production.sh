#!/bin/bash

# Script de Deploy para Produção - Jurídico SaaS
# Usage: ./deploy-production.sh [version]

set -e

# Configurações
VERSION="${1:-latest}"
DEPLOY_DIR="/opt/juridico-saas"
BACKUP_DIR="/backups"
LOG_FILE="/var/log/juridico-deploy.log"

# Resolver comando Docker Compose (compatível com V1 e V2)
if command -v docker-compose >/dev/null 2>&1; then
    COMPOSE="docker-compose"
elif docker compose version >/dev/null 2>&1; then
    COMPOSE="docker compose"
else
    echo "❌ Nem docker-compose nem docker compose encontrados"
    exit 1
fi

# Cores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
NC='\033[0m' # No Color

# Função de logging
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"
}

# Função para enviar notificação
send_notification() {
    local status="$1"
    local message="$2"

    # Webhook do Slack
    if [ -n "$SLACK_WEBHOOK_URL" ]; then
        curl -X POST -H 'Content-type: application/json' \
            --data "{\"text\":\"🚀 Deploy Jurídico SaaS - $status\\n$message\"}" \
            "$SLACK_WEBHOOK_URL" >/dev/null 2>&1 || true
    fi

    # Email
    if command -v mail >/dev/null 2>&1 && [ -n "$DEPLOY_EMAIL" ]; then
        echo "$message" | mail -s "Deploy Jurídico SaaS - $status" "$DEPLOY_EMAIL" || true
    fi
}

# Verificar pré-requisitos
check_prerequisites() {
    log "🔍 Verificando pré-requisitos para deploy"

    # Verificar se estamos no servidor correto
    if [ -z "$PRODUCTION_HOST" ] || [ "$(hostname)" != "$PRODUCTION_HOST" ]; then
        log "⚠️ Verificar se está no servidor de produção correto"
    fi

    # Verificar Docker
    if ! command -v docker >/dev/null 2>&1; then
        log "❌ Docker não encontrado"
        return 1
    fi

    # Verificar Docker Compose
    if ! command -v docker-compose >/dev/null 2>&1 && ! docker compose version >/dev/null 2>&1; then
        log "❌ Docker Compose não encontrado"
        return 1
    fi

    # Verificar espaço em disco
    local available_space=$(df /opt | awk 'NR==2 {print $4}')
    if [ "$available_space" -lt 2097152 ]; then  # Menos que 2GB
        log "⚠️ Pouco espaço em disco: ${available_space}KB"
    fi

    # Verificar se .env existe
    if [ ! -f "$DEPLOY_DIR/.env" ]; then
        log "❌ Arquivo .env não encontrado em $DEPLOY_DIR"
        return 1
    fi

    log "✅ Pré-requisitos verificados"
}

# Backup antes do deploy
pre_deploy_backup() {
    log "💾 Executando backup pré-deploy"

    # Criar diretório de backup
    local pre_deploy_backup_dir="$BACKUP_DIR/pre-deploy_$(date +%Y%m%d_%H%M%S)"
    mkdir -p "$pre_deploy_backup_dir"

    # Backup do banco
    if docker ps | grep -q juridico_postgres; then
        log "🗄️ Fazendo backup do banco de dados"
        docker exec juridico_postgres pg_dump -U postgres juridico_saas | gzip > "$pre_deploy_backup_dir/database.sql.gz"
    fi

    # Backup de uploads
    if [ -d "$DEPLOY_DIR/backend/uploads" ]; then
        log "📤 Fazendo backup dos uploads"
        tar -czf "$pre_deploy_backup_dir/uploads.tar.gz" -C "$DEPLOY_DIR/backend" uploads/
    fi

    # Backup de volumes Docker
    log "📦 Fazendo backup dos volumes Docker"
    for volume in $(docker volume ls -q | grep juridico); do
        docker run --rm -v "$volume:/data" -v "$pre_deploy_backup_dir:/backup" alpine tar czf "/backup/${volume}.tar.gz" -C /data . || true
    done

    log "✅ Backup pré-deploy concluído: $pre_deploy_backup_dir"
    echo "$pre_deploy_backup_dir" > /tmp/last_backup_dir
}

# Atualizar código da aplicação
update_application() {
    log "📥 Atualizando código da aplicação"

    cd "$DEPLOY_DIR"

    # Fazer stash de mudanças locais
    git stash push -m "Deploy backup $(date)" || true

    # Atualizar código
    git fetch origin
    git checkout main
    git pull origin main

    # Verificar se há mudanças no docker-compose
    local compose_changed=false
    if git diff HEAD~1 HEAD --name-only | grep -q docker-compose.yml; then
        compose_changed=true
        log "📋 Docker compose foi alterado"
    fi

    log "✅ Código atualizado para versão: $(git rev-parse --short HEAD)"
    echo "$compose_changed" > /tmp/compose_changed
}

# Construir imagens Docker
build_images() {
    log "🔨 Construindo imagens Docker"

    cd "$DEPLOY_DIR"

    # Fazer pull das imagens base mais recentes
    $COMPOSE pull

    # Construir imagens da aplicação
    $COMPOSE build --pull --no-cache

    # Tag das imagens com timestamp
    local timestamp=$(date +%Y%m%d_%H%M%S)
    docker tag juridico-saas_backend:latest juridico-saas_backend:$timestamp || true
    docker tag juridico-saas_frontend:latest juridico-saas_frontend:$timestamp || true

    log "✅ Imagens construídas e taggeadas com $timestamp"
}

# Executar migrações do banco
run_migrations() {
    log "🗄️ Executando migrações do banco de dados"

    cd "$DEPLOY_DIR"

    # Garantir que o PostgreSQL esteja rodando
    $COMPOSE up -d postgres

    # Aguardar PostgreSQL ficar pronto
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

    # Executar migrações de PRODUÇÃO (idempotentes)
    cd backend
    # Executa migrações usando um container one-off no perfil production
    $COMPOSE --profile production run --rm backend npm run db:migrate:deploy || {
        log "❌ Falha nas migrações"
        return 1
    }

    log "✅ Migrações executadas com sucesso"
}

# Deploy da aplicação
deploy_application() {
    log "🚀 Fazendo deploy da aplicação"

    cd "$DEPLOY_DIR"

    # Parar serviços antigos gradualmente
    log "🛑 Parando serviços antigos"
    $COMPOSE --profile production stop frontend || true
    $COMPOSE --profile production stop backend || true

    # Iniciar novos serviços
    log "▶️ Iniciando novos serviços"
    $COMPOSE --profile production up -d

    # Aguardar serviços ficarem prontos
    log "⏳ Aguardando serviços ficarem prontos"
    sleep 30

    log "✅ Deploy concluído"
}

# Verificar saúde da aplicação
health_check() {
    log "🏥 Verificando saúde da aplicação"

    local max_attempts=10
    local attempt=1

    while [ $attempt -le $max_attempts ]; do
        log "🔍 Tentativa $attempt/$max_attempts"

        # Verificar backend
        if curl -f http://localhost:3001/health >/dev/null 2>&1; then
            log "✅ Backend está respondendo"
        else
            log "❌ Backend não está respondendo"
            if [ $attempt -eq $max_attempts ]; then
                return 1
            fi
        fi

        # Verificar frontend
        if curl -f http://localhost:3000/health >/dev/null 2>&1; then
            log "✅ Frontend está respondendo"
            break
        else
            log "❌ Frontend não está respondendo"
            if [ $attempt -eq $max_attempts ]; then
                return 1
            fi
        fi

        ((attempt++))
        sleep 10
    done

    log "✅ Health check passou"
}

# Limpeza pós-deploy
post_deploy_cleanup() {
    log "🧹 Executando limpeza pós-deploy"

    # Remover imagens Docker antigas
    docker image prune -f

    # Remover containers parados
    docker container prune -f

    # Remover volumes órfãos
    docker volume prune -f

    # Limpar logs antigos
    find /var/log -name "*.log" -mtime +30 -exec truncate -s 0 {} \;

    log "✅ Limpeza concluída"
}

# Rollback em caso de falha
rollback() {
    log "🔄 Executando rollback"

    cd "$DEPLOY_DIR"

    # Parar serviços atuais
    $COMPOSE --profile production down || true

    # Restaurar backup pré-deploy
    local backup_dir=$(cat /tmp/last_backup_dir 2>/dev/null)
    if [ -n "$backup_dir" ] && [ -d "$backup_dir" ]; then
        log "📥 Restaurando backup de $backup_dir"

        # Restaurar banco
        if [ -f "$backup_dir/database.sql.gz" ]; then
            $COMPOSE up -d postgres
            sleep 10
            gunzip -c "$backup_dir/database.sql.gz" | docker exec -i juridico_postgres psql -U postgres -d juridico_saas
        fi

        # Restaurar uploads
        if [ -f "$backup_dir/uploads.tar.gz" ]; then
            tar -xzf "$backup_dir/uploads.tar.gz" -C backend/
        fi
    fi

    # Reverter código
    git checkout HEAD~1

    # Iniciar versão anterior
    $COMPOSE --profile production up -d

    log "✅ Rollback concluído"
    send_notification "ROLLBACK" "Deploy falhou, rollback executado com sucesso"
}

# Deploy completo
full_deploy() {
    log "🚀 INICIANDO DEPLOY COMPLETO PARA PRODUÇÃO"
    log "========================================"

    # Verificar pré-requisitos
    if ! check_prerequisites; then
        log "❌ Pré-requisitos não atendidos"
        send_notification "ERRO" "Deploy cancelado - pré-requisitos não atendidos"
        return 1
    fi

    # Backup pré-deploy
    if ! pre_deploy_backup; then
        log "❌ Falha no backup pré-deploy"
        send_notification "ERRO" "Deploy cancelado - falha no backup"
        return 1
    fi

    # Atualizar aplicação
    if ! update_application; then
        log "❌ Falha na atualização do código"
        send_notification "ERRO" "Deploy cancelado - falha na atualização"
        return 1
    fi

    # Construir imagens
    if ! build_images; then
        log "❌ Falha na construção das imagens"
        send_notification "ERRO" "Deploy cancelado - falha no build"
        rollback
        return 1
    fi

    # Executar migrações
    if ! run_migrations; then
        log "❌ Falha nas migrações"
        send_notification "ERRO" "Deploy cancelado - falha nas migrações"
        rollback
        return 1
    fi

    # Deploy da aplicação
    if ! deploy_application; then
        log "❌ Falha no deploy"
        send_notification "ERRO" "Deploy falhou"
        rollback
        return 1
    fi

    # Verificar saúde
    if ! health_check; then
        log "❌ Health check falhou"
        send_notification "ERRO" "Deploy falhou - health check"
        rollback
        return 1
    fi

    # Limpeza
    post_deploy_cleanup

    log "🎉 DEPLOY CONCLUÍDO COM SUCESSO"
    log "==============================="

    # Estatísticas finais
    local commit_hash=$(git rev-parse --short HEAD)
    local deploy_time=$(date)

    send_notification "SUCESSO" "Deploy concluído com sucesso\\nCommit: $commit_hash\\nHorário: $deploy_time"
}

# Menu principal
case "${1:-full}" in
    "full")
        full_deploy
        ;;
    "check")
        check_prerequisites
        ;;
    "backup")
        pre_deploy_backup
        ;;
    "rollback")
        rollback
        ;;
    "health")
        health_check
        ;;
    *)
        echo -e "${BLUE}🚀 Jurídico SaaS - Deploy para Produção${NC}"
        echo "====================================="
        echo
        echo "Uso: $0 [ação]"
        echo
        echo "Ações disponíveis:"
        echo "  full     - Deploy completo (padrão)"
        echo "  check    - Verificar pré-requisitos"
        echo "  backup   - Executar apenas backup"
        echo "  rollback - Fazer rollback"
        echo "  health   - Verificar saúde da aplicação"
        echo
        ;;
esac