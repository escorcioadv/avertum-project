import { createApp } from '@/app'

const start = async (): Promise<void> => {
  try {
    const app = await createApp()

    const port = Number(process.env.PORT) || 3001
    const host = process.env.HOST || '0.0.0.0'

    await app.listen({ port, host })

    console.log(`🚀 Server listening on http://${host}:${port}`)
  } catch (error) {
    console.error('❌ Error starting server:', error)
    process.exit(1)
  }
}

// Handle graceful shutdown
const gracefulShutdown = (signal: string) => {
  console.log(`\n📴 Received ${signal}. Shutting down gracefully...`)
  process.exit(0)
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'))
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))

// Start the server
start()
