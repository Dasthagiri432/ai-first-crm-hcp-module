import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import {
  createEmptyInteractionForm,
  type AgentExecution,
  type ChatMessage,
  type EngineMode,
  type GroqModel,
  type InteractionForm,
  type ToolName,
  type TraceEntry,
} from "@/types";

interface InteractionState {
  form: InteractionForm;
  chat: ChatMessage[];
  apiKey: string;
  groqModel: GroqModel;
  processing: boolean;
  lastTool: ToolName | null;
  engineMode: EngineMode;
  toolTrace: TraceEntry[];
}

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function timestampLabel() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

const initialState: InteractionState = {
  form: createEmptyInteractionForm(),
  chat: [
    {
      id: createId(),
      role: "assistant",
      content:
        "I’m ready to log HCP interactions through LangGraph tools. Describe the interaction naturally and I’ll update the form on the left without manual entry.",
      mode: "real",
      timestamp: timestampLabel(),
    },
  ],
  apiKey: "",
  groqModel: "gemma2-9b-it",
  processing: false,
  lastTool: null,
  engineMode: "real",
  toolTrace: [
    {
      label: "Agent ready",
      detail: "Five tools are available: log, edit, materials, follow-up, and summarize.",
    },
  ],
};

const interactionSlice = createSlice({
  name: "interaction",
  initialState,
  reducers: {
    setApiKey(state, action: PayloadAction<string>) {
      state.apiKey = action.payload;
    },
    setGroqModel(state, action: PayloadAction<GroqModel>) {
      state.groqModel = action.payload;
    },
    setProcessing(state, action: PayloadAction<boolean>) {
      state.processing = action.payload;
    },
    addUserMessage(state, action: PayloadAction<string>) {
      state.chat.push({
        id: createId(),
        role: "user",
        content: action.payload,
        timestamp: timestampLabel(),
      });
    },
    applyAgentExecution(state, action: PayloadAction<AgentExecution>) {
      state.form = action.payload.form;
      state.lastTool = action.payload.tool;
      state.engineMode = action.payload.mode;
      state.toolTrace = action.payload.trace;
      state.chat.push({
        id: createId(),
        role: "assistant",
        content: action.payload.assistantMessage,
        tool: action.payload.tool,
        mode: action.payload.mode,
        timestamp: timestampLabel(),
      });
    },
    resetWorkspace(state) {
      state.form = createEmptyInteractionForm();
      state.lastTool = null;
      state.engineMode = state.apiKey.trim() ? "groq" : "real";
      state.toolTrace = [
        {
          label: "Workspace reset",
          detail: "The interaction form is cleared and waiting for the next AI-driven log.",
        },
      ];
      state.chat = [
        {
          id: createId(),
          role: "assistant",
          content:
            "Workspace reset. You can now describe a new HCP interaction and I’ll populate the form again.",
          mode: state.apiKey.trim() ? "groq" : "real",
          timestamp: timestampLabel(),
        },
      ];
      state.processing = false;
    },
  },
});

export const { addUserMessage, applyAgentExecution, resetWorkspace, setApiKey, setGroqModel, setProcessing } =
  interactionSlice.actions;

export const interactionReducer = interactionSlice.reducer;

export type { InteractionState };
