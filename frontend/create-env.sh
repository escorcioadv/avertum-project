#!/bin/bash
# Script para criar env.js após build

cat > dist/env.js << 'ENVJS'
// Runtime environment configuration
window.ENV = {
  VITE_API_URL: '/api',
  VITE_APP_NAME: 'Jurídico SaaS',
  VITE_ENVIRONMENT: 'production',
  VITE_VERSION: '1.0.0'
};
ENVJS

echo "✅ env.js criado em dist/"
