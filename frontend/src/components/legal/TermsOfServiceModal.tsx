import { Fragment } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { XMarkIcon } from '@heroicons/react/24/outline'

interface TermsOfServiceModalProps {
  isOpen: boolean
  onClose: () => void
}

export function TermsOfServiceModal({ isOpen, onClose }: TermsOfServiceModalProps) {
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
                    Termos de Uso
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
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">1. Aceitação dos Termos</h4>
                      <p className="leading-relaxed">
                        Bem-vindo à <strong>Avertum</strong> (marca comercial da plataforma Avertum/Jurídico SaaS), operada pela
                        Avertum Tecnologia e Consultoria Jurídica Ltda. ("nós", "nosso" ou "plataforma"). Estes Termos de Uso ("Termos") regem o acesso e uso da
                        plataforma SaaS multi-tenant de gestão jurídica preventiva para clínicas odontológicas.
                      </p>
                      <p className="leading-relaxed mt-2">
                        Ao se cadastrar, acessar ou utilizar a plataforma, você concorda em cumprir integralmente estes Termos. Se você não
                        concorda com algum termo aqui disposto, não utilize a plataforma.
                      </p>
                      <div className="mt-3 p-4 bg-amber-50 border border-amber-200 rounded-lg">
                        <p className="text-sm text-amber-900 font-semibold">
                          ATENÇÃO: Ao clicar em "Aceito" ou utilizar a plataforma, você declara ter lido, compreendido e concordado com
                          estes Termos de Uso e com nossa Política de Privacidade.
                        </p>
                      </div>
                    </section>

                    {/* Definições */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">2. Definições</h4>
                      <div className="space-y-2 ml-4">
                        <p className="leading-relaxed">
                          <strong>Plataforma:</strong> Sistema SaaS Avertum e todos os seus serviços, funcionalidades e conteúdos.
                        </p>
                        <p className="leading-relaxed">
                          <strong>Usuário ou Você:</strong> Pessoa física ou jurídica (clínica odontológica) que se cadastra e utiliza a plataforma.
                        </p>
                        <p className="leading-relaxed">
                          <strong>Tenant:</strong> Instância isolada e exclusiva para cada clínica odontológica dentro da arquitetura multi-tenant.
                        </p>
                        <p className="leading-relaxed">
                          <strong>Paciente:</strong> Pessoa física cujos dados são inseridos e gerenciados pelo Usuário na plataforma.
                        </p>
                        <p className="leading-relaxed">
                          <strong>Conta:</strong> Registro criado pelo Usuário para acessar a plataforma.
                        </p>
                        <p className="leading-relaxed">
                          <strong>Serviços:</strong> Funcionalidades oferecidas pela plataforma, incluindo gestão de queixas, documentos,
                          NPS, educação continuada, entre outros.
                        </p>
                      </div>
                    </section>

                    {/* Serviço Oferecido */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">3. Descrição dos Serviços</h4>
                      <p className="leading-relaxed mb-3">
                        A plataforma Avertum oferece as seguintes funcionalidades para clínicas odontológicas:
                      </p>
                      <ul className="list-disc list-inside space-y-2 ml-4 text-gray-700">
                        <li><strong>Gestão de Queixas de Pacientes:</strong> Registro, acompanhamento e análise de reclamações e feedbacks</li>
                        <li><strong>Documentos de Consentimento Informado:</strong> Criação, personalização e assinatura digital de documentos</li>
                        <li><strong>Avaliação NPS:</strong> Medição de satisfação pós-tratamento e análise de indicadores</li>
                        <li><strong>Educação Continuada:</strong> Acesso a cursos, artigos e conteúdos educacionais para profissionais</li>
                        <li><strong>Contratos de Tratamento:</strong> Gestão de contratos e propostas de tratamento</li>
                        <li><strong>Dashboards e Relatórios:</strong> Visualização de métricas, KPIs e análises de dados</li>
                        <li><strong>Gestão Multi-usuário:</strong> Controle de acesso e permissões por usuário</li>
                        <li><strong>Conformidade LGPD:</strong> Ferramentas para gestão de consentimentos e direitos dos titulares</li>
                      </ul>
                      <div className="mt-3 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                        <p className="text-sm text-blue-900">
                          <strong>Nota:</strong> Reservamo-nos o direito de adicionar, modificar ou descontinuar funcionalidades
                          mediante notificação prévia aos usuários.
                        </p>
                      </div>
                    </section>

                    {/* Cadastro e Conta */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">4. Cadastro e Conta do Usuário</h4>

                      <div className="space-y-4 ml-4">
                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">4.1. Elegibilidade</h5>
                          <p className="text-gray-700 leading-relaxed">
                            A plataforma é destinada exclusivamente a profissionais da odontologia regularmente inscritos no Conselho
                            Federal de Odontologia (CFO) e clínicas odontológicas legalmente constituídas. Ao se cadastrar, você declara:
                          </p>
                          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700 mt-2">
                            <li>Ser maior de 18 anos</li>
                            <li>Ter capacidade legal para contratar</li>
                            <li>Fornecer informações verdadeiras, precisas e atualizadas</li>
                            <li>Ter autorização para representar a clínica (quando aplicável)</li>
                          </ul>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">4.2. Responsabilidade pela Conta</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Você é integralmente responsável por:
                          </p>
                          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700 mt-2">
                            <li>Manter a confidencialidade de suas credenciais (e-mail e senha)</li>
                            <li>Todas as atividades realizadas através de sua conta</li>
                            <li>Notificar imediatamente em caso de uso não autorizado</li>
                            <li>Uso adequado da plataforma por todos os usuários de sua clínica</li>
                          </ul>
                          <p className="text-gray-700 leading-relaxed mt-2">
                            Recomendamos fortemente o uso de senha forte e autenticação multifator (MFA) para maior segurança.
                          </p>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">4.3. Veracidade das Informações</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Você se compromete a fornecer informações verdadeiras e mantê-las atualizadas. Informações falsas, desatualizadas
                            ou enganosas podem resultar na suspensão ou encerramento da conta.
                          </p>
                        </div>
                      </div>
                    </section>

                    {/* Uso Aceitável */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">5. Uso Aceitável da Plataforma</h4>

                      <div className="space-y-4 ml-4">
                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">5.1. Uso Permitido</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Você concorda em utilizar a plataforma exclusivamente para:
                          </p>
                          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700 mt-2">
                            <li>Gestão administrativa e jurídica preventiva de sua clínica odontológica</li>
                            <li>Finalidades lícitas e em conformidade com legislação aplicável</li>
                            <li>Fins profissionais relacionados à prática odontológica</li>
                          </ul>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">5.2. Uso Proibido</h5>
                          <p className="text-gray-700 leading-relaxed mb-2">
                            É expressamente proibido:
                          </p>
                          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700">
                            <li>Violar leis, regulamentos ou direitos de terceiros</li>
                            <li>Realizar engenharia reversa, descompilação ou tentativa de acesso não autorizado ao código-fonte</li>
                            <li>Realizar testes de segurança (penetration testing) sem autorização prévia por escrito</li>
                            <li>Utilizar a plataforma para envio de spam, malware ou conteúdo malicioso</li>
                            <li>Sobrecarregar ou prejudicar a infraestrutura da plataforma (DoS, DDoS)</li>
                            <li>Compartilhar credenciais de acesso com terceiros não autorizados</li>
                            <li>Copiar, reproduzir, distribuir ou modificar conteúdo da plataforma sem autorização</li>
                            <li>Inserir dados falsos, enganosos ou que violem direitos de terceiros</li>
                            <li>Utilizar a plataforma para fins diferentes da gestão odontológica</li>
                            <li>Revender ou sublicenciar o acesso à plataforma</li>
                          </ul>
                        </div>

                        <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                          <p className="text-sm text-red-900 font-semibold">
                            IMPORTANTE: Violações desta seção podem resultar em suspensão imediata da conta, rescisão do contrato,
                            responsabilização civil e criminal, além de notificação às autoridades competentes.
                          </p>
                        </div>
                      </div>
                    </section>

                    {/* Dados e Privacidade */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">6. Dados, Privacidade e LGPD</h4>

                      <div className="space-y-4 ml-4">
                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">6.1. Controlador e Operador de Dados</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Para os dados dos pacientes inseridos na plataforma:
                          </p>
                          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700 mt-2">
                            <li><strong>Você (clínica odontológica):</strong> Atua como <strong>Controlador de Dados</strong>, sendo
                              responsável pelas decisões sobre tratamento dos dados dos pacientes</li>
                            <li><strong>Avertum:</strong> Atua como <strong>Operador de Dados</strong>, processando dados conforme
                              suas instruções e em conformidade com a LGPD</li>
                          </ul>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">6.2. Responsabilidades do Controlador (Você)</h5>
                          <p className="text-gray-700 leading-relaxed mb-2">
                            Como controlador dos dados dos pacientes, você se compromete a:
                          </p>
                          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700">
                            <li>Obter consentimento válido dos pacientes conforme LGPD (quando aplicável)</li>
                            <li>Informar os pacientes sobre o uso da plataforma para gestão de dados</li>
                            <li>Garantir a licitude e necessidade do tratamento de dados</li>
                            <li>Atender solicitações de direitos dos titulares (acesso, correção, exclusão, etc.)</li>
                            <li>Manter base legal adequada para tratamento de dados sensíveis de saúde</li>
                            <li>Cumprir regulamentações do CFO sobre prontuários e documentos odontológicos</li>
                          </ul>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">6.3. Responsabilidades do Operador (OdontoGest Pro)</h5>
                          <p className="text-gray-700 leading-relaxed mb-2">
                            Como operador, nos comprometemos a:
                          </p>
                          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700">
                            <li>Processar dados exclusivamente conforme instruções do controlador</li>
                            <li>Implementar medidas de segurança técnicas e organizacionais adequadas</li>
                            <li>Garantir isolamento multi-tenant rigoroso (seus dados não se misturam com outras clínicas)</li>
                            <li>Notificar incidentes de segurança que afetem dados pessoais</li>
                            <li>Auxiliar no atendimento a solicitações de direitos dos titulares</li>
                            <li>Eliminar ou devolver dados após término do contrato (conforme solicitado)</li>
                          </ul>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">6.4. Política de Privacidade</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Para detalhes sobre como tratamos dados pessoais, consulte nossa{' '}
                            <span className="font-semibold text-primary-600">Política de Privacidade</span>.
                          </p>
                        </div>
                      </div>
                    </section>

                    {/* Propriedade Intelectual */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">7. Propriedade Intelectual</h4>

                      <div className="space-y-4 ml-4">
                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">7.1. Propriedade da Plataforma</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Todos os direitos de propriedade intelectual relacionados à plataforma (código-fonte, design, marcas,
                            conteúdos, documentação, etc.) são de propriedade exclusiva da Avertum Tecnologia ou de seus licenciadores.
                          </p>
                          <p className="text-gray-700 leading-relaxed mt-2">
                            Estes Termos concedem a você apenas uma licença limitada, não exclusiva, intransferível e revogável para
                            uso da plataforma conforme descrito nestes Termos.
                          </p>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">7.2. Propriedade dos Dados do Usuário</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Você mantém todos os direitos sobre os dados que insere na plataforma (dados de pacientes, documentos,
                            relatórios, etc.). Não reivindicamos propriedade sobre esses dados.
                          </p>
                          <p className="text-gray-700 leading-relaxed mt-2">
                            Ao utilizar a plataforma, você nos concede uma licença limitada para processar, armazenar e transmitir
                            esses dados exclusivamente para fornecer os serviços contratados.
                          </p>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">7.3. Feedback e Sugestões</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Ao fornecer feedback, sugestões ou ideias sobre a plataforma, você nos concede o direito de utilizar,
                            modificar e incorporar essas contribuições na plataforma sem qualquer obrigação de compensação.
                          </p>
                        </div>
                      </div>
                    </section>

                    {/* Pagamento e Planos */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">8. Planos, Pagamento e Faturamento</h4>

                      <div className="space-y-4 ml-4">
                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">8.1. Planos Disponíveis</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Oferecemos diferentes planos de assinatura com funcionalidades e limites variados. Os detalhes de cada plano
                            (preços, recursos, limites) estão disponíveis na seção "Preços" da plataforma.
                          </p>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">8.2. Período de Teste Gratuito</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Oferecemos 14 dias de teste gratuito para novos usuários. Durante o período de teste, você tem acesso às
                            funcionalidades do plano selecionado. Não é necessário cartão de crédito para iniciar o teste. Após o término,
                            você pode optar por assinar um plano pago ou sua conta será desativada.
                          </p>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">8.3. Pagamento</h5>
                          <p className="text-gray-700 leading-relaxed">
                            A cobrança ocorre mensalmente ou anualmente (conforme plano escolhido) através de cartão de crédito ou boleto
                            bancário. Você autoriza a cobrança automática recorrente no método de pagamento cadastrado.
                          </p>
                          <p className="text-gray-700 leading-relaxed mt-2">
                            Todos os preços são em Reais (R$) e incluem impostos aplicáveis. Nota fiscal eletrônica será emitida
                            conforme legislação tributária brasileira.
                          </p>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">8.4. Atraso no Pagamento</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Em caso de falha no pagamento, sua conta será suspensa após 7 dias de atraso. Você terá 30 dias para
                            regularizar o pagamento antes da exclusão permanente dos dados.
                          </p>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">8.5. Alteração de Preços</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Reservamo-nos o direito de alterar os preços dos planos mediante notificação prévia de 30 dias. Alterações
                            não afetam o período de assinatura já pago.
                          </p>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">8.6. Cancelamento e Reembolso</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Você pode cancelar sua assinatura a qualquer momento através das configurações da conta. O cancelamento
                            terá efeito ao final do período de cobrança atual (não há reembolso proporcional de mensalidades já pagas).
                          </p>
                          <p className="text-gray-700 leading-relaxed mt-2">
                            Para planos anuais, o cancelamento antecipado não gera direito a reembolso, exceto em casos previstos pelo
                            Código de Defesa do Consumidor.
                          </p>
                        </div>
                      </div>
                    </section>

                    {/* Disponibilidade e SLA */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">9. Disponibilidade e Manutenção</h4>

                      <div className="space-y-4 ml-4">
                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">9.1. Disponibilidade</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Nos esforçamos para manter a plataforma disponível 24/7, com objetivo de 99,5% de uptime mensal (SLA). No entanto,
                            não garantimos disponibilidade ininterrupta devido a:
                          </p>
                          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700 mt-2">
                            <li>Manutenções programadas (notificadas previamente)</li>
                            <li>Atualizações de segurança emergenciais</li>
                            <li>Eventos fora de nosso controle (força maior, falhas de terceiros, ataques cibernéticos)</li>
                          </ul>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">9.2. Manutenções Programadas</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Manutenções programadas serão notificadas com pelo menos 48 horas de antecedência e realizadas preferencialmente
                            em horários de baixo uso (madrugada).
                          </p>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">9.3. Backup e Recuperação</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Realizamos backups automáticos diários de todos os dados. Em caso de perda de dados por falha técnica,
                            nos comprometemos a restaurar a partir do backup mais recente disponível.
                          </p>
                        </div>
                      </div>
                    </section>

                    {/* Limitação de Responsabilidade */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">10. Limitação de Responsabilidade</h4>

                      <div className="space-y-4 ml-4">
                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">10.1. Uso da Plataforma</h5>
                          <p className="text-gray-700 leading-relaxed">
                            A plataforma é fornecida "no estado em que se encontra" (as is). Não garantimos que a plataforma será
                            livre de erros, interrupções ou vulnerabilidades de segurança.
                          </p>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">10.2. Responsabilidade Profissional</h5>
                          <p className="text-gray-700 leading-relaxed">
                            A plataforma é uma ferramenta de gestão administrativa. Você é exclusivamente responsável por:
                          </p>
                          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700 mt-2">
                            <li>Decisões clínicas e profissionais relacionadas ao tratamento de pacientes</li>
                            <li>Conformidade com regulamentações do CFO e legislação odontológica</li>
                            <li>Veracidade e precisão dos dados inseridos na plataforma</li>
                            <li>Relacionamento com seus pacientes</li>
                          </ul>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">10.3. Limitação de Danos</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Em nenhuma hipótese seremos responsáveis por danos indiretos, incidentais, consequenciais, lucros cessantes ou
                            perda de dados, mesmo que tenhamos sido avisados da possibilidade de tais danos.
                          </p>
                          <p className="text-gray-700 leading-relaxed mt-2">
                            Nossa responsabilidade total por qualquer reclamação relacionada a estes Termos está limitada ao valor pago
                            por você nos últimos 12 meses.
                          </p>
                        </div>

                        <div className="p-4 bg-gray-100 border border-gray-300 rounded-lg">
                          <p className="text-sm text-gray-800">
                            <strong>Importante:</strong> Esta limitação não se aplica em casos de dolo, má-fé ou negligência grave de
                            nossa parte, conforme previsto no Código de Defesa do Consumidor e legislação brasileira aplicável.
                          </p>
                        </div>
                      </div>
                    </section>

                    {/* Indenização */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">11. Indenização</h4>
                      <p className="text-gray-700 leading-relaxed">
                        Você concorda em indenizar, defender e isentar a Avertum Tecnologia, seus diretores, funcionários e parceiros
                        de quaisquer reclamações, danos, perdas e despesas (incluindo honorários advocatícios) decorrentes de:
                      </p>
                      <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700 mt-2">
                        <li>Violação destes Termos de Uso</li>
                        <li>Uso inadequado da plataforma</li>
                        <li>Violação de direitos de terceiros</li>
                        <li>Dados falsos ou enganosos fornecidos por você</li>
                        <li>Não cumprimento de obrigações legais como controlador de dados</li>
                      </ul>
                    </section>

                    {/* Suspensão e Rescisão */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">12. Suspensão e Rescisão</h4>

                      <div className="space-y-4 ml-4">
                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">12.1. Rescisão pelo Usuário</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Você pode cancelar sua conta a qualquer momento através das configurações da plataforma. Seus dados serão
                            mantidos por 30 dias após o cancelamento para eventual reativação. Após esse período, os dados serão
                            permanentemente excluídos (exceto dados que devemos manter por obrigação legal).
                          </p>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">12.2. Rescisão ou Suspensão por Nossa Parte</h5>
                          <p className="text-gray-700 leading-relaxed mb-2">
                            Podemos suspender ou encerrar sua conta imediatamente, sem aviso prévio, em caso de:
                          </p>
                          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700">
                            <li>Violação destes Termos de Uso</li>
                            <li>Uso fraudulento ou abusivo da plataforma</li>
                            <li>Inadimplência por mais de 30 dias</li>
                            <li>Atividade suspeita ou ilegal</li>
                            <li>Ordem judicial ou requisição de autoridade competente</li>
                          </ul>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">12.3. Efeitos da Rescisão</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Após a rescisão:
                          </p>
                          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700 mt-2">
                            <li>Seu acesso à plataforma será imediatamente revogado</li>
                            <li>Você terá 30 dias para exportar seus dados (se rescisão voluntária)</li>
                            <li>Não há direito a reembolso de valores já pagos (exceto cancelamento dentro de 7 dias - direito de arrependimento CDC)</li>
                            <li>Obrigações que por sua natureza devem sobreviver (confidencialidade, indenização, etc.) continuam vigentes</li>
                          </ul>
                        </div>
                      </div>
                    </section>

                    {/* Modificações */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">13. Modificações nos Termos</h4>
                      <p className="text-gray-700 leading-relaxed">
                        Reservamo-nos o direito de modificar estes Termos a qualquer momento. Alterações significativas serão notificadas
                        através de e-mail e/ou notificação na plataforma com pelo menos 15 dias de antecedência.
                      </p>
                      <p className="text-gray-700 leading-relaxed mt-2">
                        Seu uso contínuo da plataforma após a entrada em vigor das modificações constitui aceitação dos novos termos.
                        Se você não concordar com as modificações, pode cancelar sua conta.
                      </p>
                    </section>

                    {/* Lei Aplicável */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">14. Lei Aplicável e Foro</h4>
                      <p className="text-gray-700 leading-relaxed mb-3">
                        Estes Termos de Uso são regidos pelas leis da República Federativa do Brasil, incluindo:
                      </p>
                      <ul className="list-disc list-inside space-y-1 ml-4 text-gray-700 mb-4">
                        <li><strong>Lei Geral de Proteção de Dados (LGPD)</strong> - Lei nº 13.709/2018</li>
                        <li><strong>Marco Civil da Internet</strong> - Lei nº 12.965/2014</li>
                        <li><strong>Código de Defesa do Consumidor</strong> - Lei nº 8.078/1990</li>
                        <li><strong>Código Civil Brasileiro</strong> - Lei nº 10.406/2002</li>
                      </ul>
                      <p className="text-gray-700 leading-relaxed mb-3">
                        Fica eleito o foro da Comarca de <strong>Nova Iguaçu, Rio de Janeiro</strong>, para dirimir quaisquer controvérsias decorrentes destes Termos, com renúncia expressa a qualquer outro, por mais privilegiado que seja.
                      </p>
                      <p className="text-gray-700 leading-relaxed">
                        <strong>Sede da Empresa:</strong> Rua Dr. Mário Guimarães, 428 - Sala 702, Centro, Nova Iguaçu - RJ
                      </p>
                    </section>

                    {/* Disposições Gerais */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">15. Disposições Gerais</h4>

                      <div className="space-y-3 ml-4">
                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">15.1. Acordo Integral</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Estes Termos, juntamente com a Política de Privacidade, constituem o acordo integral entre você e a Avertum
                            Tecnologia relativamente ao uso da plataforma.
                          </p>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">15.2. Cessão</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Você não pode ceder ou transferir seus direitos sob estes Termos sem nosso consentimento prévio por escrito.
                            Podemos ceder nossos direitos a qualquer afiliada ou em conexão com fusão, aquisição ou venda de ativos.
                          </p>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">15.3. Divisibilidade</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Se qualquer disposição destes Termos for considerada inválida ou inexequível, as demais disposições permanecerão
                            em pleno vigor e efeito.
                          </p>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">15.4. Renúncia</h5>
                          <p className="text-gray-700 leading-relaxed">
                            A não exigência de cumprimento de qualquer disposição destes Termos não constitui renúncia ao direito de
                            exigir cumprimento futuro.
                          </p>
                        </div>

                        <div>
                          <h5 className="font-semibold text-gray-800 mb-2">15.5. Idioma</h5>
                          <p className="text-gray-700 leading-relaxed">
                            Estes Termos são redigidos em Português (Brasil). Em caso de tradução para outros idiomas, a versão em português
                            prevalecerá em caso de conflito.
                          </p>
                        </div>
                      </div>
                    </section>

                    {/* Contato */}
                    <section>
                      <h4 className="text-lg font-semibold text-gray-900 mb-3">16. Contato</h4>
                      <p className="text-gray-700 leading-relaxed mb-3">
                        Para dúvidas, suporte técnico ou questões jurídicas relacionadas a estes Termos:
                      </p>

                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                        <p className="text-gray-700 mb-1"><strong>Avertum Tecnologia e Consultoria Jurídica Ltda.</strong></p>
                        <p className="text-gray-700 mb-1">Rua Dr. Mário Guimarães, 428 - Sala 702, Centro, Nova Iguaçu - RJ</p>
                        <p className="text-gray-700 mb-1">
                          <strong>E-mail geral:</strong> <a href="mailto:contato@avertum.com.br" className="text-primary-600 hover:underline">contato@avertum.com.br</a>
                        </p>
                        <p className="text-gray-700 mb-1">
                          <strong>Suporte técnico:</strong> <a href="mailto:suporte@avertum.com.br" className="text-primary-600 hover:underline">suporte@avertum.com.br</a>
                        </p>
                        <p className="text-gray-700 mb-1">
                          <strong>Questões jurídicas:</strong> <a href="mailto:juridico@avertum.com.br" className="text-primary-600 hover:underline">juridico@avertum.com.br</a>
                        </p>
                        <p className="text-gray-700">
                          <strong>Telefone:</strong> <a href="tel:+5521986772563" className="text-primary-600 hover:underline">(21) 98677-2563</a>
                        </p>
                      </div>
                    </section>

                    {/* Aceitação */}
                    <section className="border-t border-gray-200 pt-6">
                      <div className="p-4 bg-primary-50 border border-primary-200 rounded-lg">
                        <p className="text-sm text-primary-900 font-semibold mb-2">
                          ACEITAÇÃO DOS TERMOS
                        </p>
                        <p className="text-sm text-primary-800 leading-relaxed">
                          Ao clicar em "Aceito", criar uma conta ou utilizar a plataforma Avertum, você declara que leu,
                          compreendeu e concorda integralmente com estes Termos de Uso e com nossa Política de Privacidade.
                        </p>
                      </div>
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
