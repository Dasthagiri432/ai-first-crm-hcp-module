# AI-First CRM HCP Module — Log Interaction Screen

> **Task 1**: Technical & Development Task  
> React + Redux (Frontend) → FastAPI (Backend) → LangGraph Agent → Groq LLM

---

## 📁 Project Structure

```
project/
├── backend/                  # Python FastAPI backend
│   ├── main.py               # FastAPI server (POST /api/agent)
│   ├── agent.py              # LangGraph agent with 5 tools + Groq LLM
│   ├── schemas.py            # Pydantic request/response models
│   ├── requirements.txt      # Python dependencies
│   ├── .env.example          # Template for Groq API key
│   └── .env                  # Your actual Groq API key (create this)
│
├── src/                      # React frontend
│   ├── App.tsx               # Split-screen UI (form + chat)
│   ├── main.tsx              # React entry + Redux Provider
│   ├── index.css             # Global styles + Google Inter font
│   ├── types.ts              # Shared TypeScript types
│   ├── store/
│   │   ├── index.ts          # Redux store configuration
│   │   └── interactionSlice.ts  # Redux slice (form, chat, settings)
│   ├── lib/
│   │   └── hcpAgent.ts       # Frontend LangGraph workflow + backend caller
│   └── utils/
│       └── cn.ts             # Tailwind className utility
│
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

---

## 🚀 Step-by-Step Setup in VS Code

### Prerequisites

- **Node.js** (v18+) → [Download](https://nodejs.org)
- **Python** (v3.10+) → [Download](https://www.python.org)
- **VS Code** → [Download](https://code.visualstudio.com)
- **Groq API Key** (free) → [Get one at console.groq.com](https://console.groq.com)

---

### Step 1: Open the project in VS Code

```bash
# Clone or download the project, then:
cd your-project-folder
code .
```

---

### Step 2: Set up the Backend (FastAPI + LangGraph + Groq)

Open a **terminal** in VS Code (`Ctrl + ~` or `Cmd + ~`):

```bash
# Navigate to backend folder
cd backend

# Create a Python virtual environment
python -m venv venv

# Activate it:
# On Windows:
venv\Scripts\activate
# On macOS/Linux:
source venv/bin/activate

# Install Python dependencies
pip install -r requirements.txt
```

#### Create the `.env` file with your Groq API key:

```bash
# Copy the example
cp .env.example .env
```

Then edit `backend/.env` and paste your real Groq API key:

```
GROQ_API_KEY=gsk_your_actual_api_key_here
```

#### Start the backend server:

```bash
uvicorn main:app --reload --port 8000
```

You should see:
```
INFO:     Uvicorn running on http://0.0.0.0:8000
INFO:     Started reloader process
```

✅ **Test it**: Open http://localhost:8000 in your browser — you should see the health check JSON.

---

### Step 3: Set up the Frontend (React + Redux + Vite)

Open a **second terminal** in VS Code (`Ctrl + Shift + ~`):

```bash
# Stay in the project root (not backend/)
npm install

# Start the dev server
npm run dev
```

You should see:
```
VITE v7.x.x  ready in xxx ms
➜  Local:   http://localhost:5173/
```

✅ **Open** http://localhost:5173 in your browser.

---

### Step 4: Connect Frontend to Backend

In the app's right panel, you'll see the **"FastAPI Backend & Groq LLM"** section:

1. The **Backend URL** should already be `http://localhost:8000`
2. Select the **model**: `gemma2-9b-it` (default) or `llama-3.3-70b-versatile`
3. Click **Connect**

Now type a message in the chat like:

> "Today I met with Dr. Smith and discussed product X efficacy. The sentiment was positive and I shared the brochures."

The flow is:
```
Your message → React → POST /api/agent → FastAPI → LangGraph → Groq LLM → Response → Redux → Form updated
```

---

## 🔧 5 LangGraph Tools

| # | Tool | What it does |
|---|------|-------------|
| 1 | **log_interaction** | Extracts HCP name, date, topics, sentiment, materials from natural language |
| 2 | **edit_interaction** | Patches only the fields the user corrects (e.g., "sorry, the name was Dr. John") |
| 3 | **manage_materials** | Tracks brochures, PDFs, leaflets, and samples distributed |
| 4 | **schedule_follow_up** | Adds follow-up actions like "send PDF in 2 weeks" |
| 5 | **summarize_interaction** | Refreshes AI summary and next-best-action suggestions |

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    BROWSER (Frontend)                        │
│                                                             │
│  React + Vite + Tailwind CSS                                │
│  ┌───────────────┐     ┌──────────────────┐                │
│  │ Interaction    │     │ AI Assistant     │                │
│  │ Form (left)   │◄────│ Chat (right)     │                │
│  │ (read-only)   │     │                  │                │
│  └───────┬───────┘     └────────┬─────────┘                │
│          │                      │                           │
│          │    Redux Store       │                           │
│          │◄─────────────────────┤                           │
│          │                      │                           │
│          │    LangGraph (JS)    │                           │
│          │    ┌─────────────┐   │                           │
│          │    │ analyze node│───┤                           │
│          │    └──────┬──────┘   │                           │
│          │           │          │                           │
│          │     POST /api/agent  │                           │
└──────────┼───────────┼──────────┼───────────────────────────┘
           │           │          │
           │     ┌─────▼──────┐   │
           │     │            │   │
           │     │  FastAPI   │   │
           │     │  Backend   │   │
           │     │            │   │
           │     │  ┌──────┐  │   │
           │     │  │.env  │  │   │
           │     │  │GROQ_ │  │   │
           │     │  │API_  │  │   │
           │     │  │KEY   │  │   │
           │     │  └──────┘  │   │
           │     │            │   │
           │     │ LangGraph  │   │
           │     │ (Python)   │   │
           │     │  ┌──────┐  │   │
           │     │  │5 tool│  │   │
           │     │  │nodes │  │   │
           │     │  └──┬───┘  │   │
           │     │     │      │   │
           │     │  ┌──▼───┐  │   │
           │     │  │ Groq │  │   │
           │     │  │ LLM  │  │   │
           │     │  └──────┘  │   │
           │     │            │   │
           │     └────────────┘   │
           │                      │
           ▼                      ▼
    Form populated          Chat response
```

---

## 🧪 Testing the 5 Tools

Try these prompts in order in the chat:

### Tool 1: Log Interaction
```
Today I met with Dr. Smith and discussed product X efficacy. The sentiment was positive and I shared the brochures.
```

### Tool 2: Edit Interaction  
```
Sorry, the name was actually Dr. John, and the sentiment was negative.
```

### Tool 3: Manage Materials
```
I also distributed 3 starter samples and left a patient leaflet.
```

### Tool 4: Schedule Follow-up
```
Schedule a follow-up call in 2 weeks and send the Phase III PDF.
```

### Tool 5: Summarize Interaction
```
Summarize this interaction and suggest next best actions.
```

---

## 📝 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend UI | React + Vite + Tailwind CSS |
| State Management | Redux Toolkit |
| AI Agent Framework | LangGraph (JS frontend + Python backend) |
| Backend | Python + FastAPI |
| LLM | Groq (gemma2-9b-it, llama-3.3-70b-versatile) |
| Font | Google Inter |

---

## ⚠️ Important Notes

1. **The form on the left is read-only** — you must use the AI chat assistant to fill it
2. **The Groq API key is NEVER in the frontend** — it's stored in `backend/.env`
3. **LangGraph is used in BOTH frontend and backend** — as required by the task
4. **All 5 tools are LLM-driven** — no hardcoded logic (the LLM decides which tool to use)
5. **If the backend is not running**, the frontend uses a built-in real parser as a fallback
