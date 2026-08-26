# JARVIS AI — Premium Human-Designed Voice + Chat Assistant

**JARVIS AI** ("Your Intelligent Personal AI Assistant") is a production-quality, high-precision voice and chat web application built with Python Flask on the backend and modern modular Vanilla JavaScript/CSS on the frontend.

---

## Features

- 🎙️ **Voice & Speech Interface**: Full Web Speech API integration with real-time speech recognition, auto-speaking synthesis, voice model selection, pitch/speed controls, and synthesised sound FX.
- 🔮 **Audio-Reactive Visual Orb**: Custom Web Audio API canvas visualizer displaying dynamic waveforms reacting to speech output and microphone volume.
- 💬 **Conversation-Centric UI**: Clean 780px readable chat arena, elegant multi-line input box with auto-resize, code highlighting, copy snippet buttons, and tables.
- 📚 **Study Mode**: Subject & difficulty selector with automated MCQ generation, revision notes, and executive summaries.
- 📄 **Document Assistant**: RAG context provider supporting TXT & PDF document uploads for context-aware Q&A.
- ⚡ **Local Command Router**: Executable client commands ("Open YouTube", "Set timer for 5 mins", time, speech control).
- 🎨 **Design System**: Restrained dark-mode aesthetic (`#090B0E` background, graphite surfaces, electric cyan accent) with light mode support.

---

## Directory Structure

```
JARVIS AI CHATBOT/
├── backend/
│   ├── app.py                 # Main Flask server & API routes
│   ├── ai_engine.py           # OpenAI API handler with fallback intelligence
│   ├── command_router.py      # Server/local command router
│   ├── memory.py              # Session memory & context manager
│   ├── voice_service.py       # Voice parameters & metadata
│   └── rag/
│       ├── document_loader.py # TXT and PDF parser
│       ├── embeddings.py      # Term-frequency vector similarity
│       └── retriever.py       # RAG context retriever
├── frontend/
│   ├── index.html             # Application HTML shell
│   ├── css/
│   │   ├── reset.css          # CSS Reset
│   │   ├── variables.css      # Design tokens (Colors, Typography, Shadows)
│   │   ├── style.css          # Core Layout, Sidebar, Chat, Orb, Input, Drawer
│   │   ├── animations.css     # Orb keyframes & micro-interactions
│   │   └── responsive.css     # Responsive breakpoints (<480px, 480-768px, >1024px)
│   ├── js/
│   │   ├── app.js             # Master app bootstrapper
│   │   ├── ui.js              # Sidebar, Drawer & Orb state manager
│   │   ├── chat.js            # Message list, streaming & markdown parser
│   │   ├── voice.js           # Voice input & overlay banner
│   │   ├── speech.js          # SpeechRecognition & SpeechSynthesis wrapper
│   │   ├── audio.js           # Web Audio API canvas visualizer engine
│   │   ├── history.js         # LocalStorage chat persistence & search
│   │   ├── commands.js        # Browser command runner & fallback generator
│   │   ├── settings.js        # Voice settings & theme toggles
│   │   ├── study.js           # Study mode controller
│   │   └── documents.js       # Document upload & context manager
│   └── assets/
├── .env.example               # Environment setup template
├── .env                       # Environment variables
├── requirements.txt           # Python dependencies
└── README.md                  # System documentation
```

---

## Setup & Local Development

### 1. Install Dependencies
```bash
pip install -r requirements.txt
```

### 2. Configure Environment Variables
Edit `.env` or set `OPENAI_API_KEY`:
```env
PORT=5000
FLASK_ENV=development
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_MODEL=gpt-4o-mini
```
*Note: If no API Key is provided, JARVIS automatically runs using its built-in offline intelligent response generator.*

### 3. Run the Backend Server
```bash
python backend/app.py
```

### 4. Access the Application
Open your browser at:
`http://localhost:5000`

---

## Voice & Browser Permissions
- Microphone permission is requested when you click the microphone button or press **`Ctrl + /`**.
- Web Speech API and Web Audio API are supported natively in Google Chrome, Microsoft Edge, and Safari.
