export type Sentiment = "positive" | "neutral" | "negative" | "";

export type InteractionType =
  | "Meeting"
  | "Call"
  | "Email"
  | "Virtual"
  | "Conference"
  | "";

export type EngineMode = "groq" | "real";

export type GroqModel = "gemma2-9b-it" | "llama-3.3-70b-versatile";

export type ToolName =
  | "log_interaction"
  | "edit_interaction"
  | "manage_materials"
  | "schedule_follow_up"
  | "summarize_interaction"
  | "help";

export interface InteractionForm {
  hcpName: string;
  interactionType: InteractionType;
  date: string;
  time: string;
  attendees: string[];
  topicsDiscussed: string;
  materialsShared: string[];
  samplesDistributed: string[];
  sentiment: Sentiment;
  outcomes: string;
  followUpActions: string[];
  aiSuggestions: string[];
  summary: string;
}

export interface TraceEntry {
  label: string;
  detail: string;
}

export interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  content: string;
  tool?: ToolName;
  mode?: EngineMode;
  timestamp: string;
}

export interface AgentPlan {
  tool: ToolName;
  confidence: number;
  reasoning: string[];
  updates: Partial<InteractionForm>;
}

export interface AgentExecution {
  tool: ToolName;
  mode: EngineMode;
  confidence: number;
  reasoning: string[];
  assistantMessage: string;
  form: InteractionForm;
  trace: TraceEntry[];
}

export function createEmptyInteractionForm(): InteractionForm {
  return {
    hcpName: "",
    interactionType: "",
    date: "",
    time: "",
    attendees: [],
    topicsDiscussed: "",
    materialsShared: [],
    samplesDistributed: [],
    sentiment: "",
    outcomes: "",
    followUpActions: [],
    aiSuggestions: [],
    summary: "",
  };
}
