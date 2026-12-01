import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Copy,
  FileCode2,
  Flag,
  Play,
  RotateCcw,
  Save,
  Terminal,
  XCircle,
} from 'lucide-react';
import {
  AttemptRecord,
  CertId,
  ExamMode,
  LabCheckResult,
  LabTask,
} from '../types/exam';
import { formatDurationClock, gradeLabExam } from '../utils/examEngine';
import {
  createInitialLabState,
  executeLabCommand,
  gradeLabTask,
  LabRuntimeState,
} from '../utils/labSimulator';

interface LabSimulatorConsoleProps {
  certId: CertId;
  kind: 'lab-exam' | 'single-lab';
  mode: ExamMode;
  title: string;
  tasks: LabTask[];
  durationMinutes: number;
  onComplete: (attempt: AttemptRecord) => void;
  onAbort: () => void;
}

export function LabSimulatorConsole({
  certId,
  kind,
  mode,
  title,
  tasks,
  durationMinutes,
  onComplete,
  onAbort,
}: LabSimulatorConsoleProps) {
  const timeLimitSeconds = durationMinutes * 60;

  const [currentIdx, setCurrentIdx] = useState(0);
  const [taskStates, setTaskStates] = useState<Record<string, LabRuntimeState>>(() => {
    const initial: Record<string, LabRuntimeState> = {};
    for (const t of tasks) {
      initial[t.id] = createInitialLabState(t);
    }
    return initial;
  });
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(() => new Set());
  const [rightTab, setRightTab] = useState<'terminal' | 'editor'>('terminal');
  const [cmdInput, setCmdInput] = useState('');
  const [historyCursor, setHistoryCursor] = useState<number>(-1);
  const [showDocsHint, setShowDocsHint] = useState(false);
  const [copiedContext, setCopiedContext] = useState(false);
  const [liveChecks, setLiveChecks] = useState<Record<string, LabCheckResult[]>>({});
  const [secondsRemaining, setSecondsRemaining] = useState(timeLimitSeconds);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [newFileName, setNewFileName] = useState('');

  const submittedRef = useRef(false);
  const startTimeRef = useRef(Date.now());
  const termBottomRef = useRef<HTMLDivElement | null>(null);

  const currentTask = tasks[currentIdx];
  const currentState = taskStates[currentTask.id];

  const activeFile =
    currentState.openEditorFile ?? Object.keys(currentState.files)[0] ?? null;

  const handleFinishAll = useCallback(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    const elapsed = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
    const taskResults = tasks.map((t) =>
      gradeLabTask(t, taskStates[t.id], flaggedIds.has(t.id))
    );
    const attempt = gradeLabExam({
      certId,
      kind,
      mode,
      title,
      tasks,
      taskResults,
      durationSeconds: Math.min(elapsed, timeLimitSeconds),
      timeLimitSeconds,
    });
    onComplete(attempt);
  }, [certId, flaggedIds, kind, mode, onComplete, taskStates, tasks, timeLimitSeconds, title]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (secondsRemaining === 0 && !submittedRef.current) {
      handleFinishAll();
    }
  }, [secondsRemaining, handleFinishAll]);

  useEffect(() => {
    termBottomRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [currentState.terminalLog.length, currentIdx]);

  const runCommand = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const prevEditorFile = currentState.openEditorFile;
    const updated = executeLabCommand(currentState, trimmed, currentTask);
    setTaskStates((prev) => ({ ...prev, [currentTask.id]: updated }));
    setCmdInput('');
    setHistoryCursor(-1);
    if (updated.openEditorFile && updated.openEditorFile !== prevEditorFile) {
      setRightTab('editor');
    } else if (/^(vi|vim|nano)\s+/.test(trimmed) && updated.openEditorFile) {
      setRightTab('editor');
    }
  };

  const handleCommandKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runCommand(cmdInput);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const hist = currentState.commandHistory;
      if (hist.length === 0) return;
      const nextIdx =
        historyCursor === -1 ? hist.length - 1 : Math.max(0, historyCursor - 1);
      setHistoryCursor(nextIdx);
      setCmdInput(hist[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const hist = currentState.commandHistory;
      if (historyCursor === -1) return;
      if (historyCursor >= hist.length - 1) {
        setHistoryCursor(-1);
        setCmdInput('');
      } else {
        const nextIdx = historyCursor + 1;
        setHistoryCursor(nextIdx);
        setCmdInput(hist[nextIdx]);
      }
    }
  };

  const updateFileContent = (filename: string, content: string) => {
    setTaskStates((prev) => ({
      ...prev,
      [currentTask.id]: {
        ...prev[currentTask.id],
        openEditorFile: filename,
        files: {
          ...prev[currentTask.id].files,
          [filename]: content,
        },
      },
    }));
  };

  const createWorkspaceFile = () => {
    const clean = newFileName.trim();
    if (!clean) return;
    updateFileContent(clean, '');
    setNewFileName('');
    setRightTab('editor');
  };

  const handleCheckCurrentTask = () => {
    const result = gradeLabTask(
      currentTask,
      currentState,
      flaggedIds.has(currentTask.id)
    );
    setLiveChecks((prev) => ({
      ...prev,
      [currentTask.id]: result.checkResults,
    }));
  };

  const handleResetTask = () => {
    setTaskStates((prev) => ({
      ...prev,
      [currentTask.id]: createInitialLabState(currentTask),
    }));
    setLiveChecks((prev) => {
      const next = { ...prev };
      delete next[currentTask.id];
      return next;
    });
  };

  const contextCmd =
    currentTask.certId === 'cka'
      ? `kubectl config use-context ${currentTask.contextName}`
      : null;

  const copyContextCommand = () => {
    if (!contextCmd) return;
    navigator.clipboard?.writeText(contextCmd).catch(() => {});
    setCopiedContext(true);
    window.setTimeout(() => setCopiedContext(false), 1500);
  };

  const isLowTime = secondsRemaining <= 600;
  const currentLiveChecks = liveChecks[currentTask.id];

  return (
    <div className="h-screen bg-[#0F172A] flex flex-col overflow-hidden">
      {/* PSI / Linux Foundation Top Bar */}
      <header className="bg-slate-950 text-white border-b border-slate-800 px-4 h-12 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-display font-semibold text-sm truncate">{title}</span>
          {tasks.length > 1 && (
            <label className="flex items-center gap-2 text-xs text-slate-300 shrink-0">
              <span className="sr-only">Select task</span>
              <select
                aria-label="Select exam task"
                value={currentIdx}
                onChange={(e) => {
                  setCurrentIdx(Number(e.target.value));
                  setShowDocsHint(false);
                  setRightTab('terminal');
                }}
                className="bg-slate-900 border border-slate-700 text-white text-xs rounded px-2.5 py-1 font-mono focus:outline-none focus:border-blue-500"
              >
                {tasks.map((t, i) => (
                  <option key={t.id} value={i}>
                    Task {i + 1}/{tasks.length} ({t.weightPct}%) — {t.title.slice(0, 34)}
                    {flaggedIds.has(t.id) ? ' [Flagged]' : ''}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div
            data-testid="lab-timer"
            className={`flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums ${
              isLowTime ? 'text-amber-300' : 'text-emerald-300'
            }`}
          >
            <Clock className="w-4 h-4" aria-hidden="true" />
            <span>{formatDurationClock(secondsRemaining)}</span>
          </div>

          <button
            type="button"
            onClick={handleFinishAll}
            className="px-3.5 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            End & Grade {kind === 'lab-exam' ? 'Exam' : 'Lab'}
          </button>

          <button
            type="button"
            onClick={() => setShowExitConfirm(true)}
            className="text-xs text-slate-400 hover:text-white underline cursor-pointer"
          >
            Exit
          </button>
        </div>
      </header>

      {/* Split-Pane Exam Workspace (Left: Task Prompt | Right: Interactive Terminal & Editor) */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
        {/* LEFT PANE: Task Instructions & Reference */}
        <section
          aria-label="Task instructions"
          className="lg:col-span-5 bg-white text-slate-900 border-r border-slate-200 flex flex-col min-h-0 overflow-y-auto"
        >
          <div className="p-5 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50">
            <div className="text-xs font-mono text-slate-600 tabular-nums">
              Task {currentIdx + 1} of {tasks.length} · Weight {currentTask.weightPct}% · Namespace:{' '}
              <span className="font-semibold text-slate-900">{currentTask.namespace}</span>
            </div>
            <button
              type="button"
              onClick={() =>
                setFlaggedIds((prev) => {
                  const next = new Set(prev);
                  if (next.has(currentTask.id)) next.delete(currentTask.id);
                  else next.add(currentTask.id);
                  return next;
                })
              }
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs font-medium cursor-pointer ${
                flaggedIds.has(currentTask.id)
                  ? 'bg-amber-50 border-amber-400 text-amber-900'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Flag className="w-3.5 h-3.5" aria-hidden="true" />
              {flaggedIds.has(currentTask.id) ? 'Flagged' : 'Flag'}
            </button>
          </div>

          <div className="p-5 space-y-5 flex-1">
            <div>
              <h1 className="font-display text-lg font-bold text-slate-900">
                {currentTask.title}
              </h1>
              <p className="mt-2 text-sm text-slate-700 leading-relaxed">
                {currentTask.scenario}
              </p>
            </div>

            {contextCmd && (
              <div className="p-3 bg-slate-900 text-slate-100 rounded-md">
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                  <span>Set Cluster Context (required)</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => runCommand(contextCmd)}
                      className="inline-flex items-center gap-1 text-blue-300 hover:text-blue-200 font-medium cursor-pointer"
                    >
                      <Play className="w-3 h-3" aria-hidden="true" />
                      Run
                    </button>
                    <button
                      type="button"
                      onClick={copyContextCommand}
                      className="inline-flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer"
                    >
                      <Copy className="w-3 h-3" aria-hidden="true" />
                      {copiedContext ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
                <code className="text-xs font-mono text-emerald-300 break-all">
                  {contextCmd}
                </code>
              </div>
            )}

            <div>
              <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Requirements
              </h2>
              <ol className="mt-2 space-y-2 list-decimal list-inside text-sm text-slate-800">
                {currentTask.requirements.map((req, idx) => (
                  <li key={idx} className="leading-snug">
                    {req}
                  </li>
                ))}
              </ol>
            </div>

            {/* Official Docs Quick Reference (Allowed on real CKA exam) */}
            <div className="border border-slate-200 rounded-md">
              <button
                type="button"
                onClick={() => setShowDocsHint((v) => !v)}
                aria-expanded={showDocsHint}
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-blue-700" aria-hidden="true" />
                  Docs Reference: {currentTask.docsHintTitle}
                </span>
                <span className="text-slate-400">{showDocsHint ? 'Hide' : 'Show'}</span>
              </button>
              {showDocsHint && (
                <pre className="px-3.5 pb-3.5 pt-2 border-t border-slate-100 text-xs font-mono text-slate-800 bg-slate-50 overflow-x-auto whitespace-pre-wrap">
                  {currentTask.docsHintSnippet}
                </pre>
              )}
            </div>

            {/* Practice Mode Live Verification Check */}
            {mode === 'practice' && (
              <div className="pt-2 space-y-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCheckCurrentTask}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer"
                  >
                    Verify Task Objectives
                  </button>
                  <button
                    type="button"
                    onClick={handleResetTask}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Reset Env
                  </button>
                </div>

                {currentLiveChecks && (
                  <div className="border border-slate-200 rounded-md divide-y divide-slate-100 text-xs">
                    {currentLiveChecks.map((chk) => (
                      <div
                        key={chk.checkId}
                        className="px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <span className="flex items-center gap-2 text-slate-800">
                          {chk.passed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                          ) : (
                            <XCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                          )}
                          <span>{chk.description}</span>
                        </span>
                        <span
                          className={`font-mono shrink-0 ${
                            chk.passed ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {chk.passed ? 'PASS' : 'PENDING'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Multi-Task Footer Navigation (CKA Exam Mode) */}
          {tasks.length > 1 && (
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => {
                  setCurrentIdx((i) => Math.max(0, i - 1));
                  setShowDocsHint(false);
                }}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded disabled:opacity-40 cursor-pointer"
              >
                Prev Task
              </button>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {currentIdx + 1} / {tasks.length}
              </span>
              <button
                type="button"
                disabled={currentIdx === tasks.length - 1}
                onClick={() => {
                  setCurrentIdx((i) => Math.min(tasks.length - 1, i + 1));
                  setShowDocsHint(false);
                }}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded disabled:opacity-40 cursor-pointer"
              >
                Next Task
              </button>
            </div>
          )}
        </section>

        {/* RIGHT PANE: Interactive Terminal + File/Manifest Editor */}
        <section
          aria-label="Exam terminal and file editor"
          className="lg:col-span-7 bg-[#0B1120] text-slate-100 flex flex-col min-h-0 overflow-hidden"
        >
          {/* Terminal / Editor Switcher */}
          <div className="bg-slate-900 border-b border-slate-800 px-4 h-10 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setRightTab('terminal')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-t cursor-pointer ${
                  rightTab === 'terminal'
                    ? 'bg-[#0B1120] text-white border-t border-x border-slate-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
                Terminal ({currentState.currentContext})
              </button>
              <button
                type="button"
                onClick={() => setRightTab('editor')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-t cursor-pointer ${
                  rightTab === 'editor'
                    ? 'bg-[#0B1120] text-white border-t border-x border-slate-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
                Manifest / File Editor ({Object.keys(currentState.files).length})
              </button>
            </div>

            <div className="text-[11px] font-mono text-slate-400 hidden sm:block">
              Type &apos;help&apos; or &apos;vi &lt;file&gt;&apos;
            </div>
          </div>

          {rightTab === 'terminal' ? (
            <div className="flex-1 flex flex-col min-h-0">
              <div
                data-testid="terminal-output"
                className="flex-1 overflow-y-auto p-4 font-mono text-xs sm:text-[13px] leading-relaxed space-y-3"
              >
                {currentState.terminalLog.map((entry) => (
                  <div key={entry.id}>
                    {entry.command && (
                      <div className="text-emerald-400">
                        <span className="text-slate-500">candidate@{currentState.currentContext}:~$ </span>
                        <span className="text-white">{entry.command}</span>
                      </div>
                    )}
                    <pre
                      className={`mt-1 whitespace-pre-wrap break-words ${
                        entry.isError ? 'text-red-400' : 'text-slate-300'
                      }`}
                    >
                      {entry.output}
                    </pre>
                  </div>
                ))}
                <div ref={termBottomRef} />
              </div>

              <div className="p-3 bg-slate-950 border-t border-slate-800 flex items-center gap-2 shrink-0">
                <span className="font-mono text-xs text-emerald-400 shrink-0">
                  candidate@{currentState.currentContext}:~$
                </span>
                <input
                  type="text"
                  aria-label="Terminal command input"
                  value={cmdInput}
                  onChange={(e) => setCmdInput(e.target.value)}
                  onKeyDown={handleCommandKeyDown}
                  placeholder="Enter kubectl, etcdctl, kubeadm, helm, terraform, or aws command..."
                  autoComplete="off"
                  spellCheck={false}
                  className="flex-1 bg-transparent text-white font-mono text-xs sm:text-[13px] focus:outline-none placeholder:text-slate-600"
                />
                <button
                  type="button"
                  onClick={() => runCommand(cmdInput)}
                  className="px-3 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white rounded cursor-pointer"
                >
                  Run
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col min-h-0">
              {/* File Tabs */}
              <div className="px-4 py-2 bg-slate-900/70 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  {Object.keys(currentState.files).map((fname) => (
                    <button
                      key={fname}
                      type="button"
                      onClick={() =>
                        setTaskStates((prev) => ({
                          ...prev,
                          [currentTask.id]: {
                            ...prev[currentTask.id],
                            openEditorFile: fname,
                          },
                        }))
                      }
                      className={`px-2.5 py-1 text-xs font-mono rounded cursor-pointer ${
                        activeFile === fname
                          ? 'bg-blue-700 text-white'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {fname}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newFileName}
                    onChange={(e) => setNewFileName(e.target.value)}
                    placeholder="new-file.yaml"
                    aria-label="New file name"
                    className="w-32 px-2 py-1 text-xs font-mono bg-slate-950 border border-slate-700 rounded text-white focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={createWorkspaceFile}
                    className="px-2.5 py-1 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded cursor-pointer"
                  >
                    + File
                  </button>
                </div>
              </div>

              {activeFile ? (
                <div className="flex-1 flex flex-col min-h-0">
                  <textarea
                    aria-label={`Editing ${activeFile}`}
                    value={currentState.files[activeFile] ?? ''}
                    onChange={(e) => updateFileContent(activeFile, e.target.value)}
                    spellCheck={false}
                    className="flex-1 w-full p-4 bg-[#0B1120] text-slate-100 font-mono text-xs sm:text-[13px] leading-relaxed resize-none focus:outline-none"
                  />
                  <div className="px-4 py-2.5 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-2 shrink-0">
                    <span className="text-xs font-mono text-slate-400">
                      Editing: {activeFile} (auto-saved in workspace)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setRightTab('terminal')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white rounded cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" aria-hidden="true" />
                        Save & Return to Terminal
                      </button>
                      {currentTask.certId === 'cka' && activeFile.endsWith('.yaml') && (
                        <button
                          type="button"
                          onClick={() => {
                            setRightTab('terminal');
                            runCommand(`kubectl apply -f ${activeFile}`);
                          }}
                          className="px-3 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded cursor-pointer"
                        >
                          kubectl apply -f {activeFile}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex items-center justify-center text-sm text-slate-400 p-6">
                  No files in workspace yet. Create a file above or run &quot;vi manifest.yaml&quot; in the terminal.
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Exit Modal */}
      {showExitConfirm && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-lab-heading"
        >
          <div className="bg-white text-slate-900 border border-slate-200 rounded-lg max-w-md w-full p-6">
            <h2 id="exit-lab-heading" className="font-display text-lg font-bold">
              Exit Lab Session?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Grade your current terminal work to view the complete Answer Sheet and verified solution commands, or discard this session.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="px-3.5 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer"
              >
                Continue
              </button>
              <button
                type="button"
                onClick={onAbort}
                className="px-3.5 py-2 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-md cursor-pointer"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={handleFinishAll}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
              >
                Grade & Answer Sheet
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
