import { useState } from 'react'

interface FaqItem {
  question: string
  answer: string
}

interface FaqSectionProps {
  items?: FaqItem[]
}

const DEFAULT_FAQ_ITEMS: FaqItem[] = [
  {
    question: "Como criar e verificar minha conta no OdontoGest Pro?",
    answer: "Criar uma conta no OdontoGest Pro é simples—basta se cadastrar com seu email e uma senha segura. Depois disso, confirme seu endereço de email e você estará pronto para começar a gerenciar sua clínica. Não há formulários longos ou etapas complicadas envolvidas."
  },
  {
    question: "Como o OdontoGest Pro protege os dados dos meus pacientes?",
    answer: "Utilizamos criptografia padrão da indústria, autenticação multifator e auditorias de segurança regulares. Todos os dados dos pacientes são protegidos conforme a LGPD e as normas do CFO, com múltiplas camadas de defesa."
  },
  {
    question: "Quais funcionalidades estão incluídas na plataforma?",
    answer: "A plataforma inclui gestão de queixas dos pacientes, documentos de consentimento informado, relatórios de satisfação, educação continuada, avaliação NPS pós-tratamento, contratos de tratamento e muito mais. Adicionamos novas funcionalidades regularmente baseadas nas necessidades dos dentistas."
  },
  {
    question: "Quais são os custos para minha clínica odontológica?",
    answer: "Oferecemos preços transparentes e escalonados baseados no tamanho da sua clínica. Todos os planos incluem teste gratuito de 14 dias sem necessidade de cartão de crédito, ideal para testar na sua rotina."
  }
]

export const FaqSection: React.FC<FaqSectionProps> = ({ items = DEFAULT_FAQ_ITEMS }) => {
  const [openFaqItems, setOpenFaqItems] = useState<Set<number>>(new Set())

  const toggleFaqItem = (index: number) => {
    setOpenFaqItems(prev => {
      const newSet = new Set(prev)
      if (newSet.has(index)) {
        newSet.delete(index)
      } else {
        newSet.add(index)
      }
      return newSet
    })
  }

  return (
    <div className="max-w-4xl mx-auto py-16 sm:py-20 md:py-24 px-4 sm:px-6 bg-gray-50">
      {/* Heading */}
      <div className="text-center mb-10 sm:mb-12 md:mb-14">
        <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-medium text-gray-600">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4 text-primary-600"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10"></circle>
            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path>
            <path d="M12 17h.01"></path>
          </svg>
          Perguntas frequentes
        </p>
        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-gray-900">
          Suas Perguntas Respondidas
        </h2>
        <p className="mt-4 max-w-2xl mx-auto text-base sm:text-lg text-gray-600 leading-relaxed">
          Obtenha respostas instantâneas para as perguntas mais comuns sobre o OdontoGest Pro.
        </p>
      </div>

      {/* FAQ Accordion */}
      <div className="space-y-5">
        {items.map((item, index) => {
          const isOpen = openFaqItems.has(index)
          return (
            <div
              key={index}
              className={`rounded-3xl border border-gray-200 ring-1 ring-gray-200 overflow-hidden transition-all duration-300 shadow-sm ${
                isOpen
                  ? 'bg-gradient-to-b from-primary-50 via-primary-25 to-white'
                  : 'bg-white hover:bg-gray-50'
              }`}
            >
              <button
                type="button"
                className="w-full text-left px-6 sm:px-8 py-5 sm:py-6 flex items-start justify-between gap-6 hover:bg-gray-50 transition-colors"
                onClick={() => toggleFaqItem(index)}
                aria-expanded={isOpen}
                aria-controls={`faq-answer-${index}`}
                aria-label={`${isOpen ? 'Fechar' : 'Abrir'} pergunta: ${item.question}`}
              >
                <span className="text-lg sm:text-xl font-semibold tracking-tight text-gray-900">
                  {item.question}
                </span>
                <span
                  className="inline-flex items-center justify-center rounded-full bg-gray-100 ring-1 ring-gray-200 text-gray-600 h-8 w-8 shrink-0 transition-transform duration-200"
                  aria-hidden="true"
                >
                  <div className="relative">
                    <div
                      className="absolute inset-0 flex items-center justify-center transition-all duration-300"
                      style={{
                        opacity: isOpen ? 1 : 0,
                        transform: isOpen ? 'rotate(0deg)' : 'rotate(90deg)'
                      }}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                        <path d="M5 12h14"></path>
                      </svg>
                    </div>
                    <div
                      className="flex items-center justify-center transition-all duration-300"
                      style={{
                        opacity: isOpen ? 0 : 1,
                        transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)'
                      }}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                        <path d="M5 12h14"></path>
                        <path d="M12 5v14"></path>
                      </svg>
                    </div>
                  </div>
                </span>
              </button>
              <div
                id={`faq-answer-${index}`}
                className="transition-all duration-300 ease-in-out overflow-hidden"
                style={{
                  maxHeight: isOpen ? '200px' : '0px',
                  opacity: isOpen ? 1 : 0
                }}
                role="region"
                aria-labelledby={`faq-question-${index}`}
              >
                <div className="px-6 sm:px-8 pb-6 sm:pb-8 pt-0">
                  <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
                    {item.answer}
                  </p>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
