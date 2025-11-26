# Document Module - Jurídico SaaS

## Overview

The Document Module provides a complete solution for document template management, dynamic form generation, PDF processing, and digital signature integration for dental clinics. This module enables clinics to create professional documents, collect patient information through shareable links, and manage digital signatures.

## Features

### 📋 Template Management
- Upload and manage PDF templates with AcroForm fields
- Automatic field detection and validation
- Template categorization and versioning
- Multi-tenant isolation with plan-based limits

### 🔗 Dynamic Link Generation
- Generate unique, secure links for document completion
- Configurable expiration dates
- Anonymous or authenticated access
- CAPTCHA protection for public forms

### 📄 PDF Processing
- Automatic PDF field analysis using pdf-lib
- Dynamic form generation from PDF fields
- Real-time form validation
- PDF form filling and generation

### 📱 QR Code Integration
- Generate QR codes for easy document access
- Customizable styling and branding
- SVG and PNG format support
- Analytics and scan tracking

### ✍️ Digital Signatures
- Integration with DocuSign and ClickSign
- Multi-provider support with fallback
- Webhook handling for status updates
- Signature tracking and analytics

### 📊 Analytics & Monitoring
- Document submission tracking
- Signature completion rates
- QR code scan analytics
- Performance monitoring

## Architecture

```
src/modules/document/
├── document.service.ts      # Core business logic
├── document.routes.ts       # API endpoints
├── document.types.ts        # TypeScript definitions
└── README.md               # This file

src/shared/services/
├── pdf-processing.service.ts # PDF analysis and processing
├── qr.service.ts            # QR code generation
└── signature.service.ts     # Digital signature providers

src/config/
└── document.config.ts       # Configuration management
```

## API Endpoints

### Template Management
- `POST /api/documents/templates` - Upload new template
- `GET /api/documents/templates` - List templates
- `GET /api/documents/templates/:id` - Get template details
- `PUT /api/documents/templates/:id` - Update template
- `DELETE /api/documents/templates/:id` - Delete template

### Link Management
- `POST /api/documents/links` - Create document link
- `GET /api/documents/links` - List links
- `GET /api/documents/links/:id` - Get link details
- `PUT /api/documents/links/:id` - Update link
- `DELETE /api/documents/links/:id` - Delete link

### Public Access
- `GET /public/documents/:token` - Access document form
- `POST /public/documents/:token/submit` - Submit form data
- `GET /public/documents/:token/download` - Download completed document

### Signature Management
- `POST /api/documents/:id/sign` - Initiate signature process
- `GET /api/documents/:id/signature-status` - Check signature status
- `POST /webhooks/signature/:provider` - Signature webhooks

## Configuration

The module is configured through `/src/config/document.config.ts`:

```typescript
import { documentConfig } from '@/config/document.config';

// Access configuration
const maxFileSize = documentConfig.pdf.maxFileSize;
const signatureProvider = documentConfig.signature.defaultProvider;
```

### Environment Variables

```bash
# PDF Processing
PDF_MAX_FILE_SIZE=10485760
PDF_PROCESSING_TIMEOUT=30000

# QR Codes
QR_DEFAULT_SIZE=200
QR_CACHE_ENABLED=true

# Digital Signatures
DOCUSIGN_ENABLED=true
DOCUSIGN_ENVIRONMENT=sandbox
DOCUSIGN_ACCOUNT_ID=your_account_id
DOCUSIGN_INTEGRATION_KEY=your_integration_key
DOCUSIGN_SECRET_KEY=your_secret_key

CLICKSIGN_ENABLED=true
CLICKSIGN_ENVIRONMENT=sandbox
CLICKSIGN_ACCESS_TOKEN=your_access_token

# Storage
STORAGE_PROVIDER=local
STORAGE_LOCAL_PATH=./uploads
STORAGE_PUBLIC_URL=http://localhost:3000/uploads

# Links
APP_BASE_URL=http://localhost:3000
DEFAULT_LINK_EXPIRATION_DAYS=30
ALLOW_ANONYMOUS_SUBMISSIONS=true

# Security
CAPTCHA_ENABLED=true
CAPTCHA_PROVIDER=mock
RATE_LIMIT_ENABLED=true

# Analytics
ANALYTICS_ENABLED=true
ANALYTICS_RETENTION_DAYS=365
```

## Usage Examples

### Creating a Template

```typescript
import { documentService } from '@/modules/document/document.service';

const template = await documentService.createTemplate(tenantId, {
  name: 'Contrato de Tratamento',
  description: 'Contrato padrão para tratamentos odontológicos',
  category: 'contract',
  pdfFile: pdfBuffer, // PDF file buffer
  fields: [
    {
      name: 'patient_name',
      type: 'text',
      label: 'Nome do Paciente',
      required: true
    },
    {
      name: 'treatment_type',
      type: 'select',
      label: 'Tipo de Tratamento',
      options: ['Limpeza', 'Restauração', 'Canal'],
      required: true
    }
  ]
});
```

### Creating a Document Link

```typescript
const link = await documentService.createLink(tenantId, {
  templateId: template.id,
  name: 'Contrato - João Silva',
  description: 'Link para preenchimento do contrato',
  expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
  settings: {
    allowAnonymous: true,
    requireCaptcha: true,
    redirectAfterSubmission: 'https://clinica.com/obrigado'
  }
});

// Link will be: https://yourdomain.com/documents/fill/{link.token}
```

### Processing Form Submission

```typescript
// This happens automatically when form is submitted via public endpoint
const submission = await documentService.submitDocument(token, {
  'patient_name': 'João Silva',
  'treatment_type': 'Restauração',
  'date': '2024-01-15'
});

// Document is automatically generated and can be downloaded
```

### Initiating Digital Signature

```typescript
const signatureRequest = await documentService.signDocument(
  documentId,
  tenantId,
  {
    documentId,
    provider: 'docusign',
    signers: [
      {
        name: 'João Silva',
        email: 'joao@email.com',
        role: 'Patient'
      },
      {
        name: 'Dr. Maria Santos',
        email: 'dra.maria@clinica.com',
        role: 'Dentist'
      }
    ],
    signatureOptions: {
      expirationDays: 7,
      message: 'Por favor, assine o contrato de tratamento'
    }
  }
);
```

## Testing

Run the comprehensive test suite:

```bash
# Build the project
npm run build

# Run document system tests
npx tsx src/test-document-system.ts
```

The test covers:
- Template creation and management
- PDF processing and field detection
- Link generation and form creation
- Document submission and PDF generation
- QR code generation
- Digital signature integration
- Analytics and monitoring

## Security Considerations

### Template Isolation
- All templates are isolated by tenant
- Plan-based limits prevent abuse
- File type validation and size limits

### Link Security
- Cryptographically secure tokens
- Configurable expiration dates
- CAPTCHA protection for public access
- Rate limiting on form submissions

### Data Validation
- Server-side field validation
- SQL injection prevention
- XSS protection in form fields
- File upload security

### Digital Signatures
- Webhook signature verification
- Secure provider API integration
- Audit trail for all signature events

## Performance Optimization

### Caching
- QR code generation caching
- Template metadata caching
- PDF processing result caching

### Asynchronous Processing
- Background PDF processing
- Async signature provider calls
- Queue-based document generation

### Database Optimization
- Indexed queries for performance
- Pagination for large datasets
- Efficient tenant data isolation

## Monitoring & Analytics

### Metrics Tracked
- Document creation and completion rates
- Template usage statistics
- Signature completion rates
- QR code scan analytics
- Performance metrics (processing times)

### Error Handling
- Comprehensive error logging
- Provider fallback mechanisms
- Graceful degradation
- User-friendly error messages

## Integration Points

### External Services
- **DocuSign API**: Enterprise signature solution
- **ClickSign API**: Brazilian signature provider
- **Email Service**: Notification delivery
- **Storage Providers**: S3, GCS, Azure, Local
- **Analytics**: Custom tracking system

### Internal Dependencies
- **Tenant Module**: Multi-tenant isolation
- **Auth Module**: User authentication
- **Email Service**: Notifications
- **File Service**: Upload handling

## Troubleshooting

### Common Issues

**PDF Processing Fails**
- Check PDF file format and size
- Verify pdf-lib compatibility
- Review processing timeout settings

**Signature Provider Errors**
- Validate API credentials
- Check provider environment settings
- Review webhook configuration

**Link Access Issues**
- Verify token validity and expiration
- Check tenant isolation
- Review CAPTCHA configuration

**Performance Issues**
- Monitor PDF processing times
- Check database query performance
- Review caching configuration

### Debug Mode

Enable debug logging:

```bash
LOG_LEVEL=debug npm start
```

This will provide detailed information about:
- PDF processing steps
- API calls to signature providers
- Template and link operations
- Form validation details

## Future Enhancements

### Planned Features
- [ ] Advanced PDF template designer
- [ ] Batch document processing
- [ ] Document workflow automation
- [ ] Advanced analytics dashboard
- [ ] Mobile app integration
- [ ] Additional signature providers
- [ ] Document versioning and history
- [ ] Advanced form field types
- [ ] Integration with Brazilian e-CPF/e-CNPJ

### API Versioning
The current API is v1. Future versions will maintain backward compatibility through proper versioning strategies.