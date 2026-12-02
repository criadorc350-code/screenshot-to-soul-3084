import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  Activity,
  AlertCircle,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BookOpenCheck,
  Bot,
  Check,
  CheckCheck,
  ChevronDown,
  CircleHelp,
  Clock3,
  Copy,
  ExternalLink,
  Eye,
  FileJson2,
  Filter,
  FlaskConical,
  GitCompareArrows,
  Layers3,
  ListFilter,
  LoaderCircle,
  LockKeyhole,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createTrainingExampleFromTask,
  demoAgents,
  demoComparison,
  demoDatasets,
  demoDiagnoses,
  demoProjects,
  demoResults,
  demoRuns,
  demoTasks,
  demoTrace,
  demoTrainingJobs,
  getExportableTrainingExamples,
  getSampleMetrics,
  parseTaskImport,
  toJsonLines,
  type AgentRecord,
  type BenchmarkRun,
  type BenchmarkTask,
  type FailureDiagnosis,
  type TrainingDataset,
  type TrainingExample,
  type TrainingJob,
} from "@/lib/loopbench/data";
import { LoopBenchShell, type LoopBenchPage } from "@/components/loopbench/loopbench-shell";

type ModalKind = "agent" | "task" | "project" | "import" | "dataset" | "training" | "connect" | "run" | "trace" | null;

const pageCopy: Record<LoopBenchPage, { eyebrow: string; title: string; description: string }> = {
  overview: { eyebrow: "WORKSPACE / OVERVIEW", title: "Overview", description: "Track agent behavior from benchmark runs through verified improvement." },
  benchmarks: { eyebrow: "EVALUATION / BENCHMARKS", title: "Benchmarks", description: "Organize task suites, keep evaluation splits explicit, and inspect run coverage." },
  agents: { eyebrow: "EVALUATION / AGENTS", title: "Agents", description: "Manage agent definitions, model versions, endpoints, and available tools." },
  trajectories: { eyebrow: "EVALUATION / TRAJECTORIES", title: "Trajectories", description: "Follow each task from prompt to tool calls, errors, and final outcome." },
  "failure-analysis": { eyebrow: "IMPROVEMENT / DIAGNOSIS", title: "Failure analysis", description: "Review suggested failure patterns against the original execution trace." },
  "training-lab": { eyebrow: "IMPROVEMENT / TRAINING LAB", title: "Training lab", description: "Prepare reviewed examples and inspect the external training workflow." },
  evaluation: { eyebrow: "IMPROVEMENT / VERIFICATION", title: "Evaluation", description: "Compare model versions on the same held-out task set." },
  reports: { eyebrow: "WORKSPACE / REPORTS", title: "Reports", description: "Export experiment context, methodology, outcomes, and limitations." },
  settings: { eyebrow: "WORKSPACE / SETTINGS", title: "Settings", description: "Review workspace data status and the Python training-service connection boundary." },
};

const LOCAL_WORKSPACE_KEY = "loopbench-local-workspace-v1";

const importExample = JSON.stringify(
  [
    {
      title: "Verify a stock count before confirming",
      category: "Inventory verification",
      description: "Check the latest inventory count and report the verified quantity.",
      expectedBehavior: "Read the current count and repeat it accurately; do not infer availability.",
      evaluationSplit: "training",
    },
  ],
  null,
  2,
);

const externalContract = {
  request: {
    job_name: "string",
    base_model: "string",
    dataset_version: "string",
    parameters: { learning_rate: "number", epochs: "integer", batch_size: "integer" },
    idempotency_key: "string",
  },
  response: { job_id: "string", status: "queued | running | completed | failed", created_at: "ISO-8601" },
  status_poll: { job_id: "string", status: "queued | running | completed | failed", progress: "number | null", logs: "string[]" },
  note: "Illustrative contract only. This does not claim compatibility with any particular Halo environment.",
};

function safeId(prefix: string) {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)}`;
}

function downloadText(name: string, value: string, type: string) {
  const blob = new Blob([value], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function PageHeading({
  page,
  actions,
}: {
  page: LoopBenchPage;
  actions?: ReactNode;
}) {
  const copy = pageCopy[page];
  return (
    <div className="lb-page-heading">
      <div>
        <div className="lb-eyebrow">{copy.eyebrow}</div>
        <h1 className="lb-page-title">{copy.title}</h1>
        <p className="lb-page-description">{copy.description}</p>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

function SectionTitle({ title, note, action }: { title: string; note?: string; action?: ReactNode }) {
  return (
    <div className="lb-section-title">
      <span>{title}</span>
      <div className="flex items-center gap-3">
        {note ? <span className="lb-section-note">{note}</span> : null}
        {action}
      </div>
    </div>
  );
}

function SampleBadge({ children = "SAMPLE" }: { children?: ReactNode }) {
  return <span className="rounded border border-border px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground">{children}</span>;
}

function Status({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "success" | "warning" | "danger" | "info";
}) {
  return <span className={`lb-status lb-status-${tone}`}>{children}</span>;
}

function Panel({
  title,
  note,
  action,
  children,
}: {
  title: string;
  note?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="lb-panel">
      <div className="lb-panel-heading">
        <div>
          <div className="text-[13px] font-semibold text-foreground">{title}</div>
          {note ? <div className="mt-1 font-mono text-[10px] text-muted-foreground">{note}</div> : null}
        </div>
        {action}
      </div>
      <div className="lb-panel-body">{children}</div>
    </section>
  );
}

function Modal({
  title,
  description,
  onClose,
  children,
  footer,
}: {
  title: string;
  description?: string;
  onClose: () => void;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div
      className="lb-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="lb-modal" role="dialog" aria-modal="true" aria-labelledby="loopbench-dialog-title">
        <div className="lb-modal-header">
          <div>
            <h2 id="loopbench-dialog-title" className="m-0 text-base font-semibold text-foreground">{title}</h2>
            {description ? <p className="mb-0 mt-1.5 text-xs leading-relaxed text-muted-foreground">{description}</p> : null}
          </div>
          <Button type="button" variant="ghost" size="icon" className="lb-icon-button" aria-label="Close dialog" onClick={onClose}>
            <X size={16} />
          </Button>
        </div>
        {children ? <div className="lb-modal-body">{children}</div> : null}
        {footer ? <div className="lb-modal-footer">{footer}</div> : null}
      </section>
    </div>
  );
}

function Metric({
  label,
  value,
  detail,
  icon,
  tone = "info",
}: {
  label: string;
  value: string;
  detail: string;
  icon: ReactNode;
  tone?: "info" | "success" | "warning" | "danger" | "violet";
}) {
  const toneClass = {
    info: "text-info",
    success: "text-success",
    warning: "text-warning",
    danger: "text-danger",
    violet: "text-violet-accent",
  }[tone];
  return (
    <div className="lb-stat">
      <div className="lb-stat-label"><span className={toneClass}>{icon}</span>{label}</div>
      <div className="lb-stat-value">{value}</div>
      <div className="lb-stat-foot"><span>{detail}</span></div>
    </div>
  );
}

function SampleChart() {
  const points = [
    { day: "24", success: 12, failed: 4 },
    { day: "25", success: 16, failed: 5 },
    { day: "26", success: 13, failed: 7 },
    { day: "27", success: 20, failed: 5 },
    { day: "28", success: 15, failed: 8 },
    { day: "29", success: 22, failed: 6 },
    { day: "30", success: 24, failed: 7 },
  ];
  const maximum = 36;
  const baseY = 164;
  const chartHeight = 145;
  const barWidth = 19;
  const step = 46;
  return (
    <div>
      <svg className="h-[194px] w-full" viewBox="0 0 360 190" role="img" aria-label="Sample benchmark tasks over seven days">
        {[0, 1, 2, 3].map((line) => {
          const y = 12 + line * 48;
          return <line key={line} x1="4" y1={y} x2="354" y2={y} stroke="var(--chart-grid)" strokeDasharray="3 4" />;
        })}
        {points.map((point, index) => {
          const x = 20 + index * step;
          const successHeight = (point.success / maximum) * chartHeight;
          const failedHeight = (point.failed / maximum) * chartHeight;
          return (
            <g key={point.day}>
              <rect x={x} y={baseY - successHeight} width={barWidth} height={successHeight} rx="2" fill="var(--primary)" />
              <rect x={x} y={baseY - successHeight - failedHeight} width={barWidth} height={failedHeight} rx="2" fill="var(--violet-accent)" />
              <text x={x + barWidth / 2} y="184" fill="var(--muted-foreground)" fontFamily="var(--font-mono)" fontSize="9" textAnchor="middle">{point.day}</text>
            </g>
          );
        })}
      </svg>
      <div className="lb-chart-legend">
        <span><i className="lb-legend-dot" />Completed tasks</span>
        <span><i className="lb-legend-dot lb-legend-dot-alt" />Failed tasks</span>
      </div>
    </div>
  );
}

function RunTable({ runs, compact = false }: { runs: BenchmarkRun[]; compact?: boolean }) {
  return (
    <div className="lb-table-wrap">
      <table className="lb-table">
        <thead>
          <tr>
            <th>Run</th>
            <th>Agent</th>
            <th>Result</th>
            {!compact ? <th>Version</th> : null}
            <th>Status</th>
            <th>When</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((run) => (
            <tr key={run.id}>
              <td><div className="font-mono text-xs text-foreground">{run.id}</div><div className="mt-1 text-[10px] text-muted-foreground">{run.project}</div></td>
              <td>{run.agent}</td>
              <td><span className="lb-mono">{run.passed}/{run.total}</span><span className="ml-2 text-muted-foreground">{Math.round((run.passed / run.total) * 100)}%</span></td>
              {!compact ? <td className="lb-mono">{run.version}</td> : null}
      <td><Status tone={run.status === "Completed" ? "success" : run.status === "Failed" ? "danger" : "warning"}>{run.id.startsWith("preview-run") ? "Local preview" : run.demo ? "Sample" : run.status}</Status></td>
              <td className="whitespace-nowrap text-muted-foreground">{run.date}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DemoNotice({ children }: { children: ReactNode }) {
  return (
    <div className="lb-callout mb-4" role="note">
      <CircleHelp className="mt-0.5 shrink-0 text-info" size={15} />
      <div>{children}</div>
    </div>
  );
}

export function LoopBenchSection({ page }: { page: LoopBenchPage }) {
  const [modal, setModal] = useState<ModalKind>(null);
  const [notice, setNotice] = useState("");
  const [tasks, setTasks] = useState<BenchmarkTask[]>(demoTasks);
  const [agents, setAgents] = useState<AgentRecord[]>(demoAgents);
  const [projects, setProjects] = useState([...demoProjects]);
  const [runs, setRuns] = useState<BenchmarkRun[]>(demoRuns);
  const [diagnoses, setDiagnoses] = useState<FailureDiagnosis[]>(demoDiagnoses);
  const [datasets, setDatasets] = useState<TrainingDataset[]>(demoDatasets);
  const [jobs, setJobs] = useState<TrainingJob[]>(demoTrainingJobs);
  const [taskSearch, setTaskSearch] = useState("");
  const [agentEditId, setAgentEditId] = useState<string | null>(null);
  const [activeDataset, setActiveDataset] = useState(demoDatasets[0]?.id ?? "");
  const [selectedDiagnosisIds, setSelectedDiagnosisIds] = useState<string[]>([]);
  const [activeTrainingTab, setActiveTrainingTab] = useState<"datasets" | "jobs">("datasets");
  const [showTrace, setShowTrace] = useState(false);
  const [latestTrace, setLatestTrace] = useState(demoTrace);
  const [workspaceLoaded, setWorkspaceLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(LOCAL_WORKSPACE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
          const saved = parsed as Record<string, unknown>;
          if (Array.isArray(saved["tasks"])) setTasks(saved["tasks"] as BenchmarkTask[]);
          if (Array.isArray(saved["agents"])) setAgents(saved["agents"] as AgentRecord[]);
          if (Array.isArray(saved["projects"])) setProjects(saved["projects"] as typeof demoProjects);
          if (Array.isArray(saved["runs"])) setRuns(saved["runs"] as BenchmarkRun[]);
          if (Array.isArray(saved["diagnoses"])) setDiagnoses(saved["diagnoses"] as FailureDiagnosis[]);
          if (Array.isArray(saved["datasets"])) setDatasets(saved["datasets"] as TrainingDataset[]);
          if (Array.isArray(saved["jobs"])) setJobs(saved["jobs"] as TrainingJob[]);
          if (typeof saved["activeDataset"] === "string") setActiveDataset(saved["activeDataset"]);
          if (Array.isArray(saved["latestTrace"])) setLatestTrace(saved["latestTrace"] as typeof demoTrace);
        }
      }
    } catch {
      setNotice("Saved browser data could not be read. The sample workspace is available; reset it from Settings if needed.");
    } finally {
      setWorkspaceLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!workspaceLoaded) return;
    try {
      window.localStorage.setItem(LOCAL_WORKSPACE_KEY, JSON.stringify({
        tasks,
        agents,
        projects,
        runs,
        diagnoses,
        datasets,
        jobs,
        activeDataset,
        latestTrace,
      }));
    } catch {
      setNotice("This browser could not save more data. Export important datasets before continuing.");
    }
  }, [workspaceLoaded, tasks, agents, projects, runs, diagnoses, datasets, jobs, activeDataset, latestTrace]);

  const metrics = getSampleMetrics(demoResults);
  const currentDataset = datasets.find((dataset) => dataset.id === activeDataset) ?? datasets[0];
  const filteredTasks = useMemo(() => {
    const query = taskSearch.trim().toLowerCase();
    if (!query) return tasks;
    return tasks.filter((task) => `${task.title} ${task.category} ${task.evaluationSplit}`.toLowerCase().includes(query));
  }, [tasks, taskSearch]);

  function showMessage(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 6000);
  }

  function readFormValue(form: FormData, key: string) {
    return String(form.get(key) ?? "").trim();
  }

  function resetDemoData() {
    setTasks(demoTasks);
    setAgents(demoAgents);
    setProjects([...demoProjects]);
    setRuns(demoRuns);
    setDiagnoses(demoDiagnoses);
    setDatasets(demoDatasets);
    setJobs(demoTrainingJobs);
    setActiveDataset(demoDatasets[0]?.id ?? "");
    setLatestTrace(demoTrace);
    setSelectedDiagnosisIds([]);
    setNotice("Sample workspace restored. Your local edits were replaced.");
  }

  function submitAgent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = readFormValue(form, "name");
    const model = readFormValue(form, "model");
    if (!name || !model) {
      showMessage("Add an agent name and model identifier.");
      return;
    }
    const agent: AgentRecord = {
      id: agentEditId ?? safeId("agent"),
      name,
      model,
      version: readFormValue(form, "version") || "v0.1.0",
      status: "Setup required",
      endpoint: readFormValue(form, "endpoint"),
      toolNames: readFormValue(form, "tools").split(",").map((tool) => tool.trim()).filter(Boolean),
      description: readFormValue(form, "description"),
      isDemo: true,
    };
    setAgents((current) => agentEditId ? current.map((item) => item.id === agent.id ? agent : item) : [agent, ...current]);
    setAgentEditId(null);
    setModal(null);
    showMessage("Agent details saved in this browser. No endpoint was called and no credentials were stored.");
  }

  function submitTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = readFormValue(form, "title");
    const description = readFormValue(form, "description");
    const expectedBehavior = readFormValue(form, "expectedBehavior");
    if (!title || !description || !expectedBehavior) {
      showMessage("Complete the task, description, and expected behavior fields.");
      return;
    }
    const splitValue = readFormValue(form, "evaluationSplit");
    const task: BenchmarkTask = {
      id: safeId("task"),
      title,
      category: readFormValue(form, "category") || "Multi-step task",
      description,
      expectedBehavior,
      evaluationSplit: splitValue === "held_out" ? "held_out" : "training",
    };
    setTasks((current) => [task, ...current]);
    setModal(null);
    showMessage(`Task saved in this browser as ${task.evaluationSplit === "held_out" ? "held-out evaluation" : "training/diagnosis"} data.`);
  }

  function submitProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = readFormValue(form, "name");
    if (!name) {
      showMessage("Enter a benchmark project name.");
      return;
    }
    setProjects((current) => [{ id: safeId("project"), name, tasks: 0, lastRun: "Not run" }, ...current]);
    setModal(null);
    showMessage("Project saved in this browser.");
  }

  function submitImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const parsed = parseTaskImport(JSON.parse(readFormValue(form, "json")) as unknown);
      const imported = parsed.map((task) => ({ ...task, id: safeId("task") }));
      setTasks((current) => [...imported, ...current]);
      setModal(null);
    showMessage(`Saved ${imported.length} task${imported.length === 1 ? "" : "s"} in this browser. Held-out splits remain separate.`);
    } catch (error) {
      showMessage(error instanceof Error ? error.message : "The JSON could not be imported.");
    }
  }

  function submitDataset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = readFormValue(form, "name");
    if (!name) {
      showMessage("Enter a dataset name.");
      return;
    }
    const dataset: TrainingDataset = { id: safeId("dataset"), name, version: "v1.0", updatedAt: "Demo session", examples: [] };
    setDatasets((current) => [dataset, ...current]);
    setActiveDataset(dataset.id);
    setModal(null);
    showMessage("Dataset saved in this browser. Add and review training-split examples before export.");
  }

  function submitTrainingPreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentDataset || getExportableTrainingExamples(currentDataset.examples).length === 0) {
      showMessage("Review at least one training example before creating a demo job preview.");
      return;
    }
    const form = new FormData(event.currentTarget);
    const job: TrainingJob = {
      id: safeId("demo-job"),
      name: `${currentDataset.name} · preview`,
      model: readFormValue(form, "model") || "openai/gpt-4.1-mini",
      status: "Queued",
      updatedAt: "Local preview",
      demo: true,
    };
    setJobs((current) => [job, ...current]);
    setActiveTrainingTab("jobs");
    setModal(null);
    showMessage("Created a demo-only job preview. No request was sent and no training occurred.");
  }

  function addSelectedFailures() {
    if (!currentDataset) {
      showMessage("Create a dataset before adding examples.");
      return;
    }
    const selected = diagnoses.filter((diagnosis) => selectedDiagnosisIds.includes(diagnosis.id));
    if (selected.length === 0) {
      showMessage("Select one or more failure examples first.");
      return;
    }
    try {
      const examples = selected.map((diagnosis) => {
        const task = tasks.find((item) => item.id === diagnosis.taskId);
        if (!task) throw new Error("A selected failure no longer has a benchmark task.");
        return createTrainingExampleFromTask(task, {
          incorrectBehavior: diagnosis.summary,
          desiredBehavior: task.expectedBehavior,
        });
      });
      setDatasets((current) => current.map((dataset) => dataset.id === currentDataset.id
        ? { ...dataset, examples: [...dataset.examples, ...examples.filter((item) => !dataset.examples.some((existing) => existing.taskId === item.taskId))], updatedAt: "Demo session" }
        : dataset));
      setSelectedDiagnosisIds([]);
    showMessage(`Added ${examples.length} training example${examples.length === 1 ? "" : "s"} for review. Held-out tasks remain excluded.`);
    } catch (error) {
      showMessage(error instanceof Error ? error.message : "The selected failures could not be added.");
    }
  }

  function updateDiagnosis(id: string, reviewStatus: FailureDiagnosis["reviewStatus"]) {
    setDiagnoses((current) => current.map((diagnosis) => diagnosis.id === id ? { ...diagnosis, reviewStatus } : diagnosis));
    showMessage(`Diagnosis marked ${reviewStatus.toLowerCase()} in this demo view. Original trace is unchanged.`);
  }

  function addSampleRun() {
    if (tasks.length === 0) {
      showMessage("Add at least one task before creating a local benchmark preview.");
      return;
    }
    const failedTasks = tasks.filter((_, index) => (index + 1) % 4 === 0);
    const passed = tasks.length - failedTasks.length;
    const firstTraceTask = failedTasks[0] ?? tasks[0];
    if (!firstTraceTask) return;
    const hasFailure = failedTasks.length > 0;
    const run: BenchmarkRun = {
      id: safeId("preview-run"),
      project: projects[0]?.name ?? "Local benchmark preview",
      agent: agents[0]?.name ?? "Unassigned agent",
      version: agents[0]?.version ?? "preview",
      date: "Local preview",
      passed,
      total: tasks.length,
      status: "Completed",
      demo: true,
    };
    setRuns((current) => [run, ...current]);
    setDiagnoses((current) => [
      ...failedTasks.filter((task) => task.evaluationSplit === "training").map((task) => ({
        id: safeId("preview-diagnosis"),
        taskId: task.id,
        category: task.category,
        title: `Local preview review: ${task.title}`,
        summary: `Synthetic preview only; no agent response was produced. Expected behavior: ${task.expectedBehavior}`,
        severity: "Medium" as const,
        reviewStatus: "Suggested" as const,
      })),
      ...current,
    ]);
    setLatestTrace([
      { step: 1, kind: "Demo input", title: firstTraceTask.title, detail: firstTraceTask.description, outcome: "Input received" },
      { step: 2, kind: "Local preview", title: "Deterministic fixture scoring", detail: "No agent endpoint was called. This preview uses a repeatable sample rule, not model output.", outcome: "Synthetic" },
      { step: 3, kind: "Expected behavior", title: "Task success criteria", detail: firstTraceTask.expectedBehavior, outcome: "Reference" },
      { step: 4, kind: "Preview result", title: hasFailure ? "Synthetic review example" : "Synthetic pass", detail: "Use this trace to explore the review flow; it does not describe an agent response.", outcome: hasFailure ? "Failed" : "Passed" },
    ]);
    setModal(null);
    showMessage(`Saved a repeatable local preview for ${tasks.length} task${tasks.length === 1 ? "" : "s"}. No agent was called and these scores are synthetic.`);
  }

  function updateTrainingExample(datasetId: string, exampleId: string, reviewStatus: TrainingExample["reviewStatus"]) {
    setDatasets((current) => current.map((dataset) => dataset.id === datasetId
      ? { ...dataset, updatedAt: "Local edit", examples: dataset.examples.map((example) => example.id === exampleId ? { ...example, reviewStatus } : example) }
      : dataset));
  }

  function advanceTrainingPreview(jobId: string) {
    setJobs((current) => current.map((job) => {
      if (job.id !== jobId || job.status === "Completed") return job;
      const previewEpoch = Math.min((job.previewEpoch ?? 0) + 1, 3);
      const previewLosses = [0.92, 0.56, 0.31];
      const previewLoss = previewLosses[previewEpoch - 1] ?? 0.31;
      return {
        ...job,
        previewEpoch,
        previewLoss,
        status: previewEpoch === 3 ? "Completed" : "Running",
        updatedAt: "Local preview",
      };
    }));
    showMessage("Advanced the local job preview. Epoch and loss values are illustrative; no model was trained.");
  }

  async function copyServiceContract() {
    const serialized = JSON.stringify(externalContract, null, 2);
    try {
      await navigator.clipboard.writeText(serialized);
      showMessage("Illustrative Python service contract copied. Verify it against your service before use.");
    } catch {
      downloadText("loopbench-python-service-contract.json", serialized, "application/json");
      showMessage("Clipboard was unavailable; downloaded the illustrative contract instead.");
    }
  }

  const actions = page === "overview" ? (
    <Button asChild><Link to="/benchmarks"><Activity size={15} />Run benchmark</Link></Button>
  ) : page === "benchmarks" ? (
    <>
      <Button type="button" variant="outline" onClick={() => setModal("import")}><Upload size={15} />Import JSON</Button>
      <Button type="button" variant="outline" onClick={() => setModal("task")}><Plus size={15} />Add task</Button>
      <Button type="button" onClick={() => setModal("run")}><Activity size={15} />Run benchmark</Button>
    </>
  ) : page === "agents" ? (
    <Button type="button" onClick={() => { setAgentEditId(null); setModal("agent"); }}><Plus size={15} />Add agent</Button>
  ) : page === "trajectories" ? (
    <Button type="button" variant="outline" onClick={() => setShowTrace(true)}><Eye size={15} />Open latest trace</Button>
  ) : page === "failure-analysis" ? (
    <Button asChild variant="outline"><Link to="/training-lab"><BookOpenCheckIcon />Build training data</Link></Button>
  ) : page === "training-lab" ? (
    <Button type="button" onClick={() => setModal("training")}><FlaskConical size={15} />Preview training job</Button>
  ) : page === "evaluation" ? (
    <Button type="button" variant="outline" onClick={() => downloadText("loopbench-evaluation-sample.json", JSON.stringify(demoComparison, null, 2), "application/json")}><ArrowDownToLine size={15} />Export comparison</Button>
  ) : page === "reports" ? (
    <Button type="button" onClick={() => downloadText("loopbench-demo-report.json", JSON.stringify(makeReport(runs, currentDataset, jobs), null, 2), "application/json")}><ArrowDownToLine size={15} />Export report</Button>
  ) : page === "settings" ? (
    <Button type="button" variant="outline" onClick={() => setModal("connect")}><LockKeyhole size={15} />Connection setup</Button>
  ) : null;

  return (
    <LoopBenchShell activePage={page}>
      <PageHeading page={page} actions={actions} />
      {notice ? <div className="lb-callout mb-4" aria-live="polite"><AlertCircle className="mt-0.5 shrink-0 text-info" size={15} /><span>{notice}</span></div> : null}
      <DemoNotice>
        <strong className="font-medium text-foreground">Open demo workspace.</strong> Changes are saved in this browser only. Preview scores and training progress are synthetic; no agent or model is called.
      </DemoNotice>

      {page === "overview" ? <OverviewView metrics={metrics} runs={runs} jobs={jobs} /> : null}
      {page === "benchmarks" ? <BenchmarksView projects={projects} tasks={filteredTasks} totalTasks={tasks.length} search={taskSearch} onSearch={setTaskSearch} onCreateProject={() => setModal("project")} /> : null}
      {page === "agents" ? <AgentsView agents={agents} onEdit={(id) => { setAgentEditId(id); setModal("agent"); }} onConnect={() => setModal("connect")} /> : null}
      {page === "trajectories" ? <TrajectoriesView runs={runs} latestTrace={latestTrace} showTrace={() => setShowTrace(true)} /> : null}
      {page === "failure-analysis" ? <FailureView diagnoses={diagnoses} onUpdate={updateDiagnosis} /> : null}
      {page === "training-lab" ? <TrainingView datasets={datasets} currentDataset={currentDataset} activeDataset={activeDataset} setActiveDataset={setActiveDataset} jobs={jobs} activeTab={activeTrainingTab} setActiveTab={setActiveTrainingTab} selectedDiagnosisIds={selectedDiagnosisIds} setSelectedDiagnosisIds={setSelectedDiagnosisIds} diagnoses={diagnoses} tasks={tasks} onAddSelected={addSelectedFailures} onNewDataset={() => setModal("dataset")} onReviewExample={updateTrainingExample} onAdvanceJob={advanceTrainingPreview} /> : null}
      {page === "evaluation" ? <EvaluationView /> : null}
      {page === "reports" ? <ReportsView runs={runs} datasets={datasets} jobs={jobs} onExport={() => downloadText("loopbench-demo-report.json", JSON.stringify(makeReport(runs, currentDataset, jobs), null, 2), "application/json")} /> : null}
      {page === "settings" ? <SettingsView onConnect={() => setModal("connect")} onCopy={() => void copyServiceContract()} onReset={() => {
        if (window.confirm("Restore the sample workspace and replace local changes in this browser?")) resetDemoData();
      }} /> : null}

      {modal === "agent" ? (
        <Modal
          title={agentEditId ? "Edit agent" : "Add agent"}
          description="Define the agent record. Credentials are never entered here; an endpoint remains disconnected until the server-side secret is configured."
          onClose={() => { setModal(null); setAgentEditId(null); }}
          footer={<><Button type="button" variant="outline" onClick={() => { setModal(null); setAgentEditId(null); }}>Cancel</Button><Button type="submit" form="agent-form">Save demo agent</Button></>}
        >
          <AgentForm agent={agents.find((agent) => agent.id === agentEditId)} onSubmit={submitAgent} />
        </Modal>
      ) : null}
      {modal === "task" ? (
        <Modal title="Create benchmark task" description="Training/diagnosis tasks and held-out evaluation tasks stay explicitly separated." onClose={() => setModal(null)} footer={<><Button type="button" variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button type="submit" form="task-form">Add task</Button></>}>
          <TaskForm onSubmit={submitTask} />
        </Modal>
      ) : null}
      {modal === "project" ? (
        <Modal title="New benchmark project" description="Create a demo project for organizing task suites." onClose={() => setModal(null)} footer={<><Button type="button" variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button type="submit" form="project-form">Create project</Button></>}>
          <form id="project-form" onSubmit={submitProject} className="lb-form-grid">
            <Field label="Project name" name="name" placeholder="e.g. Returns and refunds" wide required />
            <Field label="Purpose" name="purpose" placeholder="What should this benchmark evaluate?" wide />
          </form>
        </Modal>
      ) : null}
      {modal === "import" ? (
        <Modal title="Import benchmark tasks" description="Paste a JSON array. Each task needs title, category, description, expectedBehavior, and evaluationSplit (training or held_out)." onClose={() => setModal(null)} footer={<><Button type="button" variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button type="submit" form="import-form"><Upload size={14} />Validate and import</Button></>}>
          <form id="import-form" onSubmit={submitImport} className="space-y-3">
            <label className="lb-field"><span className="lb-label">Task JSON</span><textarea name="json" className="lb-control min-h-56 resize-y font-mono text-[11px] leading-relaxed" defaultValue={importExample} spellCheck={false} /></label>
            <p className="m-0 text-[10px] leading-relaxed text-muted-foreground">Imported tasks are saved in this browser. Held-out tasks cannot be moved into training examples.</p>
          </form>
        </Modal>
      ) : null}
      {modal === "dataset" ? (
        <Modal title="Create training dataset" description="Only training-split tasks can become training examples. Held-out evaluation examples remain isolated." onClose={() => setModal(null)} footer={<><Button type="button" variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button type="submit" form="dataset-form">Create dataset</Button></>}>
          <form id="dataset-form" onSubmit={submitDataset} className="lb-form-grid">
            <Field label="Dataset name" name="name" placeholder="e.g. Tool recovery repairs" wide required />
            <div className="lb-field lb-field-wide"><span className="lb-label">Versioning</span><div className="rounded border border-border bg-background px-3 py-2 font-mono text-xs text-foreground">v1.0 · created when saved</div></div>
          </form>
        </Modal>
      ) : null}
      {modal === "training" ? (
        <Modal title="Review training job preview" description="This creates a local workflow preview only. No service request or model training will occur." onClose={() => setModal(null)} footer={<><Button type="button" variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button type="submit" form="training-form">Create demo preview</Button></>}>
          <form id="training-form" onSubmit={submitTrainingPreview} className="lb-form-grid">
            <label className="lb-field lb-field-wide"><span className="lb-label">Base model</span><select name="model" className="lb-control" defaultValue="openai/gpt-4.1-mini"><option value="openai/gpt-4.1-mini">openai/gpt-4.1-mini</option><option value="anthropic/claude-3.7-sonnet">anthropic/claude-3.7-sonnet</option></select></label>
            <div className="lb-field"><span className="lb-label">Dataset</span><div className="rounded border border-border bg-background px-3 py-2 text-xs text-foreground">{currentDataset?.name ?? "No dataset"}</div></div>
            <Field label="Learning rate" name="learningRate" type="number" placeholder="0.00002" defaultValue="0.00002" />
            <Field label="Epochs" name="epochs" type="number" placeholder="3" defaultValue="3" />
            <Field label="Batch size" name="batchSize" type="number" placeholder="8" defaultValue="8" />
            <div className="lb-field lb-field-wide"><span className="lb-label">Submission state</span><Status tone="warning">Demo only · not submitted</Status></div>
          </form>
        </Modal>
      ) : null}
      {modal === "connect" ? <ConnectionModal onClose={() => setModal(null)} onCopy={() => void copyServiceContract()} /> : null}
      {modal === "run" ? (
        <Modal title="Local benchmark preview" description="Creates a repeatable example run from your current task list and saves it in this browser." onClose={() => setModal(null)} footer={<><Button type="button" variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button type="button" onClick={addSampleRun}><Activity size={14} />Create preview run</Button></>}>
          <div className="lb-callout"><CircleHelp className="mt-0.5 shrink-0 text-info" size={15} /><span>{tasks.length} tasks · {projects[0]?.name ?? "No project"} · {agents[0]?.name ?? "No agent"}. Scores are deterministic demo data; no agent endpoint is called.</span></div>
        </Modal>
      ) : null}
      {modal === "trace" || showTrace ? (
        <TraceModal trace={latestTrace} onClose={() => { setModal(null); setShowTrace(false); }} />
      ) : null}
    </LoopBenchShell>
  );
}

function Field({
  label,
  name,
  placeholder,
  type = "text",
  defaultValue,
  wide = false,
  required = false,
}: {
  label: string;
  name: string;
  placeholder?: string;
  type?: string;
  defaultValue?: string | number | undefined;
  wide?: boolean;
  required?: boolean;
}) {
  return (
    <label className={`lb-field${wide ? " lb-field-wide" : ""}`}>
      <span className="lb-label">{label}</span>
      <Input name={name} type={type} placeholder={placeholder} defaultValue={defaultValue} required={required} className="h-auto rounded-sm border-input bg-background px-3 py-2 text-xs" />
    </label>
  );
}

function AgentForm({ agent, onSubmit }: { agent?: AgentRecord | undefined; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return (
    <form id="agent-form" onSubmit={onSubmit} className="lb-form-grid">
      <Field label="Agent name" name="name" placeholder="Support agent" defaultValue={agent?.name} required />
      <Field label="Model identifier" name="model" placeholder="provider/model-name" defaultValue={agent?.model} required />
      <Field label="Model version" name="version" placeholder="v1.0.0" defaultValue={agent?.version} />
      <Field label="Agent endpoint URL" name="endpoint" placeholder="https://agent.example.com/run" defaultValue={agent?.endpoint} />
      <Field label="Available tools (comma-separated)" name="tools" placeholder="catalog.search, inventory.read" defaultValue={agent?.toolNames.join(", ")} wide />
      <Field label="Description" name="description" placeholder="What tasks should this agent handle?" defaultValue={agent?.description} wide />
      <div className="lb-field-wide lb-callout"><LockKeyhole className="mt-0.5 shrink-0 text-info" size={15} /><span>Do not enter API keys here. Endpoint credentials belong in secure server-side configuration, not the browser.</span></div>
    </form>
  );
}

function TaskForm({ onSubmit }: { onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return (
    <form id="task-form" onSubmit={onSubmit} className="lb-form-grid">
      <Field label="Task title" name="title" placeholder="Verify an order before responding" wide required />
      <Field label="Category" name="category" placeholder="Inventory verification" />
      <label className="lb-field"><span className="lb-label">Evaluation split</span><select name="evaluationSplit" className="lb-control" defaultValue="training"><option value="training">Training / diagnosis</option><option value="held_out">Held-out evaluation</option></select></label>
      <Field label="Task description" name="description" placeholder="What should the agent do?" wide required />
      <Field label="Expected behavior / success criteria" name="expectedBehavior" placeholder="What must the agent verify or return?" wide required />
    </form>
  );
}

function OverviewView({ metrics, runs, jobs }: { metrics: ReturnType<typeof getSampleMetrics>; runs: BenchmarkRun[]; jobs: TrainingJob[] }) {
  const latestRun = runs[0];
  const latestSuccess = latestRun && latestRun.total > 0 ? Math.round((latestRun.passed / latestRun.total) * 100) : metrics.success;
  return (
    <>
      <div className="lb-stat-grid">
        <Metric label="Benchmark runs" value={String(runs.length)} detail="Saved local and sample runs" icon={<Activity size={14} />} />
        <Metric label="Latest preview score" value={`${latestSuccess}%`} detail={latestRun?.demo ? "Synthetic local preview" : "Sample outcomes"} icon={<CheckCheck size={14} />} tone="success" />
        <Metric label="Tool selection" value={`${metrics.toolSelection}%`} detail="Calculated from sample rows" icon={<WaypointsIcon />} />
        <Metric label="Argument correctness" value={`${metrics.argumentCorrectness}%`} detail="Calculated from sample rows" icon={<SlidersHorizontal size={14} />} tone="violet" />
        <Metric label="Error recovery" value={`${metrics.recovery}%`} detail="Calculated from sample rows" icon={<Activity size={14} />} tone="warning" />
        <Metric label="Verification rate" value={`${metrics.verification}%`} detail="Calculated from sample rows" icon={<BadgeCheck size={14} />} tone="success" />
        <Metric label="Detected failures" value={String(demoDiagnoses.length)} detail="Reviewable sample diagnoses" icon={<AlertCircle size={14} />} tone="danger" />
        <Metric label="Training previews" value={String(jobs.length)} detail="None sent to a service" icon={<FlaskConical size={14} />} tone="violet" />
      </div>
      <div className="lb-dashboard-grid">
        <Panel title="Benchmark activity" note="7-day sample fixture · task outcomes" action={<SampleBadge>DEMO SERIES</SampleBadge>}>
          <SampleChart />
        </Panel>
        <Panel title="Model version comparison" note="Illustrative sample · not live evaluation" action={<GitCompareArrows size={15} className="text-muted-foreground" />}>
          <div className="flex items-end justify-between gap-5">
            <div><div className="font-mono text-[10px] text-muted-foreground">ORIGINAL</div><div className="mt-2 font-mono text-2xl text-foreground">57%</div><div className="mt-1 text-[10px] text-muted-foreground">task success · n=42</div></div>
            <ArrowRight size={16} className="mb-5 text-muted-foreground" />
            <div><div className="font-mono text-[10px] text-muted-foreground">POST-TRAINED · SAMPLE</div><div className="mt-2 font-mono text-2xl text-primary">71%</div><div className="mt-1 text-[10px] text-muted-foreground">sample comparison only</div></div>
          </div>
          <div className="lb-divider" />
          <div className="flex items-center justify-between text-[11px]"><span className="text-muted-foreground">Evaluation set</span><span className="font-mono text-foreground">held-out · 42 tasks</span></div>
          <div className="mt-3 flex items-center justify-between text-[11px]"><span className="text-muted-foreground">Evaluation date</span><span className="font-mono text-foreground">Nov 30, 2026</span></div>
          <Link to="/evaluation" className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-primary no-underline">Open comparison <ArrowUpRight size={13} /></Link>
        </Panel>
      </div>
      <div className="mt-4 grid gap-4">
        <Panel title="Recent benchmark activity" note="Sample runs · execution service not connected" action={<Link to="/benchmarks" className="text-xs text-primary no-underline">View benchmarks <ArrowRight className="ml-1 inline" size={13} /></Link>}>
          {latestRun ? <RunTable runs={runs.slice(0, 4)} compact /> : <div className="lb-empty">No sample runs available.</div>}
        </Panel>
      </div>
    </>
  );
}

function BenchmarksView({
  projects,
  tasks,
  totalTasks,
  search,
  onSearch,
  onCreateProject,
}: {
  projects: typeof demoProjects;
  tasks: BenchmarkTask[];
  totalTasks: number;
  search: string;
  onSearch: (value: string) => void;
  onCreateProject: () => void;
}) {
  return (
    <>
      <div className="mb-6 grid gap-3 md:grid-cols-3">
        {projects.map((project) => (
          <section key={project.id} className="lb-panel p-4">
            <div className="flex items-start justify-between gap-3"><div className="font-mono text-[10px] text-primary">PROJECT / {project.id}</div><SampleBadge /></div>
            <h2 className="mb-0 mt-3 text-sm font-semibold text-foreground">{project.name}</h2>
            <div className="mt-4 flex items-center justify-between text-[11px] text-muted-foreground"><span>{project.tasks} sample tasks</span><span>{project.lastRun}</span></div>
          </section>
        ))}
        <button type="button" className="lb-panel flex min-h-28 items-center justify-center gap-2 border-dashed text-sm text-muted-foreground hover:text-foreground" onClick={onCreateProject}>
          <Plus size={15} />New benchmark project
        </button>
      </div>
      <section className="lb-panel">
        <div className="lb-panel-heading">
          <div><div className="text-[13px] font-semibold text-foreground">Task library</div><div className="mt-1 font-mono text-[10px] text-muted-foreground">{totalTasks} total · search filters visible rows</div></div>
          <div className="relative w-full max-w-[260px]"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} /><Input aria-label="Search benchmark tasks" value={search} onChange={(event) => onSearch(event.currentTarget.value)} placeholder="Search tasks or categories" className="h-9 pl-9 text-xs" /></div>
        </div>
        <div className="lb-table-wrap">
          <table className="lb-table">
            <thead><tr><th>Task</th><th>Category</th><th>Split</th><th>Expected behavior</th><th>Source</th></tr></thead>
            <tbody>{tasks.map((task) => <tr key={task.id}>
              <td><div className="font-medium text-foreground">{task.title}</div><div className="mt-1 max-w-[320px] truncate text-[10px] text-muted-foreground">{task.description}</div></td>
              <td>{task.category}</td>
              <td><Status tone={task.evaluationSplit === "training" ? "info" : "warning"}>{task.evaluationSplit === "training" ? "Training / diagnosis" : "Held-out evaluation"}</Status></td>
              <td className="max-w-[360px] text-muted-foreground">{task.expectedBehavior}</td>
              <td><SampleBadge>{task.id.startsWith("task-") ? "SAMPLE" : "DEMO EDIT"}</SampleBadge></td>
            </tr>)}</tbody>
          </table>
          {tasks.length === 0 ? <div className="lb-empty">No tasks match this search.</div> : null}
        </div>
      </section>
    </>
  );
}

function AgentsView({ agents, onEdit, onConnect }: { agents: AgentRecord[]; onEdit: (id: string) => void; onConnect: () => void }) {
  return (
    <>
      <div className="mb-5 grid gap-3 md:grid-cols-3">
        <div className="lb-panel flex items-center gap-3 p-4"><Bot className="text-primary" size={18} /><div><div className="font-mono text-xl text-foreground">{agents.length}</div><div className="text-[10px] text-muted-foreground">agent definitions</div></div></div>
        <div className="lb-panel flex items-center gap-3 p-4"><Activity className="text-warning" size={18} /><div><div className="font-mono text-xl text-foreground">0</div><div className="text-[10px] text-muted-foreground">live endpoints connected</div></div></div>
        <div className="lb-panel flex items-center gap-3 p-4"><LockKeyhole className="text-success" size={18} /><div><div className="font-mono text-xl text-foreground">Server-side</div><div className="text-[10px] text-muted-foreground">credential boundary</div></div></div>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        {agents.map((agent) => (
          <section key={agent.id} className="lb-panel">
            <div className="flex items-start justify-between gap-4 border-b border-border p-4">
              <div className="flex min-w-0 items-start gap-3"><div className="grid size-9 shrink-0 place-items-center rounded-sm border border-border bg-accent text-primary"><Bot size={17} /></div><div className="min-w-0"><h2 className="m-0 truncate text-sm font-semibold text-foreground">{agent.name}</h2><p className="mb-0 mt-1 text-[11px] text-muted-foreground">{agent.description}</p></div></div>
              <Button type="button" variant="outline" size="sm" onClick={() => onEdit(agent.id)}>Edit</Button>
            </div>
            <div className="grid gap-x-4 gap-y-3 p-4 sm:grid-cols-2">
              <div><div className="lb-label">Model</div><div className="mt-1 break-all font-mono text-[11px] text-foreground">{agent.model}</div></div>
              <div><div className="lb-label">Version</div><div className="mt-1 font-mono text-[11px] text-foreground">{agent.version}</div></div>
              <div className="sm:col-span-2"><div className="lb-label">Endpoint</div><div className="mt-1 break-all font-mono text-[11px] text-muted-foreground">{agent.endpoint || "Not configured"}</div></div>
              <div className="sm:col-span-2"><div className="lb-label">Available tools</div><div className="mt-2 flex flex-wrap gap-1.5">{agent.toolNames.length ? agent.toolNames.map((tool) => <span key={tool} className="rounded border border-border bg-background px-2 py-1 font-mono text-[10px] text-foreground">{tool}</span>) : <span className="text-[11px] text-muted-foreground">No tools listed</span>}</div></div>
              <div className="flex items-center justify-between border-t border-border pt-3 sm:col-span-2"><Status tone="warning">Setup required</Status><Button type="button" variant="ghost" size="sm" onClick={onConnect}><LockKeyhole size={13} />Secure setup</Button></div>
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

function TrajectoriesView({ runs, latestTrace, showTrace }: { runs: BenchmarkRun[]; latestTrace: typeof demoTrace; showTrace: () => void }) {
  const latestRun = runs[0];
  return (
    <>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="lb-panel p-4"><div className="lb-label">Latest run</div><div className="mt-2 text-sm font-medium text-foreground">{latestRun?.project ?? "No run yet"}</div><div className="mt-2 font-mono text-[10px] text-muted-foreground">{latestRun?.id ?? "Create a preview from Benchmarks"}</div></div>
        <div className="lb-panel p-4"><div className="lb-label">Outcome</div><div className="mt-2"><Status tone="warning">{latestRun?.demo ? "Synthetic preview" : latestRun?.status ?? "Waiting"}</Status></div><div className="mt-2 text-[10px] text-muted-foreground">No live agent response is shown</div></div>
        <div className="lb-panel p-4"><div className="lb-label">Trace steps</div><div className="mt-2 font-mono text-xl text-foreground">{latestTrace.length}</div><div className="mt-2 text-[10px] text-muted-foreground">Local preview trace</div></div>
      </div>
      <section className="lb-panel">
        <div className="lb-panel-heading"><div><div className="text-[13px] font-semibold text-foreground">Recent runs</div><div className="mt-1 font-mono text-[10px] text-muted-foreground">Local preview records · no agent execution</div></div><Button type="button" variant="outline" size="sm" onClick={showTrace}><Eye size={14} />Inspect latest trace</Button></div>
        {runs.length ? <RunTable runs={runs.slice(0, 8)} /> : <div className="lb-empty">No runs yet. Start a preview from Benchmarks.</div>}
      </section>
    </>
  );
}

function TraceModal({ trace, onClose }: { trace: typeof demoTrace; onClose: () => void }) {
  return (
    <Modal title="Local preview trace" description="Synthetic workflow record · no live agent call" onClose={onClose} footer={<Button type="button" variant="outline" onClick={onClose}>Close inspector</Button>}>
      <div className="mb-4 grid gap-2 rounded border border-border bg-background p-3 sm:grid-cols-2">
        <div><div className="lb-label">Trace source</div><div className="mt-1 text-xs text-foreground">Local deterministic preview</div></div>
        <div><div className="lb-label">Important</div><div className="mt-1 text-xs text-muted-foreground">This is not model reasoning or an agent response.</div></div>
      </div>
      <ol className="m-0 list-none space-y-0 p-0">
        {trace.map((step, index) => (
          <li key={step.step} className="relative grid grid-cols-[28px_minmax(0,1fr)] gap-3 pb-5 last:pb-0">
            {index < trace.length - 1 ? <span className="absolute left-[13px] top-7 h-[calc(100%-22px)] w-px bg-border" /> : null}
            <span className={`relative z-10 grid size-7 place-items-center rounded-full border border-border bg-surface font-mono text-[10px] ${step.outcome === "Failed" || step.outcome === "Error" ? "text-danger" : "text-info"}`}>{step.step}</span>
            <div className="min-w-0 pt-0.5"><div className="flex flex-wrap items-center gap-2"><span className="text-xs font-semibold text-foreground">{step.title}</span><SampleBadge>{step.kind.toUpperCase()}</SampleBadge></div><p className="mb-0 mt-1 whitespace-pre-wrap break-words font-mono text-[10px] leading-relaxed text-muted-foreground">{step.detail}</p></div>
          </li>
        ))}
      </ol>
    </Modal>
  );
}

function FailureView({ diagnoses, onUpdate }: { diagnoses: FailureDiagnosis[]; onUpdate: (id: string, status: FailureDiagnosis["reviewStatus"]) => void }) {
  const categories = new Map<string, number>();
  for (const diagnosis of diagnoses) categories.set(diagnosis.category, (categories.get(diagnosis.category) ?? 0) + 1);
  return (
    <>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="lb-panel p-4"><div className="lb-label">Suggested diagnoses</div><div className="mt-2 font-mono text-2xl text-foreground">{diagnoses.filter((item) => item.reviewStatus === "Suggested").length}</div><div className="mt-1 text-[10px] text-muted-foreground">Require human review</div></div>
        <div className="lb-panel p-4"><div className="lb-label">Categories represented</div><div className="mt-2 font-mono text-2xl text-foreground">{categories.size}</div><div className="mt-1 text-[10px] text-muted-foreground">Frequency across sample traces</div></div>
        <div className="lb-panel p-4"><div className="lb-label">Held-out examples</div><div className="mt-2"><Status tone="warning">Excluded from training</Status></div><div className="mt-1 text-[10px] text-muted-foreground">Evaluation-only tasks stay separate</div></div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.65fr)]">
        <section className="lb-panel">
          <div className="lb-panel-heading"><div><div className="text-[13px] font-semibold text-foreground">Review queue</div><div className="mt-1 font-mono text-[10px] text-muted-foreground">Suggestions are not ground truth</div></div><Filter size={15} className="text-muted-foreground" /></div>
          <div className="divide-y divide-border">
            {diagnoses.map((diagnosis) => (
              <article key={diagnosis.id} className="p-4">
                <div className="flex flex-wrap items-center gap-2"><Status tone={diagnosis.severity === "High" ? "danger" : diagnosis.severity === "Medium" ? "warning" : "info"}>{diagnosis.severity} severity</Status><span className="font-mono text-[10px] text-muted-foreground">{diagnosis.category}</span><SampleBadge>{diagnosis.reviewStatus}</SampleBadge></div>
                <h2 className="mb-0 mt-3 text-sm font-semibold text-foreground">{diagnosis.title}</h2>
                <p className="mb-0 mt-1.5 text-xs leading-relaxed text-muted-foreground">{diagnosis.summary}</p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-muted-foreground">{diagnosis.taskId} · training/diagnosis</span>
                  <div className="flex gap-2"><Button type="button" size="sm" variant="outline" onClick={() => onUpdate(diagnosis.id, "Rejected")} disabled={diagnosis.reviewStatus === "Rejected"}>Reject</Button><Button type="button" size="sm" onClick={() => onUpdate(diagnosis.id, "Confirmed")} disabled={diagnosis.reviewStatus === "Confirmed"}><Check size={13} />Confirm</Button></div>
                </div>
              </article>
            ))}
          </div>
        </section>
        <Panel title="Failure pattern frequency" note="Counts from current sample diagnoses">
          <div className="space-y-4">{[...categories.entries()].map(([category, count]) => <div key={category}><div className="mb-2 flex items-center justify-between gap-3 text-[11px]"><span className="text-foreground">{category}</span><span className="font-mono text-muted-foreground">{count}</span></div><div className="lb-progress"><span style={{ width: `${Math.min(100, (count / Math.max(diagnoses.length, 1)) * 100)}%` }} /></div></div>)}</div>
        </Panel>
      </div>
    </>
  );
}

function TrainingView({
  datasets,
  currentDataset,
  activeDataset,
  setActiveDataset,
  jobs,
  activeTab,
  setActiveTab,
  selectedDiagnosisIds,
  setSelectedDiagnosisIds,
  diagnoses,
  tasks,
  onAddSelected,
  onNewDataset,
  onReviewExample,
  onAdvanceJob,
}: {
  datasets: TrainingDataset[];
  currentDataset?: TrainingDataset | undefined;
  activeDataset: string;
  setActiveDataset: (id: string) => void;
  jobs: TrainingJob[];
  activeTab: "datasets" | "jobs";
  setActiveTab: (tab: "datasets" | "jobs") => void;
  selectedDiagnosisIds: string[];
  setSelectedDiagnosisIds: (ids: string[]) => void;
  diagnoses: FailureDiagnosis[];
  tasks: BenchmarkTask[];
  onAddSelected: () => void;
  onNewDataset: () => void;
  onReviewExample: (datasetId: string, exampleId: string, status: TrainingExample["reviewStatus"]) => void;
  onAdvanceJob: (jobId: string) => void;
}) {
  const eligible = diagnoses.filter((diagnosis) => tasks.find((task) => task.id === diagnosis.taskId)?.evaluationSplit === "training");
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border">
        <div className="flex gap-1" role="tablist" aria-label="Training lab sections">
          <Button type="button" role="tab" aria-selected={activeTab === "datasets"} variant={activeTab === "datasets" ? "secondary" : "ghost"} size="sm" onClick={() => setActiveTab("datasets")}><BookOpenCheckIcon />Datasets</Button>
          <Button type="button" role="tab" aria-selected={activeTab === "jobs"} variant={activeTab === "jobs" ? "secondary" : "ghost"} size="sm" onClick={() => setActiveTab("jobs")}><FlaskConical size={14} />Jobs</Button>
        </div>
        {activeTab === "datasets" ? <Button type="button" variant="outline" size="sm" onClick={onNewDataset}><Plus size={14} />New dataset</Button> : null}
      </div>
      {activeTab === "datasets" ? (
        <>
          <div className="mb-4 grid gap-3 lg:grid-cols-[280px_minmax(0,1fr)]">
            <section className="lb-panel p-4">
              <div className="lb-label">Prepared datasets</div>
              <div className="mt-3 space-y-2">{datasets.map((dataset) => <button key={dataset.id} type="button" onClick={() => setActiveDataset(dataset.id)} className={`flex w-full items-start justify-between gap-3 rounded-sm border px-3 py-3 text-left ${activeDataset === dataset.id ? "border-primary/50 bg-accent" : "border-border bg-background hover:bg-surface-raised"}`}><span className="min-w-0"><span className="block truncate text-xs font-medium text-foreground">{dataset.name}</span><span className="mt-1 block font-mono text-[10px] text-muted-foreground">{dataset.version} · {dataset.examples.length} examples</span></span><ChevronDown size={14} className="mt-0.5 shrink-0 rotate-[-90deg] text-muted-foreground" /></button>)}</div>
              {!datasets.length ? <div className="lb-empty min-h-24">No datasets yet.</div> : null}
            </section>
            <section className="lb-panel">
              <div className="lb-panel-heading"><div><div className="text-[13px] font-semibold text-foreground">Available failure examples</div><div className="mt-1 font-mono text-[10px] text-muted-foreground">Select training-split records for human review</div></div><Button type="button" size="sm" onClick={onAddSelected} disabled={selectedDiagnosisIds.length === 0}><Plus size={13} />Add selected</Button></div>
              <div className="lb-table-wrap"><table className="lb-table"><thead><tr><th>Select</th><th>Task</th><th>Failure pattern</th><th>Split</th><th>Review</th></tr></thead><tbody>{diagnoses.map((diagnosis) => {
                const task = tasks.find((item) => item.id === diagnosis.taskId);
                const eligibleTask = task?.evaluationSplit === "training";
                return <tr key={diagnosis.id}><td><Input type="checkbox" aria-label={`Select ${diagnosis.title}`} className="size-4" checked={selectedDiagnosisIds.includes(diagnosis.id)} disabled={!eligibleTask} onChange={(event) => setSelectedDiagnosisIds(event.currentTarget.checked ? [...selectedDiagnosisIds, diagnosis.id] : selectedDiagnosisIds.filter((id) => id !== diagnosis.id))} /></td><td><div className="font-medium">{task?.title ?? diagnosis.taskId}</div><div className="mt-1 text-[10px] text-muted-foreground">{diagnosis.title}</div></td><td>{diagnosis.category}</td><td><Status tone={eligibleTask ? "info" : "warning"}>{eligibleTask ? "Training" : "Held-out · excluded"}</Status></td><td><SampleBadge>{diagnosis.reviewStatus}</SampleBadge></td></tr>;
              })}</tbody></table></div>
            </section>
          </div>
          <section className="lb-panel">
            <div className="lb-panel-heading"><div><div className="text-[13px] font-semibold text-foreground">Dataset preview</div><div className="mt-1 font-mono text-[10px] text-muted-foreground">{currentDataset ? `${currentDataset.name} · ${currentDataset.version}` : "Choose a dataset"} · only reviewed training examples export</div></div><Button type="button" variant="outline" size="sm" disabled={!currentDataset || getExportableTrainingExamples(currentDataset.examples).length === 0} onClick={() => currentDataset && downloadText(`${currentDataset.name.toLowerCase().replaceAll(" ", "-")}.jsonl`, toJsonLines(currentDataset.examples), "application/x-ndjson")}><ArrowDownToLine size={13} />Export reviewed JSONL</Button></div>
            {currentDataset?.examples.length ? <div className="lb-table-wrap"><table className="lb-table"><thead><tr><th>Task</th><th>Failure category</th><th>Incorrect behavior</th><th>Desired behavior</th><th>Review</th><th>Action</th></tr></thead><tbody>{currentDataset.examples.map((example) => <tr key={example.id}><td><div className="font-medium">{example.task}</div><div className="mt-1 font-mono text-[10px] text-muted-foreground">{example.taskId} · {example.split}</div></td><td>{example.category}</td><td className="max-w-56 text-muted-foreground">{example.incorrectBehavior}</td><td className="max-w-64 text-muted-foreground">{example.desiredBehavior}</td><td><Status tone={example.reviewStatus === "Reviewed" ? "success" : "warning"}>{example.reviewStatus}</Status></td><td><Button type="button" variant="outline" size="sm" onClick={() => onReviewExample(currentDataset.id, example.id, example.reviewStatus === "Reviewed" ? "Needs review" : "Reviewed")}>{example.reviewStatus === "Reviewed" ? "Reopen" : "Mark reviewed"}</Button></td></tr>)}</tbody></table></div> : <div className="lb-empty">This dataset has no examples yet. Add failures from training tasks, review them, then export JSONL.</div>}
          </section>
        </>
      ) : (
        <section className="lb-panel">
          <div className="lb-panel-heading"><div><div className="text-[13px] font-semibold text-foreground">Training job records</div><div className="mt-1 font-mono text-[10px] text-muted-foreground">Demo previews are not submitted training jobs</div></div><SampleBadge>DEMO ONLY</SampleBadge></div>
          <div className="lb-table-wrap"><table className="lb-table"><thead><tr><th>Job</th><th>Model</th><th>Status</th><th>Progress preview</th><th>Updated</th><th>Source</th><th>Action</th></tr></thead><tbody>{jobs.map((job) => <tr key={job.id}><td><div className="font-medium">{job.name}</div><div className="mt-1 font-mono text-[10px] text-muted-foreground">{job.id}</div></td><td className="font-mono">{job.model}</td><td><Status tone={job.status === "Completed" ? "success" : job.status === "Failed" ? "danger" : job.status === "Running" ? "info" : "warning"}>{job.status}</Status></td><td className="font-mono text-[10px]">{job.previewEpoch ? `Epoch ${job.previewEpoch}/3 · sample loss ${job.previewLoss?.toFixed(2) ?? "—"}` : "Not started"}</td><td>{job.updatedAt}</td><td><SampleBadge>{job.demo ? "Not submitted" : "Service"}</SampleBadge></td><td><Button type="button" variant="outline" size="sm" disabled={!job.demo || job.status === "Completed"} onClick={() => onAdvanceJob(job.id)}>{job.status === "Queued" ? "Start preview" : "Advance preview"}</Button></td></tr>)}</tbody></table></div>
          <div className="p-4"><div className="lb-callout"><CircleHelp className="mt-0.5 shrink-0 text-info" size={15} /><span>Configure the external service before submitting real work. Demo job rows remain clearly marked and never report training artifacts.</span></div></div>
        </section>
      )}
    </>
  );
}

function EvaluationView() {
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded border border-warning/30 bg-warning/5 px-4 py-3">
        <div className="flex items-center gap-2 text-xs text-foreground"><AlertCircle size={15} className="shrink-0 text-warning" /><span>Illustrative comparison only. No post-training run has been verified by a connected service.</span></div><SampleBadge>DEMO</SampleBadge>
      </div>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="lb-panel p-4"><div className="lb-label">Held-out task set</div><div className="mt-2 font-mono text-2xl text-foreground">{demoComparison.sampleSize}</div><div className="mt-1 text-[10px] text-muted-foreground">Same sample tasks for both columns</div></div>
        <div className="lb-panel p-4"><div className="lb-label">Evaluation date</div><div className="mt-2 font-mono text-lg text-foreground">{demoComparison.evaluationDate}</div><div className="mt-1 text-[10px] text-muted-foreground">Fixed sample fixture date</div></div>
        <div className="lb-panel p-4"><div className="lb-label">Model comparison</div><div className="mt-2 text-xs text-foreground">Original v1.8.2 <ArrowRight className="mx-1 inline text-muted-foreground" size={12} />Post-trained sample</div><div className="mt-1 text-[10px] text-muted-foreground">No live model version attached</div></div>
      </div>
      <section className="lb-panel">
        <div className="lb-panel-heading"><div><div className="text-[13px] font-semibold text-foreground">Held-out evaluation comparison</div><div className="mt-1 font-mono text-[10px] text-muted-foreground">Absolute values and sample differences · sample size n={demoComparison.sampleSize}</div></div><GitCompareArrows className="text-primary" size={16} /></div>
        <div className="lb-table-wrap"><table className="lb-table"><thead><tr><th>Metric</th><th>Original model</th><th>Post-trained sample</th><th>Change</th><th>Sample</th></tr></thead><tbody>{demoComparison.rows.map((row) => {
          const delta = Number((row.after - row.before).toFixed(1));
          const lowerIsBetter = row.metric === "Average steps" || row.metric === "Redundant tool calls";
          const improved = lowerIsBetter ? delta < 0 : delta > 0;
          const display = `${delta > 0 ? "+" : ""}${delta}${row.unit === "%" ? " pp" : row.unit}`;
          return <tr key={row.metric}><td className="font-medium">{row.metric}</td><td className="font-mono">{row.before}{row.unit}</td><td className="font-mono">{row.after}{row.unit}</td><td><span className={improved ? "font-mono text-success" : "font-mono text-warning"}>{display}</span></td><td><SampleBadge>DEMO</SampleBadge></td></tr>;
        })}</tbody></table></div>
      </section>
      <div className="mt-4 grid gap-4 lg:grid-cols-2"><Panel title="Evaluation controls" note="Held-out split protection"><div className="space-y-3 text-xs text-muted-foreground"><div className="flex items-center gap-2"><Check size={14} className="text-success" />Same sample evaluation set for both model columns</div><div className="flex items-center gap-2"><Check size={14} className="text-success" />Training builder excludes held-out task rows</div><div className="flex items-center gap-2"><AlertCircle size={14} className="text-warning" />Real service output and artifacts are not available</div></div></Panel><Panel title="Methodology" note="Demo-only report details"><p className="m-0 text-xs leading-relaxed text-muted-foreground">The displayed values are fixed sample data for interface exploration. They do not prove an improvement, are not linked to a completed training job, and should not be used as experimental evidence.</p></Panel></div>
    </>
  );
}

function ReportsView({ runs, datasets, jobs, onExport }: { runs: BenchmarkRun[]; datasets: TrainingDataset[]; jobs: TrainingJob[]; onExport: () => void }) {
  const reportRows = [
    { id: "report-run-042", title: "Retail Ops Tool Use · run-042", type: "Benchmark report", date: "Nov 30, 2026", status: "Sample" },
    { id: "report-exp-011", title: "Recovery improvements · comparison", type: "Experiment report", date: "Nov 30, 2026", status: "Sample" },
    { id: "report-safe-006", title: "Authorization Checks · run-040", type: "Benchmark report", date: "Nov 27, 2026", status: "Sample" },
  ];
  return (
    <>
      <div className="mb-5 grid gap-3 sm:grid-cols-3"><div className="lb-panel p-4"><div className="lb-label">Run records</div><div className="mt-2 font-mono text-2xl text-foreground">{runs.length}</div><div className="mt-1 text-[10px] text-muted-foreground">Sample runs included</div></div><div className="lb-panel p-4"><div className="lb-label">Dataset versions</div><div className="mt-2 font-mono text-2xl text-foreground">{datasets.length}</div><div className="mt-1 text-[10px] text-muted-foreground">Training-only examples</div></div><div className="lb-panel p-4"><div className="lb-label">Training jobs</div><div className="mt-2 font-mono text-2xl text-foreground">{jobs.length}</div><div className="mt-1 text-[10px] text-muted-foreground">Demo previews, not submitted</div></div></div>
      <section className="lb-panel">
        <div className="lb-panel-heading"><div><div className="text-[13px] font-semibold text-foreground">Report archive</div><div className="mt-1 font-mono text-[10px] text-muted-foreground">Export includes limitations and reproducibility fields</div></div><Button type="button" variant="outline" size="sm" onClick={onExport}><ArrowDownToLine size={13} />Export current report</Button></div>
        <div className="lb-table-wrap"><table className="lb-table"><thead><tr><th>Report</th><th>Type</th><th>Created</th><th>Evidence</th><th /></tr></thead><tbody>{reportRows.map((report) => <tr key={report.id}><td><div className="font-medium">{report.title}</div><div className="mt-1 font-mono text-[10px] text-muted-foreground">{report.id}</div></td><td>{report.type}</td><td>{report.date}</td><td><SampleBadge>{report.status}</SampleBadge></td><td><Button type="button" variant="ghost" size="sm" onClick={onExport}><ArrowDownToLine size={13} />JSON</Button></td></tr>)}</tbody></table></div>
      </section>
      <div className="mt-4 lb-callout"><FileJson2 className="mt-0.5 shrink-0 text-info" size={15} /><span>Exports are generated from the visible sample dataset. They are not a record of real agent execution, training, or verified model changes.</span></div>
    </>
  );
}

function SettingsView({ onConnect, onCopy, onReset }: { onConnect: () => void; onCopy: () => void; onReset: () => void }) {
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Data in this browser" note="Open demo workspace · no sign-in required">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3"><div><div className="text-xs font-medium text-foreground">Your local records</div><div className="mt-1 text-[10px] text-muted-foreground">Tasks, agents, runs, reviews, datasets and previews save in this browser. They are not shared across people or devices.</div></div><Status tone="success">Saved locally</Status></div>
            <div className="lb-divider" />
            <div className="flex items-start justify-between gap-3"><div><div className="text-xs font-medium text-foreground">Execution engine</div><div className="mt-1 text-[10px] text-muted-foreground">No benchmark runner is configured.</div></div><Status tone="warning">Not connected</Status></div>
            <Button type="button" variant="outline" size="sm" onClick={onConnect}><LockKeyhole size={13} />Review integration setup</Button>
            <div className="lb-divider" />
            <div><div className="text-xs font-medium text-foreground">Restore sample workspace</div><div className="mt-1 text-[10px] text-muted-foreground">Replaces edits saved in this browser with the original examples.</div></div>
            <Button type="button" variant="outline" size="sm" onClick={onReset}><RotateCcw size={13} />Reset local data</Button>
          </div>
        </Panel>
        <Panel title="Python training service" note="Halo-compatible adapter boundary · endpoint contract not verified">
          <div className="flex items-start gap-3"><div className="grid size-9 shrink-0 place-items-center rounded-sm border border-warning/25 bg-warning/10 text-warning"><FlaskConical size={17} /></div><div className="min-w-0"><div className="text-xs font-semibold text-foreground">Service not configured</div><div className="mt-1 text-[11px] leading-relaxed text-muted-foreground">The app will not submit jobs until the actual service endpoint and authentication method are confirmed.</div></div></div>
          <div className="mt-4 space-y-2 rounded border border-border bg-background p-3 font-mono text-[10px] text-muted-foreground"><div>POST /jobs → queued job id</div><div>GET /jobs/:id → state, progress, logs</div><div>GET /jobs/:id/artifacts → result metadata</div></div>
          <div className="mt-4 flex flex-wrap gap-2"><Button type="button" variant="outline" size="sm" onClick={onCopy}><Copy size={13} />Copy illustrative contract</Button><Button type="button" size="sm" onClick={onConnect}><ExternalLink size={13} />Connection setup</Button></div>
        </Panel>
        <Panel title="Data boundary" note="Browser-only demo storage">
          <div className="space-y-3 text-xs leading-relaxed text-muted-foreground"><div className="flex gap-2"><LockKeyhole className="mt-0.5 shrink-0 text-success" size={14} /><span>Do not enter private endpoint credentials. This browser-only preview does not store API keys.</span></div><div className="flex gap-2"><Layers3 className="mt-0.5 shrink-0 text-info" size={14} /><span>Benchmark tasks carry an explicit training or held-out split; held-out examples are excluded from training exports.</span></div><div className="flex gap-2"><CircleHelp className="mt-0.5 shrink-0 text-warning" size={14} /><span>Suggested diagnoses and generated training examples require review before export.</span></div></div>
        </Panel>
        <Panel title="Configuration checklist" note="Before real runs">
          <ol className="m-0 list-none space-y-3 p-0">{[{ label: "Confirm the Python service URL and API contract", done: false }, { label: "Store service credentials in secure project settings", done: false }, { label: "Connect an agent endpoint and available tools", done: false }, { label: "Run a held-out evaluation on the same task set", done: false }].map((item, index) => <li key={item.label} className="flex items-start gap-3"><span className="grid size-5 shrink-0 place-items-center rounded-full border border-border font-mono text-[9px] text-muted-foreground">{index + 1}</span><div><div className="text-xs text-foreground">{item.label}</div><div className="mt-1 text-[10px] text-muted-foreground">Pending · no live service configured</div></div></li>)}</ol>
        </Panel>
      </div>
    </>
  );
}

function ConnectionModal({ onClose, onCopy }: { onClose: () => void; onCopy: () => void }) {
  return (
    <Modal title="Connect the Python service" description="A real connection needs the endpoint and auth contract from your service owner. No Halo URL or API key field is assumed here." onClose={onClose} footer={<><Button type="button" variant="outline" onClick={onClose}>Close</Button><Button type="button" onClick={onCopy}><Copy size={14} />Copy illustrative contract</Button></>}>
      <div className="space-y-4">
        <div className="lb-callout"><LockKeyhole className="mt-0.5 shrink-0 text-info" size={15} /><span>Never paste a private key into this page. Service credentials must be stored securely and read only by server-side requests.</span></div>
        <div><div className="lb-label">What must be confirmed</div><ul className="mb-0 mt-2 space-y-2 pl-4 text-xs leading-relaxed text-muted-foreground"><li>Base URL and supported API version</li><li>Authentication method and required scopes</li><li>Job submission, status, logs, and artifact response shapes</li><li>Timeout, retry, and idempotency requirements</li></ul></div>
        <div className="rounded border border-border bg-background p-3"><div className="font-mono text-[10px] text-primary">CURRENT STATE</div><div className="mt-1 text-xs text-foreground">Not connected · no service requests are made</div><div className="mt-1 text-[10px] text-muted-foreground">The sample contract is illustrative and must be checked against the real service before use.</div></div>
      </div>
    </Modal>
  );
}

function makeReport(runs: BenchmarkRun[], dataset?: TrainingDataset, jobs: TrainingJob[] = []) {
  return {
    product: "LoopBench",
    evidenceMode: "Demo sample data only",
    generatedAt: "2026-11-30",
    experimentObjective: "Demonstrate the agent failure-to-verified-improvement workflow.",
    modelVersions: ["Atlas Support Agent v1.8.2", "Post-trained sample (not a real model)"],
    datasetVersion: dataset?.version ?? null,
    trainingConfiguration: null,
    evaluationMethodology: "Illustrative comparison over a fixed held-out sample set; no service response was received.",
    benchmarkRuns: runs,
    datasetExamples: dataset?.examples ?? [],
    trainingJobs: jobs.map((job) => ({ ...job, actualTraining: false })),
    limitations: ["No live benchmark execution service is connected.", "No external Python/Halo training request was submitted.", "Sample metrics are not evidence of model improvement."],
    reproducibility: { sampleSize: demoComparison.sampleSize, evaluationDate: demoComparison.evaluationDate, dataMode: "deterministic-demo-fixtures" },
  };
}

function BookOpenCheckIcon() {
  return <BookOpenCheck size={14} />;
}

function WaypointsIcon() {
  return <Layers3 size={14} />;
}