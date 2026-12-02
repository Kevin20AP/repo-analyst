"use client";

import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  GitBranch, Sparkles, Search, FileText, Loader2,
  CheckCircle2, AlertCircle, Clock,
} from "lucide-react";

// Where your FastAPI backend lives.
const API = "http://localhost:8000";

export default function Home() {
  // --- State: values React "watches"; calling a setter re-renders the page. ---
  const [repoUrl, setRepoUrl] = useState("");
  const [jobId, setJobId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [report, setReport] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // --- Step 1: user clicks Analyze → POST /analyze. ---
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setReport(null);
    setStatus("queued");
    try {
      const res = await fetch(`${API}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo_url: repoUrl }),
      });
      const data = await res.json();
      setJobId(data.job_id); // triggers the polling effect below
    } catch {
      setError("Could not reach the backend. Is it running on :8000?");
      setStatus(null);
    }
  }

  // --- Step 2: poll /status every 2s until done, then fetch the report. ---
  useEffect(() => {
    if (!jobId) return;
    if (status === "done" || status === "failed") return;

    const timer = setInterval(async () => {
      try {
        const res = await fetch(`${API}/status/${jobId}`);
        const data = await res.json();
        setStatus(data.status);

        if (data.status === "done") {
          const r = await fetch(`${API}/report/${jobId}`);
          const rd = await r.json();
          const text =
            rd.report && rd.report.trim()
              ? rd.report
              : "(the agent finished but returned an empty report — check the worker logs)";
          setReport(text);
        } else if (data.status === "failed") {
          setError("Analysis failed — check the worker logs.");
        }
      } catch {
        setError("Lost connection to the backend.");
      }
    }, 2000);

    return () => clearInterval(timer); // cleanup: stop old timer before re-running
  }, [jobId, status]);

  const busy = status === "queued" || status === "running";

  // status → color classes
  const statusStyles: Record<string, string> = {
    queued: "bg-amber-100 text-amber-700",
    running: "bg-blue-100 text-blue-700",
    done: "bg-emerald-100 text-emerald-700",
    failed: "bg-red-100 text-red-700",
  };

  // status → icon
  const statusIcon: Record<string, React.ReactNode> = {
    queued: <Clock className="h-3.5 w-3.5" />,
    running: <Loader2 className="h-3.5 w-3.5 animate-spin" />,
    done: <CheckCircle2 className="h-3.5 w-3.5" />,
    failed: <AlertCircle className="h-3.5 w-3.5" />,
  };

  // one-click example repos
  const EXAMPLES = [
    "https://github.com/psf/requests",
    "https://github.com/pallets/flask",
    "https://github.com/tiangolo/fastapi",
  ];

  return (
    <main className="relative min-h-screen overflow-hidden bg-gradient-to-br from-indigo-50 via-white to-purple-50 px-4 py-16">
      {/* decorative gradient blobs */}
      <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-indigo-300/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-purple-300/30 blur-3xl" />
      <div className="pointer-events-none absolute top-1/3 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-sky-200/20 blur-3xl" />

      <div className="relative mx-auto w-full max-w-3xl">
        {/* Header with logo mark */}
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-purple-600 shadow-lg shadow-indigo-200">
            <Search className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-5xl font-extrabold tracking-tight bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
            Repo Analyst
          </h1>
        </div>

        <p className="mb-5 text-lg text-gray-600">
          Paste a public GitHub repo URL and the agent explores it, reasons about the code,
          and writes a grounded analysis report.
        </p>

        {/* feature chips */}
        <div className="mb-10 flex flex-wrap gap-2">
          {[
            { icon: <Sparkles className="h-3.5 w-3.5" />, label: "Autonomous agent" },
            { icon: <GitBranch className="h-3.5 w-3.5" />, label: "Any public repo" },
            { icon: <FileText className="h-3.5 w-3.5" />, label: "Grounded report" },
          ].map((f) => (
            <span
              key={f.label}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 text-xs font-medium text-gray-600 ring-1 ring-gray-200 backdrop-blur"
            >
              {f.icon}
              {f.label}
            </span>
          ))}
        </div>

        {/* Input card */}
        <form
          onSubmit={handleSubmit}
          className="flex gap-3 rounded-2xl bg-white p-4 shadow-xl shadow-indigo-100 ring-1 ring-gray-100"
        >
          <div className="flex flex-1 items-center gap-2 rounded-xl border border-gray-200 px-3 focus-within:ring-2 focus-within:ring-indigo-500">
            <GitBranch className="h-5 w-5 shrink-0 text-gray-400" />
            <input
              type="text"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/owner/repo"
              className="flex-1 bg-transparent py-3 text-gray-800 placeholder-gray-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={busy || !repoUrl}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-3 font-semibold text-white shadow-md transition hover:from-indigo-700 hover:to-purple-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {busy ? "Analyzing…" : "Analyze"}
          </button>
        </form>

        {/* example repos */}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-gray-500">
          <span>Try:</span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              onClick={() => setRepoUrl(ex)}
              className="rounded-full bg-white/60 px-3 py-1 text-xs text-indigo-600 ring-1 ring-indigo-100 transition hover:bg-white hover:ring-indigo-300"
            >
              {ex.replace("https://github.com/", "")}
            </button>
          ))}
        </div>

        {/* Status badge */}
        {status && (
          <div className="mt-6 flex items-center gap-2 text-sm text-gray-600">
            <span>Status:</span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                statusStyles[status] ?? "bg-gray-100 text-gray-700"
              }`}
            >
              {statusIcon[status]}
              {status}
            </span>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-700">
            <AlertCircle className="h-5 w-5 shrink-0" />
            {error}
          </div>
        )}

        {/* Working */}
        {busy && (
          <div className="mt-4 flex items-center gap-3 text-gray-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            The agent is working… this can take a minute.
          </div>
        )}

        {/* Empty state (before any run) */}
        {!report && !busy && !error && (
          <div className="mt-10 flex flex-col items-center justify-center rounded-2xl border border-dashed border-gray-200 bg-white/50 py-16 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-100 to-purple-100">
              <FileText className="h-8 w-8 text-indigo-500" />
            </div>
            <p className="font-medium text-gray-700">No report yet</p>
            <p className="text-sm text-gray-400">Enter a repo above and hit Analyze to generate one.</p>
          </div>
        )}

        {/* Report */}
        {report && (
          <article className="prose prose-sm max-w-none mt-6 rounded-2xl border border-gray-100 bg-white p-8 shadow-xl shadow-purple-100">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{report}</ReactMarkdown>
          </article>
        )}
      </div>
    </main>
  );
}