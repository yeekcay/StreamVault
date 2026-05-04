<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# StreamVault - Cloud Video Streaming Platform

Stream videos from cloud storage (Mega.nz) with automatic title extraction and a beautiful interface.

## Features

- 🎥 Stream videos directly from Mega.nz links
- 📝 Automatic title extraction from filenames
- 📱 Responsive design with custom video player
- 🎬 Video history with localStorage persistence
- 📡 Chromecast support
- 🔒 Client-side and server-side Mega.nz decryption
- ⚙️ Settings menu with theme toggle and video quality options

## Architecture

- **Frontend**: React + TypeScript + Vite (Port 9004)
- **Backend**: Python + aiohttp (Port 9005)

## Run Locally

### Prerequisites

- Node.js 18+
- Python 3.8+

### Frontend Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Run the frontend dev server:
   ```bash
   npm run dev
   ```
   Frontend will be available at `http://localhost:9004`

### Backend Setup

1. Navigate to backend directory:
   ```bash
   cd backend
   ```

2. Create virtual environment and install dependencies:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   pip install -r requirements.txt
   ```

3. Run the backend server:
   ```bash
   python server.py
   ```
   Backend will start on `http://localhost:9005`

### Using the App

1. Ensure both frontend and backend are running
2. Open `http://localhost:9004` in your browser
3. Paste a Mega.nz video link
4. Video title is automatically extracted from filename
5. Click any video to start streaming

## Production Deployment

For deploying to Ubuntu VPS with Nginx and Cloudflare, see the comprehensive [DEPLOYMENT.md](DEPLOYMENT.md) guide.

**Quick deployment overview:**
- Frontend: Build with `npm run build`, serve static files via Nginx
- Backend: Run as systemd service on port 9005
- Nginx: Reverse proxy to backend, SSL termination
- Cloudflare: DNS, CDN, DDoS protection

## Port Configuration

- **Frontend (Dev)**: 9004
- **Backend**: 9005 (configurable via `STREAMVAULT_PORT` env var)
- **Production**: Nginx on 80/443, proxies to backend on 9005

## How It Works

1. User pastes Mega.nz link
2. Frontend validates URL and extracts metadata
3. Title is automatically extracted from filename
4. Backend decrypts and streams video using AES-CTR
5. Custom video player displays the stream

For detailed technical explanation, see [DEPLOYMENT.md](DEPLOYMENT.md#how-the-code-works).

## Settings

Access settings via the gear icon in the top right:
- **Theme Toggle**: Switch between dark and light modes
- **Video Quality**: Select preferred quality (Auto, 1080p, 720p, 480p, 360p)
- **Clear History**: Remove all saved videos

## Project Structure

```
streamvault/
├── backend/
│   ├── server.py              # Python backend with Mega.nz decryption
│   ├── requirements.txt       # Python dependencies
│   └── streamvault.service    # Systemd service file
├── components/
│   ├── LinkInput.tsx          # URL input component
│   ├── Player.tsx             # Video player component
│   └── Settings.tsx           # Settings modal component
├── services/
│   └── megaService.ts         # Mega.nz link resolution
├── App.tsx                    # Main application
├── types.ts                   # TypeScript interfaces
├── index.css                  # Styles with theme support
├── vite.config.ts             # Vite configuration
├── nginx.conf.example         # Nginx configuration template
└── DEPLOYMENT.md              # Comprehensive deployment guide
```

## License

MIT

## Support

For deployment issues, see [DEPLOYMENT.md - Troubleshooting](DEPLOYMENT.md#troubleshooting).
