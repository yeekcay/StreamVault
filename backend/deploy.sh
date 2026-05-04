#!/bin/bash
# Quick deployment script for StreamVault backend updates

echo "🚀 Deploying StreamVault Backend Update..."

# Stop the service
echo "⏸️  Stopping service..."
sudo systemctl stop streamvault

# Backup current version
echo "💾 Creating backup..."
cp server.py server.py.backup.$(date +%Y%m%d_%H%M%S)

# The new server.py should already be uploaded via scp
echo "✅ New code is in place"

# Restart the service
echo "▶️  Starting service..."
sudo systemctl start streamvault

# Wait a moment for startup
sleep 2

# Check status
echo "📊 Service status:"
sudo systemctl status streamvault --no-pager -l

echo ""
echo "✨ Deployment complete!"
echo ""
echo "📝 To monitor logs in real-time, run:"
echo "   sudo journalctl -u streamvault -f"
