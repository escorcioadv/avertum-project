#!/bin/bash

# Script de backup do banco PostgreSQL
# Usage: ./backup-db.sh [database_name]

set -e

# Configurações
BACKUP_DIR="/backups"
CONTAINER_NAME="juridico_postgres"
DB_NAME="${1:-juridico_saas}"
DB_USER="${POSTGRES_USER:-postgres}"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="${BACKUP_DIR}/backup_${DB_NAME}_${TIMESTAMP}.sql"
BACKUP_COMPRESSED="${BACKUP_DIR}/backup_${DB_NAME}_${TIMESTAMP}.sql.gz"

# Cores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}🗄️  Iniciando backup do banco de dados...${NC}"
echo "Database: $DB_NAME"
echo "Timestamp: $TIMESTAMP"
echo "Container: $CONTAINER_NAME"

# Verificar se o container está rodando
if ! docker ps | grep -q $CONTAINER_NAME; then
    echo -e "${RED}❌ Container $CONTAINER_NAME não está rodando!${NC}"
    exit 1
fi

# Criar diretório de backup se não existir
docker exec $CONTAINER_NAME mkdir -p $BACKUP_DIR

# Executar o backup
echo -e "${YELLOW}📦 Executando pg_dump...${NC}"
if docker exec $CONTAINER_NAME pg_dump -U $DB_USER -d $DB_NAME --clean --if-exists --create > "$BACKUP_FILE.tmp"; then
    mv "$BACKUP_FILE.tmp" "$BACKUP_FILE"
    echo -e "${GREEN}✅ Backup SQL criado: $BACKUP_FILE${NC}"
else
    echo -e "${RED}❌ Erro ao criar backup!${NC}"
    rm -f "$BACKUP_FILE.tmp"
    exit 1
fi

# Comprimir o backup
echo -e "${YELLOW}🗜️  Comprimindo backup...${NC}"
if gzip "$BACKUP_FILE"; then
    echo -e "${GREEN}✅ Backup comprimido: $BACKUP_COMPRESSED${NC}"
else
    echo -e "${RED}❌ Erro ao comprimir backup!${NC}"
    exit 1
fi

# Informações do arquivo
BACKUP_SIZE=$(docker exec $CONTAINER_NAME ls -lh "$BACKUP_COMPRESSED" | awk '{print $5}')
echo -e "${GREEN}📊 Tamanho do backup: $BACKUP_SIZE${NC}"

# Limpeza de backups antigos (manter apenas os últimos 7 dias)
echo -e "${YELLOW}🧹 Limpando backups antigos...${NC}"
docker exec $CONTAINER_NAME find $BACKUP_DIR -name "backup_${DB_NAME}_*.sql.gz" -type f -mtime +7 -delete

echo -e "${GREEN}🎉 Backup concluído com sucesso!${NC}"

# Lista dos backups existentes
echo -e "${YELLOW}📋 Backups disponíveis:${NC}"
docker exec $CONTAINER_NAME ls -la $BACKUP_DIR/backup_${DB_NAME}_*.sql.gz 2>/dev/null || echo "Nenhum backup encontrado"