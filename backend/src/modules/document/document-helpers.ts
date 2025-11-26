/**
 * Document Helpers
 *
 * Centralized helper functions for document module to ensure consistency
 * across the application when handling document data structures.
 */

import type { DocumentField } from './document-types'

/**
 * Normalize document fields from various formats to standard array format
 *
 * The fields can come from the database in different formats:
 * - Array format: [{name: "campo", type: "text", label: "..."}]
 * - Object format: {"campo": {type: "text", label: "..."}}
 *
 * This function ensures we always work with the array format internally.
 *
 * @param fields - Fields in any supported format (array, object, or undefined)
 * @returns Normalized array of DocumentField objects
 *
 * @example
 * // From object format
 * const fields = {"dente": {type: "text", label: "Número"}}
 * const normalized = normalizeDocumentFields(fields)
 * // Result: [{name: "dente", type: "text", label: "Número", required: false, ...}]
 *
 * @example
 * // From array format (pass-through)
 * const fields = [{name: "dente", type: "text", label: "Número"}]
 * const normalized = normalizeDocumentFields(fields)
 * // Result: same array
 */
export function normalizeDocumentFields(fields: any): DocumentField[] {
  // Already in array format - return as is
  if (Array.isArray(fields)) {
    return fields
  }

  // Object format - convert to array
  if (fields && typeof fields === 'object') {
    return Object.entries(fields).map(([name, field]: [string, any]) => ({
      name,
      type: field.type,
      label: field.label,
      required: field.required || false,
      placeholder: field.placeholder || '',
      options: field.options || [],
    }))
  }

  // Invalid or missing fields - return empty array
  return []
}

/**
 * Validate that fields array has the minimum required structure
 *
 * @param fields - Fields array to validate
 * @returns Object with validation result and errors
 */
export function validateDocumentFields(fields: any[]): {
  isValid: boolean
  errors: string[]
} {
  const errors: string[] = []

  if (!Array.isArray(fields)) {
    errors.push('Fields must be an array')
    return { isValid: false, errors }
  }

  if (fields.length === 0) {
    errors.push('At least one field is required')
    return { isValid: false, errors }
  }

  fields.forEach((field, index) => {
    if (!field.name || typeof field.name !== 'string') {
      errors.push(`Field at index ${index} missing required property: name`)
    }
    if (!field.type || typeof field.type !== 'string') {
      errors.push(`Field at index ${index} missing required property: type`)
    }
    if (!field.label || typeof field.label !== 'string') {
      errors.push(`Field at index ${index} missing required property: label`)
    }
  })

  return {
    isValid: errors.length === 0,
    errors,
  }
}

/**
 * Convert array format back to object format for database storage
 *
 * Some parts of the system may need to store fields as objects.
 * This function performs the reverse conversion.
 *
 * @param fields - Fields in array format
 * @returns Fields in object format
 */
export function fieldsArrayToObject(fields: DocumentField[]): Record<string, any> {
  const result: Record<string, any> = {}

  for (const field of fields) {
    const { name, ...fieldData } = field
    result[name] = fieldData
  }

  return result
}
