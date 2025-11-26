# 📖 Manual do Usuário - SaaS Jurídico Preventivo

Bem-vindo ao SaaS Jurídico Preventivo para clínicas odontológicas! Este manual irá guiá-lo através de todas as funcionalidades do sistema.

## 📋 Visão Geral

O SaaS Jurídico é uma solução completa para gestão jurídica preventiva em clínicas odontológicas, oferecendo:

- **🔑 Gestão de Reclamações**: Centralize e gerencie todas as reclamações
- **📄 Documentos Jurídicos**: Crie e gerencie documentos automatizados
- **📊 Pesquisas NPS**: Monitore a satisfação dos pacientes
- **🎓 Treinamentos**: Capacite sua equipe com conteúdo jurídico
- **⚙️ Administração**: Controle total da sua clínica

## 🚀 Primeiros Passos

### 1. Acessando o Sistema

1. **Acesse**: https://juridico.escorcio.com.br
2. **Faça login** com suas credenciais
3. **Escolha sua clínica** (se tiver acesso a múltiplas)

### 2. Dashboard Principal

Após o login, você verá o dashboard com:

- **Métricas principais**: Reclamações, documentos, NPS
- **Gráficos de evolução**: Tendências dos últimos meses
- **Alertas**: Ações que precisam de atenção
- **Ações rápidas**: Links para funcionalidades principais

### 3. Navegação

- **Sidebar esquerda**: Menu principal com todos os módulos
- **Cabeçalho**: Perfil do usuário e configurações
- **Breadcrumbs**: Localização atual no sistema

## 🔑 Módulo de Reclamações (Reclame)

### Visão Geral

O módulo de reclamações centraliza toda a gestão de queixas e problemas reportados pelos pacientes.

### Portal Público de Reclamações

#### Como Configurar

1. **Acesse**: Menu → Reclamações → Configurações
2. **Configure**:
   - Texto de boas-vindas
   - Campos obrigatórios
   - Tipos de reclamação
   - SLA por categoria

#### Link Público

- **URL**: `https://juridico.escorcio.com.br/public/complaints/{sua-clinica}`
- **QR Code**: Disponível para impressão
- **Incorporação**: Widget para site da clínica

### Gerenciando Reclamações

#### Painel Kanban

1. **Acesse**: Menu → Reclamações → Painel
2. **Colunas disponíveis**:
   - **Nova**: Reclamações recém-chegadas
   - **Em Análise**: Sendo investigadas
   - **Em Resolução**: Ações em andamento
   - **Aguardando Paciente**: Esperando retorno
   - **Resolvida**: Finalizadas com sucesso
   - **Cancelada**: Canceladas ou improcedentes

#### Detalhes da Reclamação

**Informações Principais**:
- Protocolo único
- Dados do paciente
- Descrição da reclamação
- Categoria e prioridade
- Status e SLA

**Timeline de Eventos**:
- Histórico completo de ações
- Comentários internos
- Mudanças de status
- Anexos adicionados

**Ações Disponíveis**:
- Adicionar comentário
- Mudar status
- Atribuir responsável
- Anexar arquivos
- Agendar follow-up

#### Criando Ações

1. **Clique** em "Nova Ação" na reclamação
2. **Preencha**:
   - Tipo de ação (Contato, Análise, Resolução)
   - Descrição detalhada
   - Prazo para conclusão
   - Responsável
3. **Salve** e acompanhe o progresso

#### Sistema de SLA

**Configuração de Prazos**:
- Por categoria de reclamação
- Por gravidade (Baixa, Média, Alta, Crítica)
- Alertas automáticos

**Alertas de Vencimento**:
- 🟡 **Atenção**: 80% do prazo
- 🟠 **Urgente**: 90% do prazo
- 🔴 **Vencido**: Prazo ultrapassado

### Exportação de Dossiê

#### Gerando PDF Completo

1. **Acesse** a reclamação desejada
2. **Clique** em "Exportar Dossiê"
3. **Escolha** as seções a incluir:
   - Dados da reclamação
   - Timeline completa
   - Anexos
   - Comunicações
4. **Gere** o PDF com hash SHA-256

#### Validade Jurídica

- Hash SHA-256 para integridade
- Carimbo de tempo oficial
- Assinatura digital da clínica
- Numeração sequencial

### Classificação por IA

#### Como Funciona

- **Análise automática** da descrição
- **Categorização** por tipo
- **Priorização** por gravidade
- **Sugestões** de ações

#### Categorias Padrão

- **Tratamento**: Problemas durante procedimentos
- **Atendimento**: Questões de relacionamento
- **Cobrança**: Disputas financeiras
- **Estrutura**: Problemas de infraestrutura
- **Outros**: Demais questões

### Notificações Automáticas

#### Configuração de Templates

1. **Acesse**: Menu → Reclamações → Templates
2. **Escolha** o evento:
   - Nova reclamação
   - Mudança de status
   - Ação adicionada
   - Resolução
3. **Personalize** o conteúdo
4. **Teste** antes de ativar

#### Canais de Notificação

- **Email**: Paciente e equipe
- **SMS**: Alertas importantes
- **WhatsApp**: Atualizações em tempo real
- **Sistema**: Notificações internas

## 📄 Módulo de Documentos (Docs)

### Visão Geral

Crie, gerencie e automatize documentos jurídicos essenciais para sua clínica.

### Biblioteca de Templates

#### Templates Disponíveis

- **Termo de Consentimento**: Procedimentos específicos
- **Contrato de Prestação de Serviços**: Tratamentos
- **Declaração de Responsabilidade**: Pacientes menores
- **Termo de Recebimento**: Documentos e exames
- **Aviso de Privacidade**: LGPD compliance

#### Adicionando Novos Templates

1. **Acesse**: Menu → Documentos → Templates
2. **Clique** em "Novo Template"
3. **Configure**:
   - Nome do documento
   - Categoria
   - Arquivo PDF base
   - Campos variáveis
4. **Mapeie** os campos do formulário
5. **Teste** o preenchimento

#### Campos Variáveis

**Tipos Suportados**:
- Texto simples
- Texto longo
- Data
- Número
- Lista de opções
- Checkbox
- Assinatura digital

**Configuração**:
- Nome do campo
- Tipo de dados
- Obrigatório/Opcional
- Valor padrão
- Validação

### Geração de Links

#### Criando Link de Preenchimento

1. **Escolha** o template desejado
2. **Clique** em "Gerar Link"
3. **Configure**:
   - Nome do paciente (opcional)
   - Email (para envio automático)
   - Data de expiração
   - Notificações
4. **Gere** e compartilhe o link

#### Configurações do Link

- **Expiração**: 24h a 30 dias
- **Usos**: Único ou múltiplos
- **Notificações**: Email automático
- **Customização**: Logo e cores da clínica

### Formulário Público

#### Experiência do Paciente

1. **Acessa** o link recebido
2. **Preenche** o formulário online
3. **Visualiza** o documento gerado
4. **Confirma** e assina digitalmente
5. **Recebe** cópia por email

#### Validações

- Campos obrigatórios
- Formato de dados
- CPF/CNPJ válidos
- Email válido
- Telefone brasileiro

### Assinatura Digital

#### Integração DocuSign

**Configuração**:
1. **Acesse**: Menu → Configurações → Integrações
2. **Configure** credenciais DocuSign
3. **Teste** a conexão
4. **Ative** a integração

**Fluxo de Assinatura**:
1. Documento é enviado para DocuSign
2. Paciente recebe email para assinar
3. Após assinatura, documento retorna
4. Arquivo final é armazenado
5. Clínica e paciente recebem cópias

#### Certificado Digital

- **Validade jurídica**: ICP-Brasil
- **Timestamp**: Carimbo de tempo
- **Hash**: Integridade garantida
- **Trilha de auditoria**: Completa

### Download e Armazenamento

#### Política de Privacidade

- **Não armazenamos** documentos finais
- **Download imediato** após geração
- **Exclusão automática** em 7 dias
- **Logs de acesso** para auditoria

#### Como Baixar

1. **Link no email** de confirmação
2. **Painel da clínica** → Documentos → Gerados
3. **Portal do paciente** (se habilitado)

## 📊 Módulo NPS (Pesquisas de Satisfação)

### Visão Geral

Monitore a satisfação dos seus pacientes e identifique oportunidades de melhoria.

### Criando Pesquisas

#### Nova Pesquisa NPS

1. **Acesse**: Menu → NPS → Pesquisas
2. **Clique** em "Nova Pesquisa"
3. **Configure**:
   - Nome da pesquisa
   - Pergunta principal
   - Perguntas adicionais
   - Design personalizado
4. **Gere** os links de acesso

#### Configurações Avançadas

- **Periodicidade**: Manual ou automática
- **Segmentação**: Por tipo de tratamento
- **Lembrete**: Email de follow-up
- **Anonimato**: Opcional

### Enviando Pesquisas

#### Via Email

1. **Selecione** os pacientes
2. **Escolha** o template de email
3. **Personalize** a mensagem
4. **Agende** ou envie imediatamente

#### Via QR Code

- **Imprima** QR codes para a recepção
- **Posicione** em locais estratégicos
- **Colete** feedback em tempo real

#### Via Link Direto

- **Compartilhe** em redes sociais
- **Inclua** no site da clínica
- **Envie** via WhatsApp

### Formulário de Resposta

#### Experiência do Paciente

1. **Acessa** o link da pesquisa
2. **Responde** a pergunta principal (0-10)
3. **Adiciona** comentários (opcional)
4. **Responde** perguntas adicionais
5. **Envia** e recebe agradecimento

#### Validações

- Uma resposta por link/email
- Campos obrigatórios
- Tempo mínimo entre cliques

### Dashboard de Resultados

#### Métricas Principais

- **Score NPS**: Cálculo automático
- **Distribuição**:
  - 🟢 Promotores (9-10): Recomendam
  - 🟡 Neutros (7-8): Indiferentes
  - 🔴 Detratores (0-6): Insatisfeitos

#### Gráficos Evolutivos

- **Timeline**: Evolução mensal
- **Comparativo**: Por período
- **Segmentação**: Por tratamento/dentista
- **Benchmarking**: Média do setor

#### Lista de Respostas

- **Filtros**: Por score, data, tratamento
- **Exportação**: CSV, PDF
- **Comentários**: Análise qualitativa
- **Ações**: Contato direto

### Alertas para Detratores

#### Configuração

1. **Acesse**: Menu → NPS → Configurações
2. **Defina** critérios de alerta:
   - Score abaixo de 6
   - Palavras-chave negativas
   - Repetição de problemas
3. **Configure** ações automáticas

#### Ações Automáticas

- **Email** para gerência
- **Criação** de reclamação
- **Agendamento** de ligação
- **Escalação** para supervisor

## 🎓 Módulo Educacional (Educa)

### Visão Geral

Capacite sua equipe com treinamentos jurídicos específicos para odontologia.

### Catálogo de Cursos

#### Cursos Disponíveis

- **Fundamentos Jurídicos**: Básico para toda equipe
- **LGPD na Odontologia**: Proteção de dados
- **Responsabilidade Civil**: Prevenção de processos
- **Documentação Clínica**: Melhores práticas
- **Atendimento Preventivo**: Relacionamento com pacientes

#### Filtros e Busca

- **Por categoria**: Jurídico, LGPD, Atendimento
- **Por nível**: Básico, Intermediário, Avançado
- **Por duração**: 15min, 30min, 1h+
- **Por instrutor**: Especialistas Escórcio

### Progresso Individual

#### Acompanhamento

- **Cursos iniciados**: Em andamento
- **Cursos concluídos**: Com certificado
- **Tempo total**: Horas de treinamento
- **Certificações**: Válidas e expiradas

#### Níveis de Certificação

- **Bronze**: 10 horas de treinamento
- **Prata**: 25 horas + 1 curso avançado
- **Ouro**: 50 horas + 3 cursos avançados
- **Especialista**: 100 horas + todos os cursos

### Player de Vídeo

#### Funcionalidades

- **Controles customizados**: Play, pause, velocidade
- **Marcação de progresso**: Onde parou
- **Notas pessoais**: Durante o vídeo
- **Recursos extras**: PDFs, links
- **Modo offline**: Download para acesso

#### Navegação

- **Capítulos**: Divisão por temas
- **Bookmark**: Marcar pontos importantes
- **Transcrição**: Texto completo
- **Legendas**: Disponíveis

### Sistema de Quiz

#### Durante o Curso

- **Perguntas intercaladas**: A cada 10 minutos
- **Feedback imediato**: Resposta correta/incorreta
- **Explicações**: Detalhadas para cada questão
- **Progresso**: Barra visual

#### Quiz Final

- **20 questões**: Seleção aleatória
- **80% aprovação**: Mínimo para certificado
- **3 tentativas**: Máximo permitido
- **Timer**: 30 minutos
- **Resultado imediato**: Aprovado/Reprovado

### Certificados

#### Geração Automática

1. **Conclusão** do curso (100% assistido)
2. **Aprovação** no quiz final (≥80%)
3. **Geração** automática do PDF
4. **Envio** por email
5. **Disponibilização** no perfil

#### Características

- **Design profissional**: Logo Escórcio + Clínica
- **QR Code**: Verificação de autenticidade
- **Hash único**: Integridade garantida
- **Validade**: 2 anos (renovação disponível)
- **Assinatura digital**: Escórcio Advogados

### Selos e Gamificação

#### Sistema de Selos

- **Primeiro Curso**: Iniciante
- **Maratonista**: 5 cursos em um mês
- **Especialista LGPD**: Todos os cursos LGPD
- **Mentor**: Indicou 5 pessoas
- **Veterano**: 1 ano de uso

#### Ranking da Equipe

- **Por horas**: Maior tempo de estudo
- **Por certificados**: Quantidade obtida
- **Por pontualidade**: Cursos no prazo
- **Mensal**: Reset todo mês

## ⚙️ Módulo de Administração

### Visão Geral

Controle total sobre sua clínica e equipe no sistema.

### Gestão de Usuários

#### Adicionando Usuários

1. **Acesse**: Menu → Administração → Usuários
2. **Clique** em "Novo Usuário"
3. **Preencha**:
   - Nome completo
   - Email profissional
   - Função na clínica
   - Permissões
4. **Envie** convite por email

#### Roles e Permissões

**Admin da Clínica**:
- Controle total do sistema
- Gestão de usuários
- Configurações avançadas
- Relatórios completos

**Equipe**:
- Acesso a reclamações
- Criação de documentos
- Visualização de NPS
- Cursos obrigatórios

#### Gerenciamento

- **Status**: Ativo, Inativo, Suspenso
- **Último acesso**: Monitoramento
- **Redefinir senha**: Envio de link
- **Histórico**: Log de ações

### Planos e Limites

#### Planos Disponíveis

**Básico** (R$ 297/mês):
- 5 usuários
- 100 reclamações/mês
- 20 documentos/mês
- 10 pesquisas NPS/mês
- 512MB armazenamento

**Standard** (R$ 497/mês):
- 15 usuários
- 500 reclamações/mês
- 100 documentos/mês
- 50 pesquisas NPS/mês
- 2GB armazenamento

**Premium** (R$ 897/mês):
- 50 usuários
- 2.000 reclamações/mês
- 500 documentos/mês
- 200 pesquisas NPS/mês
- 10GB armazenamento

**Enterprise** (Personalizado):
- Usuários ilimitados
- Sem limite de transações
- Armazenamento estendido
- Suporte prioritário

#### Monitoramento de Uso

- **Dashboard de limites**: Visual em tempo real
- **Alertas de cota**: 80%, 90%, 95%
- **Histórico mensal**: Uso por período
- **Projeções**: Baseadas no uso atual

#### Upgrade/Downgrade

1. **Acesse**: Menu → Administração → Plano
2. **Compare** planos disponíveis
3. **Selecione** novo plano
4. **Confirme** alteração
5. **Efetive** no próximo ciclo

### Configurações da Clínica

#### Dados Básicos

- **Nome fantasia**: Para documentos
- **Razão social**: Dados oficiais
- **CNPJ**: Validação automática
- **Endereço**: Completo
- **Telefones**: Principal e alternativo
- **Email**: Contato oficial

#### Personalização Visual

- **Logo**: Upload de imagem
- **Cores**: Paleta personalizada
- **Slogan**: Frase institucional
- **Footer**: Texto personalizado

#### Configurações Jurídicas

- **Responsável técnico**: Dentista responsável
- **CRO**: Número do conselho
- **Advogado responsável**: Dados do profissional
- **Assinatura digital**: Certificado A1/A3

### Relatórios e Analytics

#### Relatórios Disponíveis

**Reclamações**:
- Por período, categoria, status
- Tempo médio de resolução
- SLA compliance
- Recorrência por paciente

**Documentos**:
- Mais utilizados
- Taxa de preenchimento
- Tempo de conclusão
- Downloads por período

**NPS**:
- Evolução do score
- Segmentação por tratamento
- Análise de comentários
- Benchmark setorial

**Educacional**:
- Progresso da equipe
- Certificações obtidas
- Cursos mais populares
- Tempo de treinamento

#### Exportação

- **Formatos**: PDF, Excel, CSV
- **Agendamento**: Automático mensal
- **Email**: Envio para gestores
- **Histórico**: Últimos 12 meses

### Logs de Auditoria

#### Eventos Monitorados

- **Login/Logout**: Usuários
- **Criação**: Reclamações, documentos
- **Modificação**: Status, dados
- **Exclusão**: Registros importantes
- **Acesso**: Documentos sensíveis
- **Configuração**: Mudanças no sistema

#### Consulta de Logs

- **Filtros**: Por usuário, ação, período
- **Busca**: Texto livre
- **Exportação**: Para auditoria
- **Retenção**: 2 anos

## 🔧 Configurações do Sistema

### Perfil do Usuário

#### Dados Pessoais

1. **Acesse**: Ícone do perfil → Minha Conta
2. **Edite**:
   - Nome de exibição
   - Email de contato
   - Telefone
   - Foto do perfil

#### Segurança

- **Alterar senha**: Validação da atual
- **Autenticação 2FA**: Google Authenticator
- **Sessões ativas**: Visualizar e encerrar
- **Histórico de acessos**: Últimos 30 dias

#### Preferências

- **Idioma**: Português (Brasil)
- **Fuso horário**: América/São_Paulo
- **Notificações**: Email, SMS, Push
- **Dashboard**: Cards personalizados

### Notificações

#### Configuração por Módulo

**Reclamações**:
- Nova reclamação
- SLA próximo do vencimento
- Status alterado
- Comentário adicionado

**Documentos**:
- Documento preenchido
- Assinatura concluída
- Link expirado
- Erro na geração

**NPS**:
- Nova resposta
- Detrator identificado
- Meta atingida
- Pesquisa finalizada

#### Canais de Notificação

- **Email**: Imediato ou digest diário
- **SMS**: Apenas urgentes
- **WhatsApp**: Configurável
- **Sistema**: Dentro da plataforma

### Integrações

#### APIs Externas

**Email (SendGrid)**:
- Configuração de chaves
- Templates personalizados
- Monitoramento de entregas
- Bounce handling

**SMS (Twilio)**:
- Credenciais da conta
- Número de origem
- Templates de mensagem
- Log de envios

**WhatsApp Business**:
- API oficial do Meta
- Número verificado
- Templates aprovados
- Webhook de status

**Assinatura Digital**:
- DocuSign ou ClickSign
- Certificados válidos
- Fluxos personalizados
- Callback URLs

#### Webhooks

- **URL de destino**: Seu sistema
- **Eventos**: Selecionáveis
- **Autenticação**: HMAC SHA256
- **Retry**: Tentativas automáticas
- **Logs**: Histórico completo

## 📞 Suporte e Ajuda

### Central de Ajuda

#### Acesso Rápido

- **Ícone "?"**: Ajuda contextual
- **Chat online**: Segunda a sexta, 8h-18h
- **Email**: suporte@escorcio.com.br
- **Telefone**: (11) 3090-0909

#### Base de Conhecimento

- **Artigos**: Por categoria
- **Vídeos**: Tutoriais passo a passo
- **FAQ**: Perguntas frequentes
- **Webinars**: Treinamentos mensais

### Onboarding

#### Checklist de Configuração

1. ✅ **Completar perfil** da clínica
2. ✅ **Adicionar usuários** da equipe
3. ✅ **Configurar reclamações** (portal público)
4. ✅ **Testar documentos** (criar primeiro template)
5. ✅ **Enviar primeira pesquisa** NPS
6. ✅ **Iniciar treinamentos** da equipe

#### Suporte Especializado

- **Consultor dedicado**: Primeiros 30 dias
- **Configuração inicial**: Gratuita
- **Migração de dados**: Disponível
- **Treinamento da equipe**: Online ou presencial

### Atualizações do Sistema

#### Changelog

- **Novas funcionalidades**: Mensalmente
- **Melhorias**: Quinzenalmente
- **Correções**: Semanalmente
- **Segurança**: Imediatas

#### Comunicação

- **Email**: Principais atualizações
- **Sistema**: Notificação in-app
- **Blog**: Artigos detalhados
- **Newsletter**: Mensal

---

## 📚 Recursos Adicionais

### Links Úteis

- **Portal**: https://juridico.escorcio.com.br
- **Suporte**: https://suporte.escorcio.com.br
- **Blog**: https://blog.escorcio.com.br/juridico
- **YouTube**: https://youtube.com/escorcioadvogados

### Documentos Legais

- **Termos de Uso**: Condições de utilização
- **Política de Privacidade**: Tratamento de dados
- **SLA**: Níveis de serviço garantidos
- **LGPD**: Conformidade e direitos

### Contatos

- **Comercial**: comercial@escorcio.com.br
- **Suporte**: suporte@escorcio.com.br
- **Jurídico**: juridico@escorcio.com.br
- **Emergência**: +55 11 99999-9999

---

Este manual é atualizado constantemente. Última versão: Janeiro 2024.