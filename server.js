const express = require('express');
const morgan = require('morgan');
const fs = require('fs');
const path = require('path');
const { createLogger, format, transports } = require('winston');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());

// Create logs directory if it doesn't exist
const logsDir = path.join(__dirname, 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir);
}

// Create jobs logs directory for job-specific logs
const jobLogsDir = path.join(logsDir, 'jobs');
if (!fs.existsSync(jobLogsDir)) {
  fs.mkdirSync(jobLogsDir);
}

// ======================
// Logger Setup
// ======================

// 1. Application Logger (JSON format)
const appLogger = createLogger({
  level: 'info',
  format: format.combine(
    format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    format.errors({ stack: true }),
    format.json()
  ),
  transports: [
    new transports.File({ filename: path.join(logsDir, 'application.json.log') }),
    new transports.Console()
  ]
});

// 2. Plain Text Logger
const plainTextLogger = createLogger({
  level: 'info',
  format: format.combine(
    format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    format.printf(({ timestamp, level, message, ...meta }) => {
      const metaStr = Object.keys(meta).length ? ` | ${JSON.stringify(meta)}` : '';
      return `[${timestamp}] ${level.toUpperCase()}: ${message}${metaStr}`;
    })
  ),
  transports: [
    new transports.File({ filename: path.join(logsDir, 'application.txt.log') })
  ]
});

// 3. Structured Logger (for business metrics)
const structuredLogger = createLogger({
  level: 'info',
  format: format.combine(
    format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    format.json()
  ),
  transports: [
    new transports.File({ filename: path.join(logsDir, 'structured.log') })
  ]
});

// 4. HTTP Access Logger (Morgan)
const accessLogStream = fs.createWriteStream(
  path.join(logsDir, 'access.log'),
  { flags: 'a' }
);
app.use(morgan('combined', { stream: accessLogStream }));

// 5. Performance/Metrics Logger
const performanceLogger = createLogger({
  level: 'info',
  format: format.combine(
    format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    format.json()
  ),
  transports: [
    new transports.File({ filename: path.join(logsDir, 'performance.log') })
  ]
});

// ======================
// Job System Configuration
// ======================

const MAX_JOB_LOG_FILES = 50; // Maximum number of job log files to keep
const jobLoggers = new Map(); // Cache of job loggers
let jobCounter = 0;

// Job log rotation - removes oldest job logs when limit is reached
function rotateJobLogs() {
  try {
    const files = fs.readdirSync(jobLogsDir)
      .filter(f => f.startsWith('job_') && f.endsWith('.log'))
      .map(f => ({
        name: f,
        path: path.join(jobLogsDir, f),
        mtime: fs.statSync(path.join(jobLogsDir, f)).mtime
      }))
      .sort((a, b) => a.mtime - b.mtime); // Sort by oldest first

    // Remove oldest files if we exceed the limit
    while (files.length >= MAX_JOB_LOG_FILES) {
      const oldestFile = files.shift();
      fs.unlinkSync(oldestFile.path);
      console.log(`[Job Log Rotation] Removed old job log: ${oldestFile.name}`);
    }
  } catch (error) {
    console.error('Error rotating job logs:', error);
  }
}

// Create a logger for a specific job
function createJobLogger(jobId) {
  const logFilePath = path.join(jobLogsDir, `job_${jobId}.log`);

  const jobLogger = createLogger({
    level: 'info',
    format: format.combine(
      format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
      format.json()
    ),
    transports: [
      new transports.File({ filename: logFilePath })
    ]
  });

  jobLoggers.set(jobId, jobLogger);
  return jobLogger;
}

// Get or create a job logger
function getJobLogger(jobId) {
  if (jobLoggers.has(jobId)) {
    return jobLoggers.get(jobId);
  }
  return createJobLogger(jobId);
}

// Cleanup a job logger (close file handles)
function closeJobLogger(jobId) {
  if (jobLoggers.has(jobId)) {
    const logger = jobLoggers.get(jobId);
    logger.close();
    jobLoggers.delete(jobId);
  }
}

// ======================
// Log Generation Functions
// ======================

// Sample data for realistic log generation
const operations = ['userLogin', 'dataFetch', 'paymentProcess', 'fileUpload', 'reportGeneration'];
const userIds = ['user001', 'user002', 'user003', 'user004', 'user005'];
const statusCodes = [200, 201, 400, 404, 500, 503];
const errorMessages = [
  'Connection timeout',
  'Database query failed',
  'Invalid input parameters',
  'Resource not found',
  'Service unavailable',
  'Memory allocation error'
];
const jobTypes = ['ETL', 'DataSync', 'ReportGeneration', 'Backup', 'Migration', 'Analysis'];
const jobStatuses = ['STARTED', 'PROCESSING', 'COMPLETED', 'FAILED'];

function getRandomElement(array) {
  return array[Math.floor(Math.random() * array.length)];
}

function getRandomNumber(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Generate application logs
function generateApplicationLogs() {
  const logLevel = Math.random();
  const operation = getRandomElement(operations);
  const userId = getRandomElement(userIds);

  if (logLevel < 0.7) {
    // INFO - 70%
    const message = `Operation ${operation} completed successfully`;
    appLogger.info(message, { userId, operation, status: 'success' });
    plainTextLogger.info(message, { userId, operation });
  } else if (logLevel < 0.9) {
    // WARNING - 20%
    const message = `Operation ${operation} slow response detected`;
    appLogger.warn(message, { userId, operation, responseTime: getRandomNumber(1000, 3000) });
    plainTextLogger.warn(message, { userId, operation });
  } else {
    // ERROR - 10%
    const errorMessage = getRandomElement(errorMessages);
    const message = `Operation ${operation} failed: ${errorMessage}`;
    appLogger.error(message, { userId, operation, error: errorMessage });
    plainTextLogger.error(message, { userId, operation, error: errorMessage });
  }

  console.log(`[${new Date().toISOString()}] Generated application logs`);
}

// Generate performance/metrics logs
function generatePerformanceLogs() {
  const metrics = {
    timestamp: new Date().toISOString(),
    cpu_usage: (Math.random() * 100).toFixed(2),
    memory_usage: (Math.random() * 100).toFixed(2),
    disk_usage: (Math.random() * 100).toFixed(2),
    active_connections: getRandomNumber(10, 100),
    requests_per_minute: getRandomNumber(50, 500),
    average_response_time: getRandomNumber(50, 500),
    error_rate: (Math.random() * 5).toFixed(2)
  };

  performanceLogger.info('Performance metrics collected', metrics);
  console.log(`[${new Date().toISOString()}] Generated performance logs`);
}

// Generate structured business event logs
function generateStructuredLogs() {
  const event = {
    timestamp: new Date().toISOString(),
    eventType: 'BUSINESS_EVENT',
    eventName: getRandomElement(operations),
    userId: getRandomElement(userIds),
    transactionId: `txn_${Date.now()}_${getRandomNumber(1000, 9999)}`,
    amount: (Math.random() * 1000).toFixed(2),
    currency: 'USD',
    status: Math.random() > 0.1 ? 'SUCCESS' : 'FAILED',
    metadata: {
      source: 'web',
      version: '1.0.0',
      region: 'us-east-1'
    }
  };

  structuredLogger.info('Business event logged', event);
  console.log(`[${new Date().toISOString()}] Generated structured logs`);
}

// Generate job logs - simulates a background job with multiple log entries
async function simulateJob(jobId, jobType) {
  const jobLogger = getJobLogger(jobId);
  const steps = getRandomNumber(5, 15); // Random number of steps
  const shouldFail = Math.random() < 0.15; // 15% failure rate

  try {
    // Job started
    jobLogger.info('Job started', {
      jobId,
      jobType,
      status: 'STARTED',
      totalSteps: steps
    });

    // Simulate job steps
    for (let i = 1; i <= steps; i++) {
      await new Promise(resolve => setTimeout(resolve, getRandomNumber(50, 200)));

      const stepData = {
        jobId,
        jobType,
        status: 'PROCESSING',
        step: i,
        totalSteps: steps,
        progress: ((i / steps) * 100).toFixed(2),
        processedRecords: getRandomNumber(100, 1000),
        memoryUsage: (Math.random() * 100).toFixed(2),
        cpuUsage: (Math.random() * 100).toFixed(2)
      };

      // Randomly add warnings
      if (Math.random() < 0.2) {
        jobLogger.warn('Step warning detected', {
          ...stepData,
          warning: getRandomElement(['Slow query', 'High memory usage', 'Retrying connection'])
        });
      } else {
        jobLogger.info('Step completed', stepData);
      }

      // Fail mid-job if shouldFail is true
      if (shouldFail && i === Math.floor(steps / 2)) {
        throw new Error(getRandomElement(errorMessages));
      }
    }

    // Job completed successfully
    jobLogger.info('Job completed successfully', {
      jobId,
      jobType,
      status: 'COMPLETED',
      totalSteps: steps,
      duration: getRandomNumber(1000, 5000) + 'ms'
    });

    return { status: 'COMPLETED', jobId };

  } catch (error) {
    // Job failed
    jobLogger.error('Job failed', {
      jobId,
      jobType,
      status: 'FAILED',
      error: error.message,
      failedAt: new Date().toISOString()
    });

    return { status: 'FAILED', jobId, error: error.message };

  } finally {
    // Close logger after a delay to ensure all logs are written
    setTimeout(() => {
      closeJobLogger(jobId);
    }, 1000);
  }
}

// Auto-generate jobs periodically
function generateJobLogs() {
  jobCounter++;
  const jobId = `job_${Date.now()}_${String(jobCounter).padStart(4, '0')}`;
  const jobType = getRandomElement(jobTypes);

  // Rotate logs before creating a new job
  rotateJobLogs();

  // Run the job simulation
  simulateJob(jobId, jobType).then(result => {
    console.log(`[${new Date().toISOString()}] Job ${jobId} finished with status: ${result.status}`);
  });

  // Log to main application log
  appLogger.info('New job created', { jobId, jobType });
}

// Combined log generation function
function generateAllLogs() {
  generateApplicationLogs();
  generatePerformanceLogs();
  generateStructuredLogs();
  generateJobLogs();
}

// ======================
// API Endpoints
// ======================

// Health check
app.get('/health', (req, res) => {
  appLogger.info('Health check requested', { endpoint: '/health' });
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// Trigger immediate log generation
app.post('/api/generate-logs', (req, res) => {
  appLogger.info('Manual log generation triggered', { endpoint: '/api/generate-logs' });
  generateAllLogs();
  res.json({ status: 'success', message: 'Logs generated successfully' });
});

// Trigger specific scenarios
app.post('/api/scenarios/:type', (req, res) => {
  const { type } = req.params;
  const { count = 1 } = req.body;

  appLogger.info('Scenario triggered', { endpoint: '/api/scenarios', type, count });

  switch (type) {
    case 'error':
      for (let i = 0; i < count; i++) {
        const errorMessage = getRandomElement(errorMessages);
        appLogger.error(`Simulated error scenario: ${errorMessage}`, {
          userId: getRandomElement(userIds),
          operation: getRandomElement(operations),
          error: errorMessage,
          scenario: 'triggered'
        });
        plainTextLogger.error(`Simulated error: ${errorMessage}`);
      }
      res.json({ status: 'success', message: `Generated ${count} error logs` });
      break;

    case 'warning':
      for (let i = 0; i < count; i++) {
        appLogger.warn('Simulated warning scenario: High resource usage', {
          userId: getRandomElement(userIds),
          cpuUsage: getRandomNumber(80, 99),
          memoryUsage: getRandomNumber(80, 99),
          scenario: 'triggered'
        });
        plainTextLogger.warn('High resource usage detected');
      }
      res.json({ status: 'success', message: `Generated ${count} warning logs` });
      break;

    case 'performance':
      for (let i = 0; i < count; i++) {
        generatePerformanceLogs();
      }
      res.json({ status: 'success', message: `Generated ${count} performance logs` });
      break;

    case 'business-event':
      for (let i = 0; i < count; i++) {
        generateStructuredLogs();
      }
      res.json({ status: 'success', message: `Generated ${count} business event logs` });
      break;

    case 'job':
      const jobIds = [];
      for (let i = 0; i < count; i++) {
        jobCounter++;
        const jobId = `job_${Date.now()}_${String(jobCounter).padStart(4, '0')}`;
        const jobType = getRandomElement(jobTypes);
        jobIds.push(jobId);

        rotateJobLogs();
        simulateJob(jobId, jobType);
        appLogger.info('Manual job triggered', { jobId, jobType });
      }
      res.json({
        status: 'success',
        message: `Created ${count} job(s)`,
        jobIds
      });
      break;

    default:
      appLogger.warn('Unknown scenario type requested', { type });
      res.status(400).json({ status: 'error', message: 'Unknown scenario type' });
  }
});

// Simulate slow endpoint (for trace testing)
app.get('/api/slow-operation', async (req, res) => {
  const startTime = Date.now();
  const delay = req.query.delay || 2000;

  appLogger.info('Slow operation started', { endpoint: '/api/slow-operation', delay });

  await new Promise(resolve => setTimeout(resolve, parseInt(delay)));

  const duration = Date.now() - startTime;
  appLogger.info('Slow operation completed', { endpoint: '/api/slow-operation', duration });

  res.json({
    status: 'success',
    message: 'Operation completed',
    duration: `${duration}ms`
  });
});

// Simulate database operation (for trace testing)
app.get('/api/database-query', async (req, res) => {
  const startTime = Date.now();

  appLogger.info('Database query initiated', { endpoint: '/api/database-query' });

  // Simulate database query time
  await new Promise(resolve => setTimeout(resolve, getRandomNumber(100, 500)));

  const shouldFail = Math.random() < 0.1; // 10% failure rate

  if (shouldFail) {
    const duration = Date.now() - startTime;
    appLogger.error('Database query failed', {
      endpoint: '/api/database-query',
      duration,
      error: 'Connection timeout'
    });
    res.status(500).json({ status: 'error', message: 'Database query failed' });
  } else {
    const duration = Date.now() - startTime;
    appLogger.info('Database query completed', {
      endpoint: '/api/database-query',
      duration,
      rowsReturned: getRandomNumber(1, 100)
    });
    res.json({
      status: 'success',
      data: { recordCount: getRandomNumber(1, 100) },
      duration: `${duration}ms`
    });
  }
});

// Chain of operations (for distributed trace testing)
app.get('/api/complex-operation', async (req, res) => {
  const operationId = `op_${Date.now()}`;

  appLogger.info('Complex operation started', { endpoint: '/api/complex-operation', operationId });

  // Step 1: Validate
  await new Promise(resolve => setTimeout(resolve, 100));
  appLogger.info('Validation completed', { operationId, step: 1 });

  // Step 2: Process
  await new Promise(resolve => setTimeout(resolve, 300));
  appLogger.info('Processing completed', { operationId, step: 2 });

  // Step 3: Store
  await new Promise(resolve => setTimeout(resolve, 200));
  appLogger.info('Storage completed', { operationId, step: 3 });

  // Step 4: Notify
  await new Promise(resolve => setTimeout(resolve, 150));
  appLogger.info('Notification sent', { operationId, step: 4 });

  appLogger.info('Complex operation completed', { endpoint: '/api/complex-operation', operationId });

  res.json({
    status: 'success',
    operationId,
    steps: 4
  });
});

// Get log statistics
app.get('/api/stats', (req, res) => {
  const logFiles = fs.readdirSync(logsDir)
    .filter(f => !fs.statSync(path.join(logsDir, f)).isDirectory())
    .map(file => ({
      name: file,
      size: fs.statSync(path.join(logsDir, file)).size,
      modified: fs.statSync(path.join(logsDir, file)).mtime
    }));

  const jobLogFiles = fs.readdirSync(jobLogsDir).map(file => ({
    name: file,
    size: fs.statSync(path.join(jobLogsDir, file)).size,
    modified: fs.statSync(path.join(jobLogsDir, file)).mtime
  }));

  const stats = {
    timestamp: new Date().toISOString(),
    logsDirectory: logsDir,
    jobLogsDirectory: jobLogsDir,
    intervalMinutes: 1,
    availableScenarios: ['error', 'warning', 'performance', 'business-event', 'job'],
    logFiles,
    jobLogs: {
      directory: 'logs/jobs/',
      count: jobLogFiles.length,
      maxFiles: MAX_JOB_LOG_FILES,
      files: jobLogFiles
    },
    jobCounter
  };

  res.json(stats);
});

// ======================
// Scheduled Log Generation
// ======================

// Generate logs every 1 minute
const LOG_INTERVAL = 60000; // 1 minute in milliseconds

setInterval(() => {
  generateAllLogs();
}, LOG_INTERVAL);

// Initial log generation on startup
setTimeout(() => {
  appLogger.info('Log generation service started', {
    port: PORT,
    logInterval: `${LOG_INTERVAL / 1000} seconds`,
    logsDirectory: logsDir
  });
  generateAllLogs();
}, 2000);

// ======================
// Server Start
// ======================

app.listen(PORT, () => {
  console.log(`========================================`);
  console.log(`Dynatrace Log Demo Application Started`);
  console.log(`========================================`);
  console.log(`Server running on port ${PORT}`);
  console.log(`Logs directory: ${logsDir}`);
  console.log(`Job logs directory: ${jobLogsDir}`);
  console.log(`Log generation interval: Every ${LOG_INTERVAL / 1000} seconds`);
  console.log(`Max job log files: ${MAX_JOB_LOG_FILES}`);
  console.log(`\nAvailable endpoints:`);
  console.log(`  GET  /health`);
  console.log(`  POST /api/generate-logs`);
  console.log(`  POST /api/scenarios/:type (error, warning, performance, business-event, job)`);
  console.log(`  GET  /api/slow-operation`);
  console.log(`  GET  /api/database-query`);
  console.log(`  GET  /api/complex-operation`);
  console.log(`  GET  /api/stats`);
  console.log(`========================================\n`);

  appLogger.info('Application started successfully', {
    port: PORT,
    nodeVersion: process.version,
    platform: process.platform
  });
});

// Graceful shutdown
process.on('SIGTERM', () => {
  appLogger.info('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  appLogger.info('SIGINT received, shutting down gracefully');
  process.exit(0);
});
