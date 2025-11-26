// Traduções e ícones para logs de auditoria

export const actionIcons: Record<string, string> = {
  CREATE: '➕',
  UPDATE: '✏️',
  DELETE: '🗑️',
  LOGIN: '🔐',
  LOGIN_SUCCESS: '✅',
  LOGIN_FAILED: '❌',
  LOGOUT: '🚪',
  VIEW: '👁️',
  EXPORT: '📤',
  IMPORT: '📥',
  UPLOAD: '☁️',
  DOWNLOAD: '⬇️',
  ATTEMPTS_RESET: '🔄',
  FAILED_ATTEMPT: '⚠️',
  FAILED_LOGIN_ATTEMPT: '⚠️',
}

export const actionTranslations: Record<string, string> = {
  CREATE: 'Criou',
  UPDATE: 'Atualizou',
  DELETE: 'Excluiu',
  LOGIN: 'Entrou no sistema',
  LOGIN_SUCCESS: 'Entrou no sistema',
  LOGIN_FAILED: 'Falha no login',
  LOGOUT: 'Saiu do sistema',
  VIEW: 'Visualizou',
  EXPORT: 'Exportou',
  IMPORT: 'Importou',
  UPLOAD: 'Enviou',
  DOWNLOAD: 'Baixou',
  ATTEMPTS_RESET: 'Resetou contador de tentativas',
  FAILED_ATTEMPT: 'Tentativa de login falhou',
  FAILED_LOGIN_ATTEMPT: 'Tentativa de login inválida',
}

export const resourceTranslations: Record<string, string> = {
  user: 'Usuário',
  tenant: 'Clínica',
  complaint: 'Reclamação',
  document: 'Documento',
  plan: 'Plano',
  nps: 'Pesquisa NPS',
  course: 'Curso',
  template: 'Modelo',
  education: 'Educação',
  payment: 'Pagamento',
  notification: 'Notificação',
}

export const translateAction = (action: string): string => {
  return actionTranslations[action.toUpperCase()] || action
}

export const translateResource = (resource: string): string => {
  return resourceTranslations[resource.toLowerCase()] || resource
}

export const getActionIcon = (action: string): string => {
  return actionIcons[action.toUpperCase()] || '📋'
}
