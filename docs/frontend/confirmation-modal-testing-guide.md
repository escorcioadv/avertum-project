# Guia de Teste - ConfirmationModal

## Como Testar em Produção

### 1. Acessar a Página de Templates

**URL:** `https://www.avertum.com.br/documents/templates`

**Usuário:** Super Admin (ou qualquer usuário com role SUPER_ADMIN)

### 2. Localizar Botão de Excluir

Na tabela de templates, cada linha tem ícones de ação:
- Ícone de **lápis** (Editar)
- Ícone de **lixeira** (Excluir) ← Este abrirá o modal

### 3. Cenários de Teste

#### ✅ Teste 1: Abrir Modal
1. Clique no ícone de lixeira em qualquer template
2. **Esperado:**
   - Modal aparece com animação suave (fade in)
   - Backdrop escuro com blur cobre a tela
   - Modal centralizado na tela
   - Ícone de lixeira vermelho visível
   - Título: "Excluir Template?"
   - Mensagem com nome do template

#### ✅ Teste 2: Fechar com ESC
1. Abra o modal (clique na lixeira)
2. Pressione a tecla **ESC**
3. **Esperado:**
   - Modal fecha com animação suave (fade out)
   - Retorna à página normalmente

#### ✅ Teste 3: Fechar com Botão Cancelar
1. Abra o modal
2. Clique em **"Cancelar"**
3. **Esperado:**
   - Modal fecha
   - Template **não** é excluído
   - Toast de sucesso **não** aparece

#### ✅ Teste 4: Fechar Clicando no Backdrop
1. Abra o modal
2. Clique na área escura **fora** do modal
3. **Esperado:**
   - Modal fecha (se não estiver em loading)
   - Template não é excluído

#### ✅ Teste 5: Confirmar Exclusão
1. Abra o modal
2. Clique em **"Excluir"** (botão vermelho)
3. **Esperado:**
   - Botão muda para "Processando..." com spinner
   - Ambos os botões ficam desabilitados
   - Após conclusão:
     - Modal fecha automaticamente
     - Toast verde: "Template excluído com sucesso"
     - Template some da lista

#### ✅ Teste 6: Navegação por Teclado
1. Abra o modal
2. Verifique que o foco está no botão **"Cancelar"** (tem borda azul)
3. Pressione **TAB**
4. **Esperado:**
   - Foco move para botão "Excluir"
5. Pressione **TAB** novamente
6. **Esperado:**
   - Foco volta para "Cancelar" (focus trap)

#### ✅ Teste 7: Loading State
1. Abra o modal
2. Clique em "Excluir"
3. Durante o loading (alguns segundos), tente:
   - Pressionar ESC → **Não deve fechar**
   - Clicar no backdrop → **Não deve fechar**
   - Clicar nos botões → **Não funciona (desabilitados)**
4. **Esperado:**
   - Modal permanece aberto durante processamento
   - Fecha automaticamente após sucesso

#### ✅ Teste 8: Dark Mode
1. Ative o dark mode (se disponível no sistema)
2. Abra o modal
3. **Esperado:**
   - Modal com fundo cinza escuro (#1F2937)
   - Texto branco legível
   - Ícone vermelho visível
   - Botões com contraste adequado

#### ✅ Teste 9: Responsividade
1. Teste em telas menores (mobile):
   - Celular (375px)
   - Tablet (768px)
2. **Esperado:**
   - Modal se ajusta à largura da tela
   - Padding adequado nas bordas
   - Botões empilhados se necessário
   - Texto legível

#### ✅ Teste 10: Mensagem Dinâmica
1. Abra o modal em templates com nomes diferentes
2. **Esperado:**
   - Mensagem mostra o nome correto do template
   - Formato: "Tem certeza que deseja excluir o template '**NOME**'?"

### 4. Checklist Visual

Ao abrir o modal, verifique visualmente:

```
┌─────────────────────────────────────────────┐
│  [Backdrop: escuro com blur] ✅             │
│                                             │
│    ┌────────────────────────────────┐      │
│    │ [🗑️]  Excluir Template? ✅     │      │
│    │                                │      │
│    │ Tem certeza que deseja excluir │      │
│    │ o template "Contrato Padrão"?  │      │
│    │ Esta ação não pode ser         │      │
│    │ desfeita. ✅                    │      │
│    │                                │      │
│    │    [Cancelar ✅] [Excluir ✅]  │      │
│    │    (cinza)      (vermelho)     │      │
│    └────────────────────────────────┘      │
│                                             │
└─────────────────────────────────────────────┘
```

**Verificar:**
- ✅ Ícone de lixeira vermelho no círculo
- ✅ Título "Excluir Template?" em negrito
- ✅ Mensagem clara e legível
- ✅ Botão "Cancelar" cinza à esquerda
- ✅ Botão "Excluir" vermelho à direita
- ✅ Animação suave ao abrir/fechar
- ✅ Backdrop escuro cobrindo toda a tela

### 5. Testes de Acessibilidade

**Com Screen Reader (NVDA/JAWS):**
1. Abra o modal
2. **Esperado:**
   - Anuncia: "Dialog: Excluir Template?"
   - Lê a mensagem completa
   - Foco no botão Cancelar

**Apenas Teclado (sem mouse):**
1. Navegue até o botão de lixeira usando TAB
2. Pressione ENTER para abrir modal
3. Use TAB para navegar entre botões
4. Pressione ENTER para confirmar ou ESC para cancelar
5. **Esperado:**
   - Todas as ações funcionam sem mouse

### 6. Console do Browser

Abra o DevTools (F12) e verifique:
- **Console:** Sem erros JavaScript
- **Network:** Request DELETE para `/api/documents/templates/:id`
- **React DevTools:** Props corretas no componente

### 7. Resultados Esperados

| Ação | Resultado Esperado |
|------|-------------------|
| Clicar lixeira | Modal abre |
| ESC | Modal fecha |
| Cancelar | Modal fecha sem excluir |
| Backdrop click | Modal fecha sem excluir |
| Excluir | Loader → Toast sucesso → Fecha |
| TAB | Navega entre botões |
| Loading | Botões desabilitados, ESC não fecha |
| Dark mode | Visual correto |
| Mobile | Responsivo |

### 8. Se Algo Não Funcionar

**Modal não abre:**
- Verifique console do browser (F12)
- Checar se `ConfirmationModal` foi importado
- Verificar estado `isDeleteModalOpen`

**Modal não fecha:**
- Pode estar em loading (`isDeleting={true}`)
- Aguarde conclusão da requisição

**Botão não funciona:**
- Verificar se não está disabled
- Checar se há erro na função `confirmDelete`

**Visual quebrado:**
- Limpar cache do browser (Ctrl+Shift+R)
- Verificar se build foi feito corretamente

### 9. Testes Automatizados (Opcional)

Se quiser rodar testes:
```bash
cd /var/www/avertum/frontend
npm test -- confirmation-modal
```

### 10. Feedback

Após testar, anote:
- ✅ O que funcionou perfeitamente
- ⚠️ O que precisa melhorar
- ❌ O que não funcionou
- 💡 Sugestões de melhoria

---

**Última atualização:** 2025-11-03
**Status:** Pronto para teste em produção
**Commit:** `8548d56`
