#!/bin/bash

# Script de backup dos arquivos do sistema
# Usage: ./backup-files.sh [backup_type]

set -e

# Configurações
BACKUP_DIR="/backups/files"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_TYPE="${1:-full}"

# Cores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}📁 Iniciando backup de arquivos...${NC}"
echo "Tipo: $BACKUP_TYPE"
echo "Timestamp: $TIMESTAMP"

# Criar diretório de backup se não existir
mkdir -p "$BACKUP_DIR"

# Função para backup de uploads
backup_uploads() {
    local backup_file="$BACKUP_DIR/uploads_${TIMESTAMP}.tar.gz"

    echo -e "${YELLOW}📤 Fazendo backup dos uploads...${NC}"

    # Backup dos uploads do backend
    if [ -d "./backend/uploads" ]; then
        tar -czf "$backup_file" -C "./backend" uploads/
        echo -e "${GREEN}✅ Backup de uploads criado: $backup_file${NC}"
    else
        echo -e "${YELLOW}⚠️  Diretório de uploads não encontrado${NC}"
    fi
}

# Função para backup de configurações
backup_configs() {
    local backup_file="$BACKUP_DIR/configs_${TIMESTAMP}.tar.gz"

    echo -e "${YELLOW}⚙️  Fazendo backup das configurações...${NC}"

    tar -czf "$backup_file" \
        --exclude='.git' \
        --exclude='node_modules' \
        --exclude='dist' \
        --exclude='build' \
        docker/ \
        .env.example \
        docker-compose.yml \
        Makefile \
        README.md

    echo -e "${GREEN}✅ Backup de configurações criado: $backup_file${NC}"
}

# Função para backup de logs
backup_logs() {
    local backup_file="$BACKUP_DIR/logs_${TIMESTAMP}.tar.gz"

    echo -e "${YELLOW}📝 Fazendo backup dos logs...${NC}"

    # Coletar logs dos containers
    docker logs juridico_backend > "/tmp/backend_${TIMESTAMP}.log" 2>&1 || true
    docker logs juridico_postgres > "/tmp/postgres_${TIMESTAMP}.log" 2>&1 || true
    docker logs juridico_redis > "/tmp/redis_${TIMESTAMP}.log" 2>&1 || true
    docker logs juridico_nginx > "/tmp/nginx_${TIMESTAMP}.log" 2>&1 || true

    # Comprimir logs
    tar -czf "$backup_file" -C "/tmp" "*_${TIMESTAMP}.log"

    # Limpar arquivos temporários
    rm -f /tmp/*_${TIMESTAMP}.log

    echo -e "${GREEN}✅ Backup de logs criado: $backup_file${NC}"
}

# Função para backup de dados do MinIO/S3
backup_minio() {
    local backup_file="$BACKUP_DIR/minio_${TIMESTAMP}.tar.gz"

    echo -e "${YELLOW}💾 Fazendo backup do MinIO...${NC}"

    if docker ps | grep -q "juridico_minio"; then
        # Exportar dados do MinIO
        docker exec juridico_minio mc mirror /data /backup/minio-data || true

        # Comprimir backup
        docker exec juridico_minio tar -czf "/backup/minio_${TIMESTAMP}.tar.gz" -C /backup minio-data/

        # Copiar para o host
        docker cp juridico_minio:/backup/minio_${TIMESTAMP}.tar.gz "$backup_file"

        echo -e "${GREEN}✅ Backup do MinIO criado: $backup_file${NC}"
    else
        echo -e "${YELLOW}⚠️  Container MinIO não está rodando${NC}"
    fi
}

# Função para backup completo
backup_full() {
    echo -e "${BLUE}🔄 Executando backup completo...${NC}"
    backup_uploads
    backup_configs
    backup_logs
    backup_minio
}

# Função para limpeza de backups antigos
cleanup_old_backups() {
    echo -e "${YELLOW}🧹 Limpando backups antigos...${NC}"

    # Manter backups dos últimos 30 dias
    find "$BACKUP_DIR" -name "*.tar.gz" -type f -mtime +30 -delete

    # Manter pelo menos os 5 backups mais recentes
    ls -t "$BACKUP_DIR"/*.tar.gz 2>/dev/null | tail -n +6 | xargs rm -f 2>/dev/null || true

    echo -e "${GREEN}✅ Limpeza concluída${NC}"
}

# Função para verificar integridade dos backups
verify_backups() {
    echo -e "${YELLOW}🔍 Verificando integridade dos backups...${NC}"

    local errors=0

    for backup_file in "$BACKUP_DIR"/*.tar.gz; do
        if [ -f "$backup_file" ]; then
            if ! tar -tzf "$backup_file" >/dev/null 2>&1; then
                echo -e "${RED}❌ Arquivo corrompido: $backup_file${NC}"
                ((errors++))
            fi
        fi
    done

    if [ $errors -eq 0 ]; then
        echo -e "${GREEN}✅ Todos os backups estão íntegros${NC}"
    else
        echo -e "${RED}❌ Encontrados $errors backups corrompidos${NC}"
        return 1
    fi
}

# Função para estatísticas de backup
backup_stats() {
    echo -e "${BLUE}📊 Estatísticas de backup:${NC}"

    local total_files=$(find "$BACKUP_DIR" -name "*.tar.gz" | wc -l)
    local total_size=$(du -sh "$BACKUP_DIR" 2>/dev/null | cut -f1)
    local oldest_backup=$(find "$BACKUP_DIR" -name "*.tar.gz" -printf '%T@ %p\n' 2>/dev/null | sort -n | head -1 | cut -d' ' -f2-)
    local newest_backup=$(find "$BACKUP_DIR" -name "*.tar.gz" -printf '%T@ %p\n' 2>/dev/null | sort -n | tail -1 | cut -d' ' -f2-)

    echo "  Total de arquivos: $total_files"
    echo "  Tamanho total: $total_size"
    echo "  Backup mais antigo: $(basename "$oldest_backup" 2>/dev/null || echo "N/A")"
    echo "  Backup mais recente: $(basename "$newest_backup" 2>/dev/null || echo "N/A")"
}

# Executar backup baseado no tipo
case "$BACKUP_TYPE" in
    "uploads")
        backup_uploads
        ;;
    "configs")
        backup_configs
        ;;
    "logs")
        backup_logs
        ;;
    "minio")
        backup_minio
        ;;
    "full")
        backup_full
        ;;
    "verify")
        verify_backups
        ;;
    "stats")
        backup_stats
        ;;
    "cleanup")
        cleanup_old_backups
        ;;
    *)
        echo -e "${RED}❌ Tipo de backup inválido: $BACKUP_TYPE${NC}"
        echo "Tipos disponíveis: uploads, configs, logs, minio, full, verify, stats, cleanup"
        exit 1
        ;;
esac

# Executar limpeza automática após backup
if [[ "$BACKUP_TYPE" != "verify" && "$BACKUP_TYPE" != "stats" && "$BACKUP_TYPE" != "cleanup" ]]; then
    cleanup_old_backups
    verify_backups
    backup_stats
fi

echo -e "${GREEN}🎉 Operação de backup concluída!${NC}"