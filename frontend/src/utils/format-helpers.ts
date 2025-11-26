/**
 * Formata telefone brasileiro com DDD
 * @param phone - Telefone com 10 ou 11 dígitos (apenas números)
 * @returns Telefone formatado: (XX) XXXXX-XXXX ou (XX) XXXX-XXXX
 */
export function formatPhone(phone: string | undefined | null): string {
  if (!phone) return '-'

  // Remove tudo que não é número
  const cleaned = phone.replace(/\D/g, '')

  // Telefone com 11 dígitos (celular): (XX) XXXXX-XXXX
  if (cleaned.length === 11) {
    return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 7)}-${cleaned.slice(7)}`
  }

  // Telefone com 10 dígitos (fixo): (XX) XXXX-XXXX
  if (cleaned.length === 10) {
    return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 6)}-${cleaned.slice(6)}`
  }

  // Se não tiver 10 ou 11 dígitos, retorna como está
  return phone
}

/**
 * Limpa telefone para formato WhatsApp (apenas números)
 * @param phone - Telefone com formatação
 * @returns Telefone apenas com números
 */
export function cleanPhone(phone: string | undefined | null): string {
  if (!phone) return ''
  return phone.replace(/\D/g, '')
}

/**
 * Formata endereço completo em uma linha
 * @param address - Objeto com dados do endereço
 * @returns Endereço formatado: "Rua Nome, 123 - Bairro, Cidade-UF"
 */
export function formatAddress(address?: {
  street?: string
  number?: string
  complement?: string
  neighborhood?: string
  city?: string
  state?: string
  zipCode?: string
} | null): string {
  if (!address) return '-'

  const parts: string[] = []

  // Rua e número
  if (address.street) {
    let streetPart = address.street
    if (address.number) {
      streetPart += `, ${address.number}`
    }
    parts.push(streetPart)
  }

  // Bairro
  if (address.neighborhood) {
    parts.push(address.neighborhood)
  }

  // Cidade e estado
  if (address.city && address.state) {
    parts.push(`${address.city}-${address.state}`)
  } else if (address.city) {
    parts.push(address.city)
  }

  return parts.length > 0 ? parts.join(', ') : '-'
}

/**
 * Formata data para formato brasileiro ou relativo
 * @param date - Data em formato ISO ou Date
 * @param relative - Se true, retorna formato relativo (ex: "há 3 dias")
 * @returns Data formatada
 */
export function formatDate(date: string | Date | undefined | null, relative = false): string {
  if (!date) return '-'

  const dateObj = typeof date === 'string' ? new Date(date) : date

  if (isNaN(dateObj.getTime())) return '-'

  if (relative) {
    const now = new Date()
    const diff = now.getTime() - dateObj.getTime()
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))

    if (days === 0) return 'Hoje'
    if (days === 1) return 'Ontem'
    if (days < 7) return `Há ${days} dias`
    if (days < 30) return `Há ${Math.floor(days / 7)} semanas`
    if (days < 365) return `Há ${Math.floor(days / 30)} meses`
    return `Há ${Math.floor(days / 365)} anos`
  }

  // Formato DD/MM/YYYY
  return dateObj.toLocaleDateString('pt-BR')
}

/**
 * Formata CEP brasileiro
 * @param zipCode - CEP com 8 dígitos
 * @returns CEP formatado: XXXXX-XXX
 */
export function formatZipCode(zipCode: string | undefined | null): string {
  if (!zipCode) return '-'

  const cleaned = zipCode.replace(/\D/g, '')

  if (cleaned.length === 8) {
    return `${cleaned.slice(0, 5)}-${cleaned.slice(5)}`
  }

  return zipCode
}
