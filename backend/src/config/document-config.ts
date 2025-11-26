// Configuração do Sistema de Documentos
// Este arquivo centraliza todas as configurações para o módulo de documentos

export interface DocumentConfig {
  // Configurações de PDF
  pdf: {
    maxFileSize: number // bytes
    allowedMimeTypes: string[]
    processingTimeout: number // milliseconds
    engine: 'pdf-lib' | 'puppeteer' | 'pdfkit'
    compression: {
      enabled: boolean
      quality: number // 0-100
    }
  }

  // Configurações de QR Code
  qr: {
    defaultSize: number
    maxSize: number
    allowedFormats: ('png' | 'svg')[]
    cacheEnabled: boolean
    cacheTTL: number // seconds
    errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H'
  }

  // Configurações de Assinatura Digital
  signature: {
    providers: {
      docusign: {
        enabled: boolean
        environment: 'sandbox' | 'production'
        accountId?: string
        integrationKey?: string
        secretKey?: string
        privateKey?: string
        webhookSecret?: string
      }
      clicksign: {
        enabled: boolean
        environment: 'sandbox' | 'production'
        accessToken?: string
        webhookSecret?: string
      }
    }
    defaultProvider: 'docusign' | 'clicksign'
    timeout: number // milliseconds
    maxRetries: number
  }

  // Configurações de Storage
  storage: {
    provider: 'local' | 's3' | 'gcs' | 'azure'
    local: {
      basePath: string
      publicUrl: string
    }
    s3: {
      bucket?: string
      region?: string
      accessKeyId?: string
      secretAccessKey?: string
    }
    gcs: {
      bucket?: string
      projectId?: string
      keyFilename?: string
    }
    azure: {
      containerName?: string
      accountName?: string
      accountKey?: string
    }
  }

  // Configurações de Template
  templates: {
    maxTemplatesPerTenant: number
    allowedFileTypes: string[]
    defaultCategory: string
    categories: string[]
    versioningEnabled: boolean
    maxVersions: number
  }

  // Configurações de Links
  links: {
    baseUrl: string
    defaultExpirationDays: number
    maxExpirationDays: number
    tokenLength: number
    allowAnonymous: boolean
    captcha: {
      enabled: boolean
      provider: 'google' | 'cloudflare' | 'mock'
      siteKey?: string
      secretKey?: string
    }
  }

  // Configurações de Validação
  validation: {
    maxFieldsPerForm: number
    maxFieldNameLength: number
    maxFieldValueLength: number
    allowedFieldTypes: string[]
    requiredFieldValidation: boolean
  }

  // Configurações de Email
  email: {
    enabled: boolean
    templates: {
      documentReady: string
      signatureRequest: string
      signatureCompleted: string
      linkExpiring: string
    }
    sender: {
      name: string
      email: string
    }
  }

  // Configurações de Analytics
  analytics: {
    enabled: boolean
    trackFormSubmissions: boolean
    trackSignatureEvents: boolean
    trackQRCodeScans: boolean
    retention: {
      days: number
      aggregateOldData: boolean
    }
  }

  // Configurações de Rate Limiting
  rateLimit: {
    enabled: boolean
    public: {
      windowMs: number
      max: number
    }
    authenticated: {
      windowMs: number
      max: number
    }
  }
}

// Configuração padrão
export const defaultDocumentConfig: DocumentConfig = {
  pdf: {
    maxFileSize: 10 * 1024 * 1024, // 10MB
    allowedMimeTypes: ['application/pdf'],
    processingTimeout: 30000, // 30 seconds
    engine: 'pdf-lib',
    compression: {
      enabled: true,
      quality: 80,
    },
  },

  qr: {
    defaultSize: 200,
    maxSize: 1000,
    allowedFormats: ['png', 'svg'],
    cacheEnabled: true,
    cacheTTL: 3600, // 1 hour
    errorCorrectionLevel: 'M',
  },

  signature: {
    providers: {
      docusign: {
        enabled: process.env.DOCUSIGN_ENABLED === 'true',
        environment: (process.env.DOCUSIGN_ENVIRONMENT as 'sandbox' | 'production') || 'sandbox',
        accountId: process.env.DOCUSIGN_ACCOUNT_ID,
        integrationKey: process.env.DOCUSIGN_INTEGRATION_KEY,
        secretKey: process.env.DOCUSIGN_SECRET_KEY,
        privateKey: process.env.DOCUSIGN_PRIVATE_KEY,
        webhookSecret: process.env.DOCUSIGN_WEBHOOK_SECRET,
      },
      clicksign: {
        enabled: process.env.CLICKSIGN_ENABLED === 'true',
        environment: (process.env.CLICKSIGN_ENVIRONMENT as 'sandbox' | 'production') || 'sandbox',
        accessToken: process.env.CLICKSIGN_ACCESS_TOKEN,
        webhookSecret: process.env.CLICKSIGN_WEBHOOK_SECRET,
      },
    },
    defaultProvider:
      (process.env.DEFAULT_SIGNATURE_PROVIDER as 'docusign' | 'clicksign') || 'docusign',
    timeout: 60000, // 1 minute
    maxRetries: 3,
  },

  storage: {
    provider: (process.env.STORAGE_PROVIDER as 'local' | 's3' | 'gcs' | 'azure') || 'local',
    local: {
      basePath: process.env.STORAGE_LOCAL_PATH || './uploads',
      publicUrl: process.env.STORAGE_PUBLIC_URL || 'http://localhost:3000/uploads',
    },
    s3: {
      bucket: process.env.AWS_S3_BUCKET,
      region: process.env.AWS_REGION,
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
    gcs: {
      bucket: process.env.GCS_BUCKET,
      projectId: process.env.GCS_PROJECT_ID,
      keyFilename: process.env.GCS_KEY_FILENAME,
    },
    azure: {
      containerName: process.env.AZURE_CONTAINER_NAME,
      accountName: process.env.AZURE_ACCOUNT_NAME,
      accountKey: process.env.AZURE_ACCOUNT_KEY,
    },
  },

  templates: {
    maxTemplatesPerTenant: parseInt(process.env.MAX_TEMPLATES_PER_TENANT || '50', 10),
    allowedFileTypes: ['pdf'],
    defaultCategory: 'general',
    categories: ['contract', 'form', 'agreement', 'consent', 'general'],
    versioningEnabled: true,
    maxVersions: 10,
  },

  links: {
    baseUrl: process.env.APP_BASE_URL || 'http://localhost:3000',
    defaultExpirationDays: parseInt(process.env.DEFAULT_LINK_EXPIRATION_DAYS || '30', 10),
    maxExpirationDays: parseInt(process.env.MAX_LINK_EXPIRATION_DAYS || '365', 10),
    tokenLength: 32,
    allowAnonymous: process.env.ALLOW_ANONYMOUS_SUBMISSIONS === 'true',
    captcha: {
      enabled: process.env.CAPTCHA_ENABLED === 'true',
      provider: (process.env.CAPTCHA_PROVIDER as 'google' | 'cloudflare' | 'mock') || 'mock',
      siteKey: process.env.CAPTCHA_SITE_KEY,
      secretKey: process.env.CAPTCHA_SECRET_KEY,
    },
  },

  validation: {
    maxFieldsPerForm: 50,
    maxFieldNameLength: 100,
    maxFieldValueLength: 1000,
    allowedFieldTypes: [
      'text',
      'email',
      'number',
      'date',
      'select',
      'radio',
      'checkbox',
      'textarea',
    ],
    requiredFieldValidation: true,
  },

  email: {
    enabled: process.env.EMAIL_ENABLED === 'true',
    templates: {
      documentReady: 'document-ready',
      signatureRequest: 'signature-request',
      signatureCompleted: 'signature-completed',
      linkExpiring: 'link-expiring',
    },
    sender: {
      name: process.env.EMAIL_SENDER_NAME || 'Jurídico SaaS',
      email: process.env.EMAIL_SENDER_ADDRESS || 'noreply@juridico-saas.com',
    },
  },

  analytics: {
    enabled: process.env.ANALYTICS_ENABLED === 'true',
    trackFormSubmissions: true,
    trackSignatureEvents: true,
    trackQRCodeScans: true,
    retention: {
      days: parseInt(process.env.ANALYTICS_RETENTION_DAYS || '365', 10),
      aggregateOldData: true,
    },
  },

  rateLimit: {
    enabled: process.env.RATE_LIMIT_ENABLED === 'true',
    public: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 100, // requests per window
    },
    authenticated: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 1000, // requests per window
    },
  },
}

// Função para carregar configuração com validação
export function loadDocumentConfig(overrides?: Partial<DocumentConfig>): DocumentConfig {
  const config = { ...defaultDocumentConfig, ...overrides }

  // Validações básicas
  if (config.pdf.maxFileSize <= 0) {
    throw new Error('PDF max file size must be greater than 0')
  }

  if (config.qr.defaultSize <= 0 || config.qr.maxSize <= 0) {
    throw new Error('QR code sizes must be greater than 0')
  }

  if (config.links.defaultExpirationDays <= 0 || config.links.maxExpirationDays <= 0) {
    throw new Error('Link expiration days must be greater than 0')
  }

  if (config.templates.maxTemplatesPerTenant <= 0) {
    throw new Error('Max templates per tenant must be greater than 0')
  }

  // Validar providers de assinatura
  const enabledProviders = Object.entries(config.signature.providers).filter(
    ([_, provider]) => provider.enabled
  )

  if (enabledProviders.length === 0) {
    console.warn('⚠️ No signature providers enabled. Signature functionality will be limited.')
  }

  console.log('📋 Document configuration loaded:', {
    pdfEngine: config.pdf.engine,
    storageProvider: config.storage.provider,
    signatureProviders: enabledProviders.map(([name]) => name),
    defaultProvider: config.signature.defaultProvider,
    analyticsEnabled: config.analytics.enabled,
    rateLimitEnabled: config.rateLimit.enabled,
  })

  return config
}

// Exportar configuração carregada
export const documentConfig = loadDocumentConfig()

// Utility functions
export const getSignatureProvider = (provider?: string) => {
  const selectedProvider = provider || documentConfig.signature.defaultProvider
  const providerConfig =
    documentConfig.signature.providers[
      selectedProvider as keyof typeof documentConfig.signature.providers
    ]

  if (!providerConfig?.enabled) {
    throw new Error(`Signature provider '${selectedProvider}' is not enabled`)
  }

  return { name: selectedProvider, config: providerConfig }
}

export const getStorageConfig = () => {
  const provider = documentConfig.storage.provider
  const config = documentConfig.storage[provider]

  return { provider, config }
}

export const isFeatureEnabled = (
  feature: keyof Pick<DocumentConfig, 'email' | 'analytics' | 'rateLimit'>
) => {
  return documentConfig[feature].enabled
}

export const getMaxFileSize = () => documentConfig.pdf.maxFileSize
export const getMaxTemplates = () => documentConfig.templates.maxTemplatesPerTenant
export const getDefaultExpiration = () => documentConfig.links.defaultExpirationDays
