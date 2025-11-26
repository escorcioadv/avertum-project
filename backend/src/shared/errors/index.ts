// Custom error classes for better error handling

export class AppError extends Error {
  public statusCode: number;
  public isOperational: boolean;
  public code?: string;
  public details?: any;

  constructor(
    message: string,
    statusCode: number = 500,
    isOperational: boolean = true,
    code?: string,
    details?: any
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.code = code;
    this.details = details;

    Error.captureStackTrace(this, this.constructor);
  }
}

// Authentication and authorization errors
export class AuthenticationError extends AppError {
  constructor(message: string = 'Token de autenticação inválido') {
    super(message, 401, true, 'AUTHENTICATION_ERROR');
  }
}

export class AuthorizationError extends AppError {
  constructor(message: string = 'Acesso negado') {
    super(message, 403, true, 'AUTHORIZATION_ERROR');
  }
}

export class TokenExpiredError extends AppError {
  constructor(message: string = 'Token expirado') {
    super(message, 401, true, 'TOKEN_EXPIRED');
  }
}

// Resource errors
export class NotFoundError extends AppError {
  constructor(resource: string = 'Recurso', id?: string) {
    const message = id
      ? `${resource} com ID ${id} não encontrado`
      : `${resource} não encontrado`;
    super(message, 404, true, 'NOT_FOUND');
  }
}

export class ConflictError extends AppError {
  constructor(message: string = 'Conflito de dados') {
    super(message, 409, true, 'CONFLICT');
  }
}

export class DuplicateError extends AppError {
  constructor(field: string, value: string) {
    super(`${field} '${value}' já existe`, 409, true, 'DUPLICATE_ERROR', { field, value });
  }
}

// Validation errors
export class ValidationError extends AppError {
  constructor(
    message: string = 'Dados inválidos',
    details?: Array<{ field: string; message: string; code: string }>
  ) {
    super(message, 400, true, 'VALIDATION_ERROR', details);
  }
}

export class BadRequestError extends AppError {
  constructor(message: string = 'Requisição inválida') {
    super(message, 400, true, 'BAD_REQUEST');
  }
}

// Business logic errors
export class BusinessRuleError extends AppError {
  constructor(message: string, rule?: string) {
    super(message, 422, true, 'BUSINESS_RULE_ERROR', { rule });
  }
}

export class PlanLimitExceededError extends AppError {
  constructor(feature: string, limit: number) {
    super(
      `Limite do plano excedido para ${feature}. Limite atual: ${limit}`,
      402,
      true,
      'PLAN_LIMIT_EXCEEDED',
      { feature, limit }
    );
  }
}

export class TenantSuspendedError extends AppError {
  constructor(message: string = 'Conta suspensa') {
    super(message, 403, true, 'TENANT_SUSPENDED');
  }
}

// External service errors
export class ExternalServiceError extends AppError {
  constructor(service: string, message: string = 'Serviço indisponível') {
    super(`${service}: ${message}`, 503, true, 'EXTERNAL_SERVICE_ERROR', { service });
  }
}

export class DatabaseError extends AppError {
  constructor(message: string = 'Erro na base de dados') {
    super(message, 500, false, 'DATABASE_ERROR');
  }
}

export class NetworkError extends AppError {
  constructor(message: string = 'Erro de rede') {
    super(message, 500, false, 'NETWORK_ERROR');
  }
}

// Rate limiting
export class RateLimitError extends AppError {
  constructor(message: string = 'Muitas requisições. Tente novamente mais tarde.') {
    super(message, 429, true, 'RATE_LIMIT_EXCEEDED');
  }
}

// File and upload errors
export class FileUploadError extends AppError {
  constructor(message: string = 'Erro no upload do arquivo') {
    super(message, 400, true, 'FILE_UPLOAD_ERROR');
  }
}

export class FileSizeError extends AppError {
  constructor(maxSize: number) {
    super(
      `Arquivo muito grande. Tamanho máximo: ${maxSize / (1024 * 1024)}MB`,
      413,
      true,
      'FILE_SIZE_ERROR',
      { maxSize }
    );
  }
}

export class UnsupportedFileTypeError extends AppError {
  constructor(allowedTypes: string[]) {
    super(
      `Tipo de arquivo não suportado. Tipos permitidos: ${allowedTypes.join(', ')}`,
      415,
      true,
      'UNSUPPORTED_FILE_TYPE',
      { allowedTypes }
    );
  }
}

// Email errors
export class EmailDeliveryError extends AppError {
  constructor(message: string = 'Erro no envio de email') {
    super(message, 500, true, 'EMAIL_DELIVERY_ERROR');
  }
}

// AI service errors
export class AIServiceError extends AppError {
  constructor(message: string = 'Erro no serviço de IA') {
    super(message, 503, true, 'AI_SERVICE_ERROR');
  }
}

// PDF processing errors
export class PDFProcessingError extends AppError {
  constructor(message: string = 'Erro no processamento do PDF') {
    super(message, 500, true, 'PDF_PROCESSING_ERROR');
  }
}

// Signature service errors
export class SignatureServiceError extends AppError {
  constructor(provider: string, message: string = 'Erro no serviço de assinatura') {
    super(`${provider}: ${message}`, 503, true, 'SIGNATURE_SERVICE_ERROR', { provider });
  }
}

// Webhook errors
export class WebhookValidationError extends AppError {
  constructor(message: string = 'Webhook inválido') {
    super(message, 400, true, 'WEBHOOK_VALIDATION_ERROR');
  }
}

// Queue errors
export class QueueError extends AppError {
  constructor(queue: string, message: string = 'Erro na fila') {
    super(`Fila ${queue}: ${message}`, 500, true, 'QUEUE_ERROR', { queue });
  }
}

// Cache errors
export class CacheError extends AppError {
  constructor(message: string = 'Erro no cache') {
    super(message, 500, true, 'CACHE_ERROR');
  }
}

// Helper functions to check error types
export const isOperationalError = (error: Error): boolean => {
  if (error instanceof AppError) {
    return error.isOperational;
  }
  return false;
};

export const getErrorResponse = (error: AppError) => {
  return {
    error: {
      message: error.message,
      code: error.code,
      statusCode: error.statusCode,
      details: error.details,
      timestamp: new Date().toISOString()
    }
  };
};

// Error codes mapping for i18n
export const ERROR_CODES = {
  // Authentication
  AUTHENTICATION_ERROR: 'auth.invalid_token',
  AUTHORIZATION_ERROR: 'auth.access_denied',
  TOKEN_EXPIRED: 'auth.token_expired',

  // Resources
  NOT_FOUND: 'resource.not_found',
  CONFLICT: 'resource.conflict',
  DUPLICATE_ERROR: 'resource.duplicate',

  // Validation
  VALIDATION_ERROR: 'validation.invalid_data',
  BAD_REQUEST: 'validation.bad_request',

  // Business
  BUSINESS_RULE_ERROR: 'business.rule_violation',
  PLAN_LIMIT_EXCEEDED: 'business.plan_limit',
  TENANT_SUSPENDED: 'business.tenant_suspended',

  // External
  EXTERNAL_SERVICE_ERROR: 'external.service_error',
  DATABASE_ERROR: 'external.database_error',
  NETWORK_ERROR: 'external.network_error',

  // Rate limiting
  RATE_LIMIT_EXCEEDED: 'rate_limit.exceeded',

  // Files
  FILE_UPLOAD_ERROR: 'file.upload_error',
  FILE_SIZE_ERROR: 'file.size_error',
  UNSUPPORTED_FILE_TYPE: 'file.unsupported_type'
} as const;