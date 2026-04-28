from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
async def root():
    return {"message": "Backend is running!"}

@app.get("/api/health")
async def health():
    return {"status": "ok"}

@app.post("/api/chat")
async def chat(request: dict):
    return {
        "tool": "log_interaction",
        "mode": "real",
        "confidence": 0.9,
        "reasoning": ["Test"],
        "assistantMessage": "Backend works!",
        "form": request.get("current_form", {}),
        "trace": [{"label": "Test", "detail": "Success"}]
    }