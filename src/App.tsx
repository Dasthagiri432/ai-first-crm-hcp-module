import { FormEvent, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { cn } from "@/utils/cn";
import { runHcpLangGraphAgent } from "@/lib/hcpAgent";
import {
  addUserMessage,
  applyAgentExecution,
  resetWorkspace,
  setProcessing,
} from "@/store/interactionSlice";
import type { AppDispatch, RootState } from "@/store";
import type { InteractionForm, Sentiment, ToolName, TraceEntry } from "@/types";

const quickPrompts = [
  "Met Dr. Smith, discussed Product X efficacy, positive sentiment, shared brochures",
  "Change name to Dr. John, sentiment was negative",
  "Send efficacy PDF in 2 weeks, schedule a callback",
  "Distributed 3 samples and left a patient leaflet",
  "Summarize and suggest next actions",
];



function ReadOnlyInput({
  label,
  value,
  placeholder,
}: {
  label: string;
  value: string;
  placeholder: string;
}) {
  return (
    <label className="space-y-2">
      <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">{label}</span>
      <input
        readOnly
        value={value}
        placeholder={placeholder}
        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 shadow-sm outline-none placeholder:text-slate-400"
      />
    </label>
  );
}

function ReadOnlyTextArea({
  label,
  value,
  placeholder,
  rows = 4,
}: {
  label: string;
  value: string;
  placeholder: string;
  rows?: number;
}) {
  return (
    <label className="space-y-2">
      <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">{label}</span>
      <textarea
        readOnly
        rows={rows}
        value={value}
        placeholder={placeholder}
        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700 shadow-sm outline-none placeholder:text-slate-400"
      />
    </label>
  );
}

function ArrayField({
  label,
  items,
  emptyLabel,
  actionLabel,
}: {
  label: string;
  items: string[];
  emptyLabel: string;
  actionLabel?: string;
}) {
  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">{label}</span>
        {actionLabel ? (
          <button
            type="button"
            disabled
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-500"
          >
            {actionLabel}
          </button>
        ) : null}
      </div>
      {items.length ? (
        <div className="flex flex-wrap gap-2">
          {items.map((item) => (
            <span
              key={item}
              className="rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700"
            >
              {item}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-sm text-slate-400">{emptyLabel}</p>
      )}
    </div>
  );
}

function SentimentSelector({ sentiment }: { sentiment: Sentiment }) {
  const options: Array<{ value: Exclude<Sentiment, "">; label: string; active: string }> = [
    {
      value: "positive",
      label: "Positive",
      active: "border-emerald-300 bg-emerald-50 text-emerald-700",
    },
    {
      value: "neutral",
      label: "Neutral",
      active: "border-amber-300 bg-amber-50 text-amber-700",
    },
    {
      value: "negative",
      label: "Negative",
      active: "border-rose-300 bg-rose-50 text-rose-700",
    },
  ];

  return (
    <div className="space-y-2">
      <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
        Observed / inferred HCP sentiment
      </span>
      <div className="grid gap-2 sm:grid-cols-3">
        {options.map((option) => {
          const selected = sentiment === option.value;
          return (
            <div
              key={option.value}
              className={cn(
                "flex items-center gap-3 rounded-xl border px-3 py-3 text-sm font-medium transition",
                selected
                  ? option.active
                  : "border-slate-200 bg-white text-slate-500 shadow-sm",
              )}
            >
              <span
                className={cn(
                  "h-3 w-3 rounded-full border",
                  selected ? "border-current bg-current" : "border-slate-300",
                )}
              />
              {option.label}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ToolBadge({ tool }: { tool?: ToolName }) {
  if (!tool) {
    return null;
  }

  return (
    <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-indigo-700">
      {tool.replace(/_/g, " ")}
    </span>
  );
}

function MessageBubble({
  role,
  content,
  timestamp,
  tool,
  mode,
}: {
  role: "assistant" | "user";
  content: string;
  timestamp: string;
  tool?: ToolName;
  mode?: string;
}) {
  const isAssistant = role === "assistant";

  return (
    <div className={cn("flex", isAssistant ? "justify-start" : "justify-end")}>
      <div
        className={cn(
          "max-w-[92%] rounded-2xl px-4 py-3 shadow-sm",
          isAssistant
            ? "border border-slate-200 bg-white text-slate-700"
            : "bg-slate-900 text-white",
        )}
      >
        <div className="mb-2 flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.18em]">
          <span className={cn(isAssistant ? "text-slate-400" : "text-slate-300")}>{role}</span>
          <span className={cn(isAssistant ? "text-slate-300" : "text-slate-500")}>•</span>
          <span className={cn(isAssistant ? "text-slate-400" : "text-slate-300")}>{timestamp}</span>
          {mode ? (
            <span
              className={cn(
                "rounded-full px-2 py-0.5 font-semibold",
                mode === "groq"
                  ? "bg-emerald-100 text-emerald-700"
                  : isAssistant
                    ? "bg-slate-100 text-slate-500"
                    : "bg-white/10 text-slate-200",
              )}
            >
              {mode}
            </span>
          ) : null}
          <ToolBadge tool={tool} />
        </div>
        <p className="whitespace-pre-wrap text-sm leading-6">{content}</p>
      </div>
    </div>
  );
}

function TraceList({ trace }: { trace: TraceEntry[] }) {
  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">LangGraph run trace</p>
          <p className="text-xs text-slate-500">How the assistant decided which tool to run.</p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
          3-step trace
        </span>
      </div>
      <div className="space-y-3">
        {trace.map((entry) => (
          <div key={`${entry.label}-${entry.detail}`} className="flex gap-3">
            <div className="mt-1 h-2.5 w-2.5 rounded-full bg-indigo-500" />
            <div>
              <p className="text-sm font-medium text-slate-800">{entry.label}</p>
              <p className="text-sm text-slate-500">{entry.detail}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function InteractionPanel({ form }: { form: InteractionForm }) {
  return (
    <section className="rounded-[28px] border border-slate-200 bg-slate-50/90 p-4 shadow-[0_20px_60px_-32px_rgba(15,23,42,0.4)] sm:p-5 lg:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-emerald-700">Interaction details</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Log HCP Interaction</h2>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
          <span className="text-sm">✦</span>
          Manual editing disabled — AI controlled
        </div>
      </div>

      <div className="space-y-4 rounded-[22px] border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="grid gap-4 xl:grid-cols-2">
          <ReadOnlyInput label="HCP Name" value={form.hcpName} placeholder="Search or select HCP..." />
          <ReadOnlyInput
            label="Interaction Type"
            value={form.interactionType}
            placeholder="Meeting, call, email..."
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <ReadOnlyInput label="Date" value={form.date} placeholder="DD-MM-YYYY" />
          <ReadOnlyInput label="Time" value={form.time} placeholder="HH:MM" />
        </div>

        <ReadOnlyInput
          label="Attendees"
          value={form.attendees.join(", ")}
          placeholder="Enter names or search..."
        />

        <ReadOnlyTextArea
          label="Topics Discussed"
          value={form.topicsDiscussed}
          placeholder="Enter key discussion points..."
          rows={4}
        />

        <button
          type="button"
          disabled
          className="inline-flex rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-500"
        >
          ✦ Summarize from voice note (requires consent)
        </button>

        <div className="space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Materials shared / samples distributed
          </p>
          <ArrayField
            label="Materials shared"
            items={form.materialsShared}
            emptyLabel="No materials added."
            actionLabel="Search / Add"
          />
          <ArrayField
            label="Samples distributed"
            items={form.samplesDistributed}
            emptyLabel="No samples added."
            actionLabel="Add sample"
          />
        </div>

        <SentimentSelector sentiment={form.sentiment} />

        <ReadOnlyTextArea
          label="Outcomes"
          value={form.outcomes}
          placeholder="Key outcomes or agreements..."
          rows={4}
        />

        <ArrayField
          label="Follow-up actions"
          items={form.followUpActions}
          emptyLabel="No follow-up actions captured yet."
        />

        <ArrayField
          label="AI suggested follow-up"
          items={form.aiSuggestions}
          emptyLabel="Ask the assistant to summarize and suggest next best actions."
        />

        <ReadOnlyTextArea
          label="AI summary"
          value={form.summary}
          placeholder="The summary will be generated by the AI assistant."
          rows={4}
        />
      </div>
    </section>
  );
}

export default function App() {
  const dispatch = useDispatch<AppDispatch>();
  const { chat, engineMode, form, groqModel, lastTool, processing, toolTrace } = useSelector(
    (state: RootState) => state.interaction,
  );
  const engineLabel = engineMode === "groq" ? `Groq (${groqModel})` : "Real parser";
  const [draft, setDraft] = useState("");

  const submitPrompt = async (promptText: string) => {
    const content = promptText.trim();
    if (!content || processing) {
      return;
    }

    const nextHistory = [
      ...chat,
      {
        id: "pending-user-message",
        role: "user" as const,
        content,
        timestamp: "now",
      },
    ];

    dispatch(addUserMessage(content));
    dispatch(setProcessing(true));
    setDraft("");

    try {
      const execution = await runHcpLangGraphAgent({
        input: content,
        currentForm: form,
        chatHistory: nextHistory,
        apiKey: "http://localhost:5000",
        groqModel,
      });
      dispatch(applyAgentExecution(execution));
    } catch {
      dispatch(
        applyAgentExecution({
          tool: "help",
          mode: "real",
          confidence: 0.3,
          reasoning: ["The assistant encountered an unexpected runtime error."],
          assistantMessage:
            "Something went wrong while processing that prompt. Please try again with a concise interaction description or a correction request.",
          form,
          trace: [
            {
              label: "Runtime fallback",
              detail: "The app returned a safe assistant response and kept the existing form unchanged.",
            },
            {
              label: "Suggested retry",
              detail: "Try phrasing the prompt as a log, edit, materials, follow-up, or summary command.",
            },
            {
              label: "State safety",
              detail: "No manual form entry occurred and the current interaction draft was preserved.",
            },
          ],
        }),
      );
    } finally {
      dispatch(setProcessing(false));
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await submitPrompt(draft);
  };



  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(16,185,129,0.08),_transparent_32%),linear-gradient(180deg,#f8fafc_0%,#f1f5f9_100%)] text-slate-900">
      <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <header className="rounded-[28px] border border-slate-200 bg-white/80 p-5 shadow-[0_18px_60px_-36px_rgba(15,23,42,0.5)] backdrop-blur sm:p-6">
          <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
            <div className="max-w-3xl space-y-3">
              <div>
                <h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                  LangGraph-powered HCP interaction screen
                </h1>
                <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600 sm:text-base">
                  The left form is read-only. The AI assistant drives every field update using a five-tool LangGraph workflow with Redux state management. The Groq API key is stored securely in the FastAPI backend — the frontend calls <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">POST /api/agent</code> and never handles the key directly.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 xl:min-w-[520px]">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">State layer</p>
                <p className="mt-2 text-lg font-semibold text-slate-950">Redux Toolkit</p>
                <p className="mt-1 text-sm text-slate-500">Single source of truth for form sync.</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">Agent orchestration</p>
                <p className="mt-2 text-lg font-semibold text-slate-950">5 LangGraph tools</p>
                <p className="mt-1 text-sm text-slate-500">Log, edit, materials, follow-up, summary.</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">LLM via FastAPI</p>
                <p className="mt-2 text-lg font-semibold text-slate-950">{groqModel}</p>
                <p className="mt-1 text-sm text-slate-500">Groq key secured in backend .env.</p>
              </div>
            </div>
          </div>
        </header>

        <div className="grid gap-6 xl:grid-cols-[1.5fr_0.95fr]">
          <InteractionPanel form={form} />

          <section className="flex min-h-[860px] flex-col rounded-[28px] border border-slate-200 bg-white p-4 shadow-[0_20px_60px_-32px_rgba(15,23,42,0.4)] sm:p-5 lg:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-indigo-700">
                  🤖 AI Assistant
                </div>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">Log interaction via chat</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Use the assistant to control the form. Manual field entry is disabled on the left.
                </p>
              </div>
              <div className="space-y-2 text-right">
                <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  {engineLabel}
                </div>
                {lastTool ? (
                  <div className="text-xs font-medium uppercase tracking-[0.18em] text-slate-400">
                    Last tool: {lastTool.replace(/_/g, " ")}
                  </div>
                ) : null}
              </div>
            </div>



            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-4">
              {chat.map((message) => (
                <MessageBubble
                  key={message.id}
                  role={message.role}
                  content={message.content}
                  timestamp={message.timestamp}
                  tool={message.tool}
                  mode={message.mode}
                />
              ))}
              {processing ? (
                <div className="flex justify-start">
                  <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 shadow-sm">
                    The agent is analyzing the prompt and selecting the correct tool...
                  </div>
                </div>
              ) : null}
            </div>

            <div className="my-3 flex flex-wrap gap-2">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void submitPrompt(prompt)}
                  disabled={processing}
                  className="rounded-full border border-slate-200 bg-white px-3 py-2 text-left text-xs text-slate-600 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <div className="my-4">
              <TraceList trace={toolTrace} />
            </div>

            <form onSubmit={handleSubmit} className="mt-auto space-y-3">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <textarea
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Describe interaction, request an edit, add materials, add follow-up, or ask for a summary..."
                  rows={4}
                  className="w-full resize-none bg-transparent px-1 py-1 text-sm leading-6 text-slate-700 outline-none placeholder:text-slate-400"
                />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => dispatch(resetWorkspace())}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
                    >
                      Reset
                    </button>
                    <button
                      type="submit"
                      disabled={processing || !draft.trim()}
                      className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {processing ? "Running..." : "Log"}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          </section>
        </div>


      </div>
    </div>
  );
}
