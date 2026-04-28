# 🖥️ Complete VS Code Setup Guide — Step by Step

---

## 📋 Before You Start — Install These

### 1. Install Node.js
- Go to: https://nodejs.org
- Download **LTS version** (v18 or v20)
- Install it (click Next → Next → Finish)
- **Verify**: Open any terminal and type:
  ```bash
  node --version
  npm --version
  ```
  You should see version numbers like `v20.x.x` and `10.x.x`

### 2. Install Python
- Go to: https://www.python.org/downloads
- Download **Python 3.10+**
- ⚠️ **IMPORTANT**: During install, CHECK the box ✅ **"Add Python to PATH"**
- **Verify**: Open any terminal and type:
  ```bash
  python --version
  ```
  You should see `Python 3.10.x` or higher

### 3. Install VS Code
- Go to: https://code.visualstudio.com
- Download and install

### 4. Get a Groq API Key (FREE)
- Go to: https://console.groq.com
- Sign up / Log in
- Click **"API Keys"** in the sidebar
- Click **"Create API Key"**
- Copy the key (starts with `gsk_...`)
- **Save it somewhere** — you'll need it in Step 5

---

## 🚀 Step-by-Step Setup

### Step 1: Download the Project Files

You need ALL these files in one folder. Your folder should look like this:

```
your-project-folder/
│
├── backend/
│   ├── main.py
│   ├── agent.py
│   ├── schemas.py
│   ├── requirements.txt
│   └── .env.example
│
├── src/
│   ├── App.tsx
│   ├── main.tsx
│   ├── index.css
│   ├── types.ts
│   ├── store/
│   │   ├── index.ts
│   │   └── interactionSlice.ts
│   ├── lib/
│   │   └── hcpAgent.ts
│   └── utils/
│       └── cn.ts
│
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

---

### Step 2: Open the Project in VS Code

**Option A — From File Explorer:**
1. Right-click on your project folder
2. Click **"Open with Code"** (or "Open in VS Code")

**Option B — From Terminal:**
```bash
cd path/to/your-project-folder
code .
```

**Option C — From VS Code:**
1. Open VS Code
2. Click **File → Open Folder**
3. Navigate to your project folder
4. Click **Select Folder**

✅ You should now see all the files in the VS Code sidebar (left panel).

---

### Step 3: Open TWO Terminals in VS Code

You need **2 terminals** — one for backend, one for frontend.

1. Click **Terminal → New Terminal** (or press `Ctrl + ~`)
   - This is **Terminal 1** (for Backend)

2. Click the **+** button in the terminal panel (or press `Ctrl + Shift + ~`)
   - This is **Terminal 2** (for Frontend)

You should see 2 terminal tabs at the bottom of VS Code.

---

### Step 4: Set Up the Backend (Terminal 1)

Click on **Terminal 1** and type these commands **one by one**:

```bash
# 1. Go into the backend folder
cd backend
```

```bash
# 2. Create a Python virtual environment
python -m venv venv
```

```bash
# 3. Activate the virtual environment

# On Windows (Command Prompt):
venv\Scripts\activate

# On Windows (PowerShell):
.\venv\Scripts\Activate.ps1

# On macOS / Linux:
source venv/bin/activate
```

After activation, you should see `(venv)` at the start of your terminal line:
```
(venv) C:\your-project\backend>
```

```bash
# 4. Install Python packages
pip install -r requirements.txt
```

This will install FastAPI, LangGraph, Groq SDK, etc. Wait for it to finish.

---

### Step 5: Create the .env File with Your Groq Key

**This is the most important step!** The Groq API key goes HERE — in the backend, NOT in the browser.

**Option A — From terminal (still in Terminal 1):**

```bash
# On Windows:
copy .env.example .env

# On macOS / Linux:
cp .env.example .env
```

**Option B — From VS Code:**
1. In the sidebar, find `backend/.env.example`
2. Right-click → **Copy**
3. Right-click on the `backend` folder → **Paste**
4. Rename the copy to `.env`

**Now edit the `.env` file:**
1. Click on `backend/.env` in the sidebar
2. Replace the placeholder with your real key:

```
GROQ_API_KEY=gsk_your_actual_key_paste_here
```

For example:
```
GROQ_API_KEY=gsk_abc123xyz456def789ghi012jkl345mno678
```

💾 **Save the file** (`Ctrl + S`)

---

### Step 6: Start the Backend Server (Terminal 1)

Make sure you're still in the `backend` folder with `(venv)` active:

```bash
uvicorn main:app --reload --port 8000
```

You should see:
```
INFO:     Uvicorn running on http://0.0.0.0:8000 (Press CTRL+C to quit)
INFO:     Started reloader process [12345]
INFO:     Started server process [12346]
INFO:     Waiting for application startup.
INFO:     Application startup complete.
```

✅ **Test it**: Open your browser and go to http://localhost:8000

You should see JSON like:
```json
{
  "status": "ok",
  "service": "HCP CRM LangGraph Backend",
  "tools": ["log_interaction", "edit_interaction", ...],
  "llm": "Groq (gemma2-9b-it / llama-3.3-70b-versatile)"
}
```

⚠️ **Keep this terminal running!** Don't close it.

---

### Step 7: Set Up the Frontend (Terminal 2)

Click on **Terminal 2** and type:

```bash
# 1. Make sure you're in the project ROOT (not backend/)
# If you're in backend/, go back:
cd ..
```

```bash
# 2. Install Node.js packages
npm install
```

This installs React, Redux, Tailwind, LangGraph JS, etc. Wait for it to finish.

```bash
# 3. Start the frontend dev server
npm run dev
```

You should see:
```
VITE v7.x.x  ready in xxx ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: http://192.168.x.x:5173/
```

✅ **Open your browser** and go to: **http://localhost:5173**

---

### Step 8: Use the App!

You should see the split-screen interface:
- **Left side**: Interaction form (read-only — you can't type here!)
- **Right side**: AI Assistant chat

#### Connect to Backend:
1. In the right panel, find **"FastAPI Backend & Groq LLM"** section
2. Backend URL should be: `http://localhost:8000`
3. Select model: `gemma2-9b-it` (default)
4. Click **Connect**

#### Test All 5 Tools:

**Tool 1 — Log Interaction** (type this in the chat):
```
Today I met with Dr. Smith and discussed product X efficacy. The sentiment was positive and I shared the brochures.
```
→ Watch the left form fill up automatically! 🎉

**Tool 2 — Edit Interaction:**
```
Sorry, the name was actually Dr. John, and the sentiment was negative.
```
→ Only the name and sentiment change, everything else stays!

**Tool 3 — Manage Materials:**
```
I also distributed 3 starter samples and left a patient leaflet.
```

**Tool 4 — Schedule Follow-up:**
```
Schedule a follow-up call in 2 weeks and send the Phase III PDF.
```

**Tool 5 — Summarize:**
```
Summarize this interaction and suggest next best actions.
```

---

## 🔴 Common Problems & Fixes

### Problem: "python is not recognized"
- **Fix**: Reinstall Python and CHECK ✅ **"Add Python to PATH"**
- Or try `python3` instead of `python`

### Problem: "pip is not recognized"
- **Fix**: Use `python -m pip install -r requirements.txt`

### Problem: PowerShell says "cannot be loaded because running scripts is disabled"
- **Fix**: Run this first:
  ```powershell
  Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
  ```

### Problem: Backend shows "GROQ_API_KEY not found"
- **Fix**: Make sure `backend/.env` file exists and has your key
- Make sure there's NO space around the `=`:
  - ✅ `GROQ_API_KEY=gsk_abc123`
  - ❌ `GROQ_API_KEY = gsk_abc123`

### Problem: Frontend can't connect to backend
- **Fix**: Make sure backend is running on port 8000
- Make sure the URL is `http://localhost:8000` (not https)
- Check if CORS is working — look at the browser console (F12)

### Problem: "ModuleNotFoundError: No module named 'langgraph'"
- **Fix**: Make sure the virtual environment is activated:
  ```bash
  # You should see (venv) in your terminal
  source venv/bin/activate  # or venv\Scripts\activate on Windows
  pip install -r requirements.txt
  ```

### Problem: Groq returns errors
- **Fix**: Check your API key is correct in `backend/.env`
- Free tier limit: 30 requests/minute — wait a bit if rate limited
- Try `llama-3.3-70b-versatile` if `gemma2-9b-it` gives issues

---

## 📊 Summary — What's Running

```
Terminal 1 (Backend):                    Terminal 2 (Frontend):
┌──────────────────────┐                ┌──────────────────────┐
│ cd backend           │                │ npm install          │
│ python -m venv venv  │                │ npm run dev          │
│ source venv/bin/act  │                │                      │
│ pip install -r req.. │                │ Running on:          │
│ uvicorn main:app ... │                │ http://localhost:5173 │
│                      │                │                      │
│ Running on:          │                │ Calls backend at:    │
│ http://localhost:8000 │◄───────────────│ POST /api/agent     │
│                      │                │                      │
│ Holds GROQ_API_KEY   │                │ Never sees the key!  │
│ in .env file         │                │                      │
└──────────────────────┘                └──────────────────────┘
```

---

## 🎬 For the Video Recording

When recording your 10-15 minute demo video, show:

1. **Frontend URL walkthrough** — show the split screen, form, chat
2. **All 5 tools working** — type each prompt and show form updating
3. **Code flow explanation** — show the architecture diagram in README
4. **Backend running** — show Terminal 1 with FastAPI logs
5. **LangGraph trace** — show the trace panel in the UI that proves routing works
6. **Your understanding** — explain how React → FastAPI → LangGraph → Groq works
