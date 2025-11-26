module.exports = {
  apps: [
    {
      name: 'avertum-backend',
      cwd: '/var/www/avertum/backend',
      script: 'dist/src/server.js',
      interpreter: 'node',
      env: {
        NODE_ENV: 'production',
        PORT: '3001',
        DATABASE_URL: 'postgresql://postgres:vagfHqv6J6iI6SiikzFVHgvRAQG1WGopFLOyfGy5KAA=@localhost:5432/juridico_saas?schema=public',
        EMAIL_PROVIDER: 'sendgrid',
      },
      autorestart: true,
      watch: false,
      max_restarts: 10,
      restart_delay: 3000,
    },
  ],
}


