/**
 * Formata número de telefone brasileiro
 * @param phone - Número de telefone (com ou sem formatação)
 * @returns Telefone formatado (11) 98765-4321 ou (11) 3456-7890
 */
export function formatPhone(phone: string | undefined | null): string {
  if (!phone) return ''

  // Remove tudo que não é dígito
  const cleaned = phone.replace(/\D/g, '')

  // Celular: (11) 98765-4321
  if (cleaned.length === 11) {
    return cleaned.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3')
  }

  // Fixo: (11) 3456-7890
  if (cleaned.length === 10) {
    return cleaned.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3')
  }

  // Retorna original se não for formato válido
  return phone
}

/**
 * Gera link do WhatsApp
 * @param phone - Número de telefone
 * @param message - Mensagem pré-preenchida (opcional)
 * @returns URL do WhatsApp
 */
export function getWhatsAppLink(phone: string, message?: string): string {
  const cleaned = phone.replace(/\D/g, '')
  const url = `https://wa.me/55${cleaned}`

  if (message) {
    return `${url}?text=${encodeURIComponent(message)}`
  }

  return url
}
