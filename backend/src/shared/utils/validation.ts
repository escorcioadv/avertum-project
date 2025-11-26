// Utilitários de Validação

export interface ValidationResult {
  isValid: boolean
  errors: string[]
}

// ================================
// EMAIL VALIDATION
// ================================

export function validateEmail(email: string): ValidationResult {
  const errors: string[] = []

  if (!email) {
    errors.push('E-mail é obrigatório')
    return { isValid: false, errors }
  }

  if (email.length > 254) {
    errors.push('E-mail deve ter no máximo 254 caracteres')
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(email)) {
    errors.push('E-mail deve ter um formato válido')
  }

  return { isValid: errors.length === 0, errors }
}

// ================================
// PASSWORD VALIDATION
// ================================

export interface PasswordRequirements {
  minLength: number
  requireUppercase: boolean
  requireLowercase: boolean
  requireNumbers: boolean
  requireSpecialChars: boolean
}

export const DEFAULT_PASSWORD_REQUIREMENTS: PasswordRequirements = {
  minLength: 8,
  requireUppercase: true,
  requireLowercase: true,
  requireNumbers: true,
  requireSpecialChars: true,
}

export function validatePassword(
  password: string,
  requirements: PasswordRequirements = DEFAULT_PASSWORD_REQUIREMENTS
): ValidationResult {
  const errors: string[] = []

  if (!password) {
    errors.push('Senha é obrigatória')
    return { isValid: false, errors }
  }

  if (password.length < requirements.minLength) {
    errors.push(`Senha deve ter pelo menos ${requirements.minLength} caracteres`)
  }

  if (password.length > 128) {
    errors.push('Senha deve ter no máximo 128 caracteres')
  }

  if (requirements.requireUppercase && !/[A-Z]/.test(password)) {
    errors.push('Senha deve conter pelo menos uma letra maiúscula')
  }

  if (requirements.requireLowercase && !/[a-z]/.test(password)) {
    errors.push('Senha deve conter pelo menos uma letra minúscula')
  }

  if (requirements.requireNumbers && !/\d/.test(password)) {
    errors.push('Senha deve conter pelo menos um número')
  }

  if (requirements.requireSpecialChars && !/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]/.test(password)) {
    errors.push('Senha deve conter pelo menos um caractere especial')
  }

  // Common weak passwords
  const weakPasswords = [
    '12345678',
    'password',
    '123456789',
    'qwerty123',
    'admin123',
    'password123',
    '11111111',
    '00000000',
  ]

  if (weakPasswords.includes(password.toLowerCase())) {
    errors.push('Esta senha é muito comum e insegura')
  }

  return { isValid: errors.length === 0, errors }
}

// ================================
// NAME VALIDATION
// ================================

export function validateName(name: string): ValidationResult {
  const errors: string[] = []

  if (!name) {
    errors.push('Nome é obrigatório')
    return { isValid: false, errors }
  }

  const trimmedName = name.trim()

  if (trimmedName.length < 2) {
    errors.push('Nome deve ter pelo menos 2 caracteres')
  }

  if (trimmedName.length > 100) {
    errors.push('Nome deve ter no máximo 100 caracteres')
  }

  // Check if name contains only letters, spaces, hyphens and apostrophes
  const nameRegex = /^[a-zA-ZÀ-ÿ\s\-'.]+$/
  if (!nameRegex.test(trimmedName)) {
    errors.push('Nome deve conter apenas letras, espaços, hífens e apostrofes')
  }

  // Check for minimum words (first and last name)
  const words = trimmedName.split(/\s+/).filter((word) => word.length > 0)
  if (words.length < 2) {
    errors.push('Nome deve conter pelo menos nome e sobrenome')
  }

  return { isValid: errors.length === 0, errors }
}

// ================================
// PHONE VALIDATION
// ================================

export function validatePhone(phone?: string): ValidationResult {
  const errors: string[] = []

  if (!phone) {
    return { isValid: true, errors } // Phone is optional
  }

  // Remove all non-numeric characters for validation
  const numericPhone = phone.replace(/\D/g, '')

  // Brazilian phone number validation (10 or 11 digits)
  if (numericPhone.length < 10 || numericPhone.length > 11) {
    errors.push('Telefone deve ter 10 ou 11 dígitos')
  }

  // Check for valid area codes (11-99)
  if (numericPhone.length >= 2) {
    const areaCode = parseInt(numericPhone.substring(0, 2), 10)
    if (areaCode < 11 || areaCode > 99) {
      errors.push('Código de área inválido')
    }
  }

  return { isValid: errors.length === 0, errors }
}

// ================================
// TENANT VALIDATION
// ================================

export function validateTenantId(tenantId: string): ValidationResult {
  const errors: string[] = []

  if (!tenantId) {
    errors.push('ID da clínica é obrigatório')
    return { isValid: false, errors }
  }

  // Assuming CUID format
  const cuidRegex = /^c[a-z0-9]{24}$/
  if (!cuidRegex.test(tenantId)) {
    errors.push('ID da clínica deve ter um formato válido')
  }

  return { isValid: errors.length === 0, errors }
}

// ================================
// CNPJ VALIDATION
// ================================

export function validateCNPJ(cnpj?: string): ValidationResult {
  const errors: string[] = []

  if (!cnpj) {
    return { isValid: true, errors } // CNPJ is optional in some contexts
  }

  // Remove all non-numeric characters
  const numericCNPJ = cnpj.replace(/\D/g, '')

  // Check if CNPJ has 14 digits
  if (numericCNPJ.length !== 14) {
    errors.push('CNPJ deve ter 14 dígitos')
    return { isValid: false, errors }
  }

  // Check for invalid patterns (all same digits)
  if (/^(\d)\1{13}$/.test(numericCNPJ)) {
    errors.push('CNPJ inválido')
    return { isValid: false, errors }
  }

  // CNPJ validation algorithm
  let sum = 0
  let weight = 2

  // First verification digit
  for (let i = 11; i >= 0; i--) {
    sum += parseInt(numericCNPJ.charAt(i), 10) * weight
    weight = weight === 9 ? 2 : weight + 1
  }

  let firstDigit = sum % 11
  firstDigit = firstDigit < 2 ? 0 : 11 - firstDigit

  if (parseInt(numericCNPJ.charAt(12), 10) !== firstDigit) {
    errors.push('CNPJ inválido')
    return { isValid: false, errors }
  }

  // Second verification digit
  sum = 0
  weight = 2

  for (let i = 12; i >= 0; i--) {
    sum += parseInt(numericCNPJ.charAt(i), 10) * weight
    weight = weight === 9 ? 2 : weight + 1
  }

  let secondDigit = sum % 11
  secondDigit = secondDigit < 2 ? 0 : 11 - secondDigit

  if (parseInt(numericCNPJ.charAt(13), 10) !== secondDigit) {
    errors.push('CNPJ inválido')
    return { isValid: false, errors }
  }

  return { isValid: errors.length === 0, errors }
}

// ================================
// COMBINED VALIDATION
// ================================

export function validateRegistration(data: {
  email: string
  password: string
  name: string
  phone?: string
  tenantId: string
}): ValidationResult {
  const allErrors: string[] = []

  const emailValidation = validateEmail(data.email)
  allErrors.push(...emailValidation.errors)

  const passwordValidation = validatePassword(data.password)
  allErrors.push(...passwordValidation.errors)

  const nameValidation = validateName(data.name)
  allErrors.push(...nameValidation.errors)

  const phoneValidation = validatePhone(data.phone)
  allErrors.push(...phoneValidation.errors)

  const tenantValidation = validateTenantId(data.tenantId)
  allErrors.push(...tenantValidation.errors)

  return { isValid: allErrors.length === 0, errors: allErrors }
}

export function validateLogin(data: { email: string; password: string }): ValidationResult {
  const allErrors: string[] = []

  if (!data.email) {
    allErrors.push('E-mail é obrigatório')
  }

  if (!data.password) {
    allErrors.push('Senha é obrigatória')
  }

  // Basic email format validation for login
  if (data.email && !data.email.includes('@')) {
    allErrors.push('E-mail deve ter um formato válido')
  }

  return { isValid: allErrors.length === 0, errors: allErrors }
}
