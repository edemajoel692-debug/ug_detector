# 🇺🇬 CurrencyGuard UGX — Uganda Banknote Authenticator

AI-powered fake currency detector for Uganda Shillings (UGX 1,000 · 2,000 · 10,000 · 20,000 · 50,000).  
Powered by Claude AI (Anthropic) · Built to Bank of Uganda security standards.

---

## ✅ Features

- Detects fake vs genuine notes for all 5 denominations
- Results in under 10 seconds
- 8-point security check: denomination, watermark, security thread, print quality, serial number, color accuracy
- Confidence score (0–100%)
- Mobile-friendly with camera capture support
- Clean dark UI with animated progress indicator

---

## 🚀 Quick Start (Local)

### 1. Prerequisites
- [Node.js](https://nodejs.org/) v16 or higher
- An [Anthropic API key](https://console.anthropic.com/) (free tier available)

### 2. Install dependencies
```bash
npm install
```

### 3. Configure your API key
```bash
# Copy the example env file
cp .env.example .env

# Open .env and replace the placeholder with your real key:
# ANTHROPIC_API_KEY=sk-ant-your-actual-key-here
```

### 4. Start the server
```bash
npm start
```

### 5. Open the app
Visit: **http://localhost:3000**

---

## 🌐 Deployment Options

### Option A — Deploy to Railway (Recommended, Free)
1. Push this folder to a GitHub repository
2. Go to [railway.app](https://railway.app) → New Project → Deploy from GitHub
3. Add environment variable: `ANTHROPIC_API_KEY=sk-ant-...`
4. Railway auto-deploys. Your URL: `https://your-app.railway.app`

### Option B — Deploy to Render (Free tier)
1. Push to GitHub
2. Go to [render.com](https://render.com) → New Web Service
3. Connect your repo, set:
   - Build Command: `npm install`
   - Start Command: `node server.js`
4. Add environment variable: `ANTHROPIC_API_KEY`
5. Deploy

### Option C — Deploy to a VPS (Ubuntu/Debian)
```bash
# On your server:
git clone <your-repo-url> ugx-detector
cd ugx-detector
npm install

# Install PM2 for process management
npm install -g pm2

# Create .env file
echo "ANTHROPIC_API_KEY=sk-ant-your-key-here" > .env
echo "PORT=3000" >> .env

# Start with PM2
pm2 start server.js --name ugx-detector
pm2 save
pm2 startup   # follow the printed command to auto-start on reboot
```

**With Nginx reverse proxy:**
```nginx
server {
    listen 80;
    server_name yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 30s;
    }
}
```

Then enable HTTPS with Let's Encrypt:
```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com
```

---

## 📁 Project Structure

```
ugx-detector/
├── server.js          ← Express backend + Anthropic API proxy
├── package.json       ← Node dependencies
├── .env.example       ← Environment template (copy to .env)
├── .env               ← Your API key (DO NOT commit this)
├── public/
│   └── index.html     ← Complete frontend (HTML + CSS + JS)
└── README.md          ← This file
```

---

## 🔐 Security Notes

- Your API key is **never** exposed to the browser — all Anthropic calls go through the Node backend
- Images are resized to max 900px before analysis (reduces cost and speeds up response)
- The `.env` file is for local development. Use environment variables (not files) in production
- Add `.env` to your `.gitignore` — **never commit your API key**

---

## ⚙️ Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | ✅ Yes | — | Your Anthropic API key from console.anthropic.com |
| `PORT` | No | `3000` | Port the server listens on |

---

## 🛠️ API Endpoint

**POST /api/analyze**
```json
{
  "imageBase64": "<base64 encoded image string>",
  "imageType": "image/jpeg",
  "denomination": "20000"
}
```
Response:
```json
{
  "verdict": "REAL",
  "confidence": 87,
  "denomination_match": "YES",
  "watermark": "PRESENT",
  "security_thread": "PRESENT",
  "print_quality": "GOOD",
  "serial_format": "VALID",
  "color_accuracy": "GOOD",
  "summary": "Note appears genuine with visible security thread and correct purple coloration.",
  "denomination": "20000",
  "analyzed_at": "2026-03-28T11:00:00.000Z"
}
```

---

## ⚠️ Disclaimer

This tool uses AI image analysis for **educational and preliminary fraud-detection purposes only**.  
It does not replace physical inspection tools (UV lamps, magnifiers, magnetic detectors) or official Bank of Uganda verification.  
Always confirm suspected counterfeits with your bank or the nearest Bank of Uganda branch.

---

## 📞 Support

For issues or questions, check the [Anthropic documentation](https://docs.anthropic.com) or open an issue in your repository.
