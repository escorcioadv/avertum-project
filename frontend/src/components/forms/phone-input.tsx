import { PhoneIcon } from '@heroicons/react/24/outline'
import type React from 'react'
import { forwardRef } from 'react'

interface PhoneInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  error?: string
  label?: string
  required?: boolean
  showIcon?: boolean
}

/**
 * Componente de input de telefone com máscara brasileira
 * Suporta celular (11 dígitos) e fixo (10 dígitos)
 * Formato: (XX) XXXXX-XXXX ou (XX) XXXX-XXXX
 */
export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(
  ({ error, label, required = false, showIcon = true, className = '', ...props }, ref) => {
    const formatPhoneNumber = (value: string): string => {
      // Remove tudo que não é dígito
      const digits = value.replace(/\D/g, '')

      // Limita a 11 dígitos
      const limitedDigits = digits.slice(0, 11)

      // Aplica a máscara
      if (limitedDigits.length === 0) return ''
      if (limitedDigits.length <= 2) return `(${limitedDigits}`
      if (limitedDigits.length <= 6) {
        return `(${limitedDigits.slice(0, 2)}) ${limitedDigits.slice(2)}`
      }
      if (limitedDigits.length <= 10) {
        return `(${limitedDigits.slice(0, 2)}) ${limitedDigits.slice(2, 6)}-${limitedDigits.slice(6)}`
      }
      // Celular (11 dígitos)
      return `(${limitedDigits.slice(0, 2)}) ${limitedDigits.slice(2, 7)}-${limitedDigits.slice(7, 11)}`
    }

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const formatted = formatPhoneNumber(e.target.value)
      e.target.value = formatted
      if (props.onChange) {
        props.onChange(e)
      }
    }

    return (
      <div className="w-full">
        {label && (
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            {label} {required && <span className="text-red-500">*</span>}
          </label>
        )}
        <div className="relative">
          {showIcon && (
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <PhoneIcon className="h-4 w-4 text-gray-500 dark:text-gray-400" />
            </div>
          )}
          <input
            {...props}
            ref={ref}
            type="tel"
            onChange={handleChange}
            maxLength={15}
            placeholder={props.placeholder || '(11) 98765-4321'}
            className={`
              w-full rounded-lg border transition-colors
              ${showIcon ? 'pl-10' : 'pl-3'}
              pr-3 py-2.5 text-sm
              ${
                error
                  ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                  : 'border-gray-300 dark:border-gray-600 focus:border-indigo-500 focus:ring-indigo-500'
              }
              bg-white dark:bg-gray-700
              text-gray-900 dark:text-white
              placeholder-gray-400 dark:placeholder-gray-500
              focus:outline-none focus:ring-2 focus:ring-offset-0
              disabled:bg-gray-50 dark:disabled:bg-gray-900
              disabled:text-gray-500 dark:disabled:text-gray-400
              disabled:cursor-not-allowed
              ${className}
            `}
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={error ? `${props.id}-error` : undefined}
          />
        </div>
        {error && (
          <p id={`${props.id}-error`} className="mt-1 text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
      </div>
    )
  }
)

PhoneInput.displayName = 'PhoneInput'

/**
 * Valida se o telefone está no formato brasileiro correto
 * @param phone - Telefone formatado ou não formatado
 * @returns true se válido, false caso contrário
 */
export const validateBrazilianPhone = (phone: string): boolean => {
  const digits = phone.replace(/\D/g, '')
  // Deve ter 10 dígitos (fixo) ou 11 dígitos (celular)
  return digits.length === 10 || digits.length === 11
}

/**
 * Remove a formatação do telefone, mantendo apenas dígitos
 * @param phone - Telefone formatado
 * @returns Apenas dígitos
 */
export const unformatPhone = (phone: string): string => {
  return phone.replace(/\D/g, '')
}
