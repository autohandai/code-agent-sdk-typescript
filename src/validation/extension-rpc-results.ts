import { RpcResultValidationError } from './session-control-rpc-results.js';
import type {
  AgentInfo,
  BrowserCapabilitiesSetResult,
  ChangesDecisionResult,
  DirectoryAccessAcknowledgedResult,
  DirectoryAccessResponseResult,
  DreamConfidence,
  DreamCycleSummary,
  DreamDismissResult,
  DreamEvidenceAnchor,
  DreamFocus,
  DreamKeepResult,
  DreamLensId,
  DreamLiveInsight,
  DreamNowResult,
  DreamPruneResult,
  DreamReviewEntry,
  DreamReviewResult,
  DreamSnapshot,
  DreamState,
  GetHistoryResult,
  GetSessionResult,
  GetSessionSuccessResult,
  GetToolsRegistryResult,
  LearnAuditEntry,
  LearnGenerateResult,
  LearnRecommendResult,
  LearnRecommendation,
  LearnUpdateEntry,
  LearnUpdateResult,
  McpInvokeResponseResult,
  McpSetVscodeToolsResult,
  PermissionAcknowledgedResult,
  RpcHistoryEntry,
  RpcMessage,
  SessionAttachResult,
  SetContextCompactResult,
  SwarmActionName,
  SwarmActionResult,
  SwarmBoardPost,
  SwarmBoardPostKind,
  SwarmBudgetConfig,
  SwarmDiffResult,
  SwarmMemberSnapshot,
  SwarmMemberState,
  SwarmMergeBackend,
  SwarmMergeResult,
  SwarmPlan,
  SwarmPlanThread,
  SwarmShutdownResult,
  SwarmSnapshot,
  SwarmWorkerEvent,
  SwarmWorkerEventKind,
  SwarmWorkspaceMode,
  ToolRegistryEntry,
  YoloSetResult,
} from '../types/index.js';

type ResultValidator<Result> = (value: unknown, path: string) => Result;

function describe(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function invalid(method: string, path: string, expected: string, value: unknown): never {
  throw new RpcResultValidationError(method, path, expected, describe(value));
}

function object(value: unknown, method: string, path: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return invalid(method, path, 'object', value);
  }
  return value as Record<string, unknown>;
}

function boolean(value: unknown, method: string, path: string): boolean {
  return typeof value === 'boolean' ? value : invalid(method, path, 'boolean', value);
}

function string(value: unknown, method: string, path: string): string {
  return typeof value === 'string' ? value : invalid(method, path, 'string', value);
}

function number(value: unknown, method: string, path: string): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? value
    : invalid(method, path, 'finite number', value);
}

function array<Result>(
  value: unknown,
  method: string,
  path: string,
  item: (value: unknown, method: string, path: string) => Result
): Result[] {
  if (!Array.isArray(value)) return invalid(method, path, 'array', value);
  const out: Result[] = new Array<Result>(value.length);
  for (let index = 0; index < value.length; index += 1) {
    out[index] = item(value[index], method, `${path}[${index}]`);
  }
  return out;
}

function stringRecord(
  value: unknown,
  method: string,
  path: string
): Record<string, string> {
  const record = object(value, method, path);
  const out: Record<string, string> = {};
  for (const [key, entry] of Object.entries(record)) {
    out[key] = string(entry, method, `${path}.${key}`);
  }
  return out;
}

function permissionAcknowledgedResult(
  value: unknown,
  method: string,
  path: string
): PermissionAcknowledgedResult {
  const record = object(value, method, path);
  return { success: boolean(record.success, method, `${path}.success`) };
}

function directoryAccessResponseResult(
  value: unknown,
  method: string,
  path: string
): DirectoryAccessResponseResult {
  const record = object(value, method, path);
  return { success: boolean(record.success, method, `${path}.success`) };
}

function directoryAccessAcknowledgedResult(
  value: unknown,
  method: string,
  path: string
): DirectoryAccessAcknowledgedResult {
  const record = object(value, method, path);
  return { success: boolean(record.success, method, `${path}.success`) };
}

function changesDecisionError(
  value: unknown,
  method: string,
  path: string
): { changeId: string; error: string } {
  const record = object(value, method, path);
  return {
    changeId: string(record.changeId, method, `${path}.changeId`),
    error: string(record.error, method, `${path}.error`),
  };
}

function changesDecisionResult(
  value: unknown,
  method: string,
  path: string
): ChangesDecisionResult {
  const record = object(value, method, path);
  const result: ChangesDecisionResult = {
    success: boolean(record.success, method, `${path}.success`),
    appliedCount: number(record.appliedCount, method, `${path}.appliedCount`),
    skippedCount: number(record.skippedCount, method, `${path}.skippedCount`),
  };
  if (record.errors !== undefined) {
    result.errors = array(record.errors, method, `${path}.errors`, changesDecisionError);
  }
  return result;
}

function historyStatus(
  value: unknown,
  method: string,
  path: string
): RpcHistoryEntry['status'] {
  if (value === 'active' || value === 'completed' || value === 'crashed') return value;
  return invalid(method, path, 'active | completed | crashed', value);
}

function historyEntry(value: unknown, method: string, path: string): RpcHistoryEntry {
  const record = object(value, method, path);
  return {
    sessionId: string(record.sessionId, method, `${path}.sessionId`),
    createdAt: string(record.createdAt, method, `${path}.createdAt`),
    lastActiveAt: string(record.lastActiveAt, method, `${path}.lastActiveAt`),
    projectName: string(record.projectName, method, `${path}.projectName`),
    model: string(record.model, method, `${path}.model`),
    messageCount: number(record.messageCount, method, `${path}.messageCount`),
    status: historyStatus(record.status, method, `${path}.status`),
  };
}

function getHistoryResult(value: unknown, method: string, path: string): GetHistoryResult {
  const record = object(value, method, path);
  return {
    sessions: array(record.sessions, method, `${path}.sessions`, historyEntry),
    currentPage: number(record.currentPage, method, `${path}.currentPage`),
    totalPages: number(record.totalPages, method, `${path}.totalPages`),
    totalItems: number(record.totalItems, method, `${path}.totalItems`),
  };
}

function messageRole(value: unknown, method: string, path: string): RpcMessage['role'] {
  if (value === 'user' || value === 'assistant' || value === 'system' || value === 'tool') {
    return value;
  }
  return invalid(method, path, 'user | assistant | system | tool', value);
}

function toolCall(
  value: unknown,
  method: string,
  path: string
): NonNullable<RpcMessage['toolCalls']>[number] {
  const record = object(value, method, path);
  return {
    id: string(record.id, method, `${path}.id`),
    name: string(record.name, method, `${path}.name`),
    args: object(record.args, method, `${path}.args`),
  };
}

function rpcMessage(value: unknown, method: string, path: string): RpcMessage {
  const record = object(value, method, path);
  const message: RpcMessage = {
    id: string(record.id, method, `${path}.id`),
    role: messageRole(record.role, method, `${path}.role`),
    content: string(record.content, method, `${path}.content`),
    timestamp: string(record.timestamp, method, `${path}.timestamp`),
  };
  if (record.toolCalls !== undefined) {
    message.toolCalls = array(record.toolCalls, method, `${path}.toolCalls`, toolCall);
  }
  return message;
}

function getSessionResult(value: unknown, method: string, path: string): GetSessionResult {
  const record = object(value, method, path);
  const succeeded = boolean(record.success, method, `${path}.success`);
  if (!succeeded) {
    return record.error === undefined
      ? { success: false }
      : { success: false, error: string(record.error, method, `${path}.error`) };
  }

  const result: GetSessionSuccessResult = {
    success: true,
    sessionId: string(record.sessionId, method, `${path}.sessionId`),
    projectName: string(record.projectName, method, `${path}.projectName`),
    model: string(record.model, method, `${path}.model`),
    messageCount: number(record.messageCount, method, `${path}.messageCount`),
    status: string(record.status, method, `${path}.status`),
    createdAt: string(record.createdAt, method, `${path}.createdAt`),
    lastActiveAt: string(record.lastActiveAt, method, `${path}.lastActiveAt`),
    messages: array(record.messages, method, `${path}.messages`, rpcMessage),
    workspaceRoot: string(record.workspaceRoot, method, `${path}.workspaceRoot`),
  };
  if (record.summary !== undefined) {
    result.summary = string(record.summary, method, `${path}.summary`);
  }
  return result;
}

function sessionAttachResult(value: unknown, method: string, path: string): SessionAttachResult {
  const record = object(value, method, path);
  const result: SessionAttachResult = {
    success: boolean(record.success, method, `${path}.success`),
  };
  if (record.sessionId !== undefined) {
    result.sessionId = string(record.sessionId, method, `${path}.sessionId`);
  }
  if (record.workspaceRoot !== undefined) {
    result.workspaceRoot = string(record.workspaceRoot, method, `${path}.workspaceRoot`);
  }
  if (record.messageCount !== undefined) {
    result.messageCount = number(record.messageCount, method, `${path}.messageCount`);
  }
  if (record.error !== undefined) {
    result.error = string(record.error, method, `${path}.error`);
  }
  return result;
}

function yoloSetResult(value: unknown, method: string, path: string): YoloSetResult {
  const record = object(value, method, path);
  const result: YoloSetResult = {
    success: boolean(record.success, method, `${path}.success`),
  };
  if (record.expiresIn !== undefined) {
    result.expiresIn = number(record.expiresIn, method, `${path}.expiresIn`);
  }
  return result;
}

function mcpSetVscodeToolsResult(
  value: unknown,
  method: string,
  path: string
): McpSetVscodeToolsResult {
  const record = object(value, method, path);
  return { success: boolean(record.success, method, `${path}.success`) };
}

function mcpInvokeResponseResult(
  value: unknown,
  method: string,
  path: string
): McpInvokeResponseResult {
  const record = object(value, method, path);
  return { success: boolean(record.success, method, `${path}.success`) };
}

function learnAuditStatus(
  value: unknown,
  method: string,
  path: string
): LearnAuditEntry['status'] {
  if (value === 'redundant' || value === 'outdated' || value === 'conflicting') return value;
  return invalid(method, path, 'redundant | outdated | conflicting', value);
}

function learnAuditEntry(value: unknown, method: string, path: string): LearnAuditEntry {
  const record = object(value, method, path);
  return {
    skill: string(record.skill, method, `${path}.skill`),
    status: learnAuditStatus(record.status, method, `${path}.status`),
    reason: string(record.reason, method, `${path}.reason`),
  };
}

function learnRecommendation(
  value: unknown,
  method: string,
  path: string
): LearnRecommendation {
  const record = object(value, method, path);
  return {
    slug: string(record.slug, method, `${path}.slug`),
    score: number(record.score, method, `${path}.score`),
    reason: string(record.reason, method, `${path}.reason`),
  };
}

function learnRecommendResult(
  value: unknown,
  method: string,
  path: string
): LearnRecommendResult {
  const record = object(value, method, path);
  const result: LearnRecommendResult = {
    success: boolean(record.success, method, `${path}.success`),
    projectSummary: string(record.projectSummary, method, `${path}.projectSummary`),
    audit: array(record.audit, method, `${path}.audit`, learnAuditEntry),
    recommendations: array(
      record.recommendations,
      method,
      `${path}.recommendations`,
      learnRecommendation
    ),
    gapAnalysis: record.gapAnalysis === null
      ? null
      : string(record.gapAnalysis, method, `${path}.gapAnalysis`),
  };
  if (record.error !== undefined) {
    result.error = string(record.error, method, `${path}.error`);
  }
  return result;
}

function learnUpdateStatus(
  value: unknown,
  method: string,
  path: string
): LearnUpdateEntry['status'] {
  if (value === 'updated' || value === 'unchanged' || value === 'failed') return value;
  return invalid(method, path, 'updated | unchanged | failed', value);
}

function learnUpdateEntry(value: unknown, method: string, path: string): LearnUpdateEntry {
  const record = object(value, method, path);
  return {
    name: string(record.name, method, `${path}.name`),
    status: learnUpdateStatus(record.status, method, `${path}.status`),
  };
}

function learnUpdateResult(value: unknown, method: string, path: string): LearnUpdateResult {
  const record = object(value, method, path);
  const result: LearnUpdateResult = {
    success: boolean(record.success, method, `${path}.success`),
    updated: number(record.updated, method, `${path}.updated`),
    unchanged: number(record.unchanged, method, `${path}.unchanged`),
    results: array(record.results, method, `${path}.results`, learnUpdateEntry),
  };
  if (record.error !== undefined) {
    result.error = string(record.error, method, `${path}.error`);
  }
  return result;
}

function learnGenerateResult(value: unknown, method: string, path: string): LearnGenerateResult {
  const record = object(value, method, path);
  const result: LearnGenerateResult = {
    success: boolean(record.success, method, `${path}.success`),
  };
  if (record.skillName !== undefined) {
    result.skillName = string(record.skillName, method, `${path}.skillName`);
  }
  if (record.skillPath !== undefined) {
    result.skillPath = string(record.skillPath, method, `${path}.skillPath`);
  }
  if (record.error !== undefined) {
    result.error = string(record.error, method, `${path}.error`);
  }
  return result;
}

function toolRegistrySource(
  value: unknown,
  method: string,
  path: string
): ToolRegistryEntry['source'] {
  if (value === 'builtin' || value === 'meta' || value === 'extension') return value;
  return invalid(method, path, 'builtin | meta | extension', value);
}

function toolRegistryScope(
  value: unknown,
  method: string,
  path: string
): NonNullable<ToolRegistryEntry['scope']> {
  if (value === 'user' || value === 'project') return value;
  return invalid(method, path, 'user | project', value);
}

const TOOL_REGISTRY_OPTIONAL_STRINGS = [
  'approvalMessage',
  'createdAt',
  'handlerPreview',
  'reuseHint',
  'extensionId',
  'extensionVersion',
] as const;

function toolRegistryEntry(value: unknown, method: string, path: string): ToolRegistryEntry {
  const record = object(value, method, path);
  const entry: ToolRegistryEntry = {
    name: string(record.name, method, `${path}.name`),
    description: string(record.description, method, `${path}.description`),
    source: toolRegistrySource(record.source, method, `${path}.source`),
  };
  for (const key of TOOL_REGISTRY_OPTIONAL_STRINGS) {
    if (record[key] !== undefined) entry[key] = string(record[key], method, `${path}.${key}`);
  }
  if (record.requiresApproval !== undefined) {
    entry.requiresApproval = boolean(record.requiresApproval, method, `${path}.requiresApproval`);
  }
  if (record.scope !== undefined) {
    entry.scope = toolRegistryScope(record.scope, method, `${path}.scope`);
  }
  if (record.disabled !== undefined) {
    entry.disabled = boolean(record.disabled, method, `${path}.disabled`);
  }
  if (record.schemaVersion !== undefined) {
    entry.schemaVersion = number(record.schemaVersion, method, `${path}.schemaVersion`);
  }
  return entry;
}

function toolRegistryDiagnostic(
  value: unknown,
  method: string,
  path: string
): GetToolsRegistryResult['diagnostics'][number] {
  const record = object(value, method, path);
  return {
    file: string(record.file, method, `${path}.file`),
    reason: string(record.reason, method, `${path}.reason`),
  };
}

function getToolsRegistryResult(
  value: unknown,
  method: string,
  path: string
): GetToolsRegistryResult {
  const record = object(value, method, path);
  return {
    tools: array(record.tools, method, `${path}.tools`, toolRegistryEntry),
    diagnostics: array(
      record.diagnostics,
      method,
      `${path}.diagnostics`,
      toolRegistryDiagnostic
    ),
  };
}

const AGENT_INFO_OPTIONAL_STRINGS = [
  'model',
  'source',
  'extensionId',
  'extensionVersion',
] as const;

function agentInfo(value: unknown, method: string, path: string): AgentInfo {
  const record = object(value, method, path);
  const agent: AgentInfo = {
    id: string(record.id, method, `${path}.id`),
    name: string(record.name, method, `${path}.name`),
    description: string(record.description, method, `${path}.description`),
    tools: array(record.tools, method, `${path}.tools`, string),
  };
  for (const key of AGENT_INFO_OPTIONAL_STRINGS) {
    if (record[key] !== undefined) agent[key] = string(record[key], method, `${path}.${key}`);
  }
  if (record.extensionScope !== undefined) {
    if (record.extensionScope !== 'user' && record.extensionScope !== 'project') {
      return invalid(method, `${path}.extensionScope`, 'user or project', record.extensionScope);
    }
    agent.extensionScope = record.extensionScope;
  }
  return agent;
}

function getSupportedAgentsResult(value: unknown, method: string, path: string): { agents: AgentInfo[] } {
  const record = object(value, method, path);
  return { agents: array(record.agents, method, `${path}.agents`, agentInfo) };
}

function setContextCompactResult(
  value: unknown,
  method: string,
  path: string
): SetContextCompactResult {
  const record = object(value, method, path);
  return { enabled: boolean(record.enabled, method, `${path}.enabled`) };
}

function browserCapabilitiesSetResult(
  value: unknown,
  method: string,
  path: string
): BrowserCapabilitiesSetResult {
  const record = object(value, method, path);
  if (record.protocolVersion !== 1 && record.protocolVersion !== 2) {
    return invalid(method, `${path}.protocolVersion`, '1 | 2', record.protocolVersion);
  }
  return {
    enabled: boolean(record.enabled, method, `${path}.enabled`),
    protocolVersion: record.protocolVersion,
    tools: array(record.tools, method, `${path}.tools`, string),
  };
}

// ============================================================================
// Swarm RPC Result Validators
// ============================================================================

const SWARM_MEMBER_STATES = new Set<string>(['waiting', 'working', 'stopped', 'killed']);
const SWARM_WORKSPACE_MODES = new Set<string>(['inherit', 'share', 'branch', 'zit']);
const SWARM_WORKER_EVENT_KINDS = new Set<string>(['tool', 'edit', 'thinking', 'status']);
const SWARM_BOARD_POST_KINDS = new Set<string>(['brief', 'post', 'system', 'status']);
const SWARM_ACTION_NAMES = new Set<string>([
  'status',
  'models',
  'add',
  'model',
  'kill',
  'title',
  'plan',
  'shutdown',
]);

function swarmMemberState(value: unknown, method: string, path: string): SwarmMemberState {
  if (typeof value === 'string' && SWARM_MEMBER_STATES.has(value)) {
    return value as SwarmMemberState;
  }
  return invalid(method, path, 'waiting | working | stopped | killed', value);
}

function swarmWorkspaceMode(value: unknown, method: string, path: string): SwarmWorkspaceMode {
  if (typeof value === 'string' && SWARM_WORKSPACE_MODES.has(value)) {
    return value as SwarmWorkspaceMode;
  }
  return invalid(method, path, 'inherit | share | branch | zit', value);
}

function swarmWorkerEvent(value: unknown, method: string, path: string): SwarmWorkerEvent {
  const record = object(value, method, path);
  if (typeof record.kind !== 'string' || !SWARM_WORKER_EVENT_KINDS.has(record.kind)) {
    return invalid(method, `${path}.kind`, 'tool | edit | thinking | status', record.kind);
  }
  return {
    id: string(record.id, method, `${path}.id`),
    timestamp: string(record.timestamp, method, `${path}.timestamp`),
    kind: record.kind as SwarmWorkerEventKind,
    text: string(record.text, method, `${path}.text`),
  };
}

function swarmMemberSnapshot(value: unknown, method: string, path: string): SwarmMemberSnapshot {
  const record = object(value, method, path);
  const member: SwarmMemberSnapshot = {
    name: string(record.name, method, `${path}.name`),
    addedBy: string(record.addedBy, method, `${path}.addedBy`),
    provider: string(record.provider, method, `${path}.provider`),
    model: string(record.model, method, `${path}.model`),
    state: swarmMemberState(record.state, method, `${path}.state`),
    workspaceMode: swarmWorkspaceMode(record.workspaceMode, method, `${path}.workspaceMode`),
    workspacePath: string(record.workspacePath, method, `${path}.workspacePath`),
    runId: string(record.runId, method, `${path}.runId`),
    turnsCompleted: number(record.turnsCompleted, method, `${path}.turnsCompleted`),
    tokensUsed: number(record.tokensUsed, method, `${path}.tokensUsed`),
    costUsd: number(record.costUsd, method, `${path}.costUsd`),
    pendingMentions: number(record.pendingMentions, method, `${path}.pendingMentions`),
    liveEvents: array(record.liveEvents, method, `${path}.liveEvents`, swarmWorkerEvent),
    createdAt: string(record.createdAt, method, `${path}.createdAt`),
    updatedAt: string(record.updatedAt, method, `${path}.updatedAt`),
  };
  if (record.budgetExceeded !== undefined) {
    member.budgetExceeded = boolean(record.budgetExceeded, method, `${path}.budgetExceeded`);
  }
  if (record.zitWorkspaceId !== undefined) {
    member.zitWorkspaceId = string(record.zitWorkspaceId, method, `${path}.zitWorkspaceId`);
  }
  if (record.lastActivity !== undefined) {
    member.lastActivity = string(record.lastActivity, method, `${path}.lastActivity`);
  }
  if (record.lastError !== undefined) {
    member.lastError = string(record.lastError, method, `${path}.lastError`);
  }
  return member;
}

function swarmBoardPost(value: unknown, method: string, path: string): SwarmBoardPost {
  const record = object(value, method, path);
  if (typeof record.kind !== 'string' || !SWARM_BOARD_POST_KINDS.has(record.kind)) {
    return invalid(method, `${path}.kind`, 'brief | post | system | status', record.kind);
  }
  return {
    id: string(record.id, method, `${path}.id`),
    seq: number(record.seq, method, `${path}.seq`),
    author: string(record.author, method, `${path}.author`),
    mentions: array(record.mentions, method, `${path}.mentions`, string),
    body: string(record.body, method, `${path}.body`),
    timestamp: string(record.timestamp, method, `${path}.timestamp`),
    kind: record.kind as SwarmBoardPostKind,
  };
}

function swarmPlanThread(value: unknown, method: string, path: string): SwarmPlanThread {
  const record = object(value, method, path);
  return {
    id: string(record.id, method, `${path}.id`),
    title: string(record.title, method, `${path}.title`),
    goal: string(record.goal, method, `${path}.goal`),
    tasks: array(record.tasks, method, `${path}.tasks`, string),
  };
}

function swarmPlan(value: unknown, method: string, path: string): SwarmPlan {
  const record = object(value, method, path);
  const goal = object(record.goal, method, `${path}.goal`);
  return {
    goal: {
      title: string(goal.title, method, `${path}.goal.title`),
      line: string(goal.line, method, `${path}.goal.line`),
    },
    tasks: stringRecord(record.tasks, method, `${path}.tasks`),
    threads: array(record.threads, method, `${path}.threads`, swarmPlanThread),
  };
}

function swarmBudgetConfig(value: unknown, method: string, path: string): SwarmBudgetConfig {
  const record = object(value, method, path);
  const budget: SwarmBudgetConfig = {};
  if (record.maxTokens !== undefined) {
    budget.maxTokens = number(record.maxTokens, method, `${path}.maxTokens`);
  }
  if (record.maxCostUsd !== undefined) {
    budget.maxCostUsd = number(record.maxCostUsd, method, `${path}.maxCostUsd`);
  }
  if (record.perWorkerMaxTokens !== undefined) {
    budget.perWorkerMaxTokens = number(
      record.perWorkerMaxTokens,
      method,
      `${path}.perWorkerMaxTokens`
    );
  }
  if (record.perWorkerMaxCostUsd !== undefined) {
    budget.perWorkerMaxCostUsd = number(
      record.perWorkerMaxCostUsd,
      method,
      `${path}.perWorkerMaxCostUsd`
    );
  }
  return budget;
}

function swarmSnapshot(value: unknown, method: string, path: string): SwarmSnapshot {
  const record = object(value, method, path);
  const snapshot: SwarmSnapshot = {
    active: boolean(record.active, method, `${path}.active`),
    id: string(record.id, method, `${path}.id`),
    title: string(record.title, method, `${path}.title`),
    coordinatorProvider: string(record.coordinatorProvider, method, `${path}.coordinatorProvider`),
    coordinatorModel: string(record.coordinatorModel, method, `${path}.coordinatorModel`),
    members: array(record.members, method, `${path}.members`, swarmMemberSnapshot),
    board: array(record.board, method, `${path}.board`, swarmBoardPost),
    totalTokensUsed: number(record.totalTokensUsed, method, `${path}.totalTokensUsed`),
    totalCostUsd: number(record.totalCostUsd, method, `${path}.totalCostUsd`),
    updatedAt: number(record.updatedAt, method, `${path}.updatedAt`),
  };
  if (record.plan !== undefined) {
    snapshot.plan = swarmPlan(record.plan, method, `${path}.plan`);
  }
  if (record.budget !== undefined) {
    snapshot.budget = swarmBudgetConfig(record.budget, method, `${path}.budget`);
  }
  if (record.budgetExceeded !== undefined) {
    snapshot.budgetExceeded = boolean(record.budgetExceeded, method, `${path}.budgetExceeded`);
  }
  if (record.defaultZit !== undefined) {
    snapshot.defaultZit = boolean(record.defaultZit, method, `${path}.defaultZit`);
  }
  return snapshot;
}

function swarmActionResult(value: unknown, method: string, path: string): SwarmActionResult {
  const record = object(value, method, path);
  if (typeof record.action !== 'string' || !SWARM_ACTION_NAMES.has(record.action)) {
    return invalid(
      method,
      `${path}.action`,
      'status | models | add | model | kill | title | plan | shutdown',
      record.action
    );
  }
  const result: SwarmActionResult = {
    ok: boolean(record.ok, method, `${path}.ok`),
    action: record.action as SwarmActionName,
    summary: string(record.summary, method, `${path}.summary`),
  };
  if (record.data !== undefined) {
    result.data = object(record.data, method, `${path}.data`);
  }
  return result;
}

function swarmDiffEntry(value: unknown, method: string, path: string): SwarmDiffResult {
  const record = object(value, method, path);
  return {
    worker: string(record.worker, method, `${path}.worker`),
    workspaceMode: swarmWorkspaceMode(record.workspaceMode, method, `${path}.workspaceMode`),
    workspacePath: string(record.workspacePath, method, `${path}.workspacePath`),
    stat: string(record.stat, method, `${path}.stat`),
    diff: string(record.diff, method, `${path}.diff`),
    hasChanges: boolean(record.hasChanges, method, `${path}.hasChanges`),
  };
}

function swarmDiffResult(value: unknown, method: string, path: string): SwarmDiffResult[] {
  return array(value, method, path, swarmDiffEntry);
}

function swarmMergeResult(value: unknown, method: string, path: string): SwarmMergeResult {
  const record = object(value, method, path);
  if (record.backend !== 'worktree' && record.backend !== 'zit') {
    return invalid(method, `${path}.backend`, 'worktree | zit', record.backend);
  }
  const result: SwarmMergeResult = {
    ok: boolean(record.ok, method, `${path}.ok`),
    worker: string(record.worker, method, `${path}.worker`),
    merged: boolean(record.merged, method, `${path}.merged`),
    backend: record.backend as SwarmMergeBackend,
    summary: string(record.summary, method, `${path}.summary`),
  };
  if (record.changeId !== undefined) {
    result.changeId = record.changeId === null
      ? null
      : string(record.changeId, method, `${path}.changeId`);
  }
  if (record.conflicts !== undefined) {
    result.conflicts = array(record.conflicts, method, `${path}.conflicts`, string);
  }
  if (record.testOutput !== undefined) {
    result.testOutput = string(record.testOutput, method, `${path}.testOutput`);
  }
  return result;
}

function swarmShutdownResult(value: unknown, method: string, path: string): SwarmShutdownResult {
  const record = object(value, method, path);
  return { success: boolean(record.success, method, `${path}.success`) };
}

// ============================================================================
// Dream RPC Result Validators
// ============================================================================

const DREAM_STATES = new Set<string>([
  'disabled',
  'armed',
  'gathering',
  'reflecting',
  'saving',
  'cooldown',
]);
const DREAM_FOCUSES = new Set<string>(['last-change', 'repository']);
const DREAM_LENSES = new Set<string>(['change', 'user-learning', 'health', 'instructions']);

function dreamState(value: unknown, method: string, path: string): DreamState {
  if (typeof value === 'string' && DREAM_STATES.has(value)) {
    return value as DreamState;
  }
  return invalid(method, path, 'disabled | armed | gathering | reflecting | saving | cooldown', value);
}

function dreamFocus(value: unknown, method: string, path: string): DreamFocus {
  if (typeof value === 'string' && DREAM_FOCUSES.has(value)) {
    return value as DreamFocus;
  }
  return invalid(method, path, 'last-change | repository', value);
}

function dreamLensId(value: unknown, method: string, path: string): DreamLensId {
  if (typeof value === 'string' && DREAM_LENSES.has(value)) {
    return value as DreamLensId;
  }
  return invalid(method, path, 'change | user-learning | health | instructions', value);
}

function dreamConfidence(value: unknown, method: string, path: string): DreamConfidence {
  if (value === 'high' || value === 'medium') return value;
  return invalid(method, path, 'high | medium', value);
}

function dreamEvidenceAnchor(value: unknown, method: string, path: string): DreamEvidenceAnchor {
  const record = object(value, method, path);
  const anchor: DreamEvidenceAnchor = {
    file: string(record.file, method, `${path}.file`),
  };
  if (record.line !== undefined) {
    anchor.line = number(record.line, method, `${path}.line`);
  }
  if (record.commitSha !== undefined) {
    anchor.commitSha = string(record.commitSha, method, `${path}.commitSha`);
  }
  return anchor;
}

function dreamCycleSummary(value: unknown, method: string, path: string): DreamCycleSummary {
  const record = object(value, method, path);
  const summary: DreamCycleSummary = {
    startedAt: string(record.startedAt, method, `${path}.startedAt`),
    finishedAt: string(record.finishedAt, method, `${path}.finishedAt`),
    interrupted: boolean(record.interrupted, method, `${path}.interrupted`),
    savedCount: number(record.savedCount, method, `${path}.savedCount`),
    savedIds: array(record.savedIds, method, `${path}.savedIds`, string),
    focus: dreamFocus(record.focus, method, `${path}.focus`),
  };
  if (record.error !== undefined) {
    summary.error = string(record.error, method, `${path}.error`);
  }
  return summary;
}

function dreamLiveInsight(value: unknown, method: string, path: string): DreamLiveInsight {
  const record = object(value, method, path);
  const insight: DreamLiveInsight = {
    content: string(record.content, method, `${path}.content`),
  };
  if (record.confidence !== undefined) {
    insight.confidence = dreamConfidence(record.confidence, method, `${path}.confidence`);
  }
  if (record.anchors !== undefined) {
    insight.anchors = array(record.anchors, method, `${path}.anchors`, dreamEvidenceAnchor);
  }
  return insight;
}

function dreamSnapshot(value: unknown, method: string, path: string): DreamSnapshot {
  const record = object(value, method, path);
  const snapshot: DreamSnapshot = {
    state: dreamState(record.state, method, `${path}.state`),
    enabled: boolean(record.enabled, method, `${path}.enabled`),
    idleTimeoutMs: number(record.idleTimeoutMs, method, `${path}.idleTimeoutMs`),
    isDreaming: boolean(record.isDreaming, method, `${path}.isDreaming`),
    lastActivityAt: number(record.lastActivityAt, method, `${path}.lastActivityAt`),
    totalSavedInSession: number(record.totalSavedInSession, method, `${path}.totalSavedInSession`),
    dreamsToday: number(record.dreamsToday, method, `${path}.dreamsToday`),
    maxDreamsPerDay: number(record.maxDreamsPerDay, method, `${path}.maxDreamsPerDay`),
    unreviewedCount: number(record.unreviewedCount, method, `${path}.unreviewedCount`),
    activeLenses: array(record.activeLenses, method, `${path}.activeLenses`, dreamLensId),
  };
  if (record.lastDream !== undefined) {
    snapshot.lastDream = dreamCycleSummary(record.lastDream, method, `${path}.lastDream`);
  }
  if (record.activityLog !== undefined) {
    snapshot.activityLog = array(record.activityLog, method, `${path}.activityLog`, string);
  }
  if (record.liveInsights !== undefined) {
    snapshot.liveInsights = array(
      record.liveInsights,
      method,
      `${path}.liveInsights`,
      dreamLiveInsight
    );
  }
  return snapshot;
}

function dreamNowResult(value: unknown, method: string, path: string): DreamNowResult {
  const record = object(value, method, path);
  return {
    summary: record.summary === null
      ? null
      : dreamCycleSummary(record.summary, method, `${path}.summary`),
    snapshot: dreamSnapshot(record.snapshot, method, `${path}.snapshot`),
  };
}

function dreamReviewEntry(value: unknown, method: string, path: string): DreamReviewEntry {
  const record = object(value, method, path);
  const entry: DreamReviewEntry = {
    id: string(record.id, method, `${path}.id`),
    content: string(record.content, method, `${path}.content`),
    tags: array(record.tags, method, `${path}.tags`, string),
    anchors: array(record.anchors, method, `${path}.anchors`, dreamEvidenceAnchor),
    stale: boolean(record.stale, method, `${path}.stale`),
    createdAt: string(record.createdAt, method, `${path}.createdAt`),
    updatedAt: string(record.updatedAt, method, `${path}.updatedAt`),
  };
  if (record.commitSha !== undefined) {
    entry.commitSha = string(record.commitSha, method, `${path}.commitSha`);
  }
  if (record.confidence !== undefined) {
    entry.confidence = dreamConfidence(record.confidence, method, `${path}.confidence`);
  }
  if (record.staleReason !== undefined) {
    entry.staleReason = string(record.staleReason, method, `${path}.staleReason`);
  }
  return entry;
}

function dreamReviewResult(value: unknown, method: string, path: string): DreamReviewResult {
  const record = object(value, method, path);
  return {
    entries: array(record.entries, method, `${path}.entries`, dreamReviewEntry),
    snapshot: dreamSnapshot(record.snapshot, method, `${path}.snapshot`),
  };
}

function dreamKeepOrDismissResult(
  value: unknown,
  method: string,
  path: string
): DreamKeepResult | DreamDismissResult {
  const record = object(value, method, path);
  return {
    success: boolean(record.success, method, `${path}.success`),
    id: string(record.id, method, `${path}.id`),
    snapshot: dreamSnapshot(record.snapshot, method, `${path}.snapshot`),
  };
}

function dreamPruneResult(value: unknown, method: string, path: string): DreamPruneResult {
  const record = object(value, method, path);
  return {
    expiredCount: number(record.expiredCount, method, `${path}.expiredCount`),
    expiredIds: array(record.expiredIds, method, `${path}.expiredIds`, string),
    snapshot: dreamSnapshot(record.snapshot, method, `${path}.snapshot`),
  };
}

/** Non-throwing SwarmSnapshot parser shared with streaming `autohand.swarmUpdate`. */
export function tryParseSwarmSnapshot(value: unknown): SwarmSnapshot | undefined {
  try {
    return swarmSnapshot(value, 'autohand.swarmUpdate', '$.snapshot');
  } catch {
    return undefined;
  }
}

/** Non-throwing DreamSnapshot parser shared with streaming `autohand.dreamUpdate`. */
export function tryParseDreamSnapshot(value: unknown): DreamSnapshot | undefined {
  try {
    return dreamSnapshot(value, 'autohand.dreamUpdate', '$.snapshot');
  } catch {
    return undefined;
  }
}

interface ExtensionRpcResultMap {
  'autohand.permissionAcknowledged': PermissionAcknowledgedResult;
  'autohand.directoryAccessResponse': DirectoryAccessResponseResult;
  'autohand.directoryAccessAcknowledged': DirectoryAccessAcknowledgedResult;
  'autohand.changesDecision': ChangesDecisionResult;
  'autohand.getHistory': GetHistoryResult;
  'autohand.getSession': GetSessionResult;
  'autohand.session.attach': SessionAttachResult;
  'autohand.yoloSet': YoloSetResult;
  'autohand.yolo.set': YoloSetResult;
  'autohand.mcp.setVscodeTools': McpSetVscodeToolsResult;
  'autohand.mcp.invokeResponse': McpInvokeResponseResult;
  'autohand.learn.recommend': LearnRecommendResult;
  'autohand.learn.update': LearnUpdateResult;
  'autohand.learn.generate': LearnGenerateResult;
  'autohand.getToolsRegistry': GetToolsRegistryResult;
  'autohand.getSupportedAgents': { agents: AgentInfo[] };
  'autohand.setContextCompact': SetContextCompactResult;
  'autohand.browserCapabilities.set': BrowserCapabilitiesSetResult;
  'autohand.swarm.status': SwarmSnapshot;
  'autohand.swarm.start': SwarmSnapshot;
  'autohand.swarm.action': SwarmActionResult;
  'autohand.swarm.post': SwarmBoardPost;
  'autohand.swarm.diff': SwarmDiffResult[];
  'autohand.swarm.merge': SwarmMergeResult;
  'autohand.swarm.shutdown': SwarmShutdownResult;
  'autohand.dream.status': DreamSnapshot;
  'autohand.dream.now': DreamNowResult;
  'autohand.dream.review': DreamReviewResult;
  'autohand.dream.keep': DreamKeepResult;
  'autohand.dream.dismiss': DreamDismissResult;
  'autohand.dream.prune': DreamPruneResult;
  'autohand.dream.config': DreamSnapshot;
}

export type ExtensionRpcMethod = keyof ExtensionRpcResultMap;

const validators: {
  readonly [Method in ExtensionRpcMethod]: ResultValidator<ExtensionRpcResultMap[Method]>;
} = {
  'autohand.permissionAcknowledged': (value, path) =>
    permissionAcknowledgedResult(value, 'autohand.permissionAcknowledged', path),
  'autohand.directoryAccessResponse': (value, path) =>
    directoryAccessResponseResult(value, 'autohand.directoryAccessResponse', path),
  'autohand.directoryAccessAcknowledged': (value, path) =>
    directoryAccessAcknowledgedResult(value, 'autohand.directoryAccessAcknowledged', path),
  'autohand.changesDecision': (value, path) =>
    changesDecisionResult(value, 'autohand.changesDecision', path),
  'autohand.getHistory': (value, path) =>
    getHistoryResult(value, 'autohand.getHistory', path),
  'autohand.getSession': (value, path) =>
    getSessionResult(value, 'autohand.getSession', path),
  'autohand.session.attach': (value, path) =>
    sessionAttachResult(value, 'autohand.session.attach', path),
  'autohand.yoloSet': (value, path) =>
    yoloSetResult(value, 'autohand.yoloSet', path),
  'autohand.yolo.set': (value, path) =>
    yoloSetResult(value, 'autohand.yolo.set', path),
  'autohand.mcp.setVscodeTools': (value, path) =>
    mcpSetVscodeToolsResult(value, 'autohand.mcp.setVscodeTools', path),
  'autohand.mcp.invokeResponse': (value, path) =>
    mcpInvokeResponseResult(value, 'autohand.mcp.invokeResponse', path),
  'autohand.learn.recommend': (value, path) =>
    learnRecommendResult(value, 'autohand.learn.recommend', path),
  'autohand.learn.update': (value, path) =>
    learnUpdateResult(value, 'autohand.learn.update', path),
  'autohand.learn.generate': (value, path) =>
    learnGenerateResult(value, 'autohand.learn.generate', path),
  'autohand.getToolsRegistry': (value, path) =>
    getToolsRegistryResult(value, 'autohand.getToolsRegistry', path),
  'autohand.getSupportedAgents': (value, path) =>
    getSupportedAgentsResult(value, 'autohand.getSupportedAgents', path),
  'autohand.setContextCompact': (value, path) =>
    setContextCompactResult(value, 'autohand.setContextCompact', path),
  'autohand.browserCapabilities.set': (value, path) =>
    browserCapabilitiesSetResult(value, 'autohand.browserCapabilities.set', path),
  'autohand.swarm.status': (value, path) =>
    swarmSnapshot(value, 'autohand.swarm.status', path),
  'autohand.swarm.start': (value, path) =>
    swarmSnapshot(value, 'autohand.swarm.start', path),
  'autohand.swarm.action': (value, path) =>
    swarmActionResult(value, 'autohand.swarm.action', path),
  'autohand.swarm.post': (value, path) =>
    swarmBoardPost(value, 'autohand.swarm.post', path),
  'autohand.swarm.diff': (value, path) =>
    swarmDiffResult(value, 'autohand.swarm.diff', path),
  'autohand.swarm.merge': (value, path) =>
    swarmMergeResult(value, 'autohand.swarm.merge', path),
  'autohand.swarm.shutdown': (value, path) =>
    swarmShutdownResult(value, 'autohand.swarm.shutdown', path),
  'autohand.dream.status': (value, path) =>
    dreamSnapshot(value, 'autohand.dream.status', path),
  'autohand.dream.now': (value, path) =>
    dreamNowResult(value, 'autohand.dream.now', path),
  'autohand.dream.review': (value, path) =>
    dreamReviewResult(value, 'autohand.dream.review', path),
  'autohand.dream.keep': (value, path) =>
    dreamKeepOrDismissResult(value, 'autohand.dream.keep', path),
  'autohand.dream.dismiss': (value, path) =>
    dreamKeepOrDismissResult(value, 'autohand.dream.dismiss', path),
  'autohand.dream.prune': (value, path) =>
    dreamPruneResult(value, 'autohand.dream.prune', path),
  'autohand.dream.config': (value, path) =>
    dreamSnapshot(value, 'autohand.dream.config', path),
};

export function validateExtensionRpcResult<Method extends ExtensionRpcMethod>(
  method: Method,
  value: unknown
): ExtensionRpcResultMap[Method] {
  return validators[method](value, '$');
}
