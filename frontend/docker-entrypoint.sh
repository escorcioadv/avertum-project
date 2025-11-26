#!/bin/sh
set -e

# Function to substitute environment variables in template
substitute_env_vars() {
    local template_file="/usr/share/nginx/html/env.template.js"
    local output_file="/usr/share/nginx/html/env.js"

    # Default values for environment variables
    # Use same-origin proxy by default so any computador funciona atrás do Nginx
    export VITE_API_URL="${VITE_API_URL:-/api}"
    export VITE_APP_NAME="${VITE_APP_NAME:-Jurídico SaaS}"
    export VITE_APP_VERSION="${VITE_APP_VERSION:-1.0.0}"
    export VITE_SENTRY_DSN="${VITE_SENTRY_DSN:-}"
    export VITE_GA_TRACKING_ID="${VITE_GA_TRACKING_ID:-}"
    export VITE_ENVIRONMENT="${VITE_ENVIRONMENT:-production}"
    export VITE_FEATURE_FLAGS="${VITE_FEATURE_FLAGS:-{}}"
    export VITE_UPLOAD_MAX_SIZE="${VITE_UPLOAD_MAX_SIZE:-10485760}"
    export VITE_RECAPTCHA_SITE_KEY="${VITE_RECAPTCHA_SITE_KEY:-}"
    export VITE_WEBSOCKET_URL="${VITE_WEBSOCKET_URL:-/ws}"

    echo "🔧 Substituting environment variables..."

    # Use envsubst to replace environment variables in template
    envsubst < "$template_file" > "$output_file"

    echo "✅ Environment variables configured"
    echo "📋 Configuration:"
    echo "   API URL: $VITE_API_URL"
    echo "   App Name: $VITE_APP_NAME"
    echo "   Environment: $VITE_ENVIRONMENT"
    echo "   Version: $VITE_APP_VERSION"
}

# Function to validate required environment variables
validate_env() {
    local errors=0

    if [ -z "$VITE_API_URL" ] || [ "$VITE_API_URL" = "undefined" ]; then
        echo "⚠️  Warning: VITE_API_URL not set, using default"
    fi

    if [ -z "$VITE_ENVIRONMENT" ]; then
        echo "⚠️  Warning: VITE_ENVIRONMENT not set, using 'production'"
    fi

    return $errors
}

# Function to setup nginx configuration
setup_nginx() {
    echo "🔧 Setting up nginx configuration..."

    # Ensure nginx directories exist
    mkdir -p /var/log/nginx
    mkdir -p /var/cache/nginx
    mkdir -p /var/run

    # Set proper permissions
    chown -R nginx:nginx /var/log/nginx
    chown -R nginx:nginx /var/cache/nginx
    chown -R nginx:nginx /usr/share/nginx/html

    echo "✅ Nginx configuration ready"
}

# Main execution
main() {
    echo "🚀 Starting Jurídico SaaS Frontend..."

    # Validate environment
    validate_env

    # Setup nginx
    setup_nginx

    # Substitute environment variables
    substitute_env_vars

    echo "🎉 Frontend container ready!"

    # Execute the command passed to the container
    exec "$@"
}

# Run main function
main "$@"