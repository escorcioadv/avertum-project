# Modais Legais - Landing Page

**Data:** 2025-11-04
**Status:** Implementado
**Versão:** 1.0.0

## Visão Geral

Implementação de componentes modais para exibição de Política de Privacidade e Termos de Uso na landing page da plataforma OdontoGest Pro (Avertum/Jurídico SaaS).

## Motivação

- **Conformidade legal:** Requisito LGPD para transparência no tratamento de dados pessoais
- **Transparência:** Informar usuários sobre direitos, responsabilidades e práticas da plataforma
- **User Experience:** Acesso fácil aos documentos legais sem sair da landing page
- **SEO:** Conteúdo indexável que demonstra compliance e seriedade da plataforma

## Componentes Criados

### 1. PrivacyPolicyModal

**Localização:** `/frontend/src/components/legal/PrivacyPolicyModal.tsx`

**Propósito:** Modal com Política de Privacidade completa e LGPD-compliant.

**Conteúdo:**
1. Introdução e contexto (SaaS multi-tenant para odontologia)
2. Controlador de Dados e DPO (Data Protection Officer)
3. Dados Pessoais Coletados
   - Cadastro e autenticação
   - Dados de uso da plataforma
   - Dados de pacientes (responsabilidade das clínicas)
   - Dados de pagamento
4. Finalidades do Tratamento (bases legais LGPD)
   - Execução de contrato (Art. 7º, V)
   - Cumprimento de obrigação legal (Art. 7º, II)
   - Legítimo interesse (Art. 7º, IX)
   - Consentimento (Art. 7º, I)
5. Compartilhamento de Dados
6. Armazenamento e Retenção
7. Medidas de Segurança (criptografia, autenticação, controle de acesso)
8. Direitos do Titular (Art. 18 LGPD)
   - Confirmação e acesso
   - Correção
   - Anonimização, bloqueio ou eliminação
   - Portabilidade
   - Informação sobre compartilhamento
   - Revogação de consentimento
   - Oposição e revisão
9. Cookies e Tecnologias Similares
10. Dados de Menores de Idade
11. Transferência Internacional de Dados
12. Alterações na Política
13. Contato (DPO e suporte)

**Props:**
```typescript
interface PrivacyPolicyModalProps {
  isOpen: boolean
  onClose: () => void
}
```

**Features:**
- Scroll independente do conteúdo (max-height com overflow-y-auto)
- Header fixo com título e botão de fechar
- Footer fixo com botão de ação
- Seções bem estruturadas e organizadas
- Destacues visuais para informações importantes
- Links de contato funcionais (mailto:)
- Referências às legislações aplicáveis

### 2. TermsOfServiceModal

**Localização:** `/frontend/src/components/legal/TermsOfServiceModal.tsx`

**Propósito:** Modal com Termos de Uso completos da plataforma.

**Conteúdo:**
1. Aceitação dos Termos
2. Definições (Plataforma, Usuário, Tenant, Paciente, etc)
3. Descrição dos Serviços
4. Cadastro e Conta do Usuário
   - Elegibilidade
   - Responsabilidade pela conta
   - Veracidade das informações
5. Uso Aceitável da Plataforma
   - Uso permitido
   - Uso proibido (com avisos de penalidades)
6. Dados, Privacidade e LGPD
   - Controlador e Operador de dados
   - Responsabilidades do controlador (clínica)
   - Responsabilidades do operador (OdontoGest Pro)
7. Propriedade Intelectual
8. Planos, Pagamento e Faturamento
   - Planos disponíveis
   - Período de teste gratuito (14 dias)
   - Pagamento recorrente
   - Atraso e cancelamento
9. Disponibilidade e Manutenção (SLA 99,5%)
10. Limitação de Responsabilidade
11. Indenização
12. Suspensão e Rescisão
13. Modificações nos Termos
14. Lei Aplicável e Foro (Brasil)
15. Disposições Gerais
16. Contato

**Props:**
```typescript
interface TermsOfServiceModalProps {
  isOpen: boolean
  onClose: () => void
}
```

**Features:**
- Mesma estrutura de layout do PrivacyPolicyModal
- Avisos destacados para cláusulas importantes
- Seções numeradas para fácil referência
- Links de contato para diferentes departamentos

### 3. Index Barrel Export

**Localização:** `/frontend/src/components/legal/index.ts`

Facilita importações:
```typescript
export { PrivacyPolicyModal } from './PrivacyPolicyModal'
export { TermsOfServiceModal } from './TermsOfServiceModal'
```

## Integração na Landing Page

**Arquivo modificado:** `/frontend/src/pages/landing-page.tsx`

### Mudanças Implementadas

1. **Import dos componentes:**
```typescript
import { PrivacyPolicyModal, TermsOfServiceModal } from '../components/legal'
```

2. **Estado para controle dos modais:**
```typescript
const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false)
const [isTermsModalOpen, setIsTermsModalOpen] = useState(false)
```

3. **Footer atualizado:**
- Links `<a href="#">` substituídos por `<button>` funcionais
- Handlers que abrem os modais correspondentes
- Acessibilidade: `aria-label`, `focus:ring` states
- Mantém estilo visual consistente com resto da página

4. **Renderização dos modais:**
```tsx
<PrivacyPolicyModal
  isOpen={isPrivacyModalOpen}
  onClose={() => setIsPrivacyModalOpen(false)}
/>
<TermsOfServiceModal
  isOpen={isTermsModalOpen}
  onClose={() => setIsTermsModalOpen(false)}
/>
```

## Stack Técnico

### Dependências
- `@headlessui/react` - Dialog component com transições
- `@heroicons/react` - XMarkIcon para botão de fechar
- `react` - useState, Fragment
- TailwindCSS - Estilização completa

### Padrões Utilizados

#### HeadlessUI Dialog
- Transições suaves de entrada/saída (fade + scale)
- Overlay escuro com backdrop-blur
- Trap de foco automático
- Fechamento com ESC
- Fechamento ao clicar no overlay

#### Layout Responsivo
- `max-w-4xl` - Largura máxima do modal
- `max-h-[calc(100vh-12rem)]` - Altura máxima do conteúdo
- `overflow-y-auto` - Scroll interno
- Header e footer fixos (sticky)
- Mobile-first design

#### Acessibilidade (WCAG AA)
- `Dialog.Title` semântico
- `aria-label` em botões de ação
- `aria-hidden="true"` em ícones decorativos
- Estados de foco visíveis (`focus:ring-2`)
- Navegação por teclado completa
- Contraste de cores adequado

## Design System

### Cores
- **Primary:** `primary-600` (botões), `primary-50` (backgrounds)
- **Gray scale:** `gray-50` a `gray-900`
- **Accent colors:** `amber-*` (avisos), `red-*` (alertas), `blue-*` (notas)

### Tipografia
- **Título modal:** `text-2xl font-bold`
- **Seções:** `text-lg font-semibold`
- **Subseções:** `font-semibold text-gray-800`
- **Corpo:** `text-gray-700 leading-relaxed`
- **Notas:** `text-sm`

### Espaçamento
- Padding modal: `px-6 py-6`
- Espaçamento entre seções: `space-y-6`
- Listas: `space-y-1` a `space-y-3`

## Conformidade Legal

### LGPD (Lei nº 13.709/2018)
- ✅ Transparência no tratamento de dados (Art. 6º, VI)
- ✅ Bases legais identificadas (Art. 7º)
- ✅ Direitos dos titulares listados (Art. 18)
- ✅ Informações sobre DPO (Art. 41)
- ✅ Segregação controlador/operador (Art. 5º, VI e VII)

### Outras Legislações
- ✅ Marco Civil da Internet (Lei nº 12.965/2014)
- ✅ Código de Defesa do Consumidor (Lei nº 8.078/1990)
- ✅ Regulamentações do CFO (Conselho Federal de Odontologia)

## Manutenção

### Atualização de Conteúdo

Para atualizar o conteúdo dos documentos legais:

1. Editar o componente correspondente (PrivacyPolicyModal ou TermsOfServiceModal)
2. Atualizar a data "Última atualização" no topo
3. Fazer commit com descrição clara das mudanças
4. Notificar usuários sobre mudanças significativas (via e-mail/plataforma)

### Adição de Novas Seções

```tsx
<section>
  <h4 className="text-lg font-semibold text-gray-900 mb-3">
    [Número]. [Título da Seção]
  </h4>
  <p className="leading-relaxed">
    [Conteúdo...]
  </p>

  {/* Subseções se necessário */}
  <div className="space-y-4 ml-4">
    <div>
      <h5 className="font-semibold text-gray-800 mb-2">
        [Número].[Subnúmero]. [Subtítulo]
      </h5>
      <p className="text-gray-700 leading-relaxed">
        [Conteúdo...]
      </p>
    </div>
  </div>
</section>
```

### Alertas e Avisos

```tsx
{/* Aviso informativo (azul) */}
<div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
  <p className="text-sm text-blue-900">
    <strong>Nota:</strong> [Mensagem]
  </p>
</div>

{/* Aviso importante (amarelo) */}
<div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
  <p className="text-sm text-amber-900">
    <strong>Importante:</strong> [Mensagem]
  </p>
</div>

{/* Alerta crítico (vermelho) */}
<div className="p-4 bg-red-50 border border-red-200 rounded-lg">
  <p className="text-sm text-red-900 font-semibold">
    <strong>ATENÇÃO:</strong> [Mensagem]
  </p>
</div>
```

## Testing

### Testes Manuais

- [ ] Modal abre ao clicar em "Política de Privacidade"
- [ ] Modal abre ao clicar em "Termos de Uso"
- [ ] Modal fecha ao clicar no X
- [ ] Modal fecha ao clicar no botão "Fechar"
- [ ] Modal fecha ao pressionar ESC
- [ ] Modal fecha ao clicar no overlay
- [ ] Conteúdo é scrollável
- [ ] Header e footer permanecem fixos durante scroll
- [ ] Transições são suaves
- [ ] Layout responsivo em mobile
- [ ] Navegação por teclado funciona
- [ ] Estados de foco são visíveis
- [ ] Links de e-mail funcionam (mailto:)

### Testes de Acessibilidade

- [ ] Navegação por Tab funciona corretamente
- [ ] Leitores de tela anunciam modais corretamente
- [ ] Contraste de cores atende WCAG AA
- [ ] Aria-labels presentes em todos os botões de ação
- [ ] Escape fecha o modal
- [ ] Foco retorna ao botão que abriu o modal após fechar

### Testes de Performance

- [ ] Modais não carregam até serem abertos (lazy rendering)
- [ ] Transições não causam lag
- [ ] Scroll é suave em dispositivos móveis

## Deploy

### Build
```bash
cd /var/www/avertum/frontend
npm run build
```

### Deploy
```bash
docker compose build --no-cache frontend
docker compose up -d --force-recreate frontend
```

### Verificação
```bash
# Status do container
docker ps --filter "name=juridico_frontend"

# Logs
docker logs juridico_frontend --tail 50

# Teste HTTP
curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/
# Deve retornar: 200
```

## Referências

- [LGPD - Lei nº 13.709/2018](http://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm)
- [HeadlessUI - Dialog](https://headlessui.com/react/dialog)
- [TailwindCSS Documentation](https://tailwindcss.com/docs)
- [WCAG 2.1 Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)

## Changelog

### v1.0.0 (2025-11-04)
- Criação inicial dos componentes PrivacyPolicyModal e TermsOfServiceModal
- Integração na landing page
- Conteúdo LGPD-compliant para política de privacidade
- Termos de uso completos com 16 seções
- Design responsivo e acessível
- Deploy em produção

---

**Manutenção:** Frontend Team
**Contato:** suporte@avertum.com.br
**DPO:** dpo@avertum.com.br
