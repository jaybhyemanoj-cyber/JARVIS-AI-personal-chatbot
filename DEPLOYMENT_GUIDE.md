# 🚀 JARVIS AI Assistant — Deployment Guide

This repository is fully configured for seamless 1-click cloud deployment on platforms like **Render**, **Vercel**, **Railway**, **Koyeb**, or **Heroku**.

---

## 📁 Project Directory Structure Overview

```
JARVIS AI CHATBOT/
├── app.py                    # Root WSGI entry point for cloud hosts
├── Procfile                  # Process definition (gunicorn app:app)
├── render.yaml               # Render 1-click blueprint configuration
├── vercel.json               # Vercel serverless configuration
├── requirements.txt          # Python dependencies (includes gunicorn)
├── .env.example              # Sample environment variables
│
├── backend/                  # Flask AI Engine & System Logic
│   ├── app.py                # Core Flask API & static file router
│   ├── ai_engine.py          # Groq AI streaming & function tool engine
│   ├── command_router.py     # Fast-path command routing
│   ├── knowledge_manager.py  # Local CSV knowledge & memory RAG
│   ├── system_control.py     # Computer system controls
│   └── Manoj_Full_Data.csv   # Personal knowledge database
│
└── frontend/                 # Clean Modern Web Interface
    ├── index.html            # Main web UI
    └── js/
        ├── app.js            # Frontend application coordinator
        ├── chat.js           # Real-time SSE streaming & chat rendering
        ├── firebase-config.js# Firebase Authentication & Firestore
        └── settings.js       # User preferences & Savage Mode
```

---

## ☁️ Option 1: Deploy on Render (Recommended — FREE)

1. **Push your code to GitHub**:
   ```bash
   git init
   git add .
   git commit -m "Prepare JARVIS AI for deployment"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/JARVIS-AI-CHATBOT.git
   git push -u origin main
   ```

2. **Connect to Render**:
   - Go to [Render Dashboard](https://dashboard.render.com/).
   - Click **New** -> **Web Service**.
   - Connect your GitHub repository `JARVIS-AI-CHATBOT`.

3. **Configure Settings**:
   - **Environment**: `Python 3`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `gunicorn app:app --timeout 120`

4. **Environment Variables**:
   Under **Environment Variables**, add:
   - `GROQ_API_KEY`: `your_groq_api_key_here`
   - `PORT`: `5000` (or leave default assigned by Render)

5. **Deploy**:
   Click **Create Web Service**. Your app will be live at `https://your-app-name.onrender.com`!

---

## ⚡ Option 2: Deploy on Vercel

1. Install Vercel CLI or connect via GitHub on [Vercel Dashboard](https://vercel.com/):
   ```bash
   npm i -g vercel
   vercel
   ```
2. Set Environment Variable in Vercel Dashboard:
   - `GROQ_API_KEY`: `your_groq_api_key_here`

---

## 🚂 Option 3: Deploy on Railway / Koyeb

1. Connect your GitHub repository to Railway or Koyeb.
2. Railway & Koyeb automatically detect `Procfile` (`web: gunicorn app:app`).
3. Add environment variable `GROQ_API_KEY` in platform dashboard settings.

---

## 🔒 Firebase Authorized Domains Checklist

Once deployed to your production URL (e.g., `https://your-app.onrender.com`):
1. Go to [Firebase Console](https://console.firebase.google.com/) -> Project **`jarvis-95ca0`**.
2. Go to **Authentication** -> **Settings** -> **Authorized domains**.
3. Click **Add domain** and enter your production domain (e.g. `your-app.onrender.com`).
