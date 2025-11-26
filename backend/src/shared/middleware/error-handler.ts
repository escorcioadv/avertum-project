import { FastifyInstance, FastifyRequest, FastifyReply, FastifyError } from 'fastify';
import { ZodError } from 'zod';
import {
  AppError,
  isOperationalError,
  getErrorResponse,
  ValidationError,
  DatabaseError,
  NetworkError
} from '../errors';

// Error handler configuration
interface ErrorHandlerConfig {
  includeStackTrace?: boolean;
  logErrors?: boolean;
  sanitizeErrors?: boolean;
  customLogger?: (error: Error, request: FastifyRequest) => void;
}

export const setupErrorHandler = (
  fastify: FastifyInstance,
  config: ErrorHandlerConfig = {}
) => {
  const {
    includeStackTrace = process.env.NODE_ENV === 'development',
    logErrors = true,
    sanitizeErrors = process.env.NODE_ENV === 'production',
    customLogger
  } = config;

  // Global error handler
  fastify.setErrorHandler(async (error: FastifyError, request: FastifyRequest, reply: FastifyReply) => {
    const requestId = request.id;
    const method = request.method;
    const url = request.url;
    const userAgent = request.headers['user-agent'];
    const ip = request.ip;

    // Log error details
    if (logErrors) {
      if (customLogger) {
        customLogger(error, request);
      } else {
        request.log.error({
          error: {
            message: error.message,
            stack: error.stack,
            code: error.code,
            statusCode: error.statusCode
          },
          request: {
            id: requestId,
            method,
            url,
            userAgent,
            ip
          }
        }, `Error occurred: ${error.message}`);
      }
    }

    // Handle different types of errors
    let appError: AppError;

    if (error instanceof AppError) {
      appError = error;
    } else if (error instanceof ZodError) {
      // Convert Zod validation errors
      const validationErrors = error.errors.map(err => ({
        field: err.path.join('.'),
        message: err.message,
        code: err.code
      }));
      appError = new ValidationError('Dados inválidos', validationErrors);
    } else if (error.code === 'FST_JWT_AUTHORIZATION_TOKEN_EXPIRED') {
      appError = new AppError('Token expirado', 401, true, 'TOKEN_EXPIRED');
    } else if (error.code === 'FST_JWT_AUTHORIZATION_TOKEN_INVALID') {
      appError = new AppError('Token inválido', 401, true, 'INVALID_TOKEN');
    } else if (error.code === 'FST_JWT_NO_AUTHORIZATION_IN_HEADER') {
      appError = new AppError('Token de autorização não fornecido', 401, true, 'NO_TOKEN');
    } else if (error.statusCode === 429) {
      appError = new AppError('Muitas requisições. Tente novamente mais tarde.', 429, true, 'RATE_LIMIT');
    } else if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
      appError = new NetworkError('Erro de conexão com serviço externo');
    } else if (error.code?.startsWith('P')) {
      // Prisma errors
      appError = handlePrismaError(error);
    } else if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500) {
      // Client errors
      appError = new AppError(
        sanitizeErrors ? 'Erro na requisição' : error.message,
        error.statusCode,
        true,
        'CLIENT_ERROR'
      );
    } else {
      // Server errors
      appError = new AppError(
        sanitizeErrors ? 'Erro interno do servidor' : error.message,
        500,
        false,
        'INTERNAL_ERROR'
      );
    }

    // Prepare error response
    const errorResponse: any = getErrorResponse(appError);

    // Add stack trace in development
    if (includeStackTrace && error.stack) {
      errorResponse.error.stack = error.stack;
    }

    // Add request context for debugging
    if (includeStackTrace) {
      errorResponse.error.requestId = requestId;
      errorResponse.error.path = url;
      errorResponse.error.method = method;
    }

    // Send error response
    reply.status(appError.statusCode).send(errorResponse);
  });

  // Handle 404 errors (route not found)
  fastify.setNotFoundHandler(async (request: FastifyRequest, reply: FastifyReply) => {
    const error = new AppError(
      `Rota ${request.method} ${request.url} não encontrada`,
      404,
      true,
      'ROUTE_NOT_FOUND'
    );

    const errorResponse = getErrorResponse(error);
    reply.status(404).send(errorResponse);
  });
};

// Handle Prisma-specific errors
function handlePrismaError(error: any): AppError {
  const { code, meta } = error;

  switch (code) {
    case 'P2000':
      return new AppError('Valor muito longo para o campo', 400, true, 'VALUE_TOO_LONG');

    case 'P2001':
      return new AppError('Registro não encontrado', 404, true, 'RECORD_NOT_FOUND');

    case 'P2002':
      const field = meta?.target ? meta.target[0] : 'campo';
      return new AppError(`${field} já existe`, 409, true, 'UNIQUE_CONSTRAINT', { field });

    case 'P2003':
      return new AppError('Violação de chave estrangeira', 400, true, 'FOREIGN_KEY_CONSTRAINT');

    case 'P2004':
      return new AppError('Violação de restrição no banco de dados', 400, true, 'CONSTRAINT_VIOLATION');

    case 'P2014':
      return new AppError('Alteração resultaria em violação de relação', 400, true, 'RELATION_VIOLATION');

    case 'P2025':
      return new AppError('Registro necessário não encontrado', 404, true, 'REQUIRED_RECORD_NOT_FOUND');

    default:
      return new DatabaseError(`Erro na base de dados: ${error.message}`);
  }
}

// Async error wrapper for route handlers
export const asyncHandler = (fn: Function) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      return await fn(request, reply);
    } catch (error) {
      throw error; // Let the global error handler deal with it
    }
  };
};

// Validation error formatter
export const formatValidationError = (error: ZodError) => {
  return error.errors.map(err => ({
    field: err.path.join('.'),
    message: err.message,
    code: err.code,
    value: err.input
  }));
};

// Error logging utilities
export const errorLogger = {
  // Log security-related errors
  security: (error: Error, request: FastifyRequest, details?: any) => {
    request.log.warn({
      type: 'SECURITY_ERROR',
      error: error.message,
      ip: request.ip,
      userAgent: request.headers['user-agent'],
      url: request.url,
      method: request.method,
      details
    }, 'Security error detected');
  },

  // Log business rule violations
  business: (error: Error, request: FastifyRequest, rule?: string) => {
    request.log.info({
      type: 'BUSINESS_RULE_VIOLATION',
      error: error.message,
      rule,
      userId: (request as any).user?.id,
      tenantId: (request as any).user?.tenantId,
      url: request.url,
      method: request.method
    }, 'Business rule violation');
  },

  // Log external service errors
  external: (service: string, error: Error, request: FastifyRequest) => {
    request.log.error({
      type: 'EXTERNAL_SERVICE_ERROR',
      service,
      error: error.message,
      url: request.url,
      method: request.method,
      requestId: request.id
    }, `External service error: ${service}`);
  }
};

// Health check for error handling
export const errorHandlerHealth = {
  check: () => {
    return {
      status: 'healthy',
      timestamp: new Date().toISOString()
    };
  }
};