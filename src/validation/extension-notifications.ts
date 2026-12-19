import type {
  AutomodeCompleteEvent,
  AutomodeErrorEvent,
  AutomodeIterationEvent,
  DreamUpdateEvent,
  FileModifiedEvent,
  HookComputerUseErrorEvent,
  HookComputerUseProgressEvent,
  HookComputerUseStartEvent,
  HookComputerUseStopEvent,
  HookContextCompactedEvent,
  HookContextCriticalEvent,
  HookContextOverflowEvent,
  HookContextWarningEvent,
  HookNotificationEvent,
  HookPermissionRequestEvent,
  HookPostResponseEvent,
  HookPostToolEvent,
  HookPrePromptEvent,
  HookPreToolEvent,
  HookProgramStatusEvent,
  HookRateLimitEvent,
  HookReviewCompletedEvent,
  HookReviewEndEvent,
  HookReviewFailedEvent,
  HookReviewPausedEvent,
  HookReviewStartEvent,
  HookSessionEndEvent,
  HookSessionErrorEvent,
  HookSessionStartEvent,
  HookStopEvent,
  HookSubagentCancelRequestedEvent,
  HookSubagentMessageEvent,
  HookSubagentProgressEvent,
  HookSubagentStartEvent,
  HookSubagentStopEvent,
  LearnProgressEvent,
  LearnProgressStatus,
  McpInvokeRequestEvent,
  McpToolSummary,
  McpToolsChangedEvent,
  PeerUpdateEvent,
  PingEvent,
  ResourceUpdateEvent,
  ReviewHookEventName,
  ScheduleTriggeredEvent,
  SkillAttachmentEvent,
  SwarmUpdateEvent,
  UpdateAvailableEvent,
} from '../types/index.js';
import {
  tryParseDreamSnapshot,
  tryParseSwarmSnapshot,
} from './extension-rpc-results.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  if (!Array.isArray(value)) return false;
  for (let i = 0; i < value.length; i += 1) {
    if (typeof value[i] !== 'string') return false;
  }
  return true;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNonNegativeFiniteNumber(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0;
}

function isNonNegativeInteger(value: unknown): value is number {
  return isNonNegativeFiniteNumber(value) && Number.isInteger(value);
}

const TURN_OUTCOMES = new Set<string>(['completed', 'failed', 'interrupted', 'needs_review']);
const COMPUTER_USE_STATUSES = new Set<string>([
  'running',
  'done',
  'unverified',
  'failed',
  'cancelled',
  'finished',
]);
const PROGRAM_STATUS_STATES = new Set<string>([
  'idle',
  'done',
  'error',
  'clear',
  'working',
  'blocked',
]);
const PROGRAM_STATUS_KINDS = new Set<string>(['permission', 'question', 'auth']);

function isHookTokenUsageStatus(value: unknown): value is 'actual' | 'unavailable' {
  return value === 'actual' || value === 'unavailable';
}

function isOptionalString(value: unknown): value is string | undefined {
  return value === undefined || typeof value === 'string';
}

function isOptionalBoolean(value: unknown): value is boolean | undefined {
  return value === undefined || typeof value === 'boolean';
}

function isOptionalFiniteNumber(value: unknown): value is number | undefined {
  return value === undefined || isFiniteNumber(value);
}

/** Parse a CLI auto-mode iteration notification at the transport trust boundary. */
export function parseAutomodeIterationEvent(value: unknown): AutomodeIterationEvent | undefined {
  if (
    !isRecord(value)
    || typeof value.sessionId !== 'string'
    || !isFiniteNumber(value.iteration)
    || !isStringArray(value.actions)
    || typeof value.timestamp !== 'string'
    || !isOptionalFiniteNumber(value.tokensUsed)
  ) {
    return undefined;
  }
  const event: AutomodeIterationEvent = {
    type: 'automode_iteration',
    sessionId: value.sessionId,
    iteration: value.iteration,
    actions: value.actions,
    timestamp: value.timestamp,
  };
  if (value.tokensUsed !== undefined) {
    event.tokensUsed = value.tokensUsed;
  }
  return event;
}

/** Parse a CLI auto-mode completion notification at the transport trust boundary. */
export function parseAutomodeCompleteEvent(value: unknown): AutomodeCompleteEvent | undefined {
  if (
    !isRecord(value)
    || typeof value.sessionId !== 'string'
    || !isFiniteNumber(value.iterations)
    || !isFiniteNumber(value.filesCreated)
    || !isFiniteNumber(value.filesModified)
    || typeof value.timestamp !== 'string'
  ) {
    return undefined;
  }
  return {
    type: 'automode_complete',
    sessionId: value.sessionId,
    iterations: value.iterations,
    filesCreated: value.filesCreated,
    filesModified: value.filesModified,
    timestamp: value.timestamp,
  };
}

/** Parse a CLI auto-mode error notification at the transport trust boundary. */
export function parseAutomodeErrorEvent(value: unknown): AutomodeErrorEvent | undefined {
  if (
    !isRecord(value)
    || typeof value.sessionId !== 'string'
    || typeof value.error !== 'string'
    || typeof value.timestamp !== 'string'
  ) {
    return undefined;
  }
  return {
    type: 'automode_error',
    sessionId: value.sessionId,
    error: value.error,
    timestamp: value.timestamp,
  };
}

/** Parse a CLI pre-tool hook notification at the transport trust boundary. */
export function parseHookPreToolEvent(value: unknown): HookPreToolEvent | undefined {
  if (
    !isRecord(value)
    || typeof value.toolId !== 'string'
    || typeof value.toolName !== 'string'
    || !isRecord(value.args)
    || typeof value.timestamp !== 'string'
  ) {
    return undefined;
  }
  return {
    type: 'hook_pre_tool',
    toolId: value.toolId,
    toolName: value.toolName,
    args: value.args,
    timestamp: value.timestamp,
  };
}

/** Parse a CLI post-tool hook notification at the transport trust boundary. */
export function parseHookPostToolEvent(value: unknown): HookPostToolEvent | undefined {
  if (
    !isRecord(value)
    || typeof value.toolId !== 'string'
    || typeof value.toolName !== 'string'
    || typeof value.success !== 'boolean'
    || !isFiniteNumber(value.duration)
    || !isOptionalString(value.output)
    || typeof value.timestamp !== 'string'
  ) {
    return undefined;
  }
  const event: HookPostToolEvent = {
    type: 'hook_post_tool',
    toolId: value.toolId,
    toolName: value.toolName,
    success: value.success,
    duration: value.duration,
    timestamp: value.timestamp,
  };
  if (value.output !== undefined) {
    event.output = value.output;
  }
  return event;
}

/** Parse a CLI pre-prompt hook notification at the transport trust boundary. */
export function parseHookPrePromptEvent(value: unknown): HookPrePromptEvent | undefined {
  if (
    !isRecord(value)
    || typeof value.instruction !== 'string'
    || !isStringArray(value.mentionedFiles)
    || typeof value.timestamp !== 'string'
  ) {
    return undefined;
  }
  return {
    type: 'hook_pre_prompt',
    instruction: value.instruction,
    mentionedFiles: value.mentionedFiles,
    timestamp: value.timestamp,
  };
}

/** Parse a CLI post-response hook notification at the transport trust boundary. */
export function parseHookPostResponseEvent(value: unknown): HookPostResponseEvent | undefined {
  if (
    !isRecord(value)
    || !isFiniteNumber(value.tokensUsed)
    || (value.tokensUsageStatus !== undefined && !isHookTokenUsageStatus(value.tokensUsageStatus))
    || !isFiniteNumber(value.toolCallsCount)
    || !isFiniteNumber(value.duration)
    || typeof value.timestamp !== 'string'
  ) {
    return undefined;
  }
  const event: HookPostResponseEvent = {
    type: 'hook_post_response',
    tokensUsed: value.tokensUsed,
    toolCallsCount: value.toolCallsCount,
    duration: value.duration,
    timestamp: value.timestamp,
  };
  if (value.tokensUsageStatus !== undefined) {
    event.tokensUsageStatus = value.tokensUsageStatus;
  }
  return event;
}

/** Parse a CLI file-modified hook notification at the transport trust boundary. */
export function parseHookFileModifiedEvent(value: unknown): FileModifiedEvent | undefined {
  if (
    !isRecord(value)
    || typeof value.filePath !== 'string'
    || (value.changeType !== 'create'
      && value.changeType !== 'modify'
      && value.changeType !== 'delete')
    || typeof value.toolId !== 'string'
    || typeof value.timestamp !== 'string'
  ) {
    return undefined;
  }
  return {
    type: 'file_modified',
    filePath: value.filePath,
    changeType: value.changeType,
    toolId: value.toolId,
    timestamp: value.timestamp,
  };
}

/** Parse a CLI session-error hook notification at the transport trust boundary. */
export function parseHookSessionErrorEvent(value: unknown): HookSessionErrorEvent | undefined {
  if (
    !isRecord(value)
    || typeof value.error !== 'string'
    || !isOptionalString(value.code)
    || (value.context !== undefined && !isRecord(value.context))
    || typeof value.timestamp !== 'string'
  ) {
    return undefined;
  }
  const event: HookSessionErrorEvent = {
    type: 'hook_session_error',
    error: value.error,
    timestamp: value.timestamp,
  };
  if (value.code !== undefined) event.code = value.code;
  if (value.context !== undefined) event.context = value.context;
  return event;
}

export function parseHookRateLimitEvent(value: unknown): HookRateLimitEvent | undefined {
  if (
    !isRecord(value)
    || typeof value.error !== 'string'
    || typeof value.timestamp !== 'string'
    || !isOptionalString(value.code)
    || !isOptionalString(value.model)
    || !isOptionalString(value.provider)
    || (value.retryAfterMs !== undefined && !isNonNegativeFiniteNumber(value.retryAfterMs))
    || (value.httpStatus !== undefined
      && (!isNonNegativeInteger(value.httpStatus) || value.httpStatus < 100 || value.httpStatus > 599))
  ) {
    return undefined;
  }
  const event: HookRateLimitEvent = {
    type: 'hook_rate_limit',
    error: value.error,
    timestamp: value.timestamp,
  };
  if (value.code !== undefined) event.code = value.code;
  if (value.model !== undefined) event.model = value.model;
  if (value.provider !== undefined) event.provider = value.provider;
  if (value.retryAfterMs !== undefined) event.retryAfterMs = value.retryAfterMs;
  if (value.httpStatus !== undefined) event.httpStatus = value.httpStatus;
  return event;
}

/** Parse a CLI stop hook notification at the transport trust boundary. */
export function parseHookStopEvent(value: unknown): HookStopEvent | undefined {
  if (
    !isRecord(value)
    || (value.outcome !== undefined
      && (typeof value.outcome !== 'string' || !TURN_OUTCOMES.has(value.outcome)))
    || !isFiniteNumber(value.tokensUsed)
    || (value.tokensUsageStatus !== undefined && !isHookTokenUsageStatus(value.tokensUsageStatus))
    || !isFiniteNumber(value.toolCallsCount)
    || !isFiniteNumber(value.duration)
    || typeof value.timestamp !== 'string'
  ) {
    return undefined;
  }
  const event: HookStopEvent = {
    type: 'hook_stop',
    tokensUsed: value.tokensUsed,
    toolCallsCount: value.toolCallsCount,
    duration: value.duration,
    timestamp: value.timestamp,
  };
  if (value.outcome !== undefined) event.outcome = value.outcome;
  if (value.tokensUsageStatus !== undefined) {
    event.tokensUsageStatus = value.tokensUsageStatus;
  }
  return event;
}

/** Parse a CLI session-start hook notification at the transport trust boundary. */
export function parseHookSessionStartEvent(value: unknown): HookSessionStartEvent | undefined {
  if (
    !isRecord(value)
    || (value.sessionType !== 'startup'
      && value.sessionType !== 'resume'
      && value.sessionType !== 'clear')
    || typeof value.timestamp !== 'string'
  ) {
    return undefined;
  }
  return { type: 'hook_session_start', sessionType: value.sessionType, timestamp: value.timestamp };
}

/** Parse a CLI session-end hook notification at the transport trust boundary. */
export function parseHookSessionEndEvent(value: unknown): HookSessionEndEvent | undefined {
  if (
    !isRecord(value)
    || (value.reason !== 'quit'
      && value.reason !== 'clear'
      && value.reason !== 'exit'
      && value.reason !== 'error')
    || !isFiniteNumber(value.duration)
    || typeof value.timestamp !== 'string'
  ) {
    return undefined;
  }
  return {
    type: 'hook_session_end',
    reason: value.reason,
    duration: value.duration,
    timestamp: value.timestamp,
  };
}

/** Parse a CLI subagent-stop hook notification at the transport trust boundary. */
export function parseHookSubagentStopEvent(value: unknown): HookSubagentStopEvent | undefined {
  if (
    !isRecord(value)
    || typeof value.subagentId !== 'string'
    || typeof value.subagentName !== 'string'
    || typeof value.subagentType !== 'string'
    || typeof value.success !== 'boolean'
    || !isFiniteNumber(value.duration)
    || !isOptionalString(value.status)
    || (value.reason !== undefined && value.reason !== 'iteration_limit')
    || !isOptionalString(value.error)
    || typeof value.timestamp !== 'string'
  ) {
    return undefined;
  }
  const event: HookSubagentStopEvent = {
    type: 'hook_subagent_stop',
    subagentId: value.subagentId,
    subagentName: value.subagentName,
    subagentType: value.subagentType,
    success: value.success,
    duration: value.duration,
    timestamp: value.timestamp,
  };
  if (value.status !== undefined) event.status = value.status;
  if (value.reason !== undefined) event.reason = value.reason;
  if (value.error !== undefined) event.error = value.error;
  return event;
}

type SubagentActivityEvent =
  | HookSubagentStartEvent
  | HookSubagentProgressEvent
  | HookSubagentMessageEvent
  | HookSubagentCancelRequestedEvent;

function parseHookSubagentActivityEvent<Type extends SubagentActivityEvent['type']>(
  value: unknown,
  type: Type
): Extract<SubagentActivityEvent, { type: Type }> | undefined {
  if (
    !isRecord(value)
    || typeof value.subagentId !== 'string'
    || typeof value.subagentName !== 'string'
    || typeof value.subagentType !== 'string'
    || typeof value.timestamp !== 'string'
    || !isOptionalString(value.parentId)
    || !isOptionalString(value.source)
    || !isOptionalString(value.status)
    || !isOptionalString(value.workspace)
    || !isOptionalString(value.activity)
    || !isOptionalString(value.message)
  ) {
    return undefined;
  }
  const event = {
    type,
    subagentId: value.subagentId,
    subagentName: value.subagentName,
    subagentType: value.subagentType,
    timestamp: value.timestamp,
  } as Extract<SubagentActivityEvent, { type: Type }>;
  if (value.parentId !== undefined) event.parentId = value.parentId;
  if (value.source !== undefined) event.source = value.source;
  if (value.status !== undefined) event.status = value.status;
  if (value.workspace !== undefined) event.workspace = value.workspace;
  if (value.activity !== undefined) event.activity = value.activity;
  if (value.message !== undefined) event.message = value.message;
  return event;
}

export function parseHookSubagentStartEvent(value: unknown): HookSubagentStartEvent | undefined {
  return parseHookSubagentActivityEvent(value, 'hook_subagent_start');
}

export function parseHookSubagentProgressEvent(
  value: unknown
): HookSubagentProgressEvent | undefined {
  return parseHookSubagentActivityEvent(value, 'hook_subagent_progress');
}

export function parseHookSubagentMessageEvent(
  value: unknown
): HookSubagentMessageEvent | undefined {
  return parseHookSubagentActivityEvent(value, 'hook_subagent_message');
}

export function parseHookSubagentCancelRequestedEvent(
  value: unknown
): HookSubagentCancelRequestedEvent | undefined {
  return parseHookSubagentActivityEvent(value, 'hook_subagent_cancel_requested');
}

type ComputerUseHookEvent =
  | HookComputerUseStartEvent
  | HookComputerUseProgressEvent
  | HookComputerUseErrorEvent
  | HookComputerUseStopEvent;

function parseHookComputerUseEvent<Type extends ComputerUseHookEvent['type']>(
  value: unknown,
  type: Type
): Extract<ComputerUseHookEvent, { type: Type }> | undefined {
  if (
    !isRecord(value)
    || typeof value.runId !== 'string'
    || typeof value.timestamp !== 'string'
    || (value.status !== undefined
      && (typeof value.status !== 'string' || !COMPUTER_USE_STATUSES.has(value.status)))
    || !isOptionalString(value.action)
    || !isOptionalString(value.tool)
    || !isOptionalString(value.toolCallId)
    || !isOptionalBoolean(value.success)
    || !isOptionalString(value.error)
    || !isOptionalFiniteNumber(value.duration)
    || (value.toolCallsCount !== undefined && !isNonNegativeInteger(value.toolCallsCount))
  ) {
    return undefined;
  }
  const event = {
    type,
    runId: value.runId,
    timestamp: value.timestamp,
  } as Extract<ComputerUseHookEvent, { type: Type }>;
  if (value.status !== undefined) event.status = value.status;
  if (value.action !== undefined) event.action = value.action;
  if (value.tool !== undefined) event.tool = value.tool;
  if (value.toolCallId !== undefined) event.toolCallId = value.toolCallId;
  if (value.success !== undefined) event.success = value.success;
  if (value.error !== undefined) event.error = value.error;
  if (value.duration !== undefined) event.duration = value.duration;
  if (value.toolCallsCount !== undefined) event.toolCallsCount = value.toolCallsCount;
  return event;
}

export function parseHookComputerUseStartEvent(
  value: unknown
): HookComputerUseStartEvent | undefined {
  return parseHookComputerUseEvent(value, 'hook_computer_use_start');
}

export function parseHookComputerUseProgressEvent(
  value: unknown
): HookComputerUseProgressEvent | undefined {
  return parseHookComputerUseEvent(value, 'hook_computer_use_progress');
}

export function parseHookComputerUseErrorEvent(
  value: unknown
): HookComputerUseErrorEvent | undefined {
  return parseHookComputerUseEvent(value, 'hook_computer_use_error');
}

export function parseHookComputerUseStopEvent(
  value: unknown
): HookComputerUseStopEvent | undefined {
  return parseHookComputerUseEvent(value, 'hook_computer_use_stop');
}

type ReviewHookEvent =
  | HookReviewStartEvent
  | HookReviewEndEvent
  | HookReviewPausedEvent
  | HookReviewFailedEvent
  | HookReviewCompletedEvent;

function parseHookReviewEvent<Type extends ReviewHookEvent['type']>(
  value: unknown,
  type: Type,
  expectedEvent: ReviewHookEventName
): Extract<ReviewHookEvent, { type: Type }> | undefined {
  if (
    !isRecord(value)
    || value.event !== expectedEvent
    || typeof value.timestamp !== 'string'
    || !isOptionalString(value.sessionId)
    || !isOptionalString(value.kind)
    || !isOptionalString(value.audience)
    || !isOptionalString(value.format)
    || !isOptionalString(value.surface)
    || !isOptionalString(value.status)
    || !isOptionalString(value.target)
    || !isOptionalString(value.base)
    || !isOptionalString(value.head)
    || !isOptionalString(value.focus)
    || !isOptionalFiniteNumber(value.duration)
    || !isOptionalBoolean(value.success)
    || !isOptionalString(value.error)
  ) {
    return undefined;
  }
  const event = {
    type,
    event: expectedEvent,
    timestamp: value.timestamp,
  } as Extract<ReviewHookEvent, { type: Type }>;
  if (value.sessionId !== undefined) event.sessionId = value.sessionId;
  if (value.kind !== undefined) event.kind = value.kind;
  if (value.audience !== undefined) event.audience = value.audience;
  if (value.format !== undefined) event.format = value.format;
  if (value.surface !== undefined) event.surface = value.surface;
  if (value.status !== undefined) event.status = value.status;
  if (value.target !== undefined) event.target = value.target;
  if (value.base !== undefined) event.base = value.base;
  if (value.head !== undefined) event.head = value.head;
  if (value.focus !== undefined) event.focus = value.focus;
  if (value.duration !== undefined) event.duration = value.duration;
  if (value.success !== undefined) event.success = value.success;
  if (value.error !== undefined) event.error = value.error;
  return event;
}

export function parseHookReviewStartEvent(value: unknown): HookReviewStartEvent | undefined {
  return parseHookReviewEvent(value, 'hook_review_start', 'review:start');
}

export function parseHookReviewEndEvent(value: unknown): HookReviewEndEvent | undefined {
  return parseHookReviewEvent(value, 'hook_review_end', 'review:end');
}

export function parseHookReviewPausedEvent(value: unknown): HookReviewPausedEvent | undefined {
  return parseHookReviewEvent(value, 'hook_review_paused', 'review:paused');
}

export function parseHookReviewFailedEvent(value: unknown): HookReviewFailedEvent | undefined {
  return parseHookReviewEvent(value, 'hook_review_failed', 'review:failed');
}

export function parseHookReviewCompletedEvent(
  value: unknown
): HookReviewCompletedEvent | undefined {
  return parseHookReviewEvent(value, 'hook_review_completed', 'review:completed');
}

export function parseHookProgramStatusEvent(value: unknown): HookProgramStatusEvent | undefined {
  if (
    !isRecord(value)
    || typeof value.state !== 'string'
    || !PROGRAM_STATUS_STATES.has(value.state)
    || typeof value.timestamp !== 'string'
    || !isOptionalString(value.id)
    || !isOptionalString(value.app)
    || !isOptionalString(value.title)
    || !isOptionalString(value.message)
    || (value.kind !== undefined
      && (typeof value.kind !== 'string' || !PROGRAM_STATUS_KINDS.has(value.kind)))
    || !isOptionalFiniteNumber(value.progress)
  ) {
    return undefined;
  }
  const event: HookProgramStatusEvent = {
    type: 'hook_program_status',
    state: value.state,
    timestamp: value.timestamp,
  };
  if (value.id !== undefined) event.id = value.id;
  if (value.app !== undefined) event.app = value.app;
  if (value.title !== undefined) event.title = value.title;
  if (value.message !== undefined) event.message = value.message;
  if (value.kind !== undefined) event.kind = value.kind;
  if (value.progress !== undefined) event.progress = value.progress;
  return event;
}

/** Parse a CLI permission-request hook notification at the transport trust boundary. */
export function parseHookPermissionRequestEvent(
  value: unknown
): HookPermissionRequestEvent | undefined {
  if (
    !isRecord(value)
    || typeof value.tool !== 'string'
    || !isOptionalString(value.path)
    || !isOptionalString(value.command)
    || (value.args !== undefined && !isRecord(value.args))
    || typeof value.timestamp !== 'string'
  ) {
    return undefined;
  }
  const event: HookPermissionRequestEvent = {
    type: 'hook_permission_request',
    tool: value.tool,
    timestamp: value.timestamp,
  };
  if (value.path !== undefined) event.path = value.path;
  if (value.command !== undefined) event.command = value.command;
  if (value.args !== undefined) event.args = value.args;
  return event;
}

/** Parse a CLI user-notification hook at the transport trust boundary. */
export function parseHookNotificationEvent(value: unknown): HookNotificationEvent | undefined {
  if (
    !isRecord(value)
    || typeof value.notificationType !== 'string'
    || typeof value.message !== 'string'
    || typeof value.timestamp !== 'string'
  ) {
    return undefined;
  }
  return {
    type: 'hook_notification',
    notificationType: value.notificationType,
    message: value.message,
    timestamp: value.timestamp,
  };
}

/** Parse a CLI context-compacted hook notification at the transport trust boundary. */
export function parseHookContextCompactedEvent(
  value: unknown
): HookContextCompactedEvent | undefined {
  if (
    !isRecord(value)
    || !isNonNegativeInteger(value.croppedCount)
    || !isOptionalString(value.summary)
    || !isNonNegativeFiniteNumber(value.usagePercent)
    || typeof value.reason !== 'string'
    || typeof value.timestamp !== 'string'
  ) {
    return undefined;
  }
  const event: HookContextCompactedEvent = {
    type: 'hook_context_compacted',
    croppedCount: value.croppedCount,
    usagePercent: value.usagePercent,
    reason: value.reason,
    timestamp: value.timestamp,
  };
  if (value.summary !== undefined) event.summary = value.summary;
  return event;
}

/** Parse a CLI context-overflow hook notification at the transport trust boundary. */
export function parseHookContextOverflowEvent(
  value: unknown
): HookContextOverflowEvent | undefined {
  if (
    !isRecord(value)
    || !isNonNegativeInteger(value.tokensBefore)
    || !isNonNegativeInteger(value.tokensAfter)
    || !isNonNegativeInteger(value.croppedCount)
    || !isNonNegativeFiniteNumber(value.usagePercent)
    || typeof value.timestamp !== 'string'
  ) {
    return undefined;
  }
  return {
    type: 'hook_context_overflow',
    tokensBefore: value.tokensBefore,
    tokensAfter: value.tokensAfter,
    croppedCount: value.croppedCount,
    usagePercent: value.usagePercent,
    timestamp: value.timestamp,
  };
}

function parseHookContextPressureEvent(
  value: unknown,
  type: 'hook_context_warning'
): HookContextWarningEvent | undefined;
function parseHookContextPressureEvent(
  value: unknown,
  type: 'hook_context_critical'
): HookContextCriticalEvent | undefined;
function parseHookContextPressureEvent(
  value: unknown,
  type: 'hook_context_warning' | 'hook_context_critical'
): HookContextWarningEvent | HookContextCriticalEvent | undefined {
  if (
    !isRecord(value)
    || !isNonNegativeFiniteNumber(value.usagePercent)
    || !isNonNegativeInteger(value.remainingTokens)
    || typeof value.timestamp !== 'string'
  ) {
    return undefined;
  }
  return {
    type,
    usagePercent: value.usagePercent,
    remainingTokens: value.remainingTokens,
    timestamp: value.timestamp,
  };
}

/** Parse a CLI context-warning hook notification at the transport trust boundary. */
export function parseHookContextWarningEvent(value: unknown): HookContextWarningEvent | undefined {
  return parseHookContextPressureEvent(value, 'hook_context_warning');
}

/** Parse a CLI context-critical hook notification at the transport trust boundary. */
export function parseHookContextCriticalEvent(value: unknown): HookContextCriticalEvent | undefined {
  return parseHookContextPressureEvent(value, 'hook_context_critical');
}

/** Parse a CLI MCP invocation request at the transport trust boundary. */
export function parseMcpInvokeRequestEvent(value: unknown): McpInvokeRequestEvent | undefined {
  if (
    !isRecord(value)
    || typeof value.requestId !== 'string'
    || typeof value.toolName !== 'string'
    || !isRecord(value.args)
    || typeof value.timestamp !== 'string'
  ) {
    return undefined;
  }
  return {
    type: 'mcp_invoke_request',
    requestId: value.requestId,
    toolName: value.toolName,
    args: value.args,
    timestamp: value.timestamp,
  };
}

function parseMcpToolSummary(value: unknown): McpToolSummary | undefined {
  if (
    !isRecord(value)
    || typeof value.name !== 'string'
    || typeof value.description !== 'string'
    || typeof value.serverName !== 'string'
  ) {
    return undefined;
  }
  return {
    name: value.name,
    description: value.description,
    serverName: value.serverName,
  };
}

/** Parse a CLI MCP tools-changed notification at the transport trust boundary. */
export function parseMcpToolsChangedEvent(value: unknown): McpToolsChangedEvent | undefined {
  if (!isRecord(value) || !Array.isArray(value.tools) || typeof value.timestamp !== 'string') {
    return undefined;
  }
  const tools: McpToolSummary[] = new Array<McpToolSummary>(value.tools.length);
  for (let i = 0; i < value.tools.length; i += 1) {
    const tool = parseMcpToolSummary(value.tools[i]);
    if (tool === undefined) return undefined;
    tools[i] = tool;
  }
  return { type: 'mcp_tools_changed', tools, timestamp: value.timestamp };
}

const LEARN_PROGRESS_STATUSES = new Set<string>([
  'analyzing',
  'loading-registry',
  'evaluating',
  'generating',
  'updating',
]);

/** Parse a CLI project-learning progress notification at the transport trust boundary. */
export function parseLearnProgressEvent(value: unknown): LearnProgressEvent | undefined {
  if (
    !isRecord(value)
    || typeof value.status !== 'string'
    || !LEARN_PROGRESS_STATUSES.has(value.status)
    || typeof value.timestamp !== 'string'
  ) {
    return undefined;
  }
  return {
    type: 'learn_progress',
    status: value.status as LearnProgressStatus,
    timestamp: value.timestamp,
  };
}

/** Parse `autohand.updateAvailable`. */
export function parseUpdateAvailableEvent(value: unknown): UpdateAvailableEvent | undefined {
  if (
    !isRecord(value)
    || typeof value.currentVersion !== 'string'
    || typeof value.latestVersion !== 'string'
    || typeof value.channel !== 'string'
    || typeof value.updateCommand !== 'string'
    || !isOptionalString(value.releaseUrl)
  ) {
    return undefined;
  }
  const event: UpdateAvailableEvent = {
    type: 'update_available',
    currentVersion: value.currentVersion,
    latestVersion: value.latestVersion,
    channel: value.channel,
    updateCommand: value.updateCommand,
  };
  if (value.releaseUrl !== undefined) event.releaseUrl = value.releaseUrl;
  return event;
}

/** Parse `autohand.swarmUpdate`. */
export function parseSwarmUpdateEvent(value: unknown): SwarmUpdateEvent | undefined {
  if (!isRecord(value) || typeof value.timestamp !== 'string') return undefined;
  const snapshot = tryParseSwarmSnapshot(value.snapshot);
  if (snapshot === undefined) return undefined;
  return {
    type: 'swarm_update',
    snapshot,
    timestamp: value.timestamp,
  };
}

/** Parse `autohand.dreamUpdate`. */
export function parseDreamUpdateEvent(value: unknown): DreamUpdateEvent | undefined {
  if (!isRecord(value) || typeof value.timestamp !== 'string') return undefined;
  const snapshot = tryParseDreamSnapshot(value.snapshot);
  if (snapshot === undefined) return undefined;
  return {
    type: 'dream_update',
    snapshot,
    timestamp: value.timestamp,
  };
}

/** Parse `autohand.schedule.triggered`. */
export function parseScheduleTriggeredEvent(value: unknown): ScheduleTriggeredEvent | undefined {
  if (
    !isRecord(value)
    || typeof value.timestamp !== 'string'
    || !isOptionalString(value.prompt)
    || !isOptionalString(value.scheduleId)
  ) {
    return undefined;
  }
  const event: ScheduleTriggeredEvent = {
    type: 'schedule_triggered',
    timestamp: value.timestamp,
  };
  if (value.prompt !== undefined) event.prompt = value.prompt;
  if (value.scheduleId !== undefined) event.scheduleId = value.scheduleId;
  return event;
}

/** Parse `autohand.skillAttachment`. */
export function parseSkillAttachmentEvent(value: unknown): SkillAttachmentEvent | undefined {
  if (
    !isRecord(value)
    || value.receipt === undefined
    || value.receipt === null
    || typeof value.timestamp !== 'string'
  ) {
    return undefined;
  }
  return {
    type: 'skill_attachment',
    receipt: value.receipt,
    timestamp: value.timestamp,
  };
}

/** Parse `autohand.peerUpdate`. */
export function parsePeerUpdateEvent(value: unknown): PeerUpdateEvent | undefined {
  if (!isRecord(value) || !isRecord(value.event) || typeof value.timestamp !== 'string') {
    return undefined;
  }
  return {
    type: 'peer_update',
    event: value.event,
    timestamp: value.timestamp,
  };
}

/** Parse `autohand.resourceUpdate`. */
export function parseResourceUpdateEvent(value: unknown): ResourceUpdateEvent | undefined {
  if (!isRecord(value) || !isRecord(value.event) || typeof value.timestamp !== 'string') {
    return undefined;
  }
  return {
    type: 'resource_update',
    event: value.event,
    timestamp: value.timestamp,
  };
}

/** Parse `autohand.ping` keepalive heartbeats. */
export function parsePingEvent(value: unknown): PingEvent | undefined {
  if (!isRecord(value) || !isOptionalString(value.timestamp)) {
    return undefined;
  }
  const event: PingEvent = { type: 'ping' };
  if (value.timestamp !== undefined) {
    event.timestamp = value.timestamp;
  }
  return event;
}
