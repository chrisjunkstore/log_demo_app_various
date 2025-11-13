# Dynatrace Web Server & Syslog Log Demo

A Node.js application designed to continuously generate realistic logs from various web servers and network devices for testing and demonstrating Dynatrace log monitoring capabilities.

## Features

- **Multiple Log Formats**: Apache, Nginx, IIS, and Syslog
- **Four Service Categories**:
  - **Web Servers**: Apache HTTP Server, Nginx, IIS
  - **Network Devices**: Firewall, Router, Switch
  - **Network Services**: DHCP, VPN
- **Realistic Log Patterns**: Weighted status codes, varied error messages, authentic log formats
- **Continuous Generation**: Automatically generates logs every 30 seconds
- **HTTP API**: Server with endpoints to trigger specific log types and scenarios
- **Systemd Service**: Runs as a background service on Linux
- **Dynatrace Ready**: Designed to work with Dynatrace OneAgent for full-stack monitoring

## Log Files Generated

All logs are stored in organized subdirectories under `./logs/`:

### Apache HTTP Server
- `logs/apache/access.log` - Access logs in Apache Combined Log Format
- `logs/apache/error.log` - Error logs with varying severity levels

### Nginx
- `logs/nginx/access.log` - Access logs in Nginx Combined format with request time
- `logs/nginx/error.log` - Error logs with upstream failures, SSL errors, etc.

### IIS (Internet Information Services)
- `logs/iis/u_ex[YYYYMMDD].log` - Access logs in W3C Extended Log Format

### Syslog
- `logs/syslog/messages.log` - Combined syslog from multiple sources:
  - Firewall logs (connection accept/drop/reject)
  - Router logs (BGP, OSPF, interface status)
  - Switch logs (port status, VLAN, spanning tree)
  - DHCP server logs (lease assignments)
  - VPN gateway logs (OpenVPN connections)

## Log Formats

### Apache Access Log Example
```
192.168.1.100 - - [13/Nov/2025:14:32:15 +0000] "GET /index.html HTTP/1.1" 200 4523 "https://www.google.com/" "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
```

### Nginx Access Log Example
```
10.0.0.50 - - [2025/11/13 14:32:15] "POST /api/users HTTP/1.1" 200 8934 "-" "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36" 0.234
```

### IIS Log Example (W3C Format)
```
2025-11-13 14:32:15 192.168.1.101 GET /products.html id=123 80 - 203.0.113.45 Mozilla/5.0... https://example.com/ 200 0 0 145
```

### Syslog Examples

**Firewall:**
```
Nov 13 14:32:15 firewall-01 FIREWALL: warning: DROP TCP 203.0.113.45:54321 -> 192.168.1.100:22
```

**Router:**
```
Nov 13 14:32:15 router-core-01 %BGP-5-ADJCHANGE: neighbor 10.0.0.1 Up
```

**Switch:**
```
Nov 13 14:32:15 switch-access-01 %LINK-3-UPDOWN: Interface GigabitEthernet1/0/1, changed state to up
```

## Installation

### Prerequisites

- Node.js (v14 or higher)
- npm
- Linux (for systemd service) or Windows/macOS (for local development)

### Quick Start

1. Clone or download this repository:
   ```bash
   git clone <repository-url>
   cd log_demo_app_various
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Run the application:
   ```bash
   node server.js
   ```

The application will start generating logs every 30 seconds in the `./logs/` directory.

### Linux Installation (Systemd Service)

1. Navigate to the project directory and run the installer:
   ```bash
   chmod +x install.sh
   sudo ./install.sh
   ```

The installer will:
- Install Node.js and npm (if not already installed)
- Copy files to `/opt/dynatrace-webserver-syslog-demo/`
- Install npm dependencies
- Create the systemd service
- Start the application automatically

## Managing the Service

```bash
# Start the service
sudo systemctl start dynatrace-webserver-syslog-demo

# Stop the service
sudo systemctl stop dynatrace-webserver-syslog-demo

# Restart the service
sudo systemctl restart dynatrace-webserver-syslog-demo

# Check service status
sudo systemctl status dynatrace-webserver-syslog-demo

# View service logs (system journal)
sudo journalctl -u dynatrace-webserver-syslog-demo -f

# Enable service to start on boot (done automatically by installer)
sudo systemctl enable dynatrace-webserver-syslog-demo

# Disable service from starting on boot
sudo systemctl disable dynatrace-webserver-syslog-demo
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

Returns information about all log files, their locations, and available log generators.

### Trigger Manual Log Generation (All Types)
```bash
curl -X POST http://localhost:3000/api/generate-logs
```

### Trigger Specific Log Types

Generate Apache access logs:
```bash
curl -X POST http://localhost:3000/api/generate/apache-access \
  -H "Content-Type: application/json" \
  -d '{"count": 100}'
```

Generate Apache error logs:
```bash
curl -X POST http://localhost:3000/api/generate/apache-error \
  -H "Content-Type: application/json" \
  -d '{"count": 20}'
```

Generate Nginx access logs:
```bash
curl -X POST http://localhost:3000/api/generate/nginx-access \
  -H "Content-Type: application/json" \
  -d '{"count": 100}'
```

Generate Nginx error logs:
```bash
curl -X POST http://localhost:3000/api/generate/nginx-error \
  -H "Content-Type: application/json" \
  -d '{"count": 20}'
```

Generate IIS logs:
```bash
curl -X POST http://localhost:3000/api/generate/iis \
  -H "Content-Type: application/json" \
  -d '{"count": 100}'
```

Generate firewall logs:
```bash
curl -X POST http://localhost:3000/api/generate/firewall \
  -H "Content-Type: application/json" \
  -d '{"count": 50}'
```

Generate router logs:
```bash
curl -X POST http://localhost:3000/api/generate/router \
  -H "Content-Type: application/json" \
  -d '{"count": 30}'
```

Generate switch logs:
```bash
curl -X POST http://localhost:3000/api/generate/switch \
  -H "Content-Type: application/json" \
  -d '{"count": 30}'
```

Generate DHCP logs:
```bash
curl -X POST http://localhost:3000/api/generate/dhcp \
  -H "Content-Type: application/json" \
  -d '{"count": 25}'
```

Generate VPN logs:
```bash
curl -X POST http://localhost:3000/api/generate/vpn \
  -H "Content-Type: application/json" \
  -d '{"count": 15}'
```

### Available Log Types
- `apache-access` - Apache HTTP access logs
- `apache-error` - Apache HTTP error logs
- `nginx-access` - Nginx access logs
- `nginx-error` - Nginx error logs
- `iis` - IIS W3C format logs
- `firewall` - Firewall syslog entries
- `router` - Router syslog entries
- `switch` - Switch syslog entries
- `dhcp` - DHCP server logs
- `vpn` - VPN gateway logs

## Dynatrace Integration

### Installing Dynatrace OneAgent

1. Log into your Dynatrace environment
2. Navigate to **Deploy Dynatrace** > **Start Installation** > **Linux**
3. Copy the OneAgent installation command
4. Run it on your server:
   ```bash
   sudo /bin/sh Dynatrace-OneAgent-Linux-*.sh
   ```

### Configuring Log Monitoring

#### Option 1: Automatic Log Detection
Dynatrace OneAgent automatically detects and monitors common log file locations. Ensure your log files are in standard locations or configure custom paths.

#### Option 2: Custom Log Sources

1. In Dynatrace, navigate to **Settings** > **Log Monitoring** > **Log sources and storage**
2. Add custom log sources for each log type:

**Apache Logs:**
- Path: `/opt/dynatrace-webserver-syslog-demo/logs/apache/*.log`
- Format: Auto-detect or Apache Combined

**Nginx Logs:**
- Path: `/opt/dynatrace-webserver-syslog-demo/logs/nginx/*.log`
- Format: Auto-detect or Nginx Combined

**IIS Logs:**
- Path: `/opt/dynatrace-webserver-syslog-demo/logs/iis/*.log`
- Format: IIS W3C Extended

**Syslog:**
- Path: `/opt/dynatrace-webserver-syslog-demo/logs/syslog/messages.log`
- Format: Syslog

### Verifying Integration

1. After OneAgent installation, wait a few minutes for data to appear
2. In Dynatrace, navigate to **Hosts** and verify your server appears
3. Navigate to **Logs** to see the logs being ingested
4. Use the log viewer to filter by:
   - Log source (Apache, Nginx, IIS, Syslog)
   - Severity level
   - Content (IP addresses, status codes, error messages)

### Creating Log Metrics and Alerts

#### Example: Alert on Apache 500 Errors

1. Navigate to **Settings** > **Log Monitoring** > **Log metrics**
2. Create a new metric:
   - Name: `apache_500_errors`
   - Query: `content="500" AND log.source="apache"`
   - Measure: Occurrence count
3. Navigate to **Settings** > **Anomaly Detection** > **Metric events**
4. Create alert based on the metric

#### Example: Monitor Firewall Drops

1. Create log metric:
   - Name: `firewall_drops`
   - Query: `content="DROP" AND log.source="syslog"`
   - Measure: Occurrence count
2. Set up alerting for unusual spike in dropped connections

### Log Analysis Use Cases

**Web Server Analysis:**
- Track HTTP status code distribution
- Identify slow-performing URLs
- Detect authentication failures
- Monitor error rates by endpoint

**Network Security:**
- Monitor firewall accept/drop ratios
- Detect potential port scanning
- Track VPN connection patterns
- Analyze failed authentication attempts

**Infrastructure Monitoring:**
- Router BGP/OSPF neighbor changes
- Switch port flapping
- DHCP lease exhaustion
- Link up/down events

## Customization

### Change Log Generation Interval

Edit `server.js` and modify:
```javascript
const LOG_INTERVAL = 30000; // Change this value (in milliseconds)
```

Default is 30 seconds (30000ms).

### Change Port

Set the `PORT` environment variable:
```bash
PORT=8080 node server.js
```

Or for systemd service, edit `/etc/systemd/system/dynatrace-webserver-syslog-demo.service`:
```ini
Environment=PORT=8080
```

Then reload and restart:
```bash
sudo systemctl daemon-reload
sudo systemctl restart dynatrace-webserver-syslog-demo
```

### Add Custom Log Patterns

Edit `server.js` and add your custom patterns to the respective arrays:

```javascript
// Add custom URLs
const urls = [
  '/', '/index.html', '/your-custom-url', ...
];

// Add custom error messages
const errorMessages = [
  'Your custom error message', ...
];

// Add custom syslog messages
const messages = [
  'Your custom syslog message', ...
];
```

### Adjust Log Volume

Modify the `generateAllLogs()` function in `server.js` to control how many logs are generated per cycle:

```javascript
// Generate more Apache logs
for (let i = 0; i < getRandomNumber(5, 10); i++) {  // Changed from (1, 3)
  generateApacheAccessLog();
}
```

## Log Statistics

### HTTP Status Code Distribution
- 70% - 200 (Success)
- 15% - 304 (Not Modified)
- 5% - 301 (Moved Permanently)
- 4% - 404 (Not Found)
- 3% - 403 (Forbidden)
- 2% - 500 (Internal Server Error)
- 1% - 503 (Service Unavailable)

### Syslog Generation Frequency (per cycle)
- Firewall: 100% (always generated)
- Router: 50%
- Switch: 50%
- DHCP: 30%
- VPN: 20%

### Error Log Generation
- Apache errors: 30% of cycles
- Nginx errors: 30% of cycles

## Troubleshooting

### Service won't start
```bash
# Check service status
sudo systemctl status dynatrace-webserver-syslog-demo

# View detailed logs
sudo journalctl -u dynatrace-webserver-syslog-demo -n 50

# Check if port is already in use
sudo netstat -tlnp | grep 3000
```

### No logs being generated
```bash
# Check if logs directory exists
ls -la logs/

# Check file permissions
ls -la logs/apache/
ls -la logs/nginx/
ls -la logs/iis/
ls -la logs/syslog/

# Check application is running
ps aux | grep node

# Manually trigger log generation
curl -X POST http://localhost:3000/api/generate-logs
```

### Logs not appearing in Dynatrace
1. Verify OneAgent is running: `sudo systemctl status oneagent`
2. Check log file permissions (OneAgent needs read access)
3. Verify log monitoring is enabled in Dynatrace settings
4. Check if log file paths match Dynatrace configuration
5. Review OneAgent logs: `/var/log/dynatrace/oneagent/`

### High disk usage
The application includes **automatic log rotation**:
- Logs are automatically rotated when they reach **100 MB**
- Up to **5 rotated backup files** are kept per log type
- Rotation checks happen every **5 minutes**
- Rotated files are named with `.1`, `.2`, `.3` etc. suffixes

You can customize rotation settings in `server.js`:
```javascript
const MAX_LOG_SIZE_MB = 100;  // Maximum size before rotation
const MAX_LOG_FILES = 5;      // Number of backups to keep
```

For additional system-level rotation using `logrotate`, create `/etc/logrotate.d/dynatrace-webserver-syslog-demo`:
```
/opt/dynatrace-webserver-syslog-demo/logs/*/*.log* {
    daily
    rotate 7
    compress
    missingok
    notifempty
    create 0644 ubuntu ubuntu
}
```

## Uninstallation

```bash
# Stop and disable the service
sudo systemctl stop dynatrace-webserver-syslog-demo
sudo systemctl disable dynatrace-webserver-syslog-demo

# Remove service file
sudo rm /etc/systemd/system/dynatrace-webserver-syslog-demo.service

# Reload systemd
sudo systemctl daemon-reload

# Remove application directory
sudo rm -rf /opt/dynatrace-webserver-syslog-demo
```

## Development

To run the application locally for testing:

```bash
# Install dependencies
npm install

# Run the application
node server.js

# The application will create logs in ./logs/
# Access the API at http://localhost:3000
```

## Example Log Monitoring Queries (Dynatrace)

### Find all 5xx errors across web servers
```
status >= 500 AND status < 600
```

### Monitor firewall drops from specific IP
```
content="DROP" AND content="203.0.113.45"
```

### Track BGP neighbor changes
```
content="BGP" AND content="ADJCHANGE"
```

### Find VPN authentication failures
```
log.source="syslog" AND content="openvpn" AND (content="auth" OR content="fail")
```

### Identify slow Nginx requests
```
log.source="nginx" AND request_time > 1.0
```

## License

MIT

## Support

For issues with:
- This application: Open an issue on the repository
- Dynatrace: Consult the [Dynatrace Documentation](https://docs.dynatrace.com/)

## Contributing

Feel free to submit issues and enhancement requests!
