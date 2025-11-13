const express = require('express');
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

// Create subdirectories for different log types
const logDirs = {
  apache: path.join(logsDir, 'apache'),
  nginx: path.join(logsDir, 'nginx'),
  iis: path.join(logsDir, 'iis'),
  syslog: path.join(logsDir, 'syslog')
};

Object.values(logDirs).forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir);
  }
});

// ======================
// Log Rotation Configuration
// ======================

const MAX_LOG_SIZE_MB = 100; // Maximum log file size in MB
const MAX_LOG_FILES = 5; // Maximum number of rotated log files to keep
const MAX_LOG_SIZE_BYTES = MAX_LOG_SIZE_MB * 1024 * 1024;

// Track active log streams
let logStreams = {
  apacheAccess: null,
  apacheError: null,
  nginxAccess: null,
  nginxError: null,
  iisAccess: null,
  syslog: null
};

// ======================
// Helper Functions
// ======================

function getRandomElement(array) {
  return array[Math.floor(Math.random() * array.length)];
}

function getRandomNumber(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function getWeightedStatusCode() {
  const rand = Math.random();
  if (rand < 0.70) return 200;
  if (rand < 0.85) return 304;
  if (rand < 0.90) return 301;
  if (rand < 0.94) return 404;
  if (rand < 0.97) return 403;
  if (rand < 0.99) return 500;
  return 503;
}

function formatDate(date = new Date()) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = String(date.getDate()).padStart(2, '0');
  const month = months[date.getMonth()];
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');

  return `${day}/${month}/${year}:${hours}:${minutes}:${seconds} +0000`;
}

function formatNginxDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');

  return `${year}/${month}/${day} ${hours}:${minutes}:${seconds}`;
}

function formatIISDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');

  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

function getIISDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}${month}${day}`;
}

function formatSyslogDate(date = new Date()) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = months[date.getMonth()];
  const day = String(date.getDate()).padStart(2, ' ');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');

  return `${month} ${day} ${hours}:${minutes}:${seconds}`;
}

// ======================
// Log Rotation Functions
// ======================

function rotateLogFile(logPath, maxFiles) {
  try {
    // Check if file exists and size
    if (!fs.existsSync(logPath)) {
      return false;
    }

    const stats = fs.statSync(logPath);
    if (stats.size < MAX_LOG_SIZE_BYTES) {
      return false;
    }

    console.log(`[LOG ROTATION] Rotating ${logPath} (size: ${(stats.size / 1024 / 1024).toFixed(2)} MB)`);

    // Remove oldest backup if we're at max
    const oldestBackup = `${logPath}.${maxFiles}`;
    if (fs.existsSync(oldestBackup)) {
      fs.unlinkSync(oldestBackup);
    }

    // Shift existing backups
    for (let i = maxFiles - 1; i >= 1; i--) {
      const oldFile = `${logPath}.${i}`;
      const newFile = `${logPath}.${i + 1}`;
      if (fs.existsSync(oldFile)) {
        fs.renameSync(oldFile, newFile);
      }
    }

    // Rotate current log to .1
    fs.renameSync(logPath, `${logPath}.1`);

    return true;
  } catch (error) {
    console.error(`[LOG ROTATION] Error rotating ${logPath}:`, error.message);
    return false;
  }
}

function createOrRotateStream(streamKey, logPath) {
  // Close existing stream if it exists
  if (logStreams[streamKey]) {
    logStreams[streamKey].end();
    logStreams[streamKey] = null;
  }

  // Check if rotation is needed
  rotateLogFile(logPath, MAX_LOG_FILES);

  // Create new stream
  logStreams[streamKey] = fs.createWriteStream(logPath, { flags: 'a' });
  return logStreams[streamKey];
}

// Initialize log streams
function initializeLogStreams() {
  logStreams.apacheAccess = createOrRotateStream(
    'apacheAccess',
    path.join(logDirs.apache, 'access.log')
  );

  logStreams.apacheError = createOrRotateStream(
    'apacheError',
    path.join(logDirs.apache, 'error.log')
  );

  logStreams.nginxAccess = createOrRotateStream(
    'nginxAccess',
    path.join(logDirs.nginx, 'access.log')
  );

  logStreams.nginxError = createOrRotateStream(
    'nginxError',
    path.join(logDirs.nginx, 'error.log')
  );

  logStreams.iisAccess = createOrRotateStream(
    'iisAccess',
    path.join(logDirs.iis, 'u_ex' + getIISDateString() + '.log')
  );

  logStreams.syslog = createOrRotateStream(
    'syslog',
    path.join(logDirs.syslog, 'messages.log')
  );
}

// Initialize streams on startup
initializeLogStreams();

// Check for rotation every 5 minutes
setInterval(() => {
  console.log('[LOG ROTATION] Checking log files for rotation...');
  initializeLogStreams();
}, 5 * 60 * 1000); // 5 minutes

// Application logger for internal use
const appLogger = createLogger({
  level: 'info',
  format: format.combine(
    format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    format.json()
  ),
  transports: [
    new transports.Console()
  ]
});

// ======================
// Sample Data
// ======================

const ipAddresses = [
  '192.168.1.100', '192.168.1.101', '10.0.0.50', '172.16.0.25',
  '203.0.113.45', '198.51.100.78', '192.0.2.123'
];

const userAgents = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1',
  'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.144 Mobile Safari/537.36'
];

const urls = [
  '/', '/index.html', '/about.html', '/contact.html', '/products.html',
  '/api/users', '/api/products', '/api/orders', '/login', '/dashboard',
  '/images/logo.png', '/css/style.css', '/js/app.js', '/favicon.ico',
  '/admin', '/search', '/cart', '/checkout'
];

const referers = [
  '-', 'https://www.google.com/', 'https://www.bing.com/',
  'https://example.com/', 'https://www.facebook.com/'
];

const httpMethods = ['GET', 'POST', 'PUT', 'DELETE', 'HEAD'];
const protocols = ['HTTP/1.1', 'HTTP/1.0', 'HTTP/2.0'];

// Syslog facilities and severities
const syslogFacilities = {
  firewall: 'FIREWALL',
  router: 'ROUTER',
  switch: 'SWITCH',
  dhcp: 'DHCPD',
  vpn: 'VPN'
};

const syslogSeverities = ['emerg', 'alert', 'crit', 'err', 'warning', 'notice', 'info', 'debug'];

const firewallActions = ['ACCEPT', 'DROP', 'REJECT'];
const protocols_fw = ['TCP', 'UDP', 'ICMP', 'ESP'];

// ======================
// Helper Functions
// ======================

function getRandomElement(array) {
  return array[Math.floor(Math.random() * array.length)];
}

function getRandomNumber(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function getWeightedStatusCode() {
  const rand = Math.random();
  if (rand < 0.70) return 200;
  if (rand < 0.85) return 304;
  if (rand < 0.90) return 301;
  if (rand < 0.94) return 404;
  if (rand < 0.97) return 403;
  if (rand < 0.99) return 500;
  return 503;
}

function formatDate(date = new Date()) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = String(date.getDate()).padStart(2, '0');
  const month = months[date.getMonth()];
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');

  return `${day}/${month}/${year}:${hours}:${minutes}:${seconds} +0000`;
}

function formatNginxDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');

  return `${year}/${month}/${day} ${hours}:${minutes}:${seconds}`;
}

function formatIISDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');

  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

function getIISDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}${month}${day}`;
}

function formatSyslogDate(date = new Date()) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = months[date.getMonth()];
  const day = String(date.getDate()).padStart(2, ' ');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');

  return `${month} ${day} ${hours}:${minutes}:${seconds}`;
}

// ======================
// Apache Log Generators
// ======================

function generateApacheAccessLog() {
  const ip = getRandomElement(ipAddresses);
  const method = getRandomElement(httpMethods);
  const url = getRandomElement(urls);
  const protocol = getRandomElement(protocols);
  const statusCode = getWeightedStatusCode();
  const bytes = statusCode === 200 ? getRandomNumber(500, 50000) :
                statusCode === 304 ? 0 : getRandomNumber(200, 2000);
  const referer = getRandomElement(referers);
  const userAgent = getRandomElement(userAgents);
  const timestamp = formatDate();

  // Apache Combined Log Format
  const logLine = `${ip} - - [${timestamp}] "${method} ${url} ${protocol}" ${statusCode} ${bytes} "${referer}" "${userAgent}"\n`;

  logStreams.apacheAccess.write(logLine);
}

function generateApacheErrorLog() {
  const errorMessages = [
    'File does not exist',
    'client denied by server configuration',
    'script not found or unable to stat',
    'Premature end of script headers',
    'Invalid method in request',
    'request failed: error reading the headers',
    'Directory index forbidden by Options directive',
    'Negotiation: discovered file(s) matching request'
  ];

  const levels = ['error', 'warn', 'notice', 'info'];
  const level = getRandomElement(levels);
  const message = getRandomElement(errorMessages);
  const client = getRandomElement(ipAddresses);
  const date = new Date();

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const dayName = dayNames[date.getDay()];
  const monthName = monthNames[date.getMonth()];
  const day = String(date.getDate()).padStart(2, '0');
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');

  const timestamp = `${dayName} ${monthName} ${day} ${hours}:${minutes}:${seconds}.${String(date.getMilliseconds()).padStart(6, '0')} ${year}`;

  const logLine = `[${timestamp}] [${level}] [client ${client}] ${message}\n`;

  logStreams.apacheError.write(logLine);
}

// ======================
// Nginx Log Generators
// ======================

function generateNginxAccessLog() {
  const ip = getRandomElement(ipAddresses);
  const method = getRandomElement(httpMethods);
  const url = getRandomElement(urls);
  const protocol = getRandomElement(protocols);
  const statusCode = getWeightedStatusCode();
  const bytes = statusCode === 200 ? getRandomNumber(500, 50000) :
                statusCode === 304 ? 0 : getRandomNumber(200, 2000);
  const referer = getRandomElement(referers);
  const userAgent = getRandomElement(userAgents);
  const timestamp = formatNginxDate();
  const requestTime = (Math.random() * 2).toFixed(3);

  // Nginx Combined Log Format
  const logLine = `${ip} - - [${timestamp}] "${method} ${url} ${protocol}" ${statusCode} ${bytes} "${referer}" "${userAgent}" ${requestTime}\n`;

  logStreams.nginxAccess.write(logLine);
}

function generateNginxErrorLog() {
  const errorMessages = [
    'connect() failed (111: Connection refused) while connecting to upstream',
    'upstream timed out (110: Connection timed out) while reading response header from upstream',
    'no live upstreams while connecting to upstream',
    'SSL_do_handshake() failed (SSL: error:14094410:SSL routines:ssl3_read_bytes:sslv3 alert handshake failure)',
    'open() "/var/www/html/favicon.ico" failed (2: No such file or directory)',
    'directory index of "/var/www/html/" is forbidden',
    'limiting requests, excess: 5.123 by zone "one", client',
    'access forbidden by rule, client'
  ];

  const levels = ['error', 'warn', 'notice', 'info', 'crit'];
  const level = getRandomElement(levels);
  const message = getRandomElement(errorMessages);
  const client = getRandomElement(ipAddresses);
  const timestamp = formatNginxDate();
  const pid = getRandomNumber(1000, 9999);
  const tid = getRandomNumber(1000, 9999);

  const logLine = `${timestamp} [${level}] ${pid}#${tid}: *${getRandomNumber(1, 1000)} ${message}, client: ${client}, server: example.com, request: "GET ${getRandomElement(urls)} HTTP/1.1", host: "example.com"\n`;

  logStreams.nginxError.write(logLine);
}

// ======================
// IIS Log Generator
// ======================

function generateIISLog() {
  const date = formatIISDate();
  const ip = getRandomElement(ipAddresses);
  const method = getRandomElement(httpMethods);
  const url = getRandomElement(urls);
  const query = Math.random() > 0.7 ? `id=${getRandomNumber(1, 1000)}` : '-';
  const port = 80;
  const username = '-';
  const clientIP = getRandomElement(ipAddresses);
  const userAgent = getRandomElement(userAgents);
  const referer = getRandomElement(referers);
  const statusCode = getWeightedStatusCode();
  const substatus = 0;
  const win32Status = 0;
  const timeTaken = getRandomNumber(10, 5000);

  // W3C Extended Log Format
  const logLine = `${date} ${ip} ${method} ${url} ${query} ${port} ${username} ${clientIP} ${userAgent} ${referer} ${statusCode} ${substatus} ${win32Status} ${timeTaken}\n`;

  logStreams.iisAccess.write(logLine);
}

// ======================
// Syslog Generators
// ======================

function generateFirewallLog() {
  const action = getRandomElement(firewallActions);
  const srcIP = getRandomElement(ipAddresses);
  const dstIP = getRandomElement(ipAddresses);
  const protocol = getRandomElement(protocols_fw);
  const srcPort = getRandomNumber(1024, 65535);
  const dstPort = getRandomElement([22, 80, 443, 3389, 8080, 3306, 5432]);
  const timestamp = formatSyslogDate();
  const hostname = 'firewall-01';
  const severity = action === 'DROP' ? 'warning' : 'info';

  const logLine = `${timestamp} ${hostname} ${syslogFacilities.firewall}: ${severity}: ${action} ${protocol} ${srcIP}:${srcPort} -> ${dstIP}:${dstPort}\n`;

  logStreams.syslog.write(logLine);
}

function generateRouterLog() {
  const messages = [
    'BGP-5-ADJCHANGE: neighbor 10.0.0.1 Up',
    'BGP-5-ADJCHANGE: neighbor 10.0.0.1 Down',
    'OSPF-5-ADJCHG: Process 1, Nbr 10.0.0.2 on GigabitEthernet0/0 from LOADING to FULL',
    'LINK-3-UPDOWN: Interface GigabitEthernet0/1, changed state to up',
    'LINK-3-UPDOWN: Interface GigabitEthernet0/1, changed state to down',
    'LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet0/1, changed state to up',
    'SYS-5-CONFIG_I: Configured from console by admin on vty0',
    'SEC_LOGIN-5-LOGIN_SUCCESS: Login Success [user: admin] [Source: 192.168.1.50] at 00:00:00 UTC'
  ];

  const timestamp = formatSyslogDate();
  const hostname = 'router-core-01';
  const message = getRandomElement(messages);

  const logLine = `${timestamp} ${hostname} %${message}\n`;

  logStreams.syslog.write(logLine);
}

function generateSwitchLog() {
  const messages = [
    'LINK-3-UPDOWN: Interface GigabitEthernet1/0/1, changed state to up',
    'LINK-3-UPDOWN: Interface GigabitEthernet1/0/5, changed state to down',
    'LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet1/0/1, changed state to up',
    'SPANTREE-7-PORTDEL_SUCCESS: Port Gi1/0/10 deleted from VLAN 10',
    'PM-4-ERR_DISABLE: bpduguard error detected on Gi1/0/15, putting Gi1/0/15 in err-disable state',
    'STORM_CONTROL-3-SHUTDOWN: A packet storm was detected on Gi1/0/20',
    'SW_MATM-4-MACFLAP_NOTIF: Host 0012.3456.789a in vlan 10 is flapping between port Gi1/0/1 and port Gi1/0/2',
    'PLATFORM_FEP-3-FEP_DUAL_ACTIVE: Dual active recovery mode entered'
  ];

  const timestamp = formatSyslogDate();
  const hostname = 'switch-access-01';
  const message = getRandomElement(messages);

  const logLine = `${timestamp} ${hostname} %${message}\n`;

  logStreams.syslog.write(logLine);
}

function generateDHCPLog() {
  const actions = ['DHCPDISCOVER', 'DHCPOFFER', 'DHCPREQUEST', 'DHCPACK', 'DHCPRELEASE'];
  const macs = [
    '00:1A:2B:3C:4D:5E',
    '00:11:22:33:44:55',
    'AA:BB:CC:DD:EE:FF',
    '12:34:56:78:90:AB'
  ];

  const action = getRandomElement(actions);
  const mac = getRandomElement(macs);
  const ip = getRandomElement(ipAddresses);
  const timestamp = formatSyslogDate();
  const hostname = 'dhcp-server';

  const logLine = `${timestamp} ${hostname} dhcpd: ${action} from ${mac} via eth0: ${ip}\n`;

  logStreams.syslog.write(logLine);
}

function generateVPNLog() {
  const messages = [
    'TLS: Initial packet from [AF_INET]203.0.113.45:1194, sid=12345678 abcdef12',
    'TLS: Username/Password authentication succeeded for username "user001"',
    'MULTI: Learn: 10.8.0.6 -> user001/203.0.113.45:1194',
    'MULTI: primary virtual IP for user001/203.0.113.45:1194: 10.8.0.6',
    'TLS: Soft reset incoming, client: user001',
    'event_wait : Interrupted system call (fd=-1,code=4)',
    'TCP connection established with [AF_INET]203.0.113.45:1194',
    'Initialization Sequence Completed'
  ];

  const timestamp = formatSyslogDate();
  const hostname = 'vpn-gateway';
  const message = getRandomElement(messages);

  const logLine = `${timestamp} ${hostname} openvpn[${getRandomNumber(1000, 9999)}]: ${message}\n`;

  logStreams.syslog.write(logLine);
}

// ======================
// Combined Log Generation
// ======================

function generateAllLogs() {
  // Generate Apache logs
  for (let i = 0; i < getRandomNumber(1, 3); i++) {
    generateApacheAccessLog();
  }

  if (Math.random() < 0.3) {
    generateApacheErrorLog();
  }

  // Generate Nginx logs
  for (let i = 0; i < getRandomNumber(1, 3); i++) {
    generateNginxAccessLog();
  }

  if (Math.random() < 0.3) {
    generateNginxErrorLog();
  }

  // Generate IIS logs
  for (let i = 0; i < getRandomNumber(1, 3); i++) {
    generateIISLog();
  }

  // Generate Syslog entries
  generateFirewallLog();

  if (Math.random() < 0.5) {
    generateRouterLog();
  }

  if (Math.random() < 0.5) {
    generateSwitchLog();
  }

  if (Math.random() < 0.3) {
    generateDHCPLog();
  }

  if (Math.random() < 0.2) {
    generateVPNLog();
  }

  console.log(`[${new Date().toISOString()}] Generated logs for all services`);
}

// ======================
// API Endpoints
// ======================

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// Trigger immediate log generation
app.post('/api/generate-logs', (req, res) => {
  generateAllLogs();
  res.json({ status: 'success', message: 'Logs generated successfully' });
});

// Trigger specific log types
app.post('/api/generate/:type', (req, res) => {
  const { type } = req.params;
  const { count = 10 } = req.body;

  try {
    for (let i = 0; i < count; i++) {
      switch (type) {
        case 'apache-access':
          generateApacheAccessLog();
          break;
        case 'apache-error':
          generateApacheErrorLog();
          break;
        case 'nginx-access':
          generateNginxAccessLog();
          break;
        case 'nginx-error':
          generateNginxErrorLog();
          break;
        case 'iis':
          generateIISLog();
          break;
        case 'firewall':
          generateFirewallLog();
          break;
        case 'router':
          generateRouterLog();
          break;
        case 'switch':
          generateSwitchLog();
          break;
        case 'dhcp':
          generateDHCPLog();
          break;
        case 'vpn':
          generateVPNLog();
          break;
        default:
          return res.status(400).json({ status: 'error', message: 'Unknown log type' });
      }
    }
    res.json({ status: 'success', message: `Generated ${count} ${type} log entries` });
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message });
  }
});

// Get log statistics
app.get('/api/stats', (req, res) => {
  const stats = {
    timestamp: new Date().toISOString(),
    logsDirectory: logsDir,
    logTypes: {
      apache: {
        access: path.join(logDirs.apache, 'access.log'),
        error: path.join(logDirs.apache, 'error.log')
      },
      nginx: {
        access: path.join(logDirs.nginx, 'access.log'),
        error: path.join(logDirs.nginx, 'error.log')
      },
      iis: {
        access: path.join(logDirs.iis, 'u_ex' + getIISDateString() + '.log')
      },
      syslog: {
        messages: path.join(logDirs.syslog, 'messages.log')
      }
    },
    availableGenerators: [
      'apache-access', 'apache-error', 'nginx-access', 'nginx-error',
      'iis', 'firewall', 'router', 'switch', 'dhcp', 'vpn'
    ],
    intervalSeconds: 30
  };

  // Add file sizes if files exist
  Object.keys(stats.logTypes).forEach(service => {
    Object.keys(stats.logTypes[service]).forEach(type => {
      const filePath = stats.logTypes[service][type];
      if (fs.existsSync(filePath)) {
        stats.logTypes[service][type + 'Size'] = fs.statSync(filePath).size;
      }
    });
  });

  res.json(stats);
});

// ======================
// Scheduled Log Generation
// ======================

// Generate logs every 30 seconds
const LOG_INTERVAL = 30000;

setInterval(() => {
  generateAllLogs();
}, LOG_INTERVAL);

// Initial log generation on startup
setTimeout(() => {
  console.log('Starting initial log generation...');
  generateAllLogs();
}, 2000);

// ======================
// Server Start
// ======================

app.listen(PORT, () => {
  console.log(`========================================`);
  console.log(`Dynatrace Web Server & Syslog Demo`);
  console.log(`========================================`);
  console.log(`Server running on port ${PORT}`);
  console.log(`Logs directory: ${logsDir}`);
  console.log(`Log generation interval: Every ${LOG_INTERVAL / 1000} seconds`);
  console.log(`\nGenerating logs for:`);
  console.log(`  - Apache HTTP Server (access & error logs)`);
  console.log(`  - Nginx (access & error logs)`);
  console.log(`  - IIS (W3C format)`);
  console.log(`  - Syslog (firewall, router, switch, DHCP, VPN)`);
  console.log(`\nAvailable endpoints:`);
  console.log(`  GET  /health`);
  console.log(`  POST /api/generate-logs`);
  console.log(`  POST /api/generate/:type (apache-access, apache-error, nginx-access, nginx-error, iis, firewall, router, switch, dhcp, vpn)`);
  console.log(`  GET  /api/stats`);
  console.log(`========================================\n`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  Object.values(logStreams).forEach(stream => {
    if (stream) stream.end();
  });
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  Object.values(logStreams).forEach(stream => {
    if (stream) stream.end();
  });
  process.exit(0);
});
