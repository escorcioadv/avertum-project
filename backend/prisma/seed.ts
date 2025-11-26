import { hash } from 'node:crypto'
import { PrismaClient } from '../src/generated/prisma'

const prisma = new PrismaClient()

async function hashPassword(password: string): Promise<string> {
  // Simulação de hash - em produção usar bcrypt
  return hash('sha256', 'utf8').update(password).digest('hex')
}

async function main() {
  console.log('🌱 Iniciando seeds...')

  // Limpar dados existentes
  await prisma.badge.deleteMany()
  await prisma.certificate.deleteMany()
  await prisma.quizResult.deleteMany()
  await prisma.quizQuestion.deleteMany()
  await prisma.enrollment.deleteMany()
  await prisma.lesson.deleteMany()
  await prisma.course.deleteMany()
  await prisma.npsResponse.deleteMany()
  await prisma.npsSurvey.deleteMany()
  await prisma.document.deleteMany()
  await prisma.documentSubmission.deleteMany()
  await prisma.documentLink.deleteMany()
  await prisma.documentTemplate.deleteMany()
  await prisma.complaintNotification.deleteMany()
  await prisma.complaintAction.deleteMany()
  await prisma.complaint.deleteMany()
  await prisma.user.deleteMany()
  await prisma.tenant.deleteMany()
  await prisma.plan.deleteMany()

  // =====================================
  // PLANS - Planos de Assinatura
  // =====================================
  console.log('📦 Criando planos...')

  // Plano FREE - TASK 4.2: Para testes e novos usuários
  const freePlan = await prisma.plan.create({
    data: {
      name: 'free',
      displayName: 'Gratuito',
      description: 'Experimente gratuitamente todas as funcionalidades básicas',
      monthlyPrice: 0,
      quarterlyPrice: 0,
      semiannualPrice: 0,
      yearlyPrice: 0,
      currency: 'BRL',
      maxUsers: 2,
      maxComplaints: 20,
      maxDocuments: 10,
      maxNpsSurveys: 5,
      maxStorageGB: 1,
      maxWhatsappSends: 50,
      maxActiveCourses: 1,
      features: [
        'Até 2 usuários',
        'Até 20 reclamações',
        '10 documentos',
        'Suporte por email',
        '1GB de armazenamento',
        '5 pesquisas NPS',
        '1 curso ativo'
      ],
      trialDays: 30,
      popular: false,
      enterprise: false,
      active: true
    }
  })

  const basicPlan = await prisma.plan.create({
    data: {
      name: 'basico',
      displayName: 'Básico',
      description: 'Ideal para consultórios pequenos e individuais',
      monthlyPrice: 97,
      yearlyPrice: 970,
      currency: 'BRL',
      maxUsers: 3,
      maxComplaints: 50,
      maxDocuments: 100,
      maxNpsSurveys: 20,
      maxStorageGB: 5,
      maxWhatsappSends: 100,
      maxActiveCourses: 2,
      features: [
        'Até 3 usuários',
        'Reclamações ilimitadas',
        'Documentos básicos',
        'Suporte por email',
        '5GB de armazenamento'
      ],
      trialDays: 14,
      popular: false,
      enterprise: false,
      active: true
    }
  })

  const proPlan = await prisma.plan.create({
    data: {
      name: 'profissional',
      displayName: 'Profissional',
      description: 'Perfeito para clínicas em crescimento',
      monthlyPrice: 197,
      yearlyPrice: 1970,
      currency: 'BRL',
      maxUsers: 10,
      maxComplaints: 200,
      maxDocuments: 500,
      maxNpsSurveys: 100,
      maxStorageGB: 50,
      maxWhatsappSends: 500,
      maxActiveCourses: 10,
      features: [
        'Até 10 usuários',
        'Reclamações ilimitadas',
        'Todos os documentos',
        'NPS e relatórios avançados',
        'Suporte prioritário',
        '50GB de armazenamento',
        'Integrações avançadas'
      ],
      trialDays: 14,
      popular: true,
      enterprise: false,
      active: true
    }
  })

  const enterprisePlan = await prisma.plan.create({
    data: {
      name: 'empresarial',
      displayName: 'Empresarial',
      description: 'Para redes de clínicas e grandes grupos',
      monthlyPrice: 397,
      yearlyPrice: 3970,
      currency: 'BRL',
      maxUsers: 50,
      maxComplaints: 1000,
      maxDocuments: 2000,
      maxNpsSurveys: 500,
      maxStorageGB: 200,
      maxWhatsappSends: 2000,
      maxActiveCourses: 50,
      features: [
        'Até 50 usuários',
        'Reclamações ilimitadas',
        'Todos os recursos premium',
        'API e webhooks',
        'Suporte dedicado',
        '200GB de armazenamento',
        'Customizações',
        'Treinamento incluído'
      ],
      trialDays: 30,
      popular: false,
      enterprise: true,
      active: true
    }
  })

  // Criar um plano inativo para demonstração
  await prisma.plan.create({
    data: {
      name: 'basic',
      displayName: 'Basic (Descontinuado)',
      description: 'Plano descontinuado - não disponível para novos clientes',
      monthlyPrice: 49,
      yearlyPrice: 490,
      currency: 'BRL',
      maxUsers: 1,
      maxComplaints: 20,
      maxDocuments: 50,
      maxNpsSurveys: 10,
      maxStorageGB: 2,
      maxWhatsappSends: 50,
      maxActiveCourses: 1,
      features: [
        'Apenas 1 usuário',
        'Recursos básicos limitados',
        'Suporte limitado'
      ],
      trialDays: 7,
      popular: false,
      enterprise: false,
      active: false
    }
  })

  console.log('✅ Planos criados!')

  // =====================================
  // TENANTS - Clínicas
  // =====================================
  const clinica1 = await prisma.tenant.create({
    data: {
      name: 'Clínica Odontológica SorriBem',
      cnpj: '12.345.678/0001-90',
      email: 'contato@sorribem.com.br',
      phone: '(11) 98765-4321',
      address: 'Av. Paulista, 1234 - São Paulo, SP',
      status: 'ACTIVE',
      plan: 'premium',
      planLimits: {
        users: 10,
        complaints: 100,
        documents: 50,
        npsResponses: 1000,
      },
    },
  })

  const clinica2 = await prisma.tenant.create({
    data: {
      name: 'Centro Odontológico Dente Feliz',
      cnpj: '98.765.432/0001-10',
      email: 'admin@dentefeliz.com.br',
      phone: '(21) 91234-5678',
      address: 'Rua das Flores, 567 - Rio de Janeiro, RJ',
      status: 'ACTIVE',
      plan: 'basic',
      planLimits: {
        users: 5,
        complaints: 50,
        documents: 25,
        npsResponses: 500,
      },
    },
  })

  // =====================================
  // USERS - Usuários das clínicas
  // =====================================
  const admin1 = await prisma.user.create({
    data: {
      tenantId: clinica1.id,
      email: 'admin@sorribem.com.br',
      password: await hashPassword('admin123'),
      name: 'Dr. João Silva',
      role: 'ADMIN',
      phone: '(11) 98765-4321',
    },
  })

  const equipe1 = await prisma.user.create({
    data: {
      tenantId: clinica1.id,
      email: 'maria@sorribem.com.br',
      password: await hashPassword('equipe123'),
      name: 'Maria Santos (Recepcionista)',
      role: 'EQUIPE',
      phone: '(11) 98765-4322',
    },
  })

  const _admin2 = await prisma.user.create({
    data: {
      tenantId: clinica2.id,
      email: 'admin@dentefeliz.com.br',
      password: await hashPassword('admin123'),
      name: 'Dra. Ana Costa',
      role: 'ADMIN',
      phone: '(21) 91234-5678',
    },
  })

  // Usuário PACIENTE para testes do portal
  const paciente1 = await prisma.user.create({
    data: {
      tenantId: clinica1.id,
      email: 'paciente@teste.com',
      password: await hashPassword('paciente123'),
      name: 'Carlos Silva (Paciente)',
      role: 'PACIENTE',
      phone: '(11) 99888-7766',
      status: 'ACTIVE',
    },
  })

  // =====================================
  // COMPLAINTS - Reclamações
  // =====================================
  const reclamacao1 = await prisma.complaint.create({
    data: {
      tenantId: clinica1.id,
      protocol: 'R-2025-000001',
      patientName: 'Carlos Mendes',
      patientEmail: 'carlos.mendes@email.com',
      patientPhone: '(11) 99999-1111',
      type: 'ATENDIMENTO',
      title: 'Demora excessiva no atendimento',
      description: 'Aguardei mais de 2 horas para ser atendido, mesmo tendo horário marcado.',
      priority: 'ALTA',
      status: 'ABERTA',
      slaDeadline: new Date(Date.now() + 48 * 60 * 60 * 1000), // 48h
      assigneeId: admin1.id,
    },
  })

  const reclamacao2 = await prisma.complaint.create({
    data: {
      tenantId: clinica1.id,
      protocol: 'R-2025-000002',
      patientName: 'Fernanda Lima',
      patientEmail: 'fernanda.lima@email.com',
      type: 'FINANCEIRO',
      description: 'Cobrança indevida no cartão de crédito.',
      priority: 'MEDIA',
      status: 'EM_ANALISE',
      slaDeadline: new Date(Date.now() + 72 * 60 * 60 * 1000), // 72h
      assigneeId: equipe1.id,
    },
  })

  // Ações das reclamações
  await prisma.complaintAction.create({
    data: {
      tenantId: clinica1.id,
      complaintId: reclamacao1.id,
      userId: admin1.id,
      type: 'STATUS_CHANGE',
      message: 'Reclamação recebida e análise iniciada.',
      details: { oldStatus: null, newStatus: 'ABERTA' },
    },
  })

  await prisma.complaintAction.create({
    data: {
      tenantId: clinica1.id,
      complaintId: reclamacao2.id,
      userId: equipe1.id,
      type: 'COMMENT',
      message: 'Entrei em contato com o setor financeiro para verificar a cobrança.',
    },
  })

  // =====================================
  // DOCUMENT TEMPLATES - Templates de documentos
  // =====================================
  const _template1 = await prisma.documentTemplate.create({
    data: {
      tenantId: clinica1.id,
      name: 'Contrato de Tratamento Ortodôntico',
      description: 'Contrato padrão para tratamentos ortodônticos',
      category: 'Contrato',
      version: '1.0',
      fields: {
        paciente_nome: { type: 'text', label: 'Nome completo' },
        paciente_cpf: { type: 'text', label: 'CPF' },
        tratamento: { type: 'text', label: 'Tipo de tratamento' },
        valor_total: { type: 'currency', label: 'Valor total' },
        parcelas: { type: 'number', label: 'Número de parcelas' },
      },
      pdfUrl: '/templates/contrato-ortodontico.pdf',
    },
  })

  const _template2 = await prisma.documentTemplate.create({
    data: {
      tenantId: clinica1.id,
      name: 'Termo de Consentimento - Extração',
      description: 'Termo de consentimento para procedimentos de extração',
      category: 'Termo',
      version: '1.1',
      fields: {
        paciente_nome: { type: 'text', label: 'Nome completo' },
        dente_numero: { type: 'text', label: 'Número do dente' },
        riscos_aceitos: { type: 'checkbox', label: 'Declaro estar ciente dos riscos' },
      },
      pdfUrl: '/templates/termo-extracao.pdf',
    },
  })

  // =====================================
  // NPS SURVEYS - Pesquisas de satisfação
  // =====================================
  const npsSurvey1 = await prisma.npsSurvey.create({
    data: {
      tenantId: clinica1.id,
      name: 'Pesquisa de Satisfação - Janeiro 2025',
      linkToken: 'nps_clinica1_jan2025_xyz123',
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 dias
      channel: 'email',
    },
  })

  // Respostas NPS
  await prisma.npsResponse.create({
    data: {
      tenantId: clinica1.id,
      surveyId: npsSurvey1.id,
      patientName: 'Pedro Oliveira',
      patientEmail: 'pedro.oliveira@email.com',
      score: 9,
      comment: 'Excelente atendimento, muito satisfeito!',
      category: 'PROMOTOR',
    },
  })

  await prisma.npsResponse.create({
    data: {
      tenantId: clinica1.id,
      surveyId: npsSurvey1.id,
      patientName: 'Lucia Santos',
      patientEmail: 'lucia.santos@email.com',
      score: 5,
      comment: 'Atendimento ok, mas pode melhorar o tempo de espera.',
      category: 'DETRATOR',
    },
  })

  // =====================================
  // COURSES - Cursos educacionais
  // =====================================
  const curso1 = await prisma.course.create({
    data: {
      tenantId: null, // Curso global
      name: 'Prontuário Seguro - Nível Básico',
      description:
        'Aprenda as melhores práticas para manter prontuários seguros e em conformidade.',
      duration: 15, // 15 minutos
      type: 'MICROLEARNING',
      isActive: true,
      isPublished: true,
      passingScore: 80,
    },
  })

  const _curso2 = await prisma.course.create({
    data: {
      tenantId: null, // Curso global
      name: 'LGPD na Odontologia',
      description: 'Entenda como aplicar a LGPD no dia a dia da clínica odontológica.',
      duration: 8,
      type: 'EDUCATIVO',
      isActive: true,
      isPublished: true,
    },
  })

  // Aulas dos cursos
  await prisma.lesson.create({
    data: {
      courseId: curso1.id,
      title: 'Introdução ao Prontuário Digital',
      description: 'Conceitos básicos sobre prontuários digitais seguros',
      videoUrl: 'https://example.com/video1.mp4',
      duration: 300, // 5 minutos
      order: 1,
    },
  })

  await prisma.lesson.create({
    data: {
      courseId: curso1.id,
      title: 'Preenchimento Correto de Dados',
      description: 'Como preencher corretamente os dados do paciente',
      videoUrl: 'https://example.com/video2.mp4',
      duration: 420, // 7 minutos
      order: 2,
    },
  })

  // Quiz questions
  await prisma.quizQuestion.create({
    data: {
      courseId: curso1.id,
      question: 'Qual a importância de manter o prontuário atualizado?',
      options: [
        'Não é importante',
        'Apenas para organização',
        'Para segurança jurídica e qualidade do atendimento',
        'Só é obrigatório em hospitais',
      ],
      correctAnswer: 'Para segurança jurídica e qualidade do atendimento',
      explanation:
        'O prontuário atualizado garante segurança jurídica e melhora a qualidade do atendimento.',
      order: 1,
    },
  })

  await prisma.quizQuestion.create({
    data: {
      courseId: curso1.id,
      question: 'Como deve ser registrada uma recusa de tratamento?',
      options: [
        'Não precisa registrar',
        'Apenas anotar rapidamente',
        'Registrar detalhadamente no prontuário com data e assinatura',
        'Só comunicar verbalmente',
      ],
      correctAnswer: 'Registrar detalhadamente no prontuário com data e assinatura',
      explanation: 'Toda recusa deve ser documentada adequadamente para proteção legal.',
      order: 2,
    },
  })

  // =====================================
  // ENROLLMENTS - Matrículas
  // =====================================
  const matricula1 = await prisma.enrollment.create({
    data: {
      tenantId: clinica1.id,
      userId: admin1.id,
      courseId: curso1.id,
      status: 'COMPLETED',
      progress: 100,
      quizAttempts: 1,
      lastQuizScore: 90,
      bestQuizScore: 90,
      passed: true,
      startedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 dias atrás
      completedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 dias atrás
    },
  })

  // Certificado
  await prisma.certificate.create({
    data: {
      tenantId: clinica1.id,
      enrollmentId: matricula1.id,
      participantName: admin1.name,
      clinicName: clinica1.name,
      courseName: curso1.name,
      verificationCode: 'CERT-001-2025',
      pdfUrl: '/certificates/cert-001-2025.pdf',
    },
  })

  // Selo de certificação
  await prisma.badge.create({
    data: {
      tenantId: clinica1.id,
      type: 'PRONTUARIO_SEGURO',
      level: 'BASICO',
      name: 'Clínica Certificada - Prontuário Seguro Nível Básico',
      description: 'Certificação obtida após conclusão do curso de Prontuário Seguro',
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 ano
    },
  })

  console.log('✅ Seeds executados com sucesso!')
  console.log(`📊 Dados criados:`)
  console.log(`   • ${4} planos (incluindo 1 GRATUITO)`)
  console.log(`   • ${2} clínicas`)
  console.log(`   • ${4} usuários (incluindo 1 PACIENTE para testes)`)
  console.log(`   • ${2} reclamações`)
  console.log(`   • ${2} templates de documento`)
  console.log(`   • ${1} pesquisa NPS com 2 respostas`)
  console.log(`   • ${2} cursos com aulas e quiz`)
  console.log(`   • ${1} matrícula completa com certificado`)
  console.log(`   • ${1} selo de certificação`)
  console.log(``)
  console.log(`🔑 Credenciais de teste:`)
  console.log(`   📋 Portal do Paciente: paciente@teste.com / paciente123`)
}

main()
  .catch((e) => {
    console.error('❌ Erro ao executar seeds:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
