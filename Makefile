# Juridico SaaS - Makefile
# Comandos para gerenciar o ambiente Docker

.PHONY: help up down restart logs clean backup restore health install dev prod

# Cores para output
GREEN := \033[0;32m
YELLOW := \033[1;33m
RED := \033[0;31m
NC := \033[0m # No Color

# Configurações
COMPOSE_FILE := docker-compose.yml
PROJECT_NAME := juridico-saas

help: ## Mostra esta ajuda
	@echo -e "${GREEN}🏥 Juridico SaaS - Comandos disponíveis:${NC}"
	@echo ""
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "${YELLOW}%-20s${NC} %s\n", $$1, $$2}'

up: ## Inicia todos os serviços
	@echo -e "${GREEN}🚀 Iniciando serviços...${NC}"
	docker-compose up -d
	@echo -e "${GREEN}✅ Serviços iniciados!${NC}"

down: ## Para todos os serviços
	@echo -e "${YELLOW}🛑 Parando serviços...${NC}"
	docker-compose down
	@echo -e "${GREEN}✅ Serviços parados!${NC}"

restart: ## Reinicia todos os serviços
	@echo -e "${YELLOW}🔄 Reiniciando serviços...${NC}"
	docker-compose down
	docker-compose up -d
	@echo -e "${GREEN}✅ Serviços reiniciados!${NC}"

logs: ## Mostra logs dos serviços
	docker-compose logs -f

logs-backend: ## Mostra logs apenas do backend
	docker-compose logs -f backend

logs-postgres: ## Mostra logs apenas do PostgreSQL
	docker-compose logs -f postgres

logs-redis: ## Mostra logs apenas do Redis
	docker-compose logs -f redis

clean: ## Remove containers, volumes e imagens
	@echo -e "${RED}⚠️  Removendo todos os containers, volumes e imagens...${NC}"
	@read -p "Tem certeza? Esta ação é irreversível! (y/N): " confirm && [ "$$confirm" = "y" ]
	docker-compose down -v --rmi all
	docker system prune -f
	@echo -e "${GREEN}✅ Limpeza concluída!${NC}"

backup: ## Faz backup do banco de dados
	@echo -e "${GREEN}💾 Iniciando backup...${NC}"
	./docker/scripts/backup-db.sh
	@echo -e "${GREEN}✅ Backup concluído!${NC}"

restore: ## Restaura backup do banco (usage: make restore FILE=backup.sql.gz)
	@if [ -z "$(FILE)" ]; then \
		echo -e "${RED}❌ Especifique o arquivo: make restore FILE=backup.sql.gz${NC}"; \
		exit 1; \
	fi
	@echo -e "${YELLOW}🔄 Restaurando backup...${NC}"
	./docker/scripts/restore-db.sh $(FILE)

health: ## Verifica status de todos os serviços
	@echo -e "${GREEN}🏥 Verificando saúde dos serviços...${NC}"
	./docker/scripts/health-check.sh

install: ## Instala dependências do projeto
	@echo -e "${GREEN}📦 Instalando dependências...${NC}"
	cd backend && npm install
	cd frontend && npm install
	@echo -e "${GREEN}✅ Dependências instaladas!${NC}"

dev: ## Inicia ambiente de desenvolvimento
	@echo -e "${GREEN}🚀 Iniciando ambiente de desenvolvimento...${NC}"
	docker-compose up -d postgres redis mailhog minio
	@echo -e "${GREEN}✅ Serviços de infraestrutura iniciados!${NC}"
	@echo -e "${YELLOW}💡 Agora execute os comandos em terminais separados:${NC}"
	@echo "   cd backend && npm run dev"
	@echo "   cd frontend && npm run dev"

prod: ## Inicia ambiente de produção
	@echo -e "${GREEN}🚀 Iniciando ambiente de produção...${NC}"
	docker-compose --profile production up -d
	@echo -e "${GREEN}✅ Ambiente de produção iniciado!${NC}"

stop-prod: ## Para ambiente de produção
	@echo -e "${YELLOW}🛑 Parando ambiente de produção...${NC}"
	docker-compose --profile production down
	@echo -e "${GREEN}✅ Ambiente de produção parado!${NC}"

build: ## Faz build das imagens Docker
	@echo -e "${GREEN}🔨 Fazendo build das imagens...${NC}"
	docker-compose build
	@echo -e "${GREEN}✅ Build concluído!${NC}"

ps: ## Mostra status dos containers
	docker-compose ps

exec-postgres: ## Acessa shell do PostgreSQL
	docker-compose exec postgres psql -U postgres -d juridico_saas

exec-redis: ## Acessa shell do Redis
	docker-compose exec redis redis-cli

exec-backend: ## Acessa shell do backend
	docker-compose exec backend sh

migration: ## Executa migrations do Prisma
	@echo -e "${GREEN}🗄️  Executando migrations...${NC}"
	cd backend && npx prisma migrate dev
	@echo -e "${GREEN}✅ Migrations executadas!${NC}"

seed: ## Executa seed do banco de dados
	@echo -e "${GREEN}🌱 Executando seed...${NC}"
	cd backend && npx prisma db seed
	@echo -e "${GREEN}✅ Seed executado!${NC}"

reset-db: ## Reseta o banco de dados
	@echo -e "${RED}⚠️  Resetando banco de dados...${NC}"
	@read -p "Tem certeza? Todos os dados serão perdidos! (y/N): " confirm && [ "$$confirm" = "y" ]
	cd backend && npx prisma migrate reset --force
	@echo -e "${GREEN}✅ Banco resetado!${NC}"

test: ## Executa testes
	@echo -e "${GREEN}🧪 Executando testes...${NC}"
	cd backend && npm test
	cd frontend && npm test
	@echo -e "${GREEN}✅ Testes concluídos!${NC}"

format: ## Formata código
	@echo -e "${GREEN}✨ Formatando código...${NC}"
	cd backend && npm run format
	cd frontend && npm run format
	@echo -e "${GREEN}✅ Código formatado!${NC}"

lint: ## Executa linting
	@echo -e "${GREEN}🔍 Executando linting...${NC}"
	cd backend && npm run lint
	cd frontend && npm run lint
	@echo -e "${GREEN}✅ Linting concluído!${NC}"

update: ## Atualiza dependências
	@echo -e "${GREEN}⬆️  Atualizando dependências...${NC}"
	cd backend && npm update
	cd frontend && npm update
	@echo -e "${GREEN}✅ Dependências atualizadas!${NC}"

# Comandos para monitoramento
monitor: ## Monitora recursos dos containers
	docker stats

top: ## Mostra processos dos containers
	docker-compose top

# Comandos de rede
network-inspect: ## Inspeciona a rede do Docker
	docker network inspect $(PROJECT_NAME)_juridico_network

# Comandos de volumes
volumes: ## Lista volumes do projeto
	docker volume ls | grep $(PROJECT_NAME)

# Default target
.DEFAULT_GOAL := help