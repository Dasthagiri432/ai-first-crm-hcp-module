"""
LangGraph Agent with 5 tools for HCP CRM interaction management.

Tools:
  1. log_interaction    – Extract and populate all form fields from a natural prompt
  2. edit_interaction   – Patch only the fields the user explicitly corrects
  3. manage_materials   – Track brochures, PDFs, leaflets, samples
  4. schedule_follow_up – Add concrete next-step actions
  5. summarize_interaction – Refresh AI summary and next-best-action suggestions

Architecture:
  FastAPI → this agent → Groq LLM (gemma2-9b-it / llama-3.3-70b-versatile) → Response
  The Groq API key is stored in backend .env, never exposed to the frontend.
"""

import json
import os
from typing import Any, TypedDict

from dotenv import load_dotenv
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_groq import ChatGroq
from langgraph.graph import END, START, StateGraph

from schemas import AgentRequest, AgentResponse, InteractionForm

load_dotenv()

# ---------------------------------------------------------------------------
# LangGraph State
# ---------------------------------------------------------------------------

class AgentState(TypedDict):
    request: AgentRequest
    current_form: dict
    plan: dict | None
    tool_name: str
    updates: dict
    confidence: float
    reasoning: list[str]


# ---------------------------------------------------------------------------
# System prompt for the Groq LLM planner
# ---------------------------------------------------------------------------

SYSTEM_PROMPT = """You are an HCP CRM LangGraph planner for a pharmaceutical field representative.

Your job: analyze the user's message about an HCP (Healthcare Professional) interaction 
and return a JSON object that tells the system which tool to use and what form fields to update.

Available tools (choose exactly ONE):
- log_interaction: Use when the user describes a NEW interaction (met someone, had a call, etc.)
- edit_interaction: Use when the user CORRECTS or CHANGES previously logged fields (e.g., "sorry, the name was actually...")
- manage_materials: Use when the user mentions sharing brochures, PDFs, samples, leaflets
- schedule_follow_up: Use when the user mentions next steps, follow-ups, scheduling, sending materials later
- summarize_interaction: Use when the user asks for a summary, recap, or suggested next actions
- help: Use when the intent is unclear

Return ONLY valid JSON with these keys:
{
  "tool": "log_interaction",
  "confidence": 0.85,
  "reasoning": ["Detected new interaction narrative", "Found doctor name and sentiment"],
  "updates": {
    "hcpName": "Dr. Smith",
    "interactionType": "Meeting",
    "date": "19-04-2025",
    "time": "14:30",
    "attendees": ["Dr. Smith"],
    "topicsDiscussed": "Product X efficacy and safety profile",
    "materialsShared": ["Brochures"],
    "samplesDistributed": [],
    "sentiment": "positive",
    "outcomes": "Dr. Smith expressed interest",
    "followUpActions": ["Send efficacy PDF in 2 weeks"],
    "aiSuggestions": [],
    "summary": ""
  }
}

Rules:
- For edit_interaction, ONLY include the fields being changed in "updates"
- For manage_materials, focus on materialsShared and samplesDistributed
- For schedule_follow_up, focus on followUpActions
- Date format: DD-MM-YYYY. If user says "today", use today's date
- Time format: HH:MM (24-hour)
- Sentiment must be: "positive", "neutral", or "negative"
- interactionType must be: "Meeting", "Call", "Email", "Virtual", or "Conference"
- Do NOT include any text outside the JSON object
"""


# ---------------------------------------------------------------------------
# Groq LLM call
# ---------------------------------------------------------------------------

def get_llm(model: str = "gemma2-9b-it") -> ChatGroq:
    """Create a ChatGroq instance. The API key comes from the .env file."""
    return ChatGroq(
        model=model,
        temperature=0.1,
        max_tokens=600,
        api_key=os.getenv("GROQ_API_KEY"),
    )


def call_groq_planner(request: AgentRequest, current_form: dict) -> dict:
    """Call the Groq LLM to analyze the user message and produce a tool plan."""
    llm = get_llm(request.model)

    # Build context with recent chat history
    history_text = ""
    for msg in request.chat_history[-6:]:
        history_text += f"{msg.role}: {msg.content}\n"

    user_content = json.dumps({
        "currentForm": current_form,
        "recentChatHistory": history_text,
        "latestUserMessage": request.message,
    }, indent=2)

    messages = [
        SystemMessage(content=SYSTEM_PROMPT),
        HumanMessage(content=user_content),
    ]

    response = llm.invoke(messages)
    content = response.content

    # Parse the JSON from the LLM response
    # Handle potential markdown code blocks
    if isinstance(content, str):
        cleaned = content.strip()
        if cleaned.startswith("```"):
            cleaned = cleaned.split("\n", 1)[-1]  # Remove first line
            cleaned = cleaned.rsplit("```", 1)[0]  # Remove last ```
        
        first_brace = cleaned.find("{")
        last_brace = cleaned.rfind("}")
        if first_brace != -1 and last_brace != -1:
            cleaned = cleaned[first_brace:last_brace + 1]
        
        return json.loads(cleaned)
    
    raise ValueError("LLM returned non-string content")


# ---------------------------------------------------------------------------
# LangGraph Nodes (5 tools)
# ---------------------------------------------------------------------------

def analyze_node(state: AgentState) -> dict:
    """Node 1: Call the Groq LLM to analyze intent and produce a plan."""
    try:
        plan = call_groq_planner(state["request"], state["current_form"])
        
        tool_name = plan.get("tool", "help")
        valid_tools = [
            "log_interaction", "edit_interaction", "manage_materials",
            "schedule_follow_up", "summarize_interaction", "help"
        ]
        if tool_name not in valid_tools:
            tool_name = "help"
        
        return {
            "plan": plan,
            "tool_name": tool_name,
            "updates": plan.get("updates", {}),
            "confidence": plan.get("confidence", 0.5),
            "reasoning": plan.get("reasoning", ["LLM analysis completed"]),
        }
    except Exception as e:
        return {
            "plan": None,
            "tool_name": "help",
            "updates": {},
            "confidence": 0.3,
            "reasoning": [f"LLM analysis failed: {str(e)}", "Returning help response"],
        }


def log_interaction_node(state: AgentState) -> dict:
    """Tool 1: Log a new interaction — merge new fields into the form."""
    return {"tool_name": "log_interaction"}


def edit_interaction_node(state: AgentState) -> dict:
    """Tool 2: Edit interaction — patch only the corrected fields."""
    return {"tool_name": "edit_interaction"}


def manage_materials_node(state: AgentState) -> dict:
    """Tool 3: Manage materials — update materialsShared and samplesDistributed."""
    return {"tool_name": "manage_materials"}


def schedule_follow_up_node(state: AgentState) -> dict:
    """Tool 4: Schedule follow-up — add next-step actions."""
    return {"tool_name": "schedule_follow_up"}


def summarize_interaction_node(state: AgentState) -> dict:
    """Tool 5: Summarize interaction — refresh AI summary and suggestions."""
    return {"tool_name": "summarize_interaction"}


def help_node(state: AgentState) -> dict:
    """Fallback: Return guidance when no clear CRM intent is detected."""
    return {"tool_name": "help"}


# ---------------------------------------------------------------------------
# Router
# ---------------------------------------------------------------------------

def route_after_analyze(state: AgentState) -> str:
    """Conditional edge: route to the correct tool node based on LLM analysis."""
    return state.get("tool_name", "help")


# ---------------------------------------------------------------------------
# Build the LangGraph workflow
# ---------------------------------------------------------------------------

workflow = StateGraph(AgentState)

# Add nodes
workflow.add_node("analyze", analyze_node)
workflow.add_node("log_interaction", log_interaction_node)
workflow.add_node("edit_interaction", edit_interaction_node)
workflow.add_node("manage_materials", manage_materials_node)
workflow.add_node("schedule_follow_up", schedule_follow_up_node)
workflow.add_node("summarize_interaction", summarize_interaction_node)
workflow.add_node("help", help_node)

# Add edges
workflow.add_edge(START, "analyze")
workflow.add_conditional_edges("analyze", route_after_analyze, {
    "log_interaction": "log_interaction",
    "edit_interaction": "edit_interaction",
    "manage_materials": "manage_materials",
    "schedule_follow_up": "schedule_follow_up",
    "summarize_interaction": "summarize_interaction",
    "help": "help",
})
workflow.add_edge("log_interaction", END)
workflow.add_edge("edit_interaction", END)
workflow.add_edge("manage_materials", END)
workflow.add_edge("schedule_follow_up", END)
workflow.add_edge("summarize_interaction", END)
workflow.add_edge("help", END)

# Compile
graph = workflow.compile()


# ---------------------------------------------------------------------------
# Public function called by FastAPI
# ---------------------------------------------------------------------------

def run_agent(request: AgentRequest) -> AgentResponse:
    """Run the LangGraph agent and return the structured response."""
    result = graph.invoke({
        "request": request,
        "current_form": request.current_form.model_dump(),
        "plan": None,
        "tool_name": "help",
        "updates": {},
        "confidence": 0.0,
        "reasoning": [],
    })

    return AgentResponse(
        tool=result["tool_name"],
        confidence=result["confidence"],
        reasoning=result["reasoning"],
        updates=result["updates"],
    )
