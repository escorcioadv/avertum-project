import { Fragment } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { XMarkIcon } from '@heroicons/react/24/outline'

interface PrivacyPolicyModalProps {
  isOpen: boolean
  onClose: () => void
}

export function PrivacyPolicyModal({ isOpen, onClose }: PrivacyPolicyModalProps) {
  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" aria-hidden="true" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4 text-center">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className="w-full max-w-4xl transform overflow-hidden rounded-2xl bg-white text-left align-middle shadow-xl transition-all">
                {/* Header */}
                <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-200 bg-white px-6 py-4">
                  <Dialog.Title as="h3" className="text-2xl font-bold text-gray-900">
                    Política de Privacidade
                  </Dialog.Title>
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500"
                    aria-label="Fechar modal"
                  >
                    <XMarkIcon className="h-6 w-6" aria-hidden="true" />
                  </button>
                </div>

                {/* Content - Scrollable */}
                <div className="max-h-[calc(100vh-12rem)] overflow-y-auto px-6 py-6">
                  <div className="space-y-6 text-gray-700">
                    {/* Atualização */}
                    <p className="text-sm text-gray-500">
                      <strong>Última atualização:</strong> Janeiro de 2025
                    </p>

                    {/* Introdução */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">Introdução</h4>
                      <p className="leading-relaxed">
                        A <strong>Avertum</strong> (marca comercial da plataforma Avertum/Jurídico SaaS), operada pela Avertum Tecnologia e Consultoria Jurídica Ltda.,
                        está comprometida com a proteção da privacidade e segurança dos dados pessoais de seus usuários. Esta Política de
                        Privacidade descreve como coletamos, usamos, armazenamos e protegemos suas informações pessoais em conformidade com a
                        Lei Geral de Proteção de Dados (LGPD - Lei nº 13.709/2018) e demais legislações aplicáveis.
                      </p>
                      <p className="leading-relaxed mt-2">
                        Nossa plataforma é um sistema SaaS multi-tenant voltado para a gestão jurídica preventiva de clínicas odontológicas,
                        incluindo gestão de queixas de pacientes, documentos de consentimento informado, avaliações NPS, educação continuada e
                        outros serviços relacionados à prática odontológica.
                      </p>
                    </section>

                    {/* Controlador de Dados */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">1. Controlador de Dados</h4>
                      <p className="text-gray-700 mb-2">
                        <strong>Razão Social:</strong> Avertum Tecnologia e Consultoria Jurídica Ltda.
                      </p>
                      <p className="text-gray-700 mb-2">
                        <strong>Endereço:</strong> Rua Dr. Mário Guimarães, 428 - Sala 702, Centro, Nova Iguaçu - RJ
                      </p>
                      <p className="text-gray-700 mb-2">
                        <strong>E-mail:</strong> <a href="mailto:contato@avertum.com.br" className="text-primary-600 hover:underline">contato@avertum.com.br</a>
                      </p>
                      <p className="text-gray-700">
                        <strong>Telefone:</strong> <a href="tel:+5521986772563" className="text-primary-600 hover:underline">(21) 98677-2563</a>
                      </p>
                    </section>

                    {/* Encarregado (DPO) */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">2. Encarregado de Dados (DPO)</h4>
                      <p className="text-gray-700 mb-2">
                        Conforme o artigo 41 da LGPD, nomeamos um Encarregado de Proteção de Dados (DPO) responsável por:
                      </p>
                      <ul className="list-disc list-inside text-gray-700 mb-4 space-y-1 ml-4">
                        <li>Aceitar reclamações e comunicações dos titulares</li>
                        <li>Prestar esclarecimentos sobre práticas de tratamento de dados</li>
                        <li>Receber comunicações da ANPD e adotar providências</li>
                        <li>Orientar funcionários e contratados sobre boas práticas</li>
                      </ul>
                      <p className="text-gray-700 mb-2">
                        <strong>Contato do DPO:</strong> <a href="mailto:dpo@avertum.com.br" className="text-primary-600 hover:underline">dpo@avertum.com.br</a>
                      </p>
                      <p className="text-gray-700">
                        <strong>Endereço:</strong> Rua Dr. Mário Guimarães, 428 - Sala 702, Centro, Nova Iguaçu - RJ
                      </p>
                    </section>

                    {/* Dados Coletados */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">3. Dados Pessoais Coletados</h4>
                      <p className="leading-relaxed mb-3">
                        Coletamos diferentes tipos de dados pessoais, dependendo do uso da plataforma:
                      </p>

                      <div className="space-y-4 ml-4">
                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">3.1. Dados de Cadastro e Autenticação</h5>
                          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700">
                            <li>Nome completo</li>
                            <li>E-mail</li>
                            <li>Senha (armazenada de forma criptografada com bcrypt)</li>
                            <li>Número de registro profissional (CRO para dentistas)</li>
                            <li>Telefone</li>
                            <li>CPF/CNPJ</li>
                          </ul>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">3.2. Dados de Uso da Plataforma</h5>
                          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700">
                            <li>Logs de acesso (data, hora, endereço IP)</li>
                            <li>Ações realizadas na plataforma (auditoria LGPD)</li>
                            <li>Preferências e configurações</li>
                            <li>Informações de navegação (cookies técnicos)</li>
                          </ul>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">3.3. Dados de Pacientes (sob responsabilidade das clínicas)</h5>
                          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700">
                            <li>Nome do paciente</li>
                            <li>Dados de contato (e-mail, telefone)</li>
                            <li>Informações de saúde odontológica (queixas, tratamentos, documentos)</li>
                            <li>Assinaturas digitais em documentos de consentimento</li>
                            <li>Avaliações NPS e feedback</li>
                          </ul>
                          <p className="text-sm text-gray-600 mt-2 italic">
                            Importante: A clínica odontológica é a controladora dos dados dos pacientes. A Avertum atua como
                            operadora de dados, processando informações conforme instruções da clínica.
                          </p>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">3.4. Dados de Pagamento</h5>
                          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700">
                            <li>Informações de cobrança (endereço, CNPJ/CPF)</li>
                            <li>Histórico de transações</li>
                          </ul>
                          <p className="text-sm text-gray-600 mt-2 italic">
                            Importante: Dados sensíveis de cartão de crédito são processados exclusivamente por nossos parceiros de
                            pagamento certificados (PCI-DSS compliant) e não são armazenados em nossos servidores.
                          </p>
                        </div>
                      </div>
                    </section>

                    {/* Finalidades */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">4. Finalidades do Tratamento de Dados</h4>
                      <p className="leading-relaxed mb-3">
                        Utilizamos seus dados pessoais para as seguintes finalidades, com base legal na LGPD:
                      </p>

                      <div className="space-y-3 ml-4">
                        <div className="border-l-4 border-primary-500 pl-4">
                          <p className="font-semibold text-gray-800">Execução de Contrato (Art. 7º, V da LGPD)</p>
                          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700 mt-1">
                            <li>Fornecimento dos serviços da plataforma</li>
                            <li>Gestão de cadastros e autenticação</li>
                            <li>Processamento de pagamentos</li>
                            <li>Suporte técnico e atendimento</li>
                          </ul>
                        </div>

                        <div className="border-l-4 border-primary-500 pl-4">
                          <p className="font-semibold text-gray-800">Cumprimento de Obrigação Legal (Art. 7º, II da LGPD)</p>
                          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700 mt-1">
                            <li>Emissão de notas fiscais</li>
                            <li>Manutenção de registros contábeis e tributários</li>
                            <li>Atendimento a ordens judiciais e requisições de autoridades</li>
                          </ul>
                        </div>

                        <div className="border-l-4 border-primary-500 pl-4">
                          <p className="font-semibold text-gray-800">Legítimo Interesse (Art. 7º, IX da LGPD)</p>
                          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700 mt-1">
                            <li>Prevenção à fraude e segurança da informação</li>
                            <li>Melhoria contínua da plataforma</li>
                            <li>Análise de uso e otimização de performance</li>
                            <li>Auditoria interna de segurança e qualidade</li>
                          </ul>
                        </div>

                        <div className="border-l-4 border-primary-500 pl-4">
                          <p className="font-semibold text-gray-800">Consentimento (Art. 7º, I da LGPD)</p>
                          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700 mt-1">
                            <li>Envio de comunicações de marketing (newsletters, ofertas)</li>
                            <li>Uso de cookies não essenciais (analytics, marketing)</li>
                          </ul>
                          <p className="text-sm text-gray-600 mt-1 italic">
                            Você pode revogar seu consentimento a qualquer momento através das configurações da plataforma.
                          </p>
                        </div>
                      </div>
                    </section>

                    {/* Compartilhamento */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">5. Compartilhamento de Dados</h4>
                      <p className="leading-relaxed mb-3">
                        Seus dados pessoais podem ser compartilhados nas seguintes situações:
                      </p>

                      <div className="space-y-3 ml-4">
                        <div>
                          <p className="font-semibold text-gray-800">5.1. Com Prestadores de Serviços</p>
                          <p className="text-gray-700 mt-1">
                            Compartilhamos dados com fornecedores de infraestrutura (hospedagem, armazenamento em nuvem), processadores
                            de pagamento, serviços de e-mail e ferramentas de análise. Todos os prestadores assinam acordos de
                            confidencialidade e tratamento de dados.
                          </p>
                        </div>

                        <div>
                          <p className="font-semibold text-gray-800">5.2. Por Obrigação Legal</p>
                          <p className="text-gray-700 mt-1">
                            Podemos divulgar dados pessoais quando exigido por lei, ordem judicial, autoridades competentes ou em
                            processos legais.
                          </p>
                        </div>

                        <div>
                          <p className="font-semibold text-gray-800">5.3. Transferência de Negócios</p>
                          <p className="text-gray-700 mt-1">
                            Em caso de fusão, aquisição ou venda de ativos, seus dados pessoais podem ser transferidos para a nova
                            entidade, mantendo as mesmas garantias de proteção.
                          </p>
                        </div>

                        <div>
                          <p className="font-semibold text-gray-800">5.4. Não Compartilhamos com Terceiros para Marketing</p>
                          <p className="text-gray-700 mt-1">
                            Não vendemos, alugamos ou compartilhamos seus dados pessoais com terceiros para fins de marketing sem
                            seu consentimento explícito.
                          </p>
                        </div>
                      </div>
                    </section>

                    {/* Armazenamento e Retenção */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">6. Armazenamento e Retenção de Dados</h4>
                      <p className="leading-relaxed mb-3">
                        Seus dados pessoais são armazenados em servidores seguros localizados no Brasil, em conformidade com a LGPD.
                      </p>

                      <div className="space-y-3 ml-4">
                        <div>
                          <p className="font-semibold text-gray-800">Período de Retenção:</p>
                          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700 mt-1">
                            <li><strong>Dados de cadastro:</strong> Enquanto a conta estiver ativa ou conforme necessário para fornecer os serviços</li>
                            <li><strong>Dados de uso (logs):</strong> 6 meses para segurança e auditoria</li>
                            <li><strong>Dados fiscais/contábeis:</strong> 5 anos (conforme legislação tributária brasileira)</li>
                            <li><strong>Dados de pacientes:</strong> Conforme determinado pela clínica controladora e regulamentação do CFO (mínimo de 20 anos para prontuários odontológicos)</li>
                          </ul>
                        </div>

                        <div>
                          <p className="font-semibold text-gray-800">Exclusão de Dados:</p>
                          <p className="text-gray-700 mt-1">
                            Após o término do período de retenção ou mediante solicitação do titular (quando não houver obrigação legal de
                            manter), os dados são anonimizados ou excluídos de forma segura e irreversível.
                          </p>
                        </div>
                      </div>
                    </section>

                    {/* Segurança */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">7. Medidas de Segurança</h4>
                      <p className="leading-relaxed mb-3">
                        Implementamos medidas técnicas e organizacionais para proteger seus dados pessoais contra acesso não autorizado,
                        perda, destruição ou alteração:
                      </p>

                      <ul className="list-disc list-inside space-y-2 ml-4 text-gray-700">
                        <li><strong>Criptografia:</strong> Dados em trânsito (TLS 1.3) e em repouso (AES-256)</li>
                        <li><strong>Autenticação:</strong> JWT com refresh tokens, suporte a autenticação multifator (MFA)</li>
                        <li><strong>Controle de Acesso:</strong> Segregação multi-tenant rigorosa, princípio do menor privilégio</li>
                        <li><strong>Monitoramento:</strong> Logs de auditoria, detecção de anomalias, alertas de segurança</li>
                        <li><strong>Backups:</strong> Backups automáticos diários com criptografia</li>
                        <li><strong>Testes:</strong> Auditorias de segurança regulares, testes de penetração</li>
                        <li><strong>Conformidade:</strong> Adesão a frameworks de segurança (OWASP, ISO 27001 em implementação)</li>
                      </ul>

                      <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
                        <p className="text-sm text-amber-900">
                          <strong>Importante:</strong> Apesar de todos os esforços, nenhum sistema é 100% seguro. Em caso de incidente de
                          segurança que afete dados pessoais, notificaremos as autoridades competentes (ANPD) e os titulares afetados conforme
                          exigido pela LGPD.
                        </p>
                      </div>
                    </section>

                    {/* Direitos do Titular */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">8. Seus Direitos (LGPD - Art. 18)</h4>
                      <p className="leading-relaxed mb-3">
                        Como titular de dados pessoais, você tem os seguintes direitos garantidos pela LGPD:
                      </p>

                      <div className="space-y-3 ml-4">
                        <div className="flex items-start gap-3">
                          <span className="flex-shrink-0 w-8 h-8 rounded-full bg-primary-100 text-primary-700 font-bold flex items-center justify-center text-sm">I</span>
                          <div>
                            <p className="font-semibold text-gray-800">Confirmação e Acesso</p>
                            <p className="text-gray-700 text-sm">Confirmar se tratamos seus dados e acessar suas informações pessoais</p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <span className="flex-shrink-0 w-8 h-8 rounded-full bg-primary-100 text-primary-700 font-bold flex items-center justify-center text-sm">II</span>
                          <div>
                            <p className="font-semibold text-gray-800">Correção</p>
                            <p className="text-gray-700 text-sm">Solicitar correção de dados incompletos, inexatos ou desatualizados</p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <span className="flex-shrink-0 w-8 h-8 rounded-full bg-primary-100 text-primary-700 font-bold flex items-center justify-center text-sm">III</span>
                          <div>
                            <p className="font-semibold text-gray-800">Anonimização, Bloqueio ou Eliminação</p>
                            <p className="text-gray-700 text-sm">Solicitar anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados em desconformidade</p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <span className="flex-shrink-0 w-8 h-8 rounded-full bg-primary-100 text-primary-700 font-bold flex items-center justify-center text-sm">IV</span>
                          <div>
                            <p className="font-semibold text-gray-800">Portabilidade</p>
                            <p className="text-gray-700 text-sm">Solicitar portabilidade dos dados a outro fornecedor de serviço (formato estruturado e interoperável)</p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <span className="flex-shrink-0 w-8 h-8 rounded-full bg-primary-100 text-primary-700 font-bold flex items-center justify-center text-sm">V</span>
                          <div>
                            <p className="font-semibold text-gray-800">Informação sobre Compartilhamento</p>
                            <p className="text-gray-700 text-sm">Obter informações sobre entidades públicas e privadas com as quais compartilhamos dados</p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <span className="flex-shrink-0 w-8 h-8 rounded-full bg-primary-100 text-primary-700 font-bold flex items-center justify-center text-sm">VI</span>
                          <div>
                            <p className="font-semibold text-gray-800">Informação sobre Não Consentimento</p>
                            <p className="text-gray-700 text-sm">Ser informado sobre a possibilidade de não fornecer consentimento e as consequências da recusa</p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <span className="flex-shrink-0 w-8 h-8 rounded-full bg-primary-100 text-primary-700 font-bold flex items-center justify-center text-sm">VII</span>
                          <div>
                            <p className="font-semibold text-gray-800">Revogação de Consentimento</p>
                            <p className="text-gray-700 text-sm">Revogar consentimento previamente dado (quando aplicável)</p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <span className="flex-shrink-0 w-8 h-8 rounded-full bg-primary-100 text-primary-700 font-bold flex items-center justify-center text-sm">VIII</span>
                          <div>
                            <p className="font-semibold text-gray-800">Oposição e Revisão</p>
                            <p className="text-gray-700 text-sm">Opor-se a tratamento realizado com dispensa de consentimento e solicitar revisão de decisões automatizadas</p>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 p-4 bg-primary-50 border border-primary-200 rounded-lg">
                        <p className="font-semibold text-primary-900 mb-2">Como exercer seus direitos:</p>
                        <p className="text-sm text-primary-800">
                          Entre em contato com nosso DPO através do e-mail{' '}
                          <a href="mailto:dpo@avertum.com.br" className="underline font-semibold">dpo@avertum.com.br</a> ou
                          acesse as configurações da sua conta na plataforma. Responderemos sua solicitação em até 15 dias conforme a LGPD.
                        </p>
                      </div>
                    </section>

                    {/* Cookies */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">9. Cookies e Tecnologias Similares</h4>
                      <p className="leading-relaxed mb-3">
                        Utilizamos cookies e tecnologias similares para melhorar sua experiência na plataforma:
                      </p>

                      <div className="space-y-3 ml-4">
                        <div>
                          <p className="font-semibold text-gray-800">Cookies Essenciais (não requerem consentimento):</p>
                          <p className="text-gray-700 text-sm mt-1">
                            Necessários para funcionamento básico da plataforma (autenticação, sessão, segurança)
                          </p>
                        </div>

                        <div>
                          <p className="font-semibold text-gray-800">Cookies de Desempenho e Análise (requerem consentimento):</p>
                          <p className="text-gray-700 text-sm mt-1">
                            Coletam informações sobre como você usa a plataforma para melhorias (Google Analytics, etc)
                          </p>
                        </div>

                        <div>
                          <p className="font-semibold text-gray-800">Gerenciamento de Cookies:</p>
                          <p className="text-gray-700 text-sm mt-1">
                            Você pode gerenciar preferências de cookies nas configurações do seu navegador ou através da nossa ferramenta
                            de gerenciamento de cookies (banner ao acessar pela primeira vez).
                          </p>
                        </div>
                      </div>
                    </section>

                    {/* Menores de Idade */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">10. Dados de Menores de Idade</h4>
                      <p className="leading-relaxed">
                        Nossa plataforma é destinada exclusivamente a profissionais da odontologia (maiores de 18 anos). Não coletamos
                        intencionalmente dados de menores de idade. Dados de pacientes menores de idade são tratados sob responsabilidade
                        das clínicas (controladoras), com consentimento dos pais ou responsáveis legais conforme exigido pela LGPD e
                        regulamentações do CFO.
                      </p>
                    </section>

                    {/* Transferência Internacional */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">11. Transferência Internacional de Dados</h4>
                      <p className="leading-relaxed">
                        Seus dados são armazenados em servidores localizados no Brasil. Em caso de transferência internacional para
                        prestadores de serviços fora do Brasil, garantimos que tais transferências sejam realizadas com base em:
                      </p>
                      <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700 mt-2">
                        <li>Cláusulas contratuais padrão (Standard Contractual Clauses - SCC)</li>
                        <li>Certificações internacionais de proteção de dados</li>
                        <li>Conformidade com decisões de adequação da ANPD</li>
                      </ul>
                    </section>

                    {/* Alterações */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">12. Alterações nesta Política</h4>
                      <p className="leading-relaxed">
                        Podemos atualizar esta Política de Privacidade periodicamente para refletir mudanças em nossas práticas,
                        legislação aplicável ou novos serviços. Notificaremos você sobre alterações significativas através de:
                      </p>
                      <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700 mt-2">
                        <li>E-mail cadastrado na plataforma</li>
                        <li>Notificação dentro da plataforma (dashboard)</li>
                        <li>Atualização da data de "Última atualização" no topo desta página</li>
                      </ul>
                      <p className="leading-relaxed mt-2">
                        Recomendamos revisar esta política periodicamente para se manter informado sobre como protegemos seus dados.
                      </p>
                    </section>

                    {/* Contato */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">13. Contato</h4>
                      <p className="leading-relaxed mb-3">
                        Para dúvidas, solicitações ou exercício de direitos relacionados à privacidade:
                      </p>

                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                        <p className="text-gray-700 mb-1"><strong>Avertum Tecnologia e Consultoria Jurídica Ltda.</strong></p>
                        <p className="text-gray-700 mb-1">Rua Dr. Mário Guimarães, 428 - Sala 702, Centro, Nova Iguaçu - RJ</p>
                        <p className="text-gray-700 mb-1">
                          <strong>E-mail geral:</strong> <a href="mailto:contato@avertum.com.br" className="text-primary-600 hover:underline">contato@avertum.com.br</a>
                        </p>
                        <p className="text-gray-700 mb-1">
                          <strong>E-mail DPO:</strong> <a href="mailto:dpo@avertum.com.br" className="text-primary-600 hover:underline">dpo@avertum.com.br</a>
                        </p>
                        <p className="text-gray-700">
                          <strong>Telefone:</strong> <a href="tel:+5521986772563" className="text-primary-600 hover:underline">(21) 98677-2563</a>
                        </p>
                      </div>

                      <p className="leading-relaxed mt-4 text-sm text-gray-600">
                        Você também tem o direito de apresentar reclamação à Autoridade Nacional de Proteção de Dados (ANPD) caso
                        considere que seus direitos não foram respeitados.
                      </p>
                    </section>

                    {/* LGPD Reference */}
                    <section className="border-t border-gray-200 pt-6">
                      <p className="text-sm text-gray-600 leading-relaxed">
                        Esta Política de Privacidade está em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018),
                        o Marco Civil da Internet (Lei nº 12.965/2014), o Código de Defesa do Consumidor (Lei nº 8.078/1990) e demais
                        legislações aplicáveis.
                      </p>
                    </section>
                  </div>
                </div>

                {/* Footer */}
                <div className="sticky bottom-0 flex items-center justify-end gap-3 border-t border-gray-200 bg-gray-50 px-6 py-4">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-lg bg-primary-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 transition-colors"
                  >
                    Fechar
                  </button>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}
