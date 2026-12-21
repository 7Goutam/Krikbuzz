import http from 'http';
import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';

const server = http.createServer(app);

let isShuttingDown = false;

const shutdown = async (signal, exitCode = 0) => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`\n${signal} received. Shutting down gracefully...`);

  server.close(async (closeErr) => {
    if (closeErr) {
      console.error('❌ Error closing HTTP server:', closeErr.message);
      exitCode = 1;
    }

    try {
      await disconnectDB();
      console.log('👋 Graceful shutdown complete.');
      process.exit(exitCode);
    } catch (dbErr) {
      console.error('❌ Error disconnecting MongoDB:', dbErr.message);
      process.exit(1);
    }
  });

  // Force exit if connections hang longer than 10 seconds
  setTimeout(() => {
    console.error('⏱️  Forced shutdown after timeout.');
    process.exit(1);
  }, 10_000).unref();
};

const startServer = async () => {
  try {
    await connectDB();

    server.listen(env.port, () => {
      console.log(
        `🚀 Krikbuzz Live server running on http://localhost:${env.port} (${env.nodeEnv})`
      );
      console.log(`🩺 Health check: http://localhost:${env.port}/api/health`);
    });
  } catch (err) {
    console.error('❌ Failed to start server:', err.message);
    process.exit(1);
  }
};

process.on('SIGINT', () => shutdown('SIGINT', 0));
process.on('SIGTERM', () => shutdown('SIGTERM', 0));

process.on('unhandledRejection', (reason) => {
  console.error('❌ Unhandled Promise Rejection:', reason);
  shutdown('unhandledRejection', 1);
});

process.on('uncaughtException', (err) => {
  console.error('❌ Uncaught Exception:', err);
  shutdown('uncaughtException', 1);
});

startServer();
