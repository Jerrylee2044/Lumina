import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Bot,
  Check,
  CircleDot,
  Clock,
  Copy,
  Download,
  Eye,
  FileUp,
  ListChecks,
  Loader2,
  MessageSquare,
  Play,
  Plus,
  Sparkles,
  RotateCcw,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Square,
  X,
} from 'lucide-react';
import type { AgentRollbackRecord, AgentSafetyMode, Session, Settings } from '../types';
import { errorMessage, formatClock } from '../lib/format';
import { MarkdownView } from './MarkdownView';
import { Modal } from './Modal';

interface AgentPanelProps {
  session: Session;
  settings: Settings;
  active: boolean;
  termId?: string | null;
  onNotify: (message: string, kind?: 'info' | 'success' | 'error', duration?: number) => void;
  onOpenSettings?: () => void;
  onClose?: () => void;
}

interface AgentStepView {
  key: string;
  step: number;
  index: number;
  tool: string;
  title: string;
  status: 'running' | 'done' | 'error' | 'blocked' | 'denied' | 'cancelled';
  risk?: string;
  error?: string;
  durationMs?: number;
  executedIn?: string;
  changed?: boolean;
}

interface AgentLogView {
  id: number;
  level: string;
  message: string;
  at: number;
}

interface AgentAssistAdvice {
  kind?: string;
  verdict?: string;
  stepLabel?: string;
  detail?: string;
  next?: string;
  command?: string;
}

interface AgentAssistItem {
  id: string;
  step: number;
  level: string;
  text: string;
  at: number;
  advice?: AgentAssistAdvice;
}

interface AgentTurnSnapshot {
  id: string;
  task: string;
  taskId: string;
  status: 'idle' | 'starting' | 'running' | 'done' | 'error' | 'cancelled';
  steps: AgentStepView[];
  logs: AgentLogView[];
  thinking: string;
  result: string;
  error: string;
  durationMs: number | null;
  tokens: number | null;
  startedAt: number | null;
  planName?: string;
  assistMode?: boolean;
  assists?: AgentAssistItem[];
  rollback?: AgentRollbackRecord | null;
}

function renderAssistInline(text: string) {
  const parts = String(text || '').split(/(`[^`\n]+`)/g);
  return parts.map((part, i) =>
    part.length > 2 && part.startsWith('`') && part.endsWith('`') ? (
      <code key={i} className="agent-assist-inline-code">
        {part.slice(1, -1)}
      </code>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

function AssistAdviceBody({ item }: { item: AgentAssistItem }) {
  const advice = item.advice;
  const hasStructured = Boolean(
    advice && (advice.verdict || advice.detail || advice.next || advice.command)
  );
  if (!hasStructured || !advice) {
    return <p className="agent-assist-plain">{renderAssistInline(item.text)}</p>;
  }
  const showVerdict = Boolean(advice.verdict) && advice.kind !== 'observe';
  return (
    <div className="agent-assist-body">
      {showVerdict && (
        <div className="agent-assist-verdict">
          {advice.stepLabel ? <span className="agent-assist-steplabel">{advice.stepLabel}</span> : null}
          <strong className="agent-assist-verdict-word">{advice.verdict}</strong>
          {advice.detail ? <span className="agent-assist-detail">{renderAssistInline(advice.detail)}</span> : null}
        </div>
      )}
      {!showVerdict && advice.detail ? (
        <p className="agent-assist-plain">{renderAssistInline(advice.detail)}</p>
      ) : null}
      {advice.next ? (
        <div className="agent-assist-row">
          <span className="agent-assist-field-label">下一步</span>
          <span className="agent-assist-field-text">{renderAssistInline(advice.next)}</span>
        </div>
      ) : null}
      {advice.command ? (
        <div className="agent-assist-row agent-assist-row-command">
          <span className="agent-assist-field-label">只读检查</span>
          <code className="agent-assist-command-code">{advice.command}</code>
        </div>
      ) : null}
    </div>
  );
}

function assistStepText(item: AgentAssistItem) {
  if (item.advice && item.advice.stepLabel) return item.advice.stepLabel;
  return item.step ? `第 ${item.step} 步` : '';
}

function assistSignature(item: AgentAssistItem) {
  const a = item.advice;
  return a
    ? [item.level, a.kind || '', a.verdict || '', a.stepLabel || '', a.detail || '', a.next || '', a.command || ''].join('|')
    : `${item.level}|${item.text}`;
}

function isAssistNoiseWhileLocked(item: AgentAssistItem) {
  return Boolean(item.advice && item.advice.kind === 'observe' && !item.advice.stepLabel);
}

function assistStepNumber(item: AgentAssistItem) {
  const source = `${item.advice?.stepLabel || ''} ${item.advice?.detail || ''} ${item.advice?.next || ''} ${item.text || ''}`;
  const match = source.match(/第\s*(\d+)\s*步/);
  return match ? Number(match[1]) : 0;
}

function shouldAdvanceLockedAssist(locked: AgentAssistItem, next: AgentAssistItem) {
  if (next.level === 'ok' || next.advice?.verdict === '通过' || next.advice?.verdict === '完成') return true;
  const lockedStep = assistStepNumber(locked);
  const nextStep = assistStepNumber(next);
  return Boolean(nextStep && nextStep > Math.max(lockedStep, 1));
}

function AssistFeed({ items }: { items: AgentAssistItem[] }) {
  if (!items.length) return null;
  return (
    <section className="agent-assist-feed">
      <div className="agent-assist-title">
        <ShieldCheck size={13} /> 变更辅助校验
      </div>
      <div className="agent-assist-list">
        {items.map((item) => {
          const level = String(item.level || 'info');
          return (
            <div key={item.id} className={`agent-assist-item level-${level}`}>
              <div className="agent-assist-head">
                <span className="agent-assist-badge">{ASSIST_LEVEL_LABEL[level] || level}</span>
                {assistStepText(item) ? <span className="agent-assist-step">{assistStepText(item)}</span> : null}
                <span className="agent-assist-time">
                  {new Date(item.at).toLocaleTimeString('zh-CN', { hour12: false })}
                </span>
              </div>
              <AssistAdviceBody item={item} />
            </div>
          );
        })}
      </div>
    </section>
  );
}

function formatAgentLogLine(item: AgentLogView) {
  const level = String(item.level || 'info');
  const time = new Date(item.at).toLocaleTimeString('zh-CN', { hour12: false });
  return `${time} [${LOG_LEVEL_LABEL[level] || level}] ${item.message}`;
}

function AgentLogList({
  logs,
  boxRef,
  onNotify,
}: {
  logs: AgentLogView[];
  boxRef?: { current: HTMLDivElement | null };
  onNotify?: (message: string, kind?: 'info' | 'success' | 'error', duration?: number) => void;
}) {
  const [menu, setMenu] = useState<{ x: number; y: number; item: AgentLogView | null } | null>(null);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && typeof target.closest === 'function' && target.closest('.agent-log-context-menu')) return;
      close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('blur', close);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', close);
    };
  }, [menu]);

  useEffect(() => {
    setMenu(null);
  }, [logs.length]);

  const copyLogText = (text: string, successMessage: string) => {
    window.lumina.clipboard
      .writeText(text)
      .then(() => onNotify?.(successMessage, 'success', 1600))
      .catch(() => onNotify?.('复制日志失败', 'error'));
  };

  const menuLeft = menu ? Math.max(8, Math.min(menu.x, window.innerWidth - 170)) : 0;
  const menuTop = menu ? Math.max(8, Math.min(menu.y, window.innerHeight - 96)) : 0;

  return (
    <div
      className="agent-logs"
      ref={boxRef}
      onContextMenu={(event) => {
        event.preventDefault();
        setMenu({ x: event.clientX, y: event.clientY, item: null });
      }}
    >
      {logs.map((item) => {
        const level = String(item.level || 'info');
        return (
          <div
            key={item.id}
            className={`agent-log log-${level}`}
            onContextMenu={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setMenu({ x: event.clientX, y: event.clientY, item });
            }}
          >
            <span className="agent-log-marker" aria-hidden="true" />
            <span className="agent-log-time">{new Date(item.at).toLocaleTimeString('zh-CN', { hour12: false })}</span>
            <span className="agent-log-level">{LOG_LEVEL_LABEL[level] || level}</span>
            <span className="agent-log-text">{item.message}</span>
          </div>
        );
      })}
      {menu &&
        createPortal(
          <div
            className="agent-log-context-menu"
            style={{ left: menuLeft, top: menuTop }}
            onMouseDown={(event) => event.stopPropagation()}
            onContextMenu={(event) => event.preventDefault()}
          >
            {menu.item && (
              <button
                type="button"
                onClick={() => {
                  const item = menu.item;
                  setMenu(null);
                  if (item) copyLogText(formatAgentLogLine(item), '已复制当前日志');
                }}
              >
                <Copy size={13} /> 复制当前
              </button>
            )}
            <button
              type="button"
              disabled={logs.length === 0}
              onClick={() => {
                setMenu(null);
                copyLogText(logs.map(formatAgentLogLine).join('\n'), `已复制全部日志（${logs.length} 条）`);
              }}
            >
              <Copy size={13} /> 全部复制
            </button>
          </div>,
          document.body
        )}
    </div>
  );
}

function AgentTurnHistoryView({
  turn,
  onNotify,
}: {
  turn: AgentTurnSnapshot;
  onNotify?: (message: string, kind?: 'info' | 'success' | 'error', duration?: number) => void;
}) {
  const statusLabel = STATUS_LABEL[turn.status] || turn.status;
  return (
    <div className="agent-turn agent-turn-history">
      <div className="agent-message agent-message-user">
        <span className="agent-message-avatar">
          <MessageSquare size={13} />
        </span>
        <div className="agent-message-card">
          <div className="agent-message-meta">
            你 · 任务
            {turn.planName && <span className="agent-turn-plan-tag">变更方案：{turn.planName}</span>}
            {turn.assistMode && <span className="agent-turn-assist-tag">辅助变更</span>}
          </div>
          <p>{turn.task}</p>
        </div>
      </div>
      <div className="agent-message agent-message-assistant">
        <span className="agent-message-avatar">
          <Bot size={13} />
        </span>
        <div className="agent-turn-body">
          <div className="agent-status-row">
            <span className={`agent-status-pill status-${turn.status}`}>
              {turn.status === 'done' ? <Check size={12} /> : <CircleDot size={12} />}
              {statusLabel}
            </span>
            {turn.durationMs != null && (
              <span className="agent-meta">
                <Clock size={12} /> {formatClock(turn.durationMs)}
              </span>
            )}
            {turn.tokens != null && <span className="agent-meta mono">{turn.tokens} tokens</span>}
          </div>
          {(turn.assists || []).length > 0 && <AssistFeed items={turn.assists || []} />}
          {turn.thinking && (
            <details className="agent-thinking">
              <summary>思考过程</summary>
              <pre>{turn.thinking}</pre>
            </details>
          )}
          {turn.steps.length > 0 && (
            <details className="agent-process">
              <summary>工具调用（{turn.steps.length}）</summary>
              <ol className="agent-steps">
                {turn.steps.map((item) => (
                  <li key={item.key} className={`agent-step step-${item.status}`}>
                    <span className="agent-step-dot" />
                    <div className="agent-step-copy">
                      <strong>{item.title}</strong>
                      <span>
                        <code>{item.tool}</code>
                        {item.executedIn === 'terminal' ? ' · 控制台' : ''}
                        {item.risk ? ` · ${RISK_LABEL[item.risk] || item.risk}` : ''}
                        {item.durationMs != null ? ` · ${item.durationMs} ms` : ''}
                      </span>
                      {item.error && <em>{item.error}</em>}
                    </div>
                  </li>
                ))}
              </ol>
            </details>
          )}
          {turn.logs.length > 0 && (
            <details className="agent-logs-details">
              <summary>执行日志（{turn.logs.length}）</summary>
              <AgentLogList logs={turn.logs} onNotify={onNotify} />
            </details>
          )}
          {turn.error ? (
            <section className="agent-result agent-result-error">
              <div className="agent-result-title">
                <ShieldAlert size={14} /> 停止原因
              </div>
              <p>{turn.error}</p>
            </section>
          ) : turn.result ? (
            <section className="agent-result">
              <div className="agent-result-title">
                <Check size={15} /> 任务结果
              </div>
              <MarkdownView content={turn.result} />
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}

interface ConfirmRequestView {
  confirmId: string;
  step?: number;
  tool: string;
  title: string;
  summary: string;
  args: Record<string, any>;
  risk: string;
  reason?: string;
  actionHash: string;
  planReview?: boolean;
}

const AGENT_PANEL_WIDTH_KEY = 'lumina.agentPanelWidth';
const AGENT_PANEL_MIN_WIDTH = 320;
const AGENT_PANEL_DEFAULT_WIDTH = 420;

const ASSIST_LEVEL_LABEL: Record<string, string> = {
  ok: '通过',
  warn: '警告',
  error: '异常',
  info: '提示',
};

const LOG_LEVEL_LABEL: Record<string, string> = {
  info: '信息',
  warn: '警告',
  error: '错误',
  plan: '计划',
  think: '思考',
};

const RISK_LABEL: Record<string, string> = {
  read: '只读',
  low: '低风险',
  medium: '中风险',
  high: '高风险',
};

const MODE_LABEL: Record<AgentSafetyMode, string> = {
  always: '始终询问',
  necessary: '必要时询问',
  full: '完全自动',
};

const STATUS_LABEL: Record<string, string> = {
  starting: '正在准备',
  running: '执行中',
  done: '已完成',
  error: '已停止',
  cancelled: '已取消',
};

function redactLogText(input: string): string {
  let text = String(input || '');
  text = text.replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g, '[REDACTED PRIVATE KEY]');
  text = text.replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]{4,}/gi, '$1***');
  text = text.replace(/((?:password|passwd|passphrase|secret|token|api[_-]?key|authorization)\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi, '$1***');
  text = text.replace(/(--(?:password|passwd|passphrase|token|secret|api-key)(?:=|\s+))(?:"[^"]*"|'[^']*'|[^\s]+)/gi, '$1***');
  return text;
}

function logTimeStamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

export function AgentPanel({
  session,
  settings,
  active,
  termId,
  onNotify,
  onOpenSettings,
  onClose,
}: AgentPanelProps) {
  const [task, setTask] = useState('');
  const [lastTask, setLastTask] = useState('');
  const [turns, setTurns] = useState<AgentTurnSnapshot[]>([]);
  const [thinking, setThinking] = useState('');
  const [turnPlanName, setTurnPlanName] = useState('');
  const [assistMode, setAssistMode] = useState(false);
  const [turnAssistMode, setTurnAssistMode] = useState(false);
  const [assists, setAssists] = useState<AgentAssistItem[]>([]);
  const [lockedAssistId, setLockedAssistId] = useState<string | null>(null);
  const [assistHistoryOpen, setAssistHistoryOpen] = useState(false);
  const thinkingStepRef = useRef<number>(-1);
  const lockedAssistRef = useRef<AgentAssistItem | null>(null);
  const lastAssistSigRef = useRef('');
  const assistSeqRef = useRef(0);
  const [status, setStatus] = useState<'idle' | 'starting' | 'running' | 'done' | 'error' | 'cancelled'>('idle');
  const [taskId, setTaskId] = useState('');
  const [steps, setSteps] = useState<AgentStepView[]>([]);
  const [logs, setLogs] = useState<AgentLogView[]>([]);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [tokens, setTokens] = useState<number | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [confirmReq, setConfirmReq] = useState<ConfirmRequestView | null>(null);
  const [confirmFeedback, setConfirmFeedback] = useState('');
  const [planMode, setPlanMode] = useState<boolean>(Boolean(settings.agentPlanMode));
  const [planDoc, setPlanDoc] = useState<{ name: string; content: string } | null>(null);
  const [planActive, setPlanActive] = useState(false);
  const planFileRef = useRef<HTMLInputElement | null>(null);
  const asideRef = useRef<HTMLElement | null>(null);
  const [panelWidth, setPanelWidth] = useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem(AGENT_PANEL_WIDTH_KEY));
      if (Number.isFinite(saved) && saved >= AGENT_PANEL_MIN_WIDTH) return Math.min(1400, Math.round(saved));
    } catch {}
    return 0;
  });
  const [planUsed, setPlanUsed] = useState(false);
  const [todos, setTodos] = useState<{ content: string; status: string }[]>([]);
  const [busySubmit, setBusySubmit] = useState(false);
  const [rollback, setRollback] = useState<AgentRollbackRecord | null>(null);
  const [rollbackOpen, setRollbackOpen] = useState(false);
  const [rollbackBusy, setRollbackBusy] = useState(false);
  const [rollbackError, setRollbackError] = useState('');
  const logSeqRef = useRef(0);
  const logBoxRef = useRef<HTMLDivElement | null>(null);
  const transcriptRef = useRef<HTMLDivElement | null>(null);
  const sessionId = session.id;
  const connected = session.status === 'connected';
  const liveRef = useRef({
    task: '',
    lastTask: '',
    taskId: '',
    status: 'idle' as AgentTurnSnapshot['status'],
    steps: [] as AgentStepView[],
    logs: [] as AgentLogView[],
    thinking: '',
    result: '',
    error: '',
    durationMs: null as number | null,
    tokens: null as number | null,
    startedAt: null as number | null,
    planName: '',
    assistMode: false,
    assists: [] as AgentAssistItem[],
    rollback: null as AgentRollbackRecord | null,
  });
  liveRef.current = {
    task,
    lastTask,
    taskId,
    status,
    steps,
    logs,
    thinking,
    result,
    error,
    durationMs,
    tokens,
    startedAt,
    planName: turnPlanName,
    assistMode: turnAssistMode,
    assists,
    rollback,
  };

  const effectiveMode: AgentSafetyMode =
    session.agentSafetyMode && session.agentSafetyMode !== 'inherit'
      ? session.agentSafetyMode
      : settings.agentSafetyMode;

  useEffect(() => {
    if (status !== 'running' && status !== 'starting') {
      setPlanMode(Boolean(settings.agentPlanMode));
    }
  }, [settings.agentPlanMode, status]);

  const running = status === 'running' || status === 'starting';

  const pushLog = useCallback((level: string, message: string) => {
    logSeqRef.current += 1;
    setLogs((prev) => [...prev.slice(-499), { id: logSeqRef.current, level, message, at: Date.now() }]);
  }, []);

  useEffect(() => {
    if (status !== 'running' && status !== 'starting') return;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [status]);

  useEffect(() => {
    if (transcriptRef.current) {
      transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
    }
  }, [logs, steps, result, error, confirmReq]);

  useEffect(() => {
    const off = window.lumina.agent.onEvent((event) => {
      if (!event || event.sessionId !== sessionId) return;
      switch (event.type) {
        case 'state': {
          if (event.taskId) setTaskId(event.taskId);
          if (event.status === 'starting' || event.status === 'running') {
            if (event.status === 'running') {
              setStatus('running');
              setStartedAt((prev) => prev || event.startedAt || Date.now());
            } else {
              setStatus('starting');
            }
            setResult('');
            setError('');
            setDurationMs(null);
            setTokens(null);
            setSteps([]);
            setLogs([]);
            setConfirmReq(null);
            setConfirmFeedback('');
            setTodos([]);
            setThinking('');
            setAssists([]);
            setLockedAssistId(null);
            lockedAssistRef.current = null;
            lastAssistSigRef.current = '';
            thinkingStepRef.current = -1;
            setRollback(null);
            setRollbackOpen(false);
            setRollbackError('');
            if (typeof event.planMode === 'boolean') setPlanActive(event.planMode);
            logSeqRef.current = 0;
          } else if (event.status === 'done' || event.status === 'error' || event.status === 'cancelled') {
            setStatus(event.status);
            setResult(event.result || '');
            setError(event.error || '');
            if (typeof event.durationMs === 'number') setDurationMs(event.durationMs);
            if (typeof event.tokens === 'number') setTokens(event.tokens);
            setConfirmReq(null);
            setConfirmFeedback('');
            setPlanActive(false);
          }
          break;
        }
        case 'plan_mode': {
          setPlanActive(Boolean(event.active));
          break;
        }
        case 'todo': {
          setTodos(
            Array.isArray(event.items)
              ? event.items.map((item: any) => ({
                  content: String(item && item.content != null ? item.content : ''),
                  status: String(item && item.status ? item.status : 'pending'),
                }))
              : []
          );
          break;
        }
        case 'plan': {
          const items: AgentStepView[] = Array.isArray(event.steps)
            ? event.steps.map((item: any, idx: number) => ({
                key: `plan-${event.step}-${idx}`,
                step: Number(event.step) || 1,
                index: idx + 1,
                tool: String(item.tool || ''),
                title: String(item.title || item.tool || ''),
                status: 'running',
              }))
            : [];
          if (items.length) pushLog('plan', `第 ${event.step} 步计划：${items.map((i) => i.title).join('；')}`);
          break;
        }
        case 'step': {
          const stepNum = Number(event.step) || 1;
          const idx = Number(event.index) || 1;
          const key = `${stepNum}:${idx}:${event.tool}`;
          setSteps((prev) => {
            const next = prev.slice();
            const found = next.findIndex((s) => s.key === key);
            const entry: AgentStepView = {
              key,
              step: stepNum,
              index: idx,
              tool: String(event.tool || ''),
              title: String(event.title || event.tool || ''),
              status: event.status,
              risk: event.risk,
              error: event.error || '',
              durationMs: event.durationMs,
              executedIn: event.executedIn || '',
              changed: typeof event.changed === 'boolean' ? event.changed : undefined,
            };
            if (found >= 0) next[found] = { ...next[found], ...entry };
            else next.push(entry);
            return next.slice(-300);
          });
          break;
        }
        case 'log': {
          pushLog(String(event.level || 'info'), String(event.message || ''));
          break;
        }
        case 'confirm_request': {
          setConfirmReq({
            confirmId: event.confirmId,
            step: event.step,
            tool: event.tool,
            title: event.title || event.summary || event.tool,
            summary: event.summary || event.title || event.tool,
            args: event.args || {},
            risk: event.risk || 'medium',
            reason: event.reason || '',
            actionHash: event.actionHash || '',
            planReview: Boolean(event.planReview || event.tool === 'exit_plan_mode'),
          });
          setConfirmFeedback('');
          pushLog('warn', event.tool === 'exit_plan_mode' ? '等待确认：批准执行计划' : `等待确认：${event.summary || event.tool}`);
          break;
        }
        case 'confirm_cancelled': {
          setConfirmReq((cur) => (cur && cur.confirmId === event.confirmId ? null : cur));
          break;
        }
        case 'assist': {
          const level = String(event.level || 'info');
          const text = String(event.text || '').trim();
          if (text) {
            const stepNo = Number(event.step) || 0;
            const advice =
              event.advice && typeof event.advice === 'object'
                ? (event.advice as AgentAssistAdvice)
                : undefined;
            assistSeqRef.current += 1;
            const item: AgentAssistItem = {
              id: `assist-${Date.now()}-${assistSeqRef.current}`,
              step: stepNo,
              level,
              text,
              at: Date.now(),
              ...(advice ? { advice } : {}),
            };
            const signature = assistSignature(item);
            if (signature === lastAssistSigRef.current) break;
            const locked = lockedAssistRef.current;
            if (locked && shouldAdvanceLockedAssist(locked, item)) {
              lastAssistSigRef.current = signature;
              setAssists((prev) => [...prev.slice(-199), item]);
              if (level === 'warn' || level === 'error') {
                lockedAssistRef.current = item;
                setLockedAssistId(item.id);
              } else {
                lockedAssistRef.current = null;
                setLockedAssistId(null);
              }
              break;
            }
            if (locked && isAssistNoiseWhileLocked(item)) break;
            lastAssistSigRef.current = signature;
            setAssists((prev) => [...prev.slice(-199), item]);
            if (!locked && (level === 'warn' || level === 'error')) {
              lockedAssistRef.current = item;
              setLockedAssistId(item.id);
            }
          }
          break;
        }
        case 'thinking': {
          const stepNo = Number(event.step) || 0;
          const chunk = String(event.text || '');
          if (chunk) {
            const needsHeader = thinkingStepRef.current !== stepNo;
            thinkingStepRef.current = stepNo;
            setThinking((prev) => `${prev}${needsHeader ? `${prev ? '\n\n' : ''}【第 ${stepNo} 步】\n` : ''}${chunk}`);
          }
          break;
        }
        case 'rollback': {
          if (event.record) setRollback(event.record as AgentRollbackRecord);
          break;
        }
        default:
          break;
      }
    });
    return off;
  }, [sessionId, pushLog]);

  useEffect(() => {
    setConfirmReq(null);
  }, [sessionId]);

  useEffect(() => {
    if (!taskId || running) return;
    let cancelled = false;
    window.lumina.agent
      .rollbackInfo(taskId)
      .then((rec) => {
        if (!cancelled && rec && rec.taskId === taskId) setRollback(rec);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [taskId, running]);

  const startTask = useCallback(
    async (targetTask: string) => {
      const trimmed = String(targetTask || '').trim();
      const finalTask = trimmed || (planDoc ? '请分析我上传的变更方案，给出实施命令计划' : '');
      if (!finalTask) {
        onNotify('请先描述希望 Agent 完成的任务，或上传变更方案文档', 'info', 2400);
        return;
      }
      if (!connected) {
        onNotify('请等待会话连接后再启动 Agent', 'info', 2400);
        return;
      }
      setBusySubmit(true);
      try {
        const live = liveRef.current;
        const hasLiveTurn = Boolean(live.lastTask || live.steps.length || live.logs.length || live.thinking || live.assists.length || live.result || live.error);
        if (hasLiveTurn) {
          setTurns((prev) => [
            ...prev,
            {
              id: live.taskId || `turn-${Date.now()}`,
              task: live.lastTask || live.task || '任务',
              taskId: live.taskId,
              status: live.status,
              steps: live.steps,
              logs: live.logs,
              thinking: live.thinking,
              result: live.result,
              error: live.error,
              durationMs: live.durationMs,
              tokens: live.tokens,
              startedAt: live.startedAt,
              planName: live.planName || undefined,
              assistMode: live.assistMode,
              assists: live.assists,
              rollback: live.rollback,
            },
          ]);
        }
        setLastTask(finalTask);
        setTask(finalTask);
        setStatus('starting');
        setSteps([]);
        setLogs([]);
        setThinking('');
        setAssists([]);
        setLockedAssistId(null);
        lockedAssistRef.current = null;
        lastAssistSigRef.current = '';
        setAssistHistoryOpen(false);
        thinkingStepRef.current = -1;
        setTurnPlanName(planDoc ? planDoc.name : '');
        setTurnAssistMode(Boolean(assistMode && planDoc));
        setResult('');
        setError('');
        setConfirmReq(null);
        setConfirmFeedback('');
        setTodos([]);
        setRollback(null);
        setRollbackOpen(false);
        setRollbackError('');
        setPlanActive(assistMode && planDoc ? false : planMode || Boolean(planDoc));
        setPlanUsed(assistMode && planDoc ? false : planMode || Boolean(planDoc));
        setDurationMs(null);
        setTokens(null);
        setStartedAt(Date.now());
        setNow(Date.now());
        logSeqRef.current = 0;
        const res = await window.lumina.agent.start({
          sessionId: session.id,
          connectionId: session.connectionId,
          protocol: session.protocol,
          task: finalTask,
          termId: termId || undefined,
          planMode: assistMode && planDoc ? false : planMode || Boolean(planDoc),
          assistMode: Boolean(assistMode && planDoc),
          changePlan: planDoc ? { name: planDoc.name, content: planDoc.content } : undefined,
          session: {
            name: session.name,
            host: session.isDemo ? 'demo.lumina' : session.host,
            port: session.port,
            width: session.width,
            height: session.height,
          },
        });
        if (res && res.taskId) setTaskId(res.taskId);
      } catch (err) {
        const message = errorMessage(err);
        setStatus('error');
        setError(message);
        onNotify(message, 'error', 4200);
      } finally {
        setBusySubmit(false);
      }
    },
    [assistMode, connected, onNotify, planDoc, planMode, session, termId]
  );

  const handleResizeStart = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startWidth = asideRef.current?.getBoundingClientRect().width || panelWidth || AGENT_PANEL_DEFAULT_WIDTH;
    const parentWidth = asideRef.current?.parentElement?.clientWidth || window.innerWidth;
    const maxWidth = Math.max(AGENT_PANEL_MIN_WIDTH, Math.min(1400, parentWidth - 260));
    document.body.classList.add('agent-resizing');
    const onMove = (ev: PointerEvent) => {
      const next = Math.min(maxWidth, Math.max(AGENT_PANEL_MIN_WIDTH, Math.round(startWidth - (ev.clientX - startX))));
      setPanelWidth(next);
      try {
        window.localStorage.setItem(AGENT_PANEL_WIDTH_KEY, String(next));
      } catch {}
    };
    const onUp = () => {
      document.body.classList.remove('agent-resizing');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }, [panelWidth]);

  const resetPanelWidth = useCallback(() => {
    setPanelWidth(0);
    try {
      window.localStorage.removeItem(AGENT_PANEL_WIDTH_KEY);
    } catch {}
  }, []);

  const handlePlanFileSelect = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    const lower = file.name.toLowerCase();
    const isWord = lower.endsWith('.docx') || lower.endsWith('.doc');
    const maxSize = isWord ? 8 * 1024 * 1024 : 256 * 1024;
    if (file.size > maxSize) {
      onNotify(isWord ? 'Word 变更方案文件不能超过 8 MB' : '变更方案文件不能超过 256 KB，请精简后再上传', 'error', 3600);
      return;
    }
    try {
      let content = '';
      if (isWord) {
        const buffer = await file.arrayBuffer();
        const extracted = await window.lumina.agent.extractPlan(new Uint8Array(buffer), file.name);
        if (!extracted || !extracted.ok || !extracted.text) {
          throw new Error((extracted && extracted.error) || '解析 Word 文档失败');
        }
        content = extracted.text;
      } else {
        content = await file.text();
      }
      if (!content.trim()) {
        onNotify('变更方案文件内容为空', 'error', 3000);
        return;
      }
      setPlanDoc({ name: file.name, content: content.slice(0, 200 * 1024) });
      onNotify(`已加载变更方案：${file.name}`, 'success', 2600);
    } catch (err) {
      onNotify(`读取变更方案失败：${errorMessage(err)}`, 'error', 4200);
    }
  };

  const handleRollbackApply = async () => {
    if (!rollback || rollbackBusy) return;
    setRollbackBusy(true);
    setRollbackError('');
    try {
      const res = await window.lumina.agent.rollbackApply(rollback.taskId);
      if (!res || !res.ok) {
        if (res && res.record) setRollback(res.record);
        throw new Error((res && res.error) || '回退失败');
      }
      if (res.record) setRollback(res.record);
      setRollbackOpen(false);
      onNotify('已完成本任务回退：新增路径已删除，备份文件已恢复', 'success', 3200);
    } catch (err) {
      const message = errorMessage(err);
      setRollbackError(message);
      onNotify(`回退失败：${message}`, 'error', 4200);
    } finally {
      setRollbackBusy(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (status === 'running' || status === 'starting') return;
    startTask(task);
  };

  const handleStop = async () => {
    try {
      await window.lumina.agent.cancel(session.id);
      pushLog('warn', '已请求停止任务');
    } catch (err) {
      onNotify(errorMessage(err), 'error');
    }
  };

  const handleConfirm = async (approved: boolean) => {
    const req = confirmReq;
    if (!req) return;
    const feedback = !approved && req.planReview ? confirmFeedback.trim() : '';
    setConfirmReq(null);
    setConfirmFeedback('');
    try {
      await window.lumina.agent.respondConfirm(req.confirmId, approved, req.actionHash, feedback || undefined);
      if (req.planReview) {
        pushLog(
          approved ? 'info' : 'warn',
          approved ? '已批准执行计划' : feedback ? `已拒绝计划并反馈：${feedback}` : '已拒绝执行计划'
        );
      } else {
        pushLog(approved ? 'info' : 'warn', approved ? `已允许：${req.summary}` : `已拒绝：${req.summary}`);
      }
    } catch (err) {
      onNotify(errorMessage(err), 'error');
    }
  };

  const elapsed = useMemo(() => {
    if (durationMs != null) return formatClock(durationMs);
    if (status === 'running' && startedAt) return formatClock(Math.max(0, now - startedAt));
    return '00:00';
  }, [durationMs, now, startedAt, status]);

  const buildLogText = useCallback(() => {
    const lines: string[] = [];
    const ended = new Date();
    lines.push('Lumina 会话 Agent 执行日志');
    lines.push('===============================');
    lines.push(`生成时间: ${ended.toISOString()}`);
    lines.push(`会话: ${redactLogText(session.name)} (${session.isDemo ? 'demo.lumina' : `${session.host}${session.port ? `:${session.port}` : ''}`})`);
    lines.push(`协议: ${String(session.protocol).toUpperCase()}`);
    lines.push(`任务 ID: ${taskId || '—'}`);
    lines.push(`状态: ${STATUS_LABEL[status] || status}`);
    lines.push(`权限模式: ${MODE_LABEL[effectiveMode]}`);
    lines.push(`计划模式: ${planUsed ? '已启用' : '未启用'}`);
    lines.push(`耗时: ${elapsed}`);
    if (tokens != null) lines.push(`Token: ${tokens}`);
    lines.push('');
    lines.push('## 任务');
    lines.push(redactLogText(lastTask || task || '—'));
    lines.push('');
    if (todos.length > 0) {
      lines.push('## 任务清单');
      for (const item of todos) {
        lines.push(`- [${item.status === 'done' ? 'x' : item.status === 'in_progress' ? '~' : ' '}] ${redactLogText(item.content)}`);
      }
      lines.push('');
    }
    lines.push('## 步骤计划与执行');
    if (steps.length === 0) lines.push('（无步骤记录）');
    for (const item of steps) {
      const meta = [item.tool, item.executedIn === 'terminal' ? '控制台' : '', item.risk ? RISK_LABEL[item.risk] || item.risk : '', item.changed === true ? '画面已变化' : item.changed === false ? '画面未变化' : '', item.durationMs != null ? `${item.durationMs} ms` : '', item.status]
        .filter(Boolean)
        .join(' · ');
      lines.push(`[${item.step}.${item.index}] ${redactLogText(item.title)} (${meta})`);
      if (item.error) lines.push(`    错误: ${redactLogText(item.error)}`);
    }
    lines.push('');
    lines.push('## 执行日志');
    if (logs.length === 0) lines.push('（无日志记录）');
    for (const item of logs) {
      const time = new Date(item.at).toLocaleTimeString('zh-CN', { hour12: false });
      lines.push(`[${time}] [${item.level}] ${redactLogText(item.message)}`);
    }
    lines.push('');
    lines.push('## 最终结果');
    if (error) lines.push(`停止原因: ${redactLogText(error)}`);
    else if (result) lines.push(redactLogText(result));
    else lines.push('（无）');
    lines.push('');
    return lines.join('\n');
  }, [effectiveMode, elapsed, error, lastTask, logs, planUsed, result, session, status, steps, task, taskId, todos, tokens]);

  const exportLogs = useCallback(async () => {
    try {
      const text = buildLogText();
      const safeName = (session.name || 'session').replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^-+|-+$/g, '') || 'session';
      const res = await window.lumina.files.saveText(text, `agent-log-${safeName}-${logTimeStamp()}.log`, 'log');
      if (res.saved) onNotify(`日志已导出：${res.path}`, 'success', 4200);
    } catch (err) {
      onNotify(`导出日志失败：${errorMessage(err)}`, 'error');
    }
  }, [buildLogText, onNotify, session.name]);

  const resetConversation = useCallback(() => {
    if (running) return;
    setStatus('idle');
    setTaskId('');
    setSteps([]);
    setLogs([]);
    setThinking('');
    setTurnPlanName('');
    setTurnAssistMode(false);
    setAssists([]);
    setLockedAssistId(null);
    lockedAssistRef.current = null;
    lastAssistSigRef.current = '';
    setAssistHistoryOpen(false);
    setAssistMode(false);
    thinkingStepRef.current = -1;
    setResult('');
    setError('');
    setDurationMs(null);
    setTokens(null);
    setStartedAt(null);
    setLastTask('');
    setTask('');
    setTurns([]);
    setConfirmReq(null);
    setConfirmFeedback('');
    setTodos([]);
    setPlanActive(false);
    logSeqRef.current = 0;
    window.lumina.agent.clearHistory(session.id).catch(() => {});
  }, [running, session.id]);
  const formattedArgs = useMemo(() => {
    if (!confirmReq) return '';
    try {
      return JSON.stringify(confirmReq.args || {}, null, 2);
    } catch {
      return String(confirmReq.args || '');
    }
  }, [confirmReq]);

  const modeConfigured = Boolean(settings.agentBaseUrl && settings.agentModel);
  const latestAssist = assists.length ? assists[assists.length - 1] : null;
  const lockedIndex = lockedAssistId ? assists.findIndex((item) => item.id === lockedAssistId) : -1;
  const lockedAssist = lockedIndex >= 0 ? assists[lockedIndex] : null;
  const displayedAssist = lockedAssist || latestAssist;
  const pendingAssistCount = lockedAssist ? Math.max(0, assists.length - 1 - lockedIndex) : 0;

  const suggestions = session.protocol === 'ssh'
    ? ['查看当前资源占用并说明原因', '列出当前目录结构与最近修改的文件', '检查关键服务运行状态']
    : ['截取当前画面并说明正在运行的程序', '查看当前窗口内容并总结', '检查画面是否有异常提示'];

  return (
    <aside
      ref={asideRef}
      className={`agent-panel ${active ? 'active' : ''}`}
      aria-label="远程会话 Agent"
      style={panelWidth ? { width: `${panelWidth}px` } : undefined}
    >
      <div
        className="agent-resize-handle"
        onPointerDown={handleResizeStart}
        onDoubleClick={resetPanelWidth}
        role="separator"
        aria-orientation="vertical"
        aria-label="拖动调整 Agent 面板宽度，双击恢复默认"
        title="拖动调整宽度，双击恢复默认"
      />
      <div className="agent-head">
        <div className="agent-head-title">
          <span className="agent-head-icon">
            <Bot size={16} />
          </span>
          <div>
            <strong>会话 Agent</strong>
            <em>{session.isDemo ? '演示桌面' : session.name}</em>
          </div>
        </div>
        <div className="agent-head-actions">
          <span className={`agent-mode-chip mode-${effectiveMode}`} title="当前权限模式">
            <ShieldCheck size={12} /> {MODE_LABEL[effectiveMode]}
          </span>
          {planActive && (
            <span className="agent-mode-chip mode-plan" title="计划模式：仅允许只读观察，提交计划并经你批准后才能修改">
              <ListChecks size={12} /> 计划模式
            </span>
          )}
          <button
            type="button"
            className="icon-btn"
            onClick={resetConversation}
            disabled={running || (!taskId && !logs.length && !steps.length && !thinking && !result && !error && turns.length === 0)}
            data-tooltip="清空对话"
            aria-label="清空对话"
          >
            <Plus size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={exportLogs}
            disabled={!taskId && logs.length === 0 && steps.length === 0 && !result && !error}
            data-tooltip="导出日志"
            aria-label="导出日志"
          >
            <Download size={15} />
          </button>
          {onOpenSettings && (
            <button type="button" className="icon-btn" onClick={onOpenSettings} data-tooltip="Agent 设置" aria-label="Agent 设置">
              <Settings2 size={15} />
            </button>
          )}
          {onClose && (
            <button type="button" className="icon-btn" onClick={onClose} data-tooltip="收起 Agent" aria-label="收起 Agent">
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      <div className="agent-transcript" ref={transcriptRef}>
        {!modeConfigured && (
          <div className="agent-setup-hint">
            <AlertTriangle size={14} />
            <span>
              尚未配置模型服务。
              {onOpenSettings && (
                <button type="button" className="sp-link" onClick={onOpenSettings}>
                  前往设置
                </button>
              )}
            </span>
          </div>
        )}

        {turns.length === 0 && !lastTask && !running && logs.length === 0 && steps.length === 0 && !result && !error && (
          <div className="agent-welcome">
            <span className="agent-welcome-icon">
              <Sparkles size={20} />
            </span>
            <strong>从一个清晰的任务开始</strong>
            <p>
              {session.protocol === 'ssh'
                ? 'Agent 会直接在左侧控制台中观察、执行并验证命令，所有操作都经过权限模式与风险策略。'
                : 'Agent 会观察远程画面、执行操作并自动截图验证，你也可以随时确认每一步动作。'}
            </p>
            <div className="agent-suggestions">
              {suggestions.map((item) => (
                <button key={item} type="button" onClick={() => setTask(item)}>
                  {item}
                </button>
              ))}
            </div>
          </div>
        )}

        {turns.map((turn) => (
          <AgentTurnHistoryView key={turn.id} turn={turn} onNotify={onNotify} />
        ))}

        {(task || lastTask) && (
          <div className="agent-message agent-message-user">
            <span className="agent-message-avatar">
              <MessageSquare size={13} />
            </span>
            <div className="agent-message-card">
              <div className="agent-message-meta">
                你 · 任务
                {turnPlanName && <span className="agent-turn-plan-tag">变更方案：{turnPlanName}</span>}
                {turnAssistMode && <span className="agent-turn-assist-tag">辅助变更</span>}
              </div>
              <p>{task || lastTask}</p>
            </div>
          </div>
        )}

        {(lastTask || running || logs.length > 0 || steps.length > 0 || result || error) && (
          <div className="agent-status-row">
            <span className={`agent-status-pill status-${status}`}>
              {running ? <Loader2 size={12} className="spin" /> : status === 'done' ? <Check size={12} /> : <CircleDot size={12} />}
              {STATUS_LABEL[status] || status}
            </span>
            <span className="agent-meta">
              <Clock size={12} /> {elapsed}
            </span>
            {tokens != null && <span className="agent-meta mono">{tokens} tokens</span>}
            {taskId && <span className="agent-meta mono agent-task-id">{taskId.slice(0, 8)}</span>}
          </div>
        )}

        {thinking && (
          <details className="agent-thinking" open={running || status === 'error'}>
            <summary>思考过程</summary>
            <pre>{thinking}</pre>
          </details>
        )}

        {todos.length > 0 && (
          <section className="agent-section agent-timeline-card">
            <div className="agent-section-title">任务清单</div>
            <ul className="agent-todos">
              {todos.map((item, idx) => (
                <li key={`${idx}-${item.content}`} className={`agent-todo todo-${item.status}`}>
                  {item.status === 'done' ? (
                    <Check size={12} />
                  ) : item.status === 'in_progress' ? (
                    <Loader2 size={12} className="spin" />
                  ) : (
                    <CircleDot size={12} />
                  )}
                  <span>{item.content}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {steps.length > 0 && (
          <section className="agent-section agent-timeline-card">
            <div className="agent-section-title">工具调用与执行（{steps.length}）</div>
            <ol className="agent-steps">
              {steps.map((item) => (
                <li key={item.key} className={`agent-step step-${item.status}`}>
                  <span className="agent-step-dot" />
                  <div className="agent-step-copy">
                    <strong>{item.title}</strong>
                    <span>
                      <code>{item.tool}</code>
                      {item.executedIn === 'terminal' ? ' · 控制台' : ''}
                      {item.risk ? ` · ${RISK_LABEL[item.risk] || item.risk}` : ''}
                      {item.changed === true ? ' · 画面已变化' : item.changed === false ? ' · 画面未变化' : ''}
                      {item.durationMs != null ? ` · ${item.durationMs} ms` : ''}
                    </span>
                    {item.error && <em>{item.error}</em>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        <section className="agent-section agent-log-section agent-timeline-card">
          <div className="agent-section-title">执行日志{logs.length > 0 ? `（${logs.length}）` : ''}</div>
          {logs.length === 0 ? (
            <div className="agent-empty">
              {connected ? '任务开始后，观察、动作、确认与验证记录会在这里逐条呈现。' : '等待会话连接后即可启动 Agent。'}
            </div>
          ) : (
            <AgentLogList logs={logs} boxRef={logBoxRef} onNotify={onNotify} />
          )}
        </section>

        {(result || error) && (
          <div className={`agent-message agent-message-assistant ${error ? 'agent-message-error' : ''}`}>
            <span className="agent-message-avatar">
              <Bot size={13} />
            </span>
            <section className={`agent-result ${error ? 'agent-result-error' : ''}`}>
              <div className="agent-result-title">
                {error ? <ShieldAlert size={14} /> : <Check size={15} />}
                {error ? '停止原因' : '任务结果'}
              </div>
              {error ? <p>{error}</p> : <MarkdownView content={result} />}
            </section>
          </div>
        )}

        {rollback && rollback.status !== 'empty' && (
          <section className="agent-section agent-timeline-card agent-rollback-card">
            <div className="agent-section-title">任务回退</div>
            {rollback.status === 'rolled_back' ? (
              <div className="agent-rollback-done">
                <Check size={13} /> 已回退本任务在远端 {rollback.hostname || '主机'} 上的改动
              </div>
            ) : (
              <>
                <div className="agent-rollback-summary">
                  远端 <strong>{rollback.hostname || '主机'}</strong>：将删除 {rollback.deletions.length} 个新增路径
                  {rollback.restores.length > 0 ? `，恢复 ${rollback.restores.length} 个备份文件` : ''}
                  {rollback.processes.length > 0 ? `，停止 ${rollback.processes.length} 个后台进程` : ''}
                  {rollback.modified.length + rollback.deleted.length > 0
                    ? `，另有 ${rollback.modified.length + rollback.deleted.length} 个无备份改动需人工确认`
                    : ''}
                  。
                </div>
                <div className="agent-rollback-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setRollbackError('');
                      setRollbackOpen(true);
                    }}
                  >
                    <RotateCcw size={13} /> 查看并回退…
                  </button>
                </div>
              </>
            )}
          </section>
        )}
      </div>

      {turnAssistMode && (assists.length > 0 || running) && (
        <section className={`agent-assist-dock level-${displayedAssist ? displayedAssist.level : 'info'}`}>
          <div className="agent-assist-dock-head">
            <div className="agent-assist-dock-title">
              <ShieldCheck size={13} />
              <span>变更辅助建议</span>
              <em>{assists.length}</em>
              {lockedAssist && (
                <span className="agent-assist-lock-pill" title="异常/警告建议已锁定显示，新的轮询结果不会覆盖当前内容">
                  已暂停刷新
                </span>
              )}
            </div>
            <div className="agent-assist-dock-actions">
              {lockedAssist && pendingAssistCount > 0 && (
                <button
                  type="button"
                  className="agent-assist-link agent-assist-new-btn"
                  onClick={() => {
                    lockedAssistRef.current = null;
                    setLockedAssistId(null);
                  }}
                >
                  查看新建议（{pendingAssistCount}）
                </button>
              )}
              {displayedAssist && (
                <button
                  type="button"
                  className="agent-assist-link"
                  onClick={() => {
                    window.lumina.clipboard
                      .writeText(displayedAssist.text)
                      .then(() => onNotify('已复制辅助建议', 'success', 1600))
                      .catch(() => onNotify('复制辅助建议失败', 'error'));
                  }}
                >
                  复制
                </button>
              )}
              <button
                type="button"
                className="agent-assist-link"
                onClick={() => setAssistHistoryOpen(true)}
                disabled={!assists.length}
              >
                全部记录（{assists.length}）
              </button>
            </div>
          </div>
          {displayedAssist ? (
            <div className={`agent-assist-latest level-${displayedAssist.level}`}>
              <div className="agent-assist-head">
                <span className="agent-assist-badge">{ASSIST_LEVEL_LABEL[displayedAssist.level] || displayedAssist.level}</span>
                {assistStepText(displayedAssist) ? <span className="agent-assist-step">{assistStepText(displayedAssist)}</span> : null}
                <span className="agent-assist-time">
                  {new Date(displayedAssist.at).toLocaleTimeString('zh-CN', { hour12: false })}
                </span>
              </div>
              <AssistAdviceBody item={displayedAssist} />
            </div>
          ) : (
            <div className="agent-assist-waiting">Agent 正在观察终端输出/桌面画面，等待给出第一步校验建议…</div>
          )}
        </section>
      )}

      <form className="agent-task-form" onSubmit={handleSubmit}>
        <div className="agent-composer-box">
          {planDoc && (
            <div className="agent-plan-doc">
              <FileUp size={12} />
              <span className="agent-plan-doc-name" title={planDoc.name}>{planDoc.name}</span>
              <span className="agent-plan-doc-meta">变更方案 · {planDoc.content.length} 字</span>
              <button
                type="button"
                className="agent-plan-doc-remove"
                onClick={() => {
                  setPlanDoc(null);
                  setAssistMode(false);
                }}
                disabled={running}
                aria-label="移除变更方案"
              >
                <X size={12} />
              </button>
            </div>
          )}
          <textarea
            className="agent-task-input"
            value={task}
            onChange={(e) => setTask(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (!running && connected && (task.trim() || planDoc)) startTask(task);
              }
            }}
            placeholder={
              planDoc
                ? assistMode
                  ? '辅助变更模式：按方案手动操作，Agent 将持续观察并逐步校验…'
                  : '已上传变更方案，可补充执行说明；Enter 发送并生成实施命令计划…'
                : session.protocol === 'ssh'
                  ? '描述希望 Agent 在控制台完成的任务，Enter 发送，Shift+Enter 换行…'
                  : '描述希望 Agent 在远程桌面完成的任务，Enter 发送，Shift+Enter 换行…'
            }
            rows={2}
            disabled={running}
            spellCheck={false}
          />
          <div className="agent-composer-bar">
            <input
              ref={planFileRef}
              type="file"
              className="agent-plan-file-input"
              accept=".md,.markdown,.txt,.json,.yaml,.yml,.log,.plan,.docx,.doc"
              onChange={handlePlanFileSelect}
            />
            <button
              type="button"
              className={`agent-plan-toggle agent-plan-upload ${planDoc ? 'on' : ''}`}
              onClick={() => planFileRef.current?.click()}
              disabled={running}
              data-tooltip="上传变更方案文档（Markdown/TXT/Word .docx）：Agent 先理解方案并给出实施命令，经你人工确认后执行；高风险命令需再次确认"
            >
              <FileUp size={12} /> {planDoc ? '更换方案' : '上传变更方案'}
            </button>
            <button
              type="button"
              className={`agent-plan-toggle ${planMode || (planDoc && !assistMode) ? 'on' : ''}`}
              onClick={() => setPlanMode((v) => !v)}
              disabled={running || Boolean(planDoc)}
              aria-pressed={planMode || (Boolean(planDoc) && !assistMode)}
              data-tooltip={planDoc ? '已上传变更方案，自动启用计划确认：先给出实施命令，批准后执行' : '计划模式：先只读观察并提交执行计划，经你批准后才允许执行修改'}
            >
              <ListChecks size={12} /> 计划模式
            </button>
            <button
              type="button"
              className={`agent-plan-toggle agent-assist-toggle ${assistMode && planDoc ? 'on' : ''}`}
              onClick={() => setAssistMode((v) => !v)}
              disabled={running || !planDoc}
              aria-pressed={Boolean(assistMode && planDoc)}
              data-tooltip={planDoc ? '辅助变更模式：你手动按方案操作，Agent 只读观察并逐步校验提示，发现错误给出修复建议（不代替执行）' : '请先上传变更方案，再开启辅助变更模式'}
            >
              <Eye size={12} /> 辅助变更
            </button>
            <div className="agent-composer-actions">
              {!running && lastTask && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => startTask(lastTask)}
                  disabled={!connected}
                  data-tooltip="使用上一次任务重试"
                >
                  <RotateCcw size={13} /> 重试
                </button>
              )}
              {running ? (
                <button type="button" className="btn btn-danger btn-sm agent-stop-btn" onClick={handleStop}>
                  <Square size={13} fill="currentColor" /> 停止任务
                </button>
              ) : (
                <button type="submit" className="btn btn-primary btn-sm agent-run-btn" disabled={busySubmit || !connected || (!task.trim() && !planDoc)}>
                  {busySubmit ? <Loader2 size={14} className="spin" /> : <Play size={14} />}
                  {assistMode && planDoc ? '开始辅助变更' : planDoc ? '生成实施计划' : '开始任务'}
                </button>
              )}
            </div>
          </div>
        </div>
      </form>

      {rollbackOpen && rollback && (
        <Modal onClose={() => !rollbackBusy && setRollbackOpen(false)} width={560} className="agent-rollback-modal" dismissable={!rollbackBusy}>
          <div className="modal-head">
            <div className="modal-head-icon grad-aurora">
              <RotateCcw size={20} />
            </div>
            <div className="modal-head-copy">
              <h2>回退本次任务</h2>
              <p>
                目标主机 {rollback.hostname || '未知主机'}（{rollback.user || '未知用户'}）。将先停止记录到的后台进程，再恢复备份文件并删除本任务新增的路径。
              </p>
            </div>
          </div>
          <div className="modal-body agent-rollback-body">
            {rollback.processes.length > 0 && (
              <div className="agent-rollback-group">
                <strong>将停止的后台进程（{rollback.processes.length}）</strong>
                <ul>
                  {rollback.processes.map((p) => (
                    <li key={p.pid}>
                      <code>PID {p.pid}</code> {p.command || ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {rollback.restores.length > 0 && (
              <div className="agent-rollback-group">
                <strong>将恢复的文件（{rollback.restores.length}）</strong>
                <ul>
                  {rollback.restores.slice(0, 60).map((r) => (
                    <li key={`${r.path}-${r.backup}`}>
                      <code>{r.path}</code>
                    </li>
                  ))}
                </ul>
                {rollback.restores.length > 60 && <span className="field-hint">其余 {rollback.restores.length - 60} 项已省略</span>}
              </div>
            )}
            {rollback.deletions.length > 0 && (
              <div className="agent-rollback-group">
                <strong>将删除的新增路径（{rollback.deletions.length}）</strong>
                <ul>
                  {rollback.deletions.slice(0, 80).map((p) => (
                    <li key={p}>
                      <code>{p}</code>
                    </li>
                  ))}
                </ul>
                {rollback.deletions.length > 80 && <span className="field-hint">其余 {rollback.deletions.length - 80} 项已省略</span>}
              </div>
            )}
            {(rollback.modified.length > 0 || rollback.deleted.length > 0) && (
              <div className="agent-rollback-group agent-rollback-warn">
                <strong>无法自动恢复的改动（需人工处理）</strong>
                <ul>
                  {rollback.modified.slice(0, 40).map((p) => (
                    <li key={`m-${p}`}>已修改，无备份：<code>{p}</code></li>
                  ))}
                  {rollback.deleted.slice(0, 40).map((p) => (
                    <li key={`d-${p}`}>已删除，无备份：<code>{p}</code></li>
                  ))}
                </ul>
              </div>
            )}
            {(rollback.warnings || []).length > 0 && (
              <div className="agent-rollback-group">
                <strong>说明</strong>
                <ul>
                  {(rollback.warnings || []).map((w, idx) => (
                    <li key={`w-${idx}`}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
            {rollbackError && <p className="agent-rollback-error">{rollbackError}</p>}
            <p className="field-hint">
              回退只覆盖本任务追踪到的文件与后台进程；通过任意 shell 命令产生的不可逆副作用（外部服务、数据库等）不会自动回退。
            </p>
          </div>
          <div className="modal-foot">
            <div className="modal-foot-spacer" />
            <button type="button" className="btn btn-ghost" onClick={() => setRollbackOpen(false)} disabled={rollbackBusy}>
              取消
            </button>
            <button type="button" className="btn btn-danger" onClick={handleRollbackApply} disabled={rollbackBusy}>
              {rollbackBusy ? <Loader2 size={14} className="spin" /> : <RotateCcw size={14} />}
              确认回退
            </button>
          </div>
        </Modal>
      )}

      {assistHistoryOpen && (
        <Modal onClose={() => setAssistHistoryOpen(false)} width={640} className="agent-assist-history-modal">
          <div className="modal-head">
            <div className="modal-head-icon">
              <ShieldCheck size={20} />
            </div>
            <div className="modal-head-copy">
              <h2>变更辅助建议记录</h2>
              <p>共 {assists.length} 条校验与提示记录，按时间顺序排列；日志继续保留完整执行过程。</p>
            </div>
          </div>
          <div className="modal-body">
            <AssistFeed items={assists} />
          </div>
          <div className="modal-foot">
            <div className="modal-foot-spacer" />
            <button type="button" className="btn btn-primary" onClick={() => setAssistHistoryOpen(false)}>
              关闭
            </button>
          </div>
        </Modal>
      )}

      {confirmReq && (
        <Modal onClose={() => handleConfirm(false)} width={540} className="agent-confirm-modal" dismissable={false}>
          <div className="modal-head agent-confirm-head">
            <div className="modal-head-icon grad-sunset">
              {confirmReq.planReview ? <ListChecks size={20} /> : <ShieldAlert size={20} />}
            </div>
            <div className="modal-head-copy">
              <h2>
                {confirmReq.planReview
                  ? 'Agent 请求批准执行计划'
                  : confirmReq.risk === 'high'
                    ? 'Agent 请求确认高风险命令'
                    : 'Agent 请求执行操作'}
              </h2>
              <p>
                {confirmReq.planReview
                  ? '请核对计划中的实施命令；批准后才会退出计划模式并开始执行，之后的动作仍遵循当前权限模式与权限规则。'
                  : confirmReq.risk === 'high'
                    ? '该命令被判定为高风险操作（例如提权、递归删除、系统配置修改等）。必须由你人工确认后才会执行；拒绝将立即中断当前任务。'
                    : `当前权限模式「${MODE_LABEL[effectiveMode]}」要求确认：请核对将要执行的精确动作内容，确认后才会发送到远程。`}
              </p>
            </div>
          </div>
          <div className="modal-body">
            {confirmReq.planReview ? (
              <>
                <div className="agent-confirm-meta">
                  <span>计划模式 · 第 {confirmReq.step ?? '?'} 步</span>
                  {confirmReq.summary && <span>{confirmReq.summary}</span>}
                </div>
                <pre className="agent-confirm-args agent-plan-review">{String(confirmReq.args?.plan || '')}</pre>
                <label className="field">
                  <span className="field-label">修改意见（拒绝时可选，会反馈给 Agent 用于调整计划）</span>
                  <textarea
                    className="input agent-confirm-feedback"
                    rows={2}
                    value={confirmFeedback}
                    onChange={(e) => setConfirmFeedback(e.target.value)}
                    placeholder="例如：不要移动文件，先备份到 /tmp 再修改…"
                    spellCheck={false}
                  />
                </label>
                <p className="field-hint">批准将退出计划模式；拒绝后 Agent 保持计划模式，可根据反馈修改计划后重新提交。</p>
              </>
            ) : (
              <>
                <div className="agent-confirm-summary">
                  <span className={`agent-risk-badge risk-${confirmReq.risk}`}>{RISK_LABEL[confirmReq.risk] || confirmReq.risk}</span>
                  <strong>{confirmReq.summary}</strong>
                </div>
                <div className="agent-confirm-meta">
                  <span>
                    工具 <code>{confirmReq.tool}</code>
                  </span>
                  {confirmReq.step != null && <span>第 {confirmReq.step} 步</span>}
                  {confirmReq.reason && <span>{confirmReq.reason}</span>}
                </div>
                <pre className="agent-confirm-args">{formattedArgs}</pre>
                <p className="field-hint">
                  确认仅对当前动作生效；动作内容在确认后若发生变化将被系统拒绝执行。
                  {confirmReq.risk === 'high' ? ' 高风险命令拒绝或未确认将中断整个任务。' : ''}
                </p>
              </>
            )}
          </div>
          <div className="modal-foot">
            <div className="modal-foot-spacer" />
            <button type="button" className="btn btn-ghost" onClick={() => handleConfirm(false)}>
              {confirmReq.planReview ? '拒绝并继续规划' : '拒绝'}
            </button>
            <button type="button" className="btn btn-primary" onClick={() => handleConfirm(true)}>
              {confirmReq.planReview ? <ListChecks size={15} /> : <ShieldCheck size={15} />}
              {confirmReq.planReview ? '批准并执行' : '允许执行'}
            </button>
          </div>
        </Modal>
      )}
    </aside>
  );
}
