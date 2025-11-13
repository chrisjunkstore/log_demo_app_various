#!/bin/bash

set -e

echo "=========================================="
echo "Dynatrace Log Demo Application Installer"
echo "=========================================="
echo ""

# Check if running as root
if [ "$EUID" -ne 0 ]; then
  echo "Error: This script must be run as root (use sudo)"
  exit 1
fi

# Variables
APP_NAME="dynatrace-log-demo"
INSTALL_DIR="/opt/$APP_NAME"
SERVICE_FILE="$APP_NAME.service"
CURRENT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Check if Node.js is installed
echo "Checking for Node.js..."
if ! command -v node &> /dev/null; then
  echo "Node.js is not installed. Installing Node.js 22.x LTS..."
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
else
  echo "Node.js is already installed: $(node --version)"
fi

# Check if npm is installed
if ! command -v npm &> /dev/null; then
  echo "npm is not installed. Installing npm..."
  apt-get install -y npm
else
  echo "npm is already installed: $(npm --version)"
fi

echo ""
echo "Creating installation directory at $INSTALL_DIR..."
mkdir -p "$INSTALL_DIR"

echo "Copying application files..."
cp "$CURRENT_DIR/package.json" "$INSTALL_DIR/"
cp "$CURRENT_DIR/server.js" "$INSTALL_DIR/"

echo "Installing npm dependencies..."
cd "$INSTALL_DIR"
npm install --production

echo "Creating logs directory..."
mkdir -p "$INSTALL_DIR/logs"

echo "Setting ownership to ubuntu user..."
if id "ubuntu" &>/dev/null; then
  chown -R ubuntu:ubuntu "$INSTALL_DIR"
else
  echo "Warning: ubuntu user not found. You may need to modify the systemd service file."
fi

echo "Installing systemd service..."
cp "$CURRENT_DIR/$SERVICE_FILE" "/etc/systemd/system/$SERVICE_FILE"

echo "Reloading systemd daemon..."
systemctl daemon-reload

echo "Enabling service to start on boot..."
systemctl enable "$APP_NAME"

echo "Starting service..."
systemctl start "$APP_NAME"

echo ""
echo "=========================================="
echo "Installation Complete!"
echo "=========================================="
echo ""
echo "Service Status:"
systemctl status "$APP_NAME" --no-pager | head -n 10
echo ""
echo "Useful commands:"
echo "  Start service:   sudo systemctl start $APP_NAME"
echo "  Stop service:    sudo systemctl stop $APP_NAME"
echo "  Restart service: sudo systemctl restart $APP_NAME"
echo "  View logs:       sudo journalctl -u $APP_NAME -f"
echo "  Service status:  sudo systemctl status $APP_NAME"
echo ""
echo "Application logs location: $INSTALL_DIR/logs/"
echo "Application endpoint: http://localhost:3000"
echo ""
echo "Test the application:"
echo "  curl http://localhost:3000/health"
echo "  curl http://localhost:3000/api/stats"
echo ""
echo "=========================================="
