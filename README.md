# Dynatrace Log Demo Application

A Node.js application designed to continuously generate various types of logs for testing and demonstrating Dynatrace log monitoring capabilities, including Trace to Log functionality.

## Features

- **Multiple Log Formats**: JSON, plain text, and structured logging
- **Four Log Types**:
  - Application logs (info, warning, error levels)
  - HTTP Access logs
  - Performance/Metrics logs
  - Job logs (individual files per job)
- **Job System**: Simulates background jobs with separate log files per job ID
- **Automatic Log Rotation**: Keeps only the 50 most recent job logs
- **Continuous Generation**: Automatically generates logs every 1 minute
- **HTTP API**: Server with endpoints to trigger specific scenarios and exercise distributed tracing
- **Systemd Service**: Runs as a background service on Ubuntu
- **Dynatrace Ready**: Designed to work with Dynatrace OneAgent for full-stack monitoring

## Log Files Generated

All logs are stored in `/opt/dynatrace-log-demo/logs/`:

### Main Log Files
- `application.json.log` - Application logs in JSON format
- `application.txt.log` - Application logs in plain text format
- `structured.log` - Structured business event logs (JSON)
- `access.log` - HTTP access logs (Combined Log Format)
- `performance.log` - Performance and metrics data (JSON)

### Job Log Files
- `jobs/job_*.log` - Individual job execution logs (one file per job)
- Automatically rotated to keep only 50 most recent job logs
- Each job log contains: job start, processing steps, warnings, and completion/failure

## Installation

### Prerequisites

- Ubuntu Linux (tested on Ubuntu 20.04+)
- Root/sudo access
- Internet connection (for Node.js installation if not already installed)

### Installation Steps

1. Download project files
   ```bash
   wget https://github.com/chrisjunkstore/log_demo_app_nodejs/archive/refs/heads/main.zip
   ```

2. Unzip folder
   ```bash
   unzip main.zip
   ```

3. Navigate to the directory and run the installer:
   ```bash
   cd log_demo_app_nodejs-main
   chmod +x install.sh
   sudo ./install.sh
   ```

The installer will:
- Install Node.js and npm (if not already installed)
- Copy files to `/opt/dynatrace-log-demo/`
- Install npm dependencies
- Create the systemd service
- Start the application automatically

## Managing the Service

```bash
# Start the service
sudo systemctl start dynatrace-log-demo

# Stop the service
sudo systemctl stop dynatrace-log-demo

# Restart the service
sudo systemctl restart dynatrace-log-demo

# Check service status
sudo systemctl status dynatrace-log-demo

# View service logs (system journal)
sudo journalctl -u dynatrace-log-demo -f

# Enable service to start on boot (done automatically by installer)
sudo systemctl enable dynatrace-log-demo

# Disable service from starting on boot
sudo systemctl disable dynatrace-log-demo
```

## API Endpoints

The application runs on port 3000 by default.

### Health Check
```bash
curl http://localhost:3000/health
```

### Get Statistics
```bash
curl http://localhost:3000/api/stats
```

### Trigger Manual Log Generation
```bash
curl -X POST http://localhost:3000/api/generate-logs
```

### Trigger Specific Scenarios

Generate error logs:
```bash
curl -X POST http://localhost:3000/api/scenarios/error \
  -H "Content-Type: application/json" \
  -d '{"count": 5}'
```

Generate warning logs:
```bash
curl -X POST http://localhost:3000/api/scenarios/warning \
  -H "Content-Type: application/json" \
  -d '{"count": 5}'
```

Generate performance logs:
```bash
curl -X POST http://localhost:3000/api/scenarios/performance \
  -H "Content-Type: application/json" \
  -d '{"count": 3}'
```

Generate business event logs:
```bash
curl -X POST http://localhost:3000/api/scenarios/business-event \
  -H "Content-Type: application/json" \
  -d '{"count": 10}'
```

Generate background jobs (creates separate log file per job):
```bash
curl -X POST http://localhost:3000/api/scenarios/job \
  -H "Content-Type: application/json" \
  -d '{"count": 5}'
```

This will create 5 jobs, each with its own log file in `logs/jobs/`. Each job:
- Has a unique job ID
- Logs multiple processing steps (5-15 steps per job)
- May include warnings during processing
- Has a 15% chance of failure
- Takes several seconds to complete

### Trace Testing Endpoints

These endpoints are designed to exercise Dynatrace's Trace to Log functionality:

**Slow operation** (simulates a slow request):
```bash
curl "http://localhost:3000/api/slow-operation?delay=3000"
```

**Database query** (simulates database operations with 10% failure rate):
```bash
curl http://localhost:3000/api/database-query
```

**Complex operation** (simulates a multi-step operation for distributed tracing):
```bash
curl http://localhost:3000/api/complex-operation
```

## Dynatrace Integration

### Installing Dynatrace OneAgent

1. Log into your Dynatrace environment
2. Navigate to **Deploy Dynatrace** > **Start Installation** > **Linux**
3. Copy the OneAgent installation command
4. Run it on your Ubuntu machine:
   ```bash
   sudo /bin/sh Dynatrace-OneAgent-Linux-*.sh
   ```

### Verifying Integration

1. After OneAgent installation, wait a few minutes for data to appear
2. In Dynatrace, navigate to **Hosts** and verify your Ubuntu machine appears
3. Navigate to **Services** to see the Node.js application
4. Navigate to **Logs** to see the application logs being ingested

### Using Trace to Log

1. Generate some traces by calling the API endpoints:
   ```bash
   # Generate multiple requests
   for i in {1..10}; do
     curl http://localhost:3000/api/complex-operation
     curl http://localhost:3000/api/database-query
     sleep 1
   done
   ```

2. In Dynatrace, navigate to **Distributed traces**
3. Select a trace from the list
4. Click on a span to see details
5. Look for the "Logs" section to see correlated logs

### Analyzing Log Patterns

The application generates realistic log scenarios:
- 70% INFO level logs
- 20% WARNING level logs
- 10% ERROR level logs

Use Dynatrace's log analysis features to:
- Create log metrics
- Set up log alerts
- Analyze error patterns
- Correlate logs with traces and metrics

### Working with Job Logs

The job system creates individual log files for each background job:

1. **View all job logs**:
   ```bash
   ls -lh /opt/dynatrace-log-demo/logs/jobs/
   ```

2. **Monitor a specific job**:
   ```bash
   tail -f /opt/dynatrace-log-demo/logs/jobs/job_*.log
   ```

3. **Check job statistics** via API:
   ```bash
   curl http://localhost:3000/api/stats | jq '.jobLogs'
   ```

Each job log file contains:
- **Job metadata**: Job ID, type, and configuration
- **Processing steps**: Progress updates with CPU/memory metrics
- **Warnings**: Occasional warnings about slow queries or high resource usage
- **Outcome**: Success or failure status with error details

Job logs are automatically rotated when the count exceeds 50 files, removing the oldest logs first. This prevents disk space issues while maintaining recent history for analysis.

**In Dynatrace**, you can:
- Set up log patterns to detect failing jobs
- Create alerts based on job failure rates
- Analyze job duration trends
- Correlate job logs with system metrics

## Customization

### Change Log Generation Interval

Edit `/opt/dynatrace-log-demo/server.js` and modify:
```javascript
const LOG_INTERVAL = 60000; // Change this value (in milliseconds)
```

Then restart the service:
```bash
sudo systemctl restart dynatrace-log-demo
```

### Change Port

Edit `/etc/systemd/system/dynatrace-log-demo.service` and modify:
```ini
Environment=PORT=8080
```

Then reload and restart:
```bash
sudo systemctl daemon-reload
sudo systemctl restart dynatrace-log-demo
```

### Customize Job Log Rotation

Edit `/opt/dynatrace-log-demo/server.js` and modify:
```javascript
const MAX_JOB_LOG_FILES = 50; // Change this to keep more or fewer job logs
```

Then restart the service:
```bash
sudo systemctl restart dynatrace-log-demo
```

## Troubleshooting

### Service won't start
```bash
# Check service status
sudo systemctl status dynatrace-log-demo

# View detailed logs
sudo journalctl -u dynatrace-log-demo -n 50

# Check if port is already in use
sudo netstat -tlnp | grep 3000
```

### No logs being generated
```bash
# Check if logs directory exists
ls -la /opt/dynatrace-log-demo/logs/

# Check permissions
sudo chown -R ubuntu:ubuntu /opt/dynatrace-log-demo/

# Restart service
sudo systemctl restart dynatrace-log-demo
```

### Logs not appearing in Dynatrace
1. Verify OneAgent is running: `sudo systemctl status oneagent`
2. Check log file permissions (OneAgent needs read access)
3. Verify log monitoring is enabled in Dynatrace settings
4. Check if log files match the paths configured in Dynatrace

## Uninstallation

```bash
# Stop and disable the service
sudo systemctl stop dynatrace-log-demo
sudo systemctl disable dynatrace-log-demo

# Remove service file
sudo rm /etc/systemd/system/dynatrace-log-demo.service

# Reload systemd
sudo systemctl daemon-reload

# Remove application directory
sudo rm -rf /opt/dynatrace-log-demo
```

## Development

To run the application locally for testing:

```bash
# Install dependencies
npm install

# Run the application
node server.js
```

## License

MIT

## Support

For issues with:
- This application: Review the troubleshooting section above
- Dynatrace: Consult the [Dynatrace Documentation](https://docs.dynatrace.com/)
