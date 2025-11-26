#!/bin/bash

# Script de restore do banco PostgreSQL
# Usage: ./restore-db.sh <backup_file> [database_name]

set -e

# Configurações
CONTAINER_NAME="juridico_postgres"
DB_USER="${POSTGRES_USER:-postgres}"
BACKUP_FILE="$1"
DB_NAME="${2:-juridico_saas}"

# Cores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Verificar parâmetros
if [ -z "$BACKUP_FILE" ]; then
    echo -e "${RED}❌ Uso: $0 <backup_file> [database_name]${NC}"
    echo "Exemplo: $0 /backups/backup_juridico_saas_20231217_143022.sql.gz"
    exit 1
fi

echo -e "${YELLOW}🔄 Iniciando restore do banco de dados...${NC}"
echo "Backup file: $BACKUP_FILE"
echo "Database: $DB_NAME"
echo "Container: $CONTAINER_NAME"

# Verificar se o container está rodando
if ! docker ps | grep -q $CONTAINER_NAME; then
    echo -e "${RED}❌ Container $CONTAINER_NAME não está rodando!${NC}"
    exit 1
fi

# Verificar se o arquivo de backup existe
if ! docker exec $CONTAINER_NAME test -f "$BACKUP_FILE"; then
    echo -e "${RED}❌ Arquivo de backup não encontrado: $BACKUP_FILE${NC}"
    exit 1
fi

# Confirmação de segurança
echo -e "${YELLOW}⚠️  ATENÇÃO: Este processo irá SOBRESCREVER o banco '$DB_NAME'!${NC}"
read -p "Tem certeza que deseja continuar? (y/N): " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo -e "${YELLOW}🚫 Operação cancelada pelo usuário.${NC}"
    exit 0
fi

# Criar backup de segurança antes do restore
echo -e "${YELLOW}🛡️  Criando backup de segurança...${NC}"
SAFETY_BACKUP="/backups/safety_backup_$(date +%Y%m%d_%H%M%S).sql.gz"
docker exec $CONTAINER_NAME pg_dump -U $DB_USER -d $DB_NAME | gzip > "$SAFETY_BACKUP" || true

# Determinar se o arquivo está comprimido
if [[ "$BACKUP_FILE" == *.gz ]]; then
    echo -e "${YELLOW}📂 Descomprimindo arquivo...${NC}"
    RESTORE_COMMAND="gunzip -c $BACKUP_FILE | psql -U $DB_USER -d postgres"
else
    RESTORE_COMMAND="psql -U $DB_USER -d postgres -f $BACKUP_FILE"
fi

# Executar o restore
echo -e "${YELLOW}🔄 Executando restore...${NC}"
if docker exec $CONTAINER_NAME bash -c "$RESTORE_COMMAND"; then
    echo -e "${GREEN}✅ Restore concluído com sucesso!${NC}"
    echo -e "${GREEN}📊 Backup de segurança salvo em: $SAFETY_BACKUP${NC}"
else
    echo -e "${RED}❌ Erro durante o restore!${NC}"
    echo -e "${YELLOW}🛡️  Backup de segurança disponível em: $SAFETY_BACKUP${NC}"
    exit 1
fi

# Verificar a integridade do banco
echo -e "${YELLOW}🔍 Verificando integridade do banco...${NC}"
TABLE_COUNT=$(docker exec $CONTAINER_NAME psql -U $DB_USER -d $DB_NAME -t -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public';" | tr -d ' ')
echo -e "${GREEN}📋 Tabelas encontradas: $TABLE_COUNT${NC}"

echo -e "${GREEN}🎉 Restore concluído com sucesso!${NC}"