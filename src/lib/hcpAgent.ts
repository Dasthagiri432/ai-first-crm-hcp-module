import { Annotation, END, START, StateGraph } from "@langchain/langgraph/web";
import {
  createEmptyInteractionForm,
  type AgentExecution,
  type AgentPlan,
  type ChatMessage,
  type EngineMode,
  type GroqModel,
  type InteractionForm,
  type InteractionType,
  type Sentiment,
  type ToolName,
  type TraceEntry,
} from "@/types";

interface AgentInput {
  input: string;
  currentForm: InteractionForm;
  chatHistory: ChatMessage[];
  apiKey: string;
  groqModel: GroqModel;
}

const overwrite = <T,>(_current: T, update: T) => update;

const AgentState = Annotation.Root({
  input: Annotation<string>({
    reducer: overwrite,
    default: () => "",
  }),
  currentForm: Annotation<InteractionForm>({
    reducer: overwrite,
    default: createEmptyInteractionForm,
  }),
  chatHistory: Annotation<ChatMessage[]>({
    reducer: overwrite,
    default: () => [],
  }),
  apiKey: Annotation<string>({
    reducer: overwrite,
    default: () => "",
  }),
  groqModel: Annotation<GroqModel>({
    reducer: overwrite,
    default: () => "gemma2-9b-it",
  }),
  mode: Annotation<EngineMode>({
    reducer: overwrite,
    default: () => "real",
  }),
  plan: Annotation<AgentPlan | null>({
    reducer: overwrite,
    default: () => null,
  }),
  execution: Annotation<AgentExecution | null>({
    reducer: overwrite,
    default: () => null,
  }),
});

function formatDateLabel(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
    .format(date)
    .replace(/\//g, "-");
}

function formatTimeLabel(date: Date) {
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function uniqueList(items: string[]) {
  return Array.from(new Set(items.map((item) => item.trim()).filter(Boolean)));
}

function titleCase(value: string) {
  return value
    .toLowerCase()
    .replace(/\b([a-z])/g, (match) => match.toUpperCase())
    .replace(/\bDr\b/g, "Dr.");
}

function listFields(updates: Partial<InteractionForm>) {
  return Object.entries(updates)
    .filter(([, value]) => {
      if (Array.isArray(value)) {
        return value.length > 0;
      }
      return Boolean(value);
    })
    .map(([key]) => key);
}

function describeFields(fields: string[]) {
  return fields.length ? fields.join(", ") : "no field changes";
}

function normalizeWhitespace(input: string) {
  return input.replace(/\s+/g, " ").trim();
}

function sentenceCase(input: string) {
  const trimmed = normalizeWhitespace(input);
  if (!trimmed) {
    return "";
  }
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function parseDateFromText(text: string) {
  const lower = text.toLowerCase();
  const today = new Date();

  if (lower.includes("today")) {
    return formatDateLabel(today);
  }
  if (lower.includes("yesterday")) {
    const date = new Date(today);
    date.setDate(date.getDate() - 1);
    return formatDateLabel(date);
  }
  if (lower.includes("tomorrow")) {
    const date = new Date(today);
    date.setDate(date.getDate() + 1);
    return formatDateLabel(date);
  }

  const ddmmyyyy = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/);
  if (ddmmyyyy) {
    const day = ddmmyyyy[1].padStart(2, "0");
    const month = ddmmyyyy[2].padStart(2, "0");
    const year = ddmmyyyy[3].length === 2 ? `20${ddmmyyyy[3]}` : ddmmyyyy[3];
    return `${day}-${month}-${year}`;
  }

  const yyyymmdd = text.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
  if (yyyymmdd) {
    const year = yyyymmdd[1];
    const month = yyyymmdd[2].padStart(2, "0");
    const day = yyyymmdd[3].padStart(2, "0");
    return `${day}-${month}-${year}`;
  }

  return "";
}

function parseTimeFromText(text: string) {
  const lower = text.toLowerCase();
  const clockTime = lower.match(/\b(\d{1,2}):(\d{2})\b/);
  if (clockTime) {
    return `${clockTime[1].padStart(2, "0")}:${clockTime[2]}`;
  }

  const meridiem = lower.match(/\b(\d{1,2})\s?(am|pm)\b/);
  if (meridiem) {
    let hours = Number(meridiem[1]);
    const suffix = meridiem[2];
    if (suffix === "pm" && hours < 12) {
      hours += 12;
    }
    if (suffix === "am" && hours === 12) {
      hours = 0;
    }
    return `${String(hours).padStart(2, "0")}:00`;
  }

  return "";
}

function detectSentiment(text: string): Sentiment {
  const lower = text.toLowerCase();
  if (/(negative|upset|concerned|frustrated|resistant|poor reaction)/.test(lower)) {
    return "negative";
  }
  if (/(neutral|mixed|informational|balanced)/.test(lower)) {
    return "neutral";
  }
  if (/(positive|good|great|engaged|interested|receptive|well received)/.test(lower)) {
    return "positive";
  }
  return "";
}

function detectInteractionType(text: string): InteractionType {
  const lower = text.toLowerCase();
  if (/(zoom|virtual|teams|webinar)/.test(lower)) {
    return "Virtual";
  }
  if (/(email|emailed|mail)/.test(lower)) {
    return "Email";
  }
  if (/(call|phone|called)/.test(lower)) {
    return "Call";
  }
  if (/(conference|event|symposium|booth)/.test(lower)) {
    return "Conference";
  }
  if (/(met|meeting|visit|visited|discussed|spoke with|caught up)/.test(lower)) {
    return "Meeting";
  }
  return "";
}

function extractDoctorName(text: string) {
  const doctorMatch = text.match(/\b(?:dr\.?|doctor)\s+[A-Za-z]+(?:\s+[A-Za-z]+){0,2}/i);
  if (!doctorMatch) {
    return "";
  }
  return titleCase(doctorMatch[0].replace(/^doctor/i, "Dr."));
}

function extractTopics(text: string) {
  const topicMatch = text.match(
    /(?:discussed|talked about|covered|reviewed|focused on|about)\s+([^.!?]+)/i,
  );
  if (!topicMatch) {
    return "";
  }
  return sentenceCase(topicMatch[1].replace(/\b(the sentiment|and the sentiment|sentiment).*$/i, ""));
}

function extractAttendees(text: string, hcpName: string) {
  const withMatch = text.match(/\bwith\s+([^.!?]+)/i);
  if (!withMatch) {
    return [];
  }

  const cleaned = withMatch[1]
    .replace(/\bdiscussed\b.*$/i, "")
    .replace(/\bshared\b.*$/i, "")
    .replace(/\bthe sentiment\b.*$/i, "")
    .trim();

  const possibleNames = cleaned
    .split(/,| and /i)
    .map((item) => titleCase(item.trim()))
    .filter((item) => item && item !== hcpName);

  return uniqueList(possibleNames);
}

function extractMaterials(text: string) {
  const lower = text.toLowerCase();
  const materials: string[] = [];

  if (/(brochure|brochures)/.test(lower)) {
    materials.push("Brochures");
  }
  if (/(pdf|one-pager|leave behind)/.test(lower)) {
    materials.push("Efficacy PDF");
  }
  if (/(deck|slides|presentation)/.test(lower)) {
    materials.push("Slide Deck");
  }
  if (/(leaflet|flyer)/.test(lower)) {
    materials.push("Patient Leaflet");
  }
  if (/(journal article|publication|paper)/.test(lower)) {
    materials.push("Publication Reprint");
  }

  return uniqueList(materials);
}

function extractSamples(text: string) {
  const lower = text.toLowerCase();
  const results: string[] = [];
  const quantified = lower.match(/\b(\d+)\s+([a-z\- ]+)?samples?\b/i);

  if (quantified) {
    const descriptor = sentenceCase(normalizeWhitespace(quantified[2] ?? "")).trim();
    results.push(`${quantified[1]} ${descriptor ? `${descriptor} ` : ""}samples`.trim());
  } else if (/\bsample|samples\b/.test(lower)) {
    results.push("Product samples");
  }

  return uniqueList(results);
}

function extractFollowUps(text: string) {
  const clauses = text
    .split(/[.!?]/)
    .map((item) => item.trim())
    .filter(Boolean);

  const followUps = clauses.filter((clause) =>
    /(follow[- ]?up|next step|send|schedule|arrange|share|reconnect|email|invite)/i.test(clause),
  );

  return uniqueList(followUps.map(sentenceCase));
}

function extractOutcomes(text: string) {
  const outcomeMatch = text.match(/(?:outcome|agreed|decided|result|next step)\s*[:\-]?\s*([^.!?]+)/i);
  if (!outcomeMatch) {
    return "";
  }
  return sentenceCase(outcomeMatch[1]);
}

function createSummary(form: InteractionForm) {
  if (!form.hcpName && !form.topicsDiscussed) {
    return "Awaiting interaction details from the assistant chat.";
  }

  const segments = [
    form.date ? `On ${form.date}` : "Interaction logged",
    form.hcpName ? `with ${form.hcpName}` : "with the HCP",
    form.interactionType ? `during a ${form.interactionType.toLowerCase()}` : "",
    form.topicsDiscussed ? `covering ${form.topicsDiscussed.toLowerCase()}` : "",
    form.sentiment ? `with ${form.sentiment} sentiment` : "",
  ].filter(Boolean);

  return sentenceCase(`${segments.join(" ")}.`);
}

function createOutcomes(form: InteractionForm) {
  if (form.outcomes) {
    return form.outcomes;
  }

  const outcomeParts: string[] = [];
  if (form.materialsShared.length) {
    outcomeParts.push(`Shared ${form.materialsShared.join(", ")}`);
  }
  if (form.samplesDistributed.length) {
    outcomeParts.push(`Distributed ${form.samplesDistributed.join(", ")}`);
  }
  if (form.followUpActions.length) {
    outcomeParts.push(`Next steps: ${form.followUpActions.join("; ")}`);
  }

  return outcomeParts.join(". ");
}

function createSuggestions(form: InteractionForm) {
  const suggestions: string[] = [];

  if (!form.followUpActions.length) {
    suggestions.push("Add a specific follow-up commitment for the next touchpoint.");
  }
  if (form.sentiment === "negative") {
    suggestions.push("Schedule a short recovery meeting and address objections with evidence.");
  }
  if (form.sentiment === "positive") {
    suggestions.push("Convert interest into a dated follow-up and share supporting evidence.");
  }
  if (!form.materialsShared.length) {
    suggestions.push("Consider sharing a brochure, PDF, or evidence deck aligned to the topic.");
  }
  if (form.topicsDiscussed && !/efficacy|safety|access|adherence/i.test(form.topicsDiscussed)) {
    suggestions.push("Capture a sharper scientific topic summary for future analytics.");
  }

  return uniqueList(suggestions).slice(0, 3);
}

function enrichForm(form: InteractionForm) {
  return {
    ...form,
    summary: createSummary(form),
    outcomes: createOutcomes(form),
    aiSuggestions: createSuggestions(form),
  };
}

function pickScalarUpdates(text: string) {
  const hcpName = extractDoctorName(text);
  const interactionType = detectInteractionType(text);
  const date = parseDateFromText(text);
  const time = parseTimeFromText(text);
  const topicsDiscussed = extractTopics(text);
  const sentiment = detectSentiment(text);
  const outcomes = extractOutcomes(text);

  return {
    ...(hcpName ? { hcpName } : {}),
    ...(interactionType ? { interactionType } : {}),
    ...(date ? { date } : {}),
    ...(time ? { time } : {}),
    ...(topicsDiscussed ? { topicsDiscussed } : {}),
    ...(sentiment ? { sentiment } : {}),
    ...(outcomes ? { outcomes } : {}),
  } satisfies Partial<InteractionForm>;
}

function determineTool(input: string, currentForm: InteractionForm): ToolName {
  const lower = input.toLowerCase();
  const hasExistingData = Boolean(currentForm.hcpName || currentForm.topicsDiscussed || currentForm.summary);

  if (/(summarize|summary|recap|next best action|suggest next|what happened)/.test(lower)) {
    return "summarize_interaction";
  }
  if (/(sorry|actually|instead|correct|correction|update the|change|edit|was actually)/.test(lower)) {
    return "edit_interaction";
  }
  if (/(follow[- ]?up|schedule|reconnect|next step|send|invite|email)/.test(lower) && hasExistingData) {
    return "schedule_follow_up";
  }
  if (/(brochure|brochures|sample|samples|pdf|deck|leaflet|material|shared|distributed|left behind)/.test(lower) && hasExistingData) {
    return "manage_materials";
  }
  if (/(met|meeting|visit|visited|spoke with|called|discussion|discussed|interaction)/.test(lower)) {
    return "log_interaction";
  }
  return hasExistingData ? "summarize_interaction" : "help";
}

function sanitizeUpdates(updates: Partial<InteractionForm>) {
  return {
    ...updates,
    attendees: updates.attendees ? uniqueList(updates.attendees) : undefined,
    materialsShared: updates.materialsShared ? uniqueList(updates.materialsShared) : undefined,
    samplesDistributed: updates.samplesDistributed ? uniqueList(updates.samplesDistributed) : undefined,
    followUpActions: updates.followUpActions ? uniqueList(updates.followUpActions) : undefined,
    aiSuggestions: updates.aiSuggestions ? uniqueList(updates.aiSuggestions) : undefined,
  } satisfies Partial<InteractionForm>;
}

function createDemoPlan(input: string, currentForm: InteractionForm): AgentPlan {
  const tool = determineTool(input, currentForm);
  const scalarUpdates = pickScalarUpdates(input);
  const hcpName = scalarUpdates.hcpName ?? currentForm.hcpName;
  const attendees = extractAttendees(input, hcpName);
  const materialsShared = extractMaterials(input);
  const samplesDistributed = extractSamples(input);
  const followUpActions = extractFollowUps(input);
  const reasoning: string[] = [];

  if (tool === "log_interaction") {
    reasoning.push("Detected a fresh interaction narrative.");
  }
  if (tool === "edit_interaction") {
    reasoning.push("Detected correction language indicating a selective patch.");
  }
  if (tool === "manage_materials") {
    reasoning.push("Detected materials or sample distribution language.");
  }
  if (tool === "schedule_follow_up") {
    reasoning.push("Detected next-step or scheduling language.");
  }
  if (tool === "summarize_interaction") {
    reasoning.push("Detected a request for recap or suggested next actions.");
  }
  if (tool === "help") {
    reasoning.push("No strong CRM intent was detected, so the assistant should guide the user.");
  }

  const updates: Partial<InteractionForm> = {
    ...scalarUpdates,
    ...(attendees.length ? { attendees } : {}),
    ...(materialsShared.length ? { materialsShared } : {}),
    ...(samplesDistributed.length ? { samplesDistributed } : {}),
    ...(followUpActions.length ? { followUpActions } : {}),
  };

  if (!scalarUpdates.date && tool === "log_interaction") {
    updates.date = formatDateLabel(new Date());
    reasoning.push("No explicit date found, so today was used for the interaction.");
  }

  if (!scalarUpdates.time && tool === "log_interaction") {
    updates.time = formatTimeLabel(new Date());
    reasoning.push("No explicit time found, so the current time was used.");
  }

  if (tool === "summarize_interaction") {
    reasoning.push("Summary tool will refresh the AI summary and next-best-action suggestions.");
  }

  return {
    tool,
    confidence: tool === "help" ? 0.45 : 0.82,
    reasoning,
    updates: sanitizeUpdates(updates),
  };
}

function normalizePlan(raw: Partial<AgentPlan>, input: string, currentForm: InteractionForm): AgentPlan {
  const fallback = createDemoPlan(input, currentForm);
  const tool = raw.tool && [
    "log_interaction",
    "edit_interaction",
    "manage_materials",
    "schedule_follow_up",
    "summarize_interaction",
    "help",
  ].includes(raw.tool)
    ? raw.tool
    : fallback.tool;

  return {
    tool,
    confidence:
      typeof raw.confidence === "number" && raw.confidence >= 0 && raw.confidence <= 1
        ? raw.confidence
        : fallback.confidence,
    reasoning:
      Array.isArray(raw.reasoning) && raw.reasoning.length
        ? raw.reasoning.map((item) => sentenceCase(String(item)))
        : fallback.reasoning,
    updates: sanitizeUpdates(raw.updates ?? fallback.updates),
  };
}

/**
 * Calls the FastAPI backend which holds the Groq API key securely.
 * Endpoint: POST {backendUrl}/api/agent
 * The backend runs LangGraph + Groq (gemma2-9b-it or llama-3.3-70b-versatile).
 */
async function analyzeViaBackend(
  input: string,
  currentForm: InteractionForm,
  chatHistory: ChatMessage[],
  backendUrl: string,
  groqModel: GroqModel,
) {
  const recentHistory = chatHistory.slice(-6).map((message) => ({
    role: message.role,
    content: message.content,
  }));

  const url = backendUrl.replace(/\/+$/, "");
  const response = await fetch(`${url}/api/agent`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: input,
      current_form: currentForm,
      chat_history: recentHistory,
      model: groqModel,
    }),
  });

  if (!response.ok) {
    throw new Error(`Backend returned status ${response.status}`);
  }

  const data = (await response.json()) as Partial<AgentPlan>;
  return normalizePlan(data, input, currentForm);
}

function applyLogTool(currentForm: InteractionForm, updates: Partial<InteractionForm>) {
  const next: InteractionForm = {
    ...currentForm,
    ...updates,
    attendees: uniqueList([...(currentForm.attendees ?? []), ...(updates.attendees ?? [])]),
    materialsShared: uniqueList([
      ...(currentForm.materialsShared ?? []),
      ...(updates.materialsShared ?? []),
    ]),
    samplesDistributed: uniqueList([
      ...(currentForm.samplesDistributed ?? []),
      ...(updates.samplesDistributed ?? []),
    ]),
    followUpActions: uniqueList([
      ...(currentForm.followUpActions ?? []),
      ...(updates.followUpActions ?? []),
    ]),
    aiSuggestions: currentForm.aiSuggestions,
  };

  return enrichForm(next);
}

function applyEditTool(currentForm: InteractionForm, updates: Partial<InteractionForm>) {
  const next: InteractionForm = {
    ...currentForm,
    ...updates,
    attendees: updates.attendees ? uniqueList(updates.attendees) : currentForm.attendees,
    materialsShared: updates.materialsShared
      ? uniqueList(updates.materialsShared)
      : currentForm.materialsShared,
    samplesDistributed: updates.samplesDistributed
      ? uniqueList(updates.samplesDistributed)
      : currentForm.samplesDistributed,
    followUpActions: updates.followUpActions
      ? uniqueList(updates.followUpActions)
      : currentForm.followUpActions,
    aiSuggestions: currentForm.aiSuggestions,
  };

  return enrichForm(next);
}

function applyMaterialsTool(currentForm: InteractionForm, updates: Partial<InteractionForm>) {
  const next: InteractionForm = {
    ...currentForm,
    materialsShared: uniqueList([
      ...currentForm.materialsShared,
      ...(updates.materialsShared ?? []),
    ]),
    samplesDistributed: uniqueList([
      ...currentForm.samplesDistributed,
      ...(updates.samplesDistributed ?? []),
    ]),
  };

  return enrichForm(next);
}

function applyFollowUpTool(currentForm: InteractionForm, updates: Partial<InteractionForm>) {
  const next: InteractionForm = {
    ...currentForm,
    followUpActions: uniqueList([
      ...currentForm.followUpActions,
      ...(updates.followUpActions ?? []),
    ]),
  };

  return enrichForm(next);
}

function applySummaryTool(currentForm: InteractionForm) {
  return enrichForm({ ...currentForm });
}

function buildTrace(tool: ToolName, mode: EngineMode, updates: Partial<InteractionForm>, reasoning: string[]) {
  return [
    {
      label: "Intent analysis",
      detail: `LangGraph routed the message to ${tool} using ${mode.toUpperCase()} mode.`,
    },
    {
      label: "Entity extraction",
      detail: `Parsed ${describeFields(listFields(updates))}.`,
    },
    {
      label: "Execution reasoning",
      detail: reasoning.join(" "),
    },
  ] satisfies TraceEntry[];
}

function listHuman(items: string[]) {
  return items.length ? items.join(", ") : "none";
}

function buildAssistantMessage(tool: ToolName, form: InteractionForm, updates: Partial<InteractionForm>) {
  const changed = listFields(updates);

  switch (tool) {
    case "log_interaction":
      return `Logged the interaction for ${form.hcpName || "the HCP"}. I populated ${describeFields(changed)} and synchronized the form on the left.`;
    case "edit_interaction":
      return `Updated only the requested fields: ${describeFields(changed)}. Existing interaction details were preserved.`;
    case "manage_materials":
      return `Recorded materials and samples. Materials shared: ${listHuman(form.materialsShared)}. Samples distributed: ${listHuman(form.samplesDistributed)}.`;
    case "schedule_follow_up":
      return `Added follow-up planning to the interaction. Current next steps: ${listHuman(form.followUpActions)}.`;
    case "summarize_interaction":
      return `Refreshed the AI summary and next-best-action suggestions based on the current form.`;
    default:
      return "I can log a new interaction, patch edits, manage shared materials, add follow-ups, or summarize the interaction. Try describing an HCP meeting naturally.";
  }
}

function buildExecution(
  tool: ToolName,
  mode: EngineMode,
  reasoning: string[],
  updates: Partial<InteractionForm>,
  form: InteractionForm,
  confidence: number,
): AgentExecution {
  return {
    tool,
    mode,
    confidence,
    reasoning,
    assistantMessage: buildAssistantMessage(tool, form, updates),
    form,
    trace: buildTrace(tool, mode, updates, reasoning),
  };
}

async function analyzeNode(state: typeof AgentState.State) {
  // If a backend URL is provided, call FastAPI which securely holds the Groq key
  if (state.apiKey.trim()) {
    try {
      const plan = await analyzeViaBackend(
        state.input,
        state.currentForm,
        state.chatHistory,
        state.apiKey,
        state.groqModel,
      );
      return {
        plan,
        mode: "groq" as EngineMode,
      };
    } catch {
      // Backend unreachable — fall back to built-in real parser
      return {
        plan: createDemoPlan(state.input, state.currentForm),
        mode: "real" as EngineMode,
      };
    }
  }

  // No backend URL — use built-in real parser engine
  return {
    plan: createDemoPlan(state.input, state.currentForm),
    mode: "real" as EngineMode,
  };
}

function routeAfterAnalyze(state: typeof AgentState.State) {
  return state.plan?.tool ?? "help";
}

function logInteractionNode(state: typeof AgentState.State) {
  const plan = state.plan ?? createDemoPlan(state.input, state.currentForm);
  const form = applyLogTool(state.currentForm, plan.updates);
  return {
    currentForm: form,
    execution: buildExecution(plan.tool, state.mode, plan.reasoning, plan.updates, form, plan.confidence),
  };
}

function editInteractionNode(state: typeof AgentState.State) {
  const plan = state.plan ?? createDemoPlan(state.input, state.currentForm);
  const form = applyEditTool(state.currentForm, plan.updates);
  return {
    currentForm: form,
    execution: buildExecution(plan.tool, state.mode, plan.reasoning, plan.updates, form, plan.confidence),
  };
}

function manageMaterialsNode(state: typeof AgentState.State) {
  const plan = state.plan ?? createDemoPlan(state.input, state.currentForm);
  const form = applyMaterialsTool(state.currentForm, plan.updates);
  return {
    currentForm: form,
    execution: buildExecution(plan.tool, state.mode, plan.reasoning, plan.updates, form, plan.confidence),
  };
}

function scheduleFollowUpNode(state: typeof AgentState.State) {
  const plan = state.plan ?? createDemoPlan(state.input, state.currentForm);
  const form = applyFollowUpTool(state.currentForm, plan.updates);
  return {
    currentForm: form,
    execution: buildExecution(plan.tool, state.mode, plan.reasoning, plan.updates, form, plan.confidence),
  };
}

function summarizeInteractionNode(state: typeof AgentState.State) {
  const plan = state.plan ?? createDemoPlan(state.input, state.currentForm);
  const form = applySummaryTool(state.currentForm);
  return {
    currentForm: form,
    execution: buildExecution(plan.tool, state.mode, plan.reasoning, plan.updates, form, plan.confidence),
  };
}

function helpNode(state: typeof AgentState.State) {
  const plan = state.plan ?? createDemoPlan(state.input, state.currentForm);
  const form = enrichForm(state.currentForm);
  return {
    currentForm: form,
    execution: buildExecution("help", state.mode, plan.reasoning, {}, form, plan.confidence),
  };
}

const workflow = new StateGraph(AgentState)
  .addNode("analyze", analyzeNode)
  .addNode("log_interaction", logInteractionNode)
  .addNode("edit_interaction", editInteractionNode)
  .addNode("manage_materials", manageMaterialsNode)
  .addNode("schedule_follow_up", scheduleFollowUpNode)
  .addNode("summarize_interaction", summarizeInteractionNode)
  .addNode("help", helpNode)
  .addEdge(START, "analyze")
  .addConditionalEdges("analyze", routeAfterAnalyze, {
    log_interaction: "log_interaction",
    edit_interaction: "edit_interaction",
    manage_materials: "manage_materials",
    schedule_follow_up: "schedule_follow_up",
    summarize_interaction: "summarize_interaction",
    help: "help",
  })
  .addEdge("log_interaction", END)
  .addEdge("edit_interaction", END)
  .addEdge("manage_materials", END)
  .addEdge("schedule_follow_up", END)
  .addEdge("summarize_interaction", END)
  .addEdge("help", END)
  .compile();

export async function runHcpLangGraphAgent(input: AgentInput) {
  const result = await workflow.invoke(input);
  return result.execution ?? {
    tool: "help",
    mode: input.apiKey.trim() ? "groq" : "real",
    confidence: 0.4,
    reasoning: ["The workflow completed without a structured execution payload."],
    assistantMessage:
      "I could not confidently update the form. Please describe the HCP interaction, a correction, materials shared, follow-up steps, or ask for a summary.",
    form: enrichForm(input.currentForm),
    trace: [
      {
        label: "Fallback",
        detail: "Returned a safe help response.",
      },
    ],
  } satisfies AgentExecution;
}
