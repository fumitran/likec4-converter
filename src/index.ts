import 'reflect-metadata';
import express, { Application } from 'express';
import cors from 'cors';
import * as dotenv from 'dotenv';
import { AppDataSource } from './config/database';
import routes from './routes';

// Load environment variables
dotenv.config();

const app: Application = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api', routes);

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'LikeC4 Converter API',
    version: '1.0.0',
    endpoints: {
      health: 'GET /api/health',
      convert: 'POST /api/convert/:systemCode',
    },
  });
});

// Initialize database connection and start server
const startServer = async () => {
  // Try to connect to database, but don't crash if unavailable
  try {
    console.log('Connecting to database...');
    await AppDataSource.initialize();
    console.log('Database connected successfully');
  } catch (error) {
    console.warn('⚠️  Could not connect to database. Running in Excel-only mode.');
    console.warn('   DB-dependent routes will return errors until a connection is available.\n');
  }

  // Start Express server regardless of DB status
  app.listen(PORT, () => {
    console.log(`\n🚀 Server is running on port ${PORT}`);
    console.log(`📍 API URL: http://localhost:${PORT}`);
    console.log(`🏥 Health check: http://localhost:${PORT}/api/health`);
    console.log(`🔄 Convert endpoint: POST http://localhost:${PORT}/api/convert/:systemCode\n`);
  });
};

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('\nShutting down gracefully...');
  if (AppDataSource.isInitialized) {
    await AppDataSource.destroy();
  }
  process.exit(0);
});

// Start the server
startServer();
