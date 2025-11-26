#!/bin/bash

# Script de backup automatizado com agendamento
# Usage: ./automated-backup.sh [schedule_type]

set -e

# Configurações
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOG_FILE="/var/log/juridico-backup.log"
SCHEDULE_TYPE="${1:-daily}"

# Cores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Função de logging
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"
}

# Função para enviar notificação
send_notification() {
    local status="$1"
    local message="$2"

    # Webhook do Slack (se configurado)
    if [ -n "$SLACK_WEBHOOK_URL" ]; then
        curl -X POST -H 'Content-type: application/json' \
            --data "{\"text\":\"🔄 Backup Jurídico SaaS - $status\\n$message\"}" \
            "$SLACK_WEBHOOK_URL" >/dev/null 2>&1 || true
    fi

    # Email (se configurado)
    if command -v mail >/dev/null 2>&1 && [ -n "$BACKUP_EMAIL" ]; then
        echo "$message" | mail -s "Backup Jurídico SaaS - $status" "$BACKUP_EMAIL" || true
    fi
}

# Função para backup diário
daily_backup() {
    log "🌅 Iniciando backup diário"

    # Backup do banco de dados
    if "$SCRIPT_DIR/backup-db.sh"; then
        log "✅ Backup do banco concluído"
    else
        log "❌ Falha no backup do banco"
        send_notification "ERRO" "Falha no backup diário do banco de dados"
        return 1
    fi

    # Backup de arquivos (somente uploads no backup diário)
    if "$SCRIPT_DIR/backup-files.sh" uploads; then
        log "✅ Backup de uploads concluído"
    else
        log "❌ Falha no backup de uploads"
        send_notification "ERRO" "Falha no backup diário de uploads"
        return 1
    fi

    log "🎉 Backup diário concluído com sucesso"
    send_notification "SUCESSO" "Backup diário concluído com sucesso"
}

# Função para backup semanal
weekly_backup() {
    log "📅 Iniciando backup semanal"

    # Backup completo de arquivos
    if "$SCRIPT_DIR/backup-files.sh" full; then
        log "✅ Backup completo de arquivos concluído"
    else
        log "❌ Falha no backup completo de arquivos"
        send_notification "ERRO" "Falha no backup semanal completo"
        return 1
    fi

    # Backup do banco de dados
    if "$SCRIPT_DIR/backup-db.sh"; then
        log "✅ Backup do banco concluído"
    else
        log "❌ Falha no backup do banco"
        send_notification "ERRO" "Falha no backup semanal do banco"
        return 1
    fi

    # Verificar integridade dos backups
    if "$SCRIPT_DIR/backup-files.sh" verify; then
        log "✅ Verificação de integridade concluída"
    else
        log "⚠️ Problemas encontrados na verificação de integridade"
        send_notification "AVISO" "Problemas de integridade encontrados nos backups"
    fi

    log "🎉 Backup semanal concluído com sucesso"
    send_notification "SUCESSO" "Backup semanal concluído com sucesso"
}

# Função para backup mensal
monthly_backup() {
    log "🗓️ Iniciando backup mensal"

    # Criar backup completo
    weekly_backup

    # Backup de logs
    if "$SCRIPT_DIR/backup-files.sh" logs; then
        log "✅ Backup de logs concluído"
    else
        log "❌ Falha no backup de logs"
    fi

    # Estatísticas de backup
    "$SCRIPT_DIR/backup-files.sh" stats | while read line; do
        log "$line"
    done

    # Limpeza extensiva (backups > 90 dias)
    log "🧹 Executando limpeza mensal"
    find /backups -name "*.tar.gz" -type f -mtime +90 -delete 2>/dev/null || true
    find /backups -name "*.sql.gz" -type f -mtime +90 -delete 2>/dev/null || true

    log "🎉 Backup mensal concluído com sucesso"
    send_notification "SUCESSO" "Backup mensal e limpeza concluídos com sucesso"
}

# Função para testar restore
test_restore() {
    log "🧪 Iniciando teste de restore"

    # Criar ambiente de teste temporário
    local test_dir="/tmp/restore_test_$(date +%s)"
    mkdir -p "$test_dir"

    # Encontrar o backup mais recente
    local latest_backup=$(ls -t /backups/backup_juridico_saas_*.sql.gz | head -1)

    if [ -z "$latest_backup" ]; then
        log "❌ Nenhum backup encontrado para teste"
        send_notification "ERRO" "Teste de restore falhou - nenhum backup encontrado"
        return 1
    fi

    log "🔄 Testando restore do backup: $(basename "$latest_backup")"

    # Aqui você pode implementar um teste de restore em um container temporário
    # Por enquanto, apenas verificamos se o arquivo é válido
    if gunzip -t "$latest_backup"; then
        log "✅ Backup válido para restore"
        send_notification "SUCESSO" "Teste de restore concluído - backup íntegro"
    else
        log "❌ Backup corrompido detectado"
        send_notification "ERRO" "Teste de restore falhou - backup corrompido"
        return 1
    fi

    # Limpeza
    rm -rf "$test_dir"
}

# Função para configurar crontab
setup_cron() {
    log "⏰ Configurando agendamento automático"

    # Backup crontab atual
    crontab -l > /tmp/crontab_backup 2>/dev/null || touch /tmp/crontab_backup

    # Remover entradas antigas do juridico-saas
    grep -v "juridico.*backup" /tmp/crontab_backup > /tmp/crontab_new || touch /tmp/crontab_new

    # Adicionar novos agendamentos
    cat >> /tmp/crontab_new << EOF

# Jurídico SaaS - Backups Automatizados
# Backup diário às 2:00 AM
0 2 * * * $SCRIPT_DIR/automated-backup.sh daily >> $LOG_FILE 2>&1

# Backup semanal aos domingos às 3:00 AM
0 3 * * 0 $SCRIPT_DIR/automated-backup.sh weekly >> $LOG_FILE 2>&1

# Backup mensal no primeiro dia do mês às 4:00 AM
0 4 1 * * $SCRIPT_DIR/automated-backup.sh monthly >> $LOG_FILE 2>&1

# Teste de restore quinzenal às sextas às 5:00 AM
0 5 * * 5 [ \$((\$(date +\%s) / 86400 / 14)) != \$((\$(date -d '14 days ago' +\%s) / 86400 / 14)) ] && $SCRIPT_DIR/automated-backup.sh test_restore >> $LOG_FILE 2>&1

EOF

    # Aplicar novo crontab
    crontab /tmp/crontab_new

    log "✅ Agendamento configurado com sucesso"
    log "📋 Agendamentos ativos:"
    crontab -l | grep juridico | while read line; do
        log "   $line"
    done

    # Limpeza
    rm -f /tmp/crontab_backup /tmp/crontab_new
}

# Função para mostrar status
show_status() {
    echo -e "${BLUE}📊 Status do Sistema de Backup${NC}"
    echo "=================================="

    # Último backup
    local last_backup=$(ls -t /backups/backup_juridico_saas_*.sql.gz 2>/dev/null | head -1)
    if [ -n "$last_backup" ]; then
        local backup_date=$(stat -c %y "$last_backup" | cut -d' ' -f1,2)
        echo -e "Último backup do banco: ${GREEN}$(basename "$last_backup")${NC}"
        echo -e "Data: ${GREEN}$backup_date${NC}"
    else
        echo -e "Último backup: ${RED}Não encontrado${NC}"
    fi

    # Espaço usado
    local backup_size=$(du -sh /backups 2>/dev/null | cut -f1)
    echo -e "Espaço usado: ${YELLOW}$backup_size${NC}"

    # Crontab status
    if crontab -l | grep -q juridico; then
        echo -e "Agendamento: ${GREEN}Ativo${NC}"
    else
        echo -e "Agendamento: ${RED}Não configurado${NC}"
    fi

    # Log recente
    echo -e "\n${BLUE}📝 Últimas 5 entradas do log:${NC}"
    tail -5 "$LOG_FILE" 2>/dev/null || echo "Log não encontrado"
}

# Menu principal
case "$SCHEDULE_TYPE" in
    "daily")
        daily_backup
        ;;
    "weekly")
        weekly_backup
        ;;
    "monthly")
        monthly_backup
        ;;
    "test_restore")
        test_restore
        ;;
    "setup")
        setup_cron
        ;;
    "status")
        show_status
        ;;
    *)
        echo -e "${RED}❌ Tipo de agendamento inválido: $SCHEDULE_TYPE${NC}"
        echo "Tipos disponíveis: daily, weekly, monthly, test_restore, setup, status"
        exit 1
        ;;
esac