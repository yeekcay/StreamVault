# StreamVault Deployment Guide

Complete guide for deploying StreamVault to an Ubuntu VPS with Nginx reverse proxy and Cloudflare DNS.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Server Preparation](#server-preparation)
3. [Backend Setup](#backend-setup)
4. [Frontend Build & Deployment](#frontend-build--deployment)
5. [Nginx Configuration](#nginx-configuration)
6. [Cloudflare Setup](#cloudflare-setup)
7. [SSL Certificate Configuration](#ssl-certificate-configuration)
8. [Starting Services](#starting-services)
9. [Verification](#verification)
10. [Troubleshooting](#troubleshooting)

---

## Prerequisites

**Local Machine:**
- Node.js 18+ and npm
- Git

**VPS Requirements:**
- Ubuntu 20.04 or 22.04 LTS
- Minimum 1GB RAM, 1 CPU core
- Root or sudo access
- Domain name pointed to VPS IP

**Services:**
- Cloudflare account with domain added
- Gemini API key (for AI features)

---

## Server Preparation

### 1. Update System

```bash
sudo apt update && sudo apt upgrade -y
```

### 2. Install Required Packages

```bash
# Install Python, pip, and Nginx
sudo apt install python3 python3-pip python3-venv nginx -y

# Install Node.js (for building frontend)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install nodejs -y
```

### 3. Create Application Directory

```bash
sudo mkdir -p /var/www/streamvault
sudo chown -R $USER:$USER /var/www/streamvault
```

---

## Backend Setup

### 1. Upload Backend Files

Transfer your backend directory to the VPS:

```bash
# From your local machine
scp -r backend/ user@your-vps-ip:/var/www/streamvault/
```

Or clone from Git:

```bash
cd /var/www/streamvault
git clone YOUR_REPO_URL .
```

### 2. Create Python Virtual Environment

```bash
cd /var/www/streamvault/backend
python3 -m venv venv
source venv/bin/activate
```

### 3. Install Python Dependencies

```bash
pip install -r requirements.txt
```

### 4. Test Backend

```bash
# Start backend manually to test
python server.py
```

You should see:
```
INFO:__main__:Starting StreamVault Backend on port 9005...
INFO:__main__:Endpoints: /download, /health
```

Test the health endpoint:
```bash
curl http://localhost:9005/health
```

Expected response:
```json
{"status": "healthy", "service": "StreamVault Backend", "version": "1.0.0"}
```

Press `Ctrl+C` to stop the test server.

### 5. Configure Systemd Service

```bash
# Copy service file
sudo cp /var/www/streamvault/backend/streamvault.service /etc/systemd/system/

# Reload systemd
sudo systemctl daemon-reload

# Enable service to start on boot
sudo systemctl enable streamvault

# Start the service
sudo systemctl start streamvault

# Check status
sudo systemctl status streamvault
```

---

## Frontend Build & Deployment

### 1. Build Frontend Locally

On your **local machine**:

```bash
cd /path/to/streamvault

# Install dependencies
npm install

# Create production build
npm run build
```

This creates a `dist/` directory with optimized static files.

### 2. Upload Built Files to VPS

```bash
# From local machine
scp -r dist/ user@your-vps-ip:/var/www/streamvault/
```

### 3. Set Proper Permissions

On the VPS:

```bash
sudo chown -R www-data:www-data /var/www/streamvault/dist
sudo chmod -R 755 /var/www/streamvault/dist
```

---

## Nginx Configuration

### 1. Create Nginx Site Configuration

```bash
sudo nano /etc/nginx/sites-available/streamvault
```

Copy the contents from `nginx.conf.example` and replace `YOUR_DOMAIN` with your actual domain (e.g., `streamvault.yourdomain.com`).

### 2. Enable the Site

```bash
# Create symbolic link
sudo ln -s /etc/nginx/sites-available/streamvault /etc/nginx/sites-enabled/

# Remove default site (optional)
sudo rm /etc/nginx/sites-enabled/default

# Test Nginx configuration
sudo nginx -t

# Reload Nginx
sudo systemctl reload nginx
```

---

## Cloudflare Setup

### 1. Add DNS Record

In your Cloudflare dashboard:

1. Go to **DNS** settings
2. Add an **A record**:
   - **Name**: `streamvault` (or your subdomain)
   - **IPv4 address**: Your VPS IP
   - **Proxy status**: ✅ Proxied (orange cloud)
   - **TTL**: Auto

### 2. SSL/TLS Settings

1. Go to **SSL/TLS** → **Overview**
2. Set encryption mode to **Full (strict)**

### 3. Configure Cloudflare Settings (Optional but Recommended)

**Speed Optimization:**
- **Speed** → **Optimization**: Enable Auto Minify (JS, CSS, HTML)
- **Caching** → **Configuration**: Set Browser Cache TTL to "Respect Existing Headers"

**Security:**
- **Security** → **Settings**: Set Security Level to "Medium"
- Enable **Always Use HTTPS**

---

## SSL Certificate Configuration

You have two options for SSL:

### Option 1: Cloudflare Origin Certificate (Recommended)

1. In Cloudflare dashboard, go to **SSL/TLS** → **Origin Server**
2. Click **Create Certificate**
3. Choose:
   - **Private key type**: RSA (2048)
   - **Hostnames**: `*.yourdomain.com, yourdomain.com`
   - **Certificate Validity**: 15 years
4. Click **Create**
5. Copy the **Origin Certificate** and **Private Key**

On your VPS:

```bash
# Create SSL directory
sudo mkdir -p /etc/ssl/cloudflare

# Create certificate file
sudo nano /etc/ssl/cloudflare/cert.pem
# Paste the Origin Certificate

# Create private key file
sudo nano /etc/ssl/cloudflare/key.pem
# Paste the Private Key

# Set permissions
sudo chmod 600 /etc/ssl/cloudflare/key.pem
sudo chmod 644 /etc/ssl/cloudflare/cert.pem
```

### Option 2: Let's Encrypt (Alternative)

```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx -y

# Temporarily disable Cloudflare proxy (set to DNS only)
# Then run:
sudo certbot --nginx -d streamvault.yourdomain.com

# Follow prompts, then re-enable Cloudflare proxy
```

**Update Nginx config** to use Let's Encrypt certificates:
```nginx
ssl_certificate /etc/letsencrypt/live/streamvault.yourdomain.com/fullchain.pem;
ssl_certificate_key /etc/letsencrypt/live/streamvault.yourdomain.com/privkey.pem;
```

---

## Starting Services

### 1. Ensure Backend is Running

```bash
sudo systemctl status streamvault
```

If not running:
```bash
sudo systemctl start streamvault
```

### 2. Restart Nginx

```bash
sudo systemctl restart nginx
```

### 3. Enable Services on Boot

```bash
sudo systemctl enable streamvault
sudo systemctl enable nginx
```

---

## Verification

### 1. Check Backend Health

```bash
curl http://localhost:9005/health
```

Expected:
```json
{"status": "healthy", "service": "StreamVault Backend", "version": "1.0.0"}
```

### 2. Check Nginx Status

```bash
sudo systemctl status nginx
```

### 3. Test Domain Access

Open your browser and navigate to:
```
https://streamvault.yourdomain.com
```

You should see the StreamVault interface.

### 4. Test Video Streaming

1. Find a Mega.nz video link
2. Paste it into StreamVault
3. Verify that:
   - AI metadata is generated
   - Video appears in history
   - Video plays when clicked

### 5. Check Logs

**Backend logs:**
```bash
sudo journalctl -u streamvault -f
```

**Nginx access logs:**
```bash
sudo tail -f /var/log/nginx/streamvault_access.log
```

**Nginx error logs:**
```bash
sudo tail -f /var/log/nginx/streamvault_error.log
```

---

## Troubleshooting

### Backend Not Starting

**Check service status:**
```bash
sudo systemctl status streamvault
sudo journalctl -u streamvault -n 50
```

**Common issues:**
- Python dependencies not installed: `pip install -r requirements.txt`
- Port 9005 already in use: `sudo lsof -i :9005`
- Permission issues: Ensure `www-data` user has access

### 502 Bad Gateway

**Causes:**
- Backend not running: `sudo systemctl start streamvault`
- Firewall blocking port 9005 (internal): Check with `sudo ufw status`
- Nginx can't connect to backend: Verify `proxy_pass http://localhost:9005`

**Check:**
```bash
curl http://localhost:9005/health
```

### Video Won't Play

**Check browser console** for errors.

**Common issues:**
- Invalid Mega.nz link
- Backend can't decrypt: Check backend logs
- CORS issues: Verify Nginx proxy headers are set correctly
- Cloudflare blocking: Check Cloudflare firewall rules

**Test backend directly:**
```bash
curl "http://localhost:9005/download?url=YOUR_MEGA_LINK"
```

### SSL Certificate Errors

**Cloudflare Origin Certificate:**
- Ensure certificate and key are in `/etc/ssl/cloudflare/`
- Check file permissions: `ls -la /etc/ssl/cloudflare/`
- Verify Nginx config points to correct files

**Test SSL:**
```bash
sudo nginx -t
```

### Gemini API Not Working

**Check environment variable:**
```bash
# On VPS, create .env.local in frontend build directory
echo "GEMINI_API_KEY=your_key_here" > /var/www/streamvault/.env.local
```

**Note:** For production, you may need to rebuild the frontend with the API key baked in, or use a backend endpoint to proxy Gemini requests.

### Port Configuration

**Verify ports:**
- Frontend (dev): 9004 (local development only)
- Backend: 9005 (VPS and local)
- Nginx: 80 (HTTP) and 443 (HTTPS)

**Check if ports are listening:**
```bash
sudo netstat -tlnp | grep -E ':(80|443|9005)'
```

---

## Environment Variables

### Backend (.env or systemd)

```bash
STREAMVAULT_PORT=9005
```

Set in systemd service file or create `.env` file in backend directory.

### Frontend (.env.local)

```bash
GEMINI_API_KEY=your_gemini_api_key_here
BACKEND_PORT=9005
```

**Important:** The frontend is built statically, so API keys are embedded at build time. For production, consider moving Gemini API calls to the backend.

---

## Updating the Application

### Update Backend

```bash
cd /var/www/streamvault/backend
git pull  # or upload new files
source venv/bin/activate
pip install -r requirements.txt
sudo systemctl restart streamvault
```

### Update Frontend

```bash
# Build locally
npm run build

# Upload to VPS
scp -r dist/ user@your-vps-ip:/var/www/streamvault/

# On VPS
sudo chown -R www-data:www-data /var/www/streamvault/dist
```

No Nginx restart needed for frontend updates (static files).

---

## Security Recommendations

1. **Firewall Configuration:**
   ```bash
   sudo ufw allow 22/tcp    # SSH
   sudo ufw allow 80/tcp    # HTTP
   sudo ufw allow 443/tcp   # HTTPS
   sudo ufw enable
   ```

2. **Disable Direct Backend Access:**
   - Port 9005 should only be accessible from localhost
   - Nginx proxies all external requests

3. **Keep System Updated:**
   ```bash
   sudo apt update && sudo apt upgrade -y
   ```

4. **Monitor Logs:**
   - Set up log rotation
   - Monitor for suspicious activity

5. **Rate Limiting (Optional):**
   Add to Nginx config:
   ```nginx
   limit_req_zone $binary_remote_addr zone=streamvault:10m rate=10r/s;
   
   location /download {
       limit_req zone=streamvault burst=20;
       # ... rest of config
   }
   ```

---

## Architecture Overview

```
┌─────────────┐
│  Cloudflare │ (DNS, SSL, CDN, DDoS Protection)
└──────┬──────┘
       │ HTTPS (443)
       ▼
┌─────────────────────────────────────┐
│         Ubuntu VPS                  │
│  ┌──────────────────────────────┐  │
│  │  Nginx (Port 80/443)         │  │
│  │  - SSL Termination           │  │
│  │  - Static Files (/dist)      │  │
│  │  - Reverse Proxy             │  │
│  └────┬─────────────────────────┘  │
│       │                             │
│       │ /download, /health          │
│       ▼                             │
│  ┌──────────────────────────────┐  │
│  │  Python Backend (Port 9005)  │  │
│  │  - Mega.nz Decryption        │  │
│  │  - Video Streaming           │  │
│  │  - Health Check              │  │
│  └──────────────────────────────┘  │
└─────────────────────────────────────┘
```

**Request Flow:**
1. User visits `https://yourdomain.com` → Cloudflare → Nginx → Serves `dist/index.html`
2. User pastes Mega.nz link → Frontend calls `/download?url=...`
3. Nginx proxies to `localhost:9005/download`
4. Backend decrypts and streams video
5. Frontend video player receives decrypted stream

---

## How the Code Works

### Backend (server.py)

**Mega.nz Decryption Process:**

1. **URL Parsing** (`mega_file` function):
   - Extracts file ID and encryption key from Mega.nz URL
   - Supports both `#` and `!` separators

2. **Key Derivation** (`generate_key_and_iv`):
   - Decodes base64 URL-safe key string
   - Generates AES key and IV (initialization vector)
   - Handles both 128-bit and 256-bit keys

3. **Metadata Retrieval** (`get_info`):
   - Calls Mega.nz API to get file info (download URL, size, encrypted attributes)
   - Decrypts file attributes using AES-CBC to get filename

4. **Streaming Decryption** (`stream_mega_file`):
   - Downloads encrypted video from Mega.nz CDN
   - Decrypts chunks on-the-fly using AES-CTR mode
   - Streams decrypted chunks to client (64KB at a time)
   - No temporary files created (memory-efficient)

**Endpoints:**
- `GET /download?url=MEGA_URL`: Stream decrypted video
- `GET /health`: Health check for monitoring

**Port Configuration:**
- Reads `STREAMVAULT_PORT` environment variable (default: 9005)
- Binds to `0.0.0.0` to accept connections from Nginx

### Frontend (React + Vite)

**Components:**

1. **App.tsx** (Main Application):
   - Manages video history (stored in localStorage)
   - Handles Mega.nz link processing
   - Calls Gemini AI for metadata generation
   - Displays video library grid

2. **LinkInput.tsx**:
   - Input field for pasting video URLs
   - Loading state during processing

3. **Player.tsx** (Video Player):
   - Full-screen video player overlay
   - Custom controls (play/pause, seek, volume, fullscreen)
   - Chromecast support
   - Auto-play on open

**Services:**

1. **megaService.ts**:
   - Client-side Mega.nz URL validation
   - Metadata extraction (filename, size)
   - Constructs backend proxy URL: `/download?url=...`

2. **geminiService.ts**:
   - Calls Google Gemini AI API
   - Generates video metadata (title, description, genre)
   - Infers content from URL/filename

**Development vs Production:**

- **Dev (Port 9004)**: Vite dev server with HMR, proxies `/download` to backend
- **Production**: Static build in `dist/`, served by Nginx

### Nginx Configuration

**Key Features:**

1. **SSL/TLS**: Terminates HTTPS with Cloudflare origin certificate
2. **Static Serving**: Serves frontend from `/var/www/streamvault/dist`
3. **Reverse Proxy**: Forwards `/download` and `/health` to backend on port 9005
4. **Streaming Optimization**:
   - Disables buffering (`proxy_buffering off`)
   - Increases timeouts for long video streams
5. **Caching**: Caches static assets (JS, CSS, images) for 1 year
6. **Security Headers**: X-Frame-Options, X-Content-Type-Options, etc.

---

## Performance Considerations

**Backend:**
- Async I/O with aiohttp (handles multiple streams concurrently)
- Chunk size: 64KB (balance between memory and throughput)
- No disk I/O (streams directly from Mega.nz to client)

**Frontend:**
- Code splitting (Vite automatically splits chunks)
- Lazy loading (Player component only loads when needed)
- LocalStorage for history (no database required)

**Nginx:**
- Gzip compression for text assets
- Static asset caching
- Connection pooling to backend

**Cloudflare:**
- CDN caching for static assets
- DDoS protection
- Global edge network reduces latency

---

## Limitations & Future Improvements

**Current Limitations:**

1. **No Video Seeking**: Range requests not fully implemented (seeking may not work)
2. **No User Authentication**: Anyone with the URL can access
3. **No Video Thumbnails**: Uses gradient placeholders
4. **Client-Side API Key**: Gemini API key exposed in frontend bundle

**Potential Improvements:**

1. Implement proper Range request handling for seeking
2. Add user authentication and private libraries
3. Generate video thumbnails server-side
4. Move Gemini API calls to backend
5. Add video upload support (not just Mega.nz)
6. Implement video transcoding for compatibility
7. Add subtitle support
8. Create mobile apps (React Native)

---

## Support

For issues or questions:
1. Check logs: `sudo journalctl -u streamvault -f`
2. Verify Nginx config: `sudo nginx -t`
3. Test backend health: `curl http://localhost:9005/health`
4. Check Cloudflare dashboard for errors

---

**Deployment Checklist:**

- [ ] VPS provisioned and accessible via SSH
- [ ] Domain added to Cloudflare
- [ ] DNS A record pointing to VPS IP
- [ ] Backend uploaded and dependencies installed
- [ ] Frontend built and uploaded
- [ ] Nginx configured with domain name
- [ ] SSL certificates installed
- [ ] Systemd service enabled and running
- [ ] Firewall configured (UFW)
- [ ] Domain accessible via HTTPS
- [ ] Video streaming tested with Mega.nz link
- [ ] Logs monitored for errors

---

**Congratulations!** 🎉 Your StreamVault instance is now live and ready to stream videos from the cloud.
