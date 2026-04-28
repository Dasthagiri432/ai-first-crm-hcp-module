"""Pydantic schemas shared between FastAPI routes and the LangGraph agent."""

from pydantic import BaseModel, Field
from typing import Optional
from enum import Enum


class SentimentEnum(str, Enum):
    positive = "positive"
    neutral = "neutral"
    negative = "negative"
    empty = ""


class InteractionTypeEnum(str, Enum):
    Meeting = "Meeting"
    Call = "Call"
    Email = "Email"
    Virtual = "Virtual"
    Conference = "Conference"
    empty = ""


class ToolNameEnum(str, Enum):
    log_interaction = "log_interaction"
    edit_interaction = "edit_interaction"
    manage_materials = "manage_materials"
    schedule_follow_up = "schedule_follow_up"
    summarize_interaction = "summarize_interaction"
    help = "help"


class InteractionForm(BaseModel):
    hcpName: str = ""
    interactionType: str = ""
    date: str = ""
    time: str = ""
    attendees: list[str] = Field(default_factory=list)
    topicsDiscussed: str = ""
    materialsShared: list[str] = Field(default_factory=list)
    samplesDistributed: list[str] = Field(default_factory=list)
    sentiment: str = ""
    outcomes: str = ""
    followUpActions: list[str] = Field(default_factory=list)
    aiSuggestions: list[str] = Field(default_factory=list)
    summary: str = ""


class ChatHistoryItem(BaseModel):
    role: str
    content: str


class AgentRequest(BaseModel):
    message: str
    current_form: InteractionForm = Field(default_factory=InteractionForm)
    chat_history: list[ChatHistoryItem] = Field(default_factory=list)
    model: str = "gemma2-9b-it"


class AgentResponse(BaseModel):
    tool: str
    confidence: float
    reasoning: list[str]
    updates: dict
