import { FastifyRequest, FastifyReply } from 'fastify';
import { z, ZodError, ZodSchema } from 'zod';

// Custom error class for validation errors
export class ValidationError extends Error {
  public statusCode: number;
  public errors: Array<{
    field: string;
    message: string;
    code: string;
  }>;

  constructor(errors: ZodError) {
    super('Dados inválidos');
    this.name = 'ValidationError';
    this.statusCode = 400;
    this.errors = errors.errors.map(err => ({
      field: err.path.join('.'),
      message: err.message,
      code: err.code
    }));
  }
}

// Validation middleware factory
export function validate(schema: {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
  headers?: ZodSchema;
}) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      // Validate request body
      if (schema.body && request.body) {
        request.body = schema.body.parse(request.body);
      }

      // Validate query parameters
      if (schema.query && request.query) {
        request.query = schema.query.parse(request.query);
      }

      // Validate route parameters
      if (schema.params && request.params) {
        request.params = schema.params.parse(request.params);
      }

      // Validate headers
      if (schema.headers && request.headers) {
        request.headers = schema.headers.parse(request.headers);
      }
    } catch (error) {
      if (error instanceof ZodError) {
        throw new ValidationError(error);
      }
      throw error;
    }
  };
}

// Validation schemas for common patterns
export const commonSchemas = {
  // UUID parameter validation
  uuidParam: z.object({
    id: z.string().uuid('ID deve ser um UUID válido')
  }),

  // Pagination query validation
  pagination: z.object({
    page: z.string().transform(val => parseInt(val, 10)).pipe(
      z.number().int().min(1, 'Página deve ser um número positivo')
    ).optional().default('1'),
    limit: z.string().transform(val => parseInt(val, 10)).pipe(
      z.number().int().min(1).max(100, 'Limite deve estar entre 1 e 100')
    ).optional().default('10'),
    sort: z.enum(['asc', 'desc']).optional().default('desc'),
    sortBy: z.string().optional()
  }),

  // Date range query validation
  dateRange: z.object({
    startDate: z.string().datetime('Data de início inválida').optional(),
    endDate: z.string().datetime('Data de fim inválida').optional()
  }).refine(data => {
    if (data.startDate && data.endDate) {
      return new Date(data.startDate) <= new Date(data.endDate);
    }
    return true;
  }, {
    message: 'Data de início deve ser anterior à data de fim'
  }),

  // Search query validation
  search: z.object({
    q: z.string().min(1, 'Termo de busca é obrigatório').max(100, 'Termo muito longo').optional(),
    filter: z.string().optional()
  }),

  // File upload validation
  fileUpload: z.object({
    filename: z.string().min(1, 'Nome do arquivo é obrigatório'),
    mimetype: z.string().min(1, 'Tipo do arquivo é obrigatório'),
    size: z.number().max(10 * 1024 * 1024, 'Arquivo muito grande (máximo 10MB)')
  })
};

// Sanitization utilities
export const sanitize = {
  // Remove HTML tags and dangerous characters
  html: (input: string): string => {
    return input
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<[^>]*>/g, '')
      .trim();
  },

  // Normalize phone number
  phone: (input: string): string => {
    return input.replace(/\D/g, '');
  },

  // Normalize CNPJ
  cnpj: (input: string): string => {
    return input.replace(/\D/g, '');
  },

  // Normalize email
  email: (input: string): string => {
    return input.toLowerCase().trim();
  }
};

// Validation helper functions
export const validationHelpers = {
  // Check if CNPJ is valid
  isValidCNPJ: (cnpj: string): boolean => {
    const cleanCNPJ = cnpj.replace(/\D/g, '');

    if (cleanCNPJ.length !== 14) return false;

    // CNPJ validation algorithm
    let sum = 0;
    let pos = 5;

    for (let i = 0; i < 12; i++) {
      sum += parseInt(cleanCNPJ.charAt(i)) * pos--;
      if (pos < 2) pos = 9;
    }

    let result = sum % 11 < 2 ? 0 : 11 - sum % 11;
    if (result !== parseInt(cleanCNPJ.charAt(12))) return false;

    sum = 0;
    pos = 6;

    for (let i = 0; i < 13; i++) {
      sum += parseInt(cleanCNPJ.charAt(i)) * pos--;
      if (pos < 2) pos = 9;
    }

    result = sum % 11 < 2 ? 0 : 11 - sum % 11;
    return result === parseInt(cleanCNPJ.charAt(13));
  },

  // Check if CPF is valid
  isValidCPF: (cpf: string): boolean => {
    const cleanCPF = cpf.replace(/\D/g, '');

    if (cleanCPF.length !== 11) return false;
    if (/^(\d)\1{10}$/.test(cleanCPF)) return false;

    let sum = 0;
    for (let i = 0; i < 9; i++) {
      sum += parseInt(cleanCPF.charAt(i)) * (10 - i);
    }

    let result = (sum * 10) % 11;
    if (result === 10 || result === 11) result = 0;
    if (result !== parseInt(cleanCPF.charAt(9))) return false;

    sum = 0;
    for (let i = 0; i < 10; i++) {
      sum += parseInt(cleanCPF.charAt(i)) * (11 - i);
    }

    result = (sum * 10) % 11;
    if (result === 10 || result === 11) result = 0;
    return result === parseInt(cleanCPF.charAt(10));
  }
};

// Custom Zod refinements
export const customRefinements = {
  cnpj: z.string().refine(validationHelpers.isValidCNPJ, 'CNPJ inválido'),
  cpf: z.string().refine(validationHelpers.isValidCPF, 'CPF inválido')
};