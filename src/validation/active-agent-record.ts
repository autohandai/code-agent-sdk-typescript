import type {
  ActiveAgentActivity,
  ActiveAgentMode,
  ActiveAgentPhase,
  ActiveAgentRecord,
  ActiveAgentStatus,
  PeerAdvertisement,
} from '../types/index.js';

const MAX_ACTIVITY_TEXT_LENGTH = 200;
const MAX_ACTIVITY_PATHS = 20;
const ESCAPE_CHARACTER = String.fromCodePoint(0x1b);
const BELL_CHARACTER = String.fromCodePoint(0x07);
const ANSI_ESCAPE_PATTERN = new RegExp(
  `${ESCAPE_CHARACTER}(?:\\[[0-?]*[ -/]*[@-~]|\\][^${BELL_CHARACTER}]*(?:${BELL_CHARACTER}|${ESCAPE_CHARACTER}\\\\))`,
  'gu',
);

const ACTIVE_AGENT_MODES = new Set<string>([
  'interactive',
  'command',
  'rpc',
  'acp',
  'teammate',
]);
const ACTIVE_AGENT_STATUSES = new Set<string>(['idle', 'working']);
const ACTIVE_AGENT_PHASES = new Set<string>([
  'idle',
  'thinking',
  'editing',
  'running_command',
  'waiting_input',
]);

/** Validate and normalize a CLI-3 active-agent record at the filesystem boundary. */
export function parseActiveAgentRecord(value: unknown): ActiveAgentRecord | undefined {
  if (
    !isRecord(value)
    || value.version !== 1
    || !isPositiveInteger(value.pid)
    || !isString(value.sessionId)
    || !isString(value.workspaceRoot)
    || !isString(value.projectName)
    || !isString(value.provider)
    || !isString(value.model)
    || !isMember(value.mode, ACTIVE_AGENT_MODES)
    || !isMember(value.status, ACTIVE_AGENT_STATUSES)
    || !isIsoTimestamp(value.startedAt)
    || !isIsoTimestamp(value.updatedAt)
    || !isNonNegativeInteger(value.messageCount)
    || !isPercentage(value.contextPercent)
    || !isNonNegativeFiniteNumber(value.tokensUsed)
  ) {
    return undefined;
  }

  const activity = value.activity === undefined
    ? undefined
    : parseActivity(value.activity);
  if (value.activity !== undefined && activity === undefined) return undefined;

  if (
    value.tokensUsageStatus !== undefined
    && value.tokensUsageStatus !== 'actual'
    && value.tokensUsageStatus !== 'unavailable'
  ) {
    return undefined;
  }
  if (
    value.sessionTokensUsed !== undefined
    && !isNonNegativeFiniteNumber(value.sessionTokensUsed)
  ) {
    return undefined;
  }

  let communication: PeerAdvertisement | undefined;
  if (value.communication !== undefined) {
    if (!isRecord(value.communication)) return undefined;
    communication = value.communication;
  }

  const record: ActiveAgentRecord = {
    version: 1,
    pid: value.pid,
    sessionId: value.sessionId,
    workspaceRoot: value.workspaceRoot,
    projectName: value.projectName,
    provider: value.provider,
    model: value.model,
    mode: value.mode as ActiveAgentMode,
    status: value.status as ActiveAgentStatus,
    startedAt: value.startedAt,
    updatedAt: value.updatedAt,
    messageCount: value.messageCount,
    contextPercent: value.contextPercent,
    tokensUsed: value.tokensUsed,
  };
  if (value.tokensUsageStatus !== undefined) {
    record.tokensUsageStatus = value.tokensUsageStatus;
  }
  if (value.sessionTokensUsed !== undefined) {
    record.sessionTokensUsed = value.sessionTokensUsed;
  }
  if (activity !== undefined) {
    record.activity = activity;
  }
  if (communication !== undefined) {
    record.communication = communication;
  }
  return record;
}

function parseActivity(value: unknown): ActiveAgentActivity | undefined {
  if (
    !isRecord(value)
    || !isMember(value.phase, ACTIVE_AGENT_PHASES)
    || !isStringArray(value.pathsWritten)
    || (value.claims !== undefined && !isStringArray(value.claims))
    || (value.instruction !== undefined && !isString(value.instruction))
    || (value.command !== undefined && !isString(value.command))
  ) {
    return undefined;
  }
  const headRef = value.headRef === undefined ? undefined : parseHeadRef(value.headRef);
  if (value.headRef !== undefined && headRef === undefined) return undefined;

  const activity: ActiveAgentActivity = {
    phase: value.phase as ActiveAgentPhase,
    pathsWritten: value.pathsWritten.length <= MAX_ACTIVITY_PATHS
      ? value.pathsWritten
      : value.pathsWritten.slice(0, MAX_ACTIVITY_PATHS),
  };
  if (value.instruction !== undefined) {
    activity.instruction = sanitizeActivityText(value.instruction);
  }
  if (value.command !== undefined) {
    activity.command = sanitizeActivityText(value.command);
  }
  if (value.claims !== undefined) {
    activity.claims = value.claims.length <= MAX_ACTIVITY_PATHS
      ? value.claims
      : value.claims.slice(0, MAX_ACTIVITY_PATHS);
  }
  if (headRef !== undefined) {
    activity.headRef = headRef;
  }
  return activity;
}

function parseHeadRef(
  value: unknown,
): { branch: string | null; sha: string } | undefined {
  if (
    !isRecord(value)
    || (value.branch !== null && !isString(value.branch))
    || !isString(value.sha)
  ) {
    return undefined;
  }
  return { branch: value.branch, sha: value.sha };
}

function isCleanPrintableAscii(value: string): boolean {
  if (value.length > MAX_ACTIVITY_TEXT_LENGTH) return false;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) {
      return false;
    }
    if (code >= 0x7f) return false;
  }
  return true;
}

/** Harden text originating from another local process before an SDK client renders it. */
export function sanitizeActivityText(value: string): string {
  if (value.length === 0) return '';
  if (isCleanPrintableAscii(value)) return value;

  const stripped = value.indexOf('\x1b') === -1
    ? value
    : value.replace(ANSI_ESCAPE_PATTERN, '');
  if (isCleanPrintableAscii(stripped)) return stripped;

  let output = '';
  let index = 0;
  while (index < stripped.length && output.length < MAX_ACTIVITY_TEXT_LENGTH) {
    const codePoint = stripped.codePointAt(index);
    if (codePoint === undefined) break;
    const step = codePoint > 0xffff ? 2 : 1;
    if (!isUnsafeTerminalCharacter(codePoint)) {
      output += step === 2
        ? stripped.slice(index, index + 2)
        : stripped.charAt(index);
    }
    index += step;
  }

  return output.length > MAX_ACTIVITY_TEXT_LENGTH
    ? output.slice(0, MAX_ACTIVITY_TEXT_LENGTH)
    : output;
}

function isUnsafeTerminalCharacter(codePoint: number): boolean {
  return (codePoint >= 0x00 && codePoint <= 0x08)
    || codePoint === 0x0b
    || codePoint === 0x0c
    || (codePoint >= 0x0e && codePoint <= 0x1f)
    || (codePoint >= 0x7f && codePoint <= 0x9f)
    || (codePoint >= 0x200b && codePoint <= 0x200f)
    || (codePoint >= 0x202a && codePoint <= 0x202e)
    || (codePoint >= 0x2060 && codePoint <= 0x206f)
    || codePoint === 0xfeff;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isString);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNonNegativeFiniteNumber(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0;
}

function isPositiveInteger(value: unknown): value is number {
  return isFiniteNumber(value) && Number.isInteger(value) && value > 0;
}

function isNonNegativeInteger(value: unknown): value is number {
  return isNonNegativeFiniteNumber(value) && Number.isInteger(value);
}

function isPercentage(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0 && value <= 100;
}

function isIsoTimestamp(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

function isMember(value: unknown, allowed: ReadonlySet<string>): value is string {
  return typeof value === 'string' && allowed.has(value);
}
