/**
 * JSON-RPC client for communicating with the CLI
 * 
 * Provides a high-level API for sending JSON-RPC requests to the Autohand CLI
 * and receiving responses and notifications. This class handles the low-level
 * protocol details including request/response matching, event streaming,
 * and notification routing.
 * 
 * @example
 * ```typescript
 * const client = new RPCClient({
 *   cwd: '/path/to/project',
 *   debug: true,
 * });
 * 
 * await client.start();
 * const result = await client.prompt({ message: 'Hello' });
 * await client.stop();
 * ```
 * 
 * @internal
 */

import os from 'os';
import path from 'path';
import { BoundedRingQueue, FastQueue } from '../transport/line-reader.js';
import { Transport, type TransportOptions } from '../transport/transport.js';
import {
  ActiveAgentRegistryReader,
  SessionAwarenessMonitor,
  validateSessionAwarenessTier,
} from '../session/index.js';
import type {
  AbortParams,
  AbortResult,
  ActiveAgentRecord,
  AddHookParams,
  AddHookResult,
  AgentEndEvent,
  AgentStartEvent,
  AutomodeCancelParams,
  AutomodeGetLogParams,
  AutomodeGetLogResult,
  AutomodeOperationResult,
  AutomodeStartParams,
  AutomodeStartResult,
  AutomodeStatusResult,
  AutoresearchCompareParams,
  AutoresearchCompareResult,
  AutoresearchHistoryResult,
  AutoresearchLifecycleEvent,
  AutoresearchOperationEvent,
  AutoresearchParetoResult,
  AutoresearchPinParams,
  AutoresearchPinResult,
  AutoresearchPruneParams,
  AutoresearchPruneResult,
  AutoresearchReplayParams,
  AutoresearchReplayResult,
  AutoresearchRescoreParams,
  AutoresearchRescoreResult,
  AutoresearchStartParams,
  AutoresearchStartResult,
  AutoresearchStatusResult,
  AutoresearchStopResult,
  BrowserCapabilitiesSetParams,
  BrowserCapabilitiesSetResult,
  BrowserHandoffAttachParams,
  BrowserHandoffAttachResult,
  BrowserHandoffCreateParams,
  BrowserHandoffCreateResult,
  ChangesDecisionParams,
  ChangesDecisionResult,
  ContextUsage,
  CreateGoalParams,
  DirectoryAccessAcknowledgedParams,
  DirectoryAccessAcknowledgedResult,
  DirectoryAccessResponseParams,
  DirectoryAccessResponseResult,
  DreamConfigParams,
  DreamDismissParams,
  DreamDismissResult,
  DreamKeepParams,
  DreamKeepResult,
  DreamNowResult,
  DreamPruneResult,
  DreamReviewParams,
  DreamReviewResult,
  DreamSnapshot,
  ErrorEvent,
  GetHistoryParams,
  GetHistoryResult,
  GetHooksResult,
  GetMessagesParams,
  GetMessagesResult,
  GetSessionParams,
  GetSessionResult,
  GetSkillsRegistryParams,
  GetSkillsRegistryResult,
  GetStateParams,
  GetStateResult,
  GetToolsRegistryResult,
  GoalMutationRpcResult,
  GoalSnapshotResult,
  GoalTemplatesResult,
  InstallSkillParams,
  InstallSkillResult,
  JsonRpcParams,
  JsonRpcProtocolError,
  LearnGenerateParams,
  LearnGenerateResult,
  LearnRecommendParams,
  LearnRecommendResult,
  LearnUpdateResult,
  LegacyPermissionMode,
  McpGetServerConfigsResult,
  McpInvokeResponseParams,
  McpInvokeResponseResult,
  McpListServersResult,
  McpListToolsParams,
  McpListToolsResult,
  McpSetVscodeToolsParams,
  McpSetVscodeToolsResult,
  MessageEndEvent,
  MessageUpdateEvent,
  PermissionAcknowledgedParams,
  PermissionAcknowledgedResult,
  PermissionDecision,
  PermissionMode,
  PermissionRequestEvent,
  PermissionResponseParams,
  PlanModeSetResult,
  PromptResult,
  QueueGoalParams,
  RemoveHookParams,
  RemoveHookResult,
  ResetResult,
  RpcPromptParams,
  SDKConfig,
  SDKEvent,
  SessionAttachParams,
  SessionAttachResult,
  SetContextCompactParams,
  SetContextCompactResult,
  SkillReference,
  StepDecisionParams,
  StepDecisionResult,
  SwarmActionParams,
  SwarmActionResult,
  SwarmBoardPost,
  SwarmDiffParams,
  SwarmDiffResult,
  SwarmMergeParams,
  SwarmMergeResult,
  SwarmPostParams,
  SwarmShutdownResult,
  SwarmSnapshot,
  SwarmStartParams,
  TestHookParams,
  TestHookResult,
  ToggleHookParams,
  ToggleHookResult,
  ToolEndEvent,
  ToolStartEvent,
  TurnEndEvent,
  UpdateGoalParams,
  WireNotification,
  YoloSetParams,
  YoloSetResult,
} from '../types/index.js';
import {
  detectProviderFromModel,
  getSkillName,
  getSkillPath,
  validateProviderConfig,
} from '../types/index.js';
import { validateSessionControlRpcResult } from '../validation/session-control-rpc-results.js';
import { validateExtensionRpcResult } from '../validation/extension-rpc-results.js';
import {
  parseStepEndEvent,
  validateStepDecisionResult,
} from '../validation/step-control.js';
import {
  parseAutomodeCompleteEvent,
  parseAutomodeErrorEvent,
  parseAutomodeIterationEvent,
  parseDreamUpdateEvent,
  parseHookComputerUseErrorEvent,
  parseHookComputerUseProgressEvent,
  parseHookComputerUseStartEvent,
  parseHookComputerUseStopEvent,
  parseHookContextCompactedEvent,
  parseHookContextCriticalEvent,
  parseHookContextOverflowEvent,
  parseHookContextWarningEvent,
  parseHookFileModifiedEvent,
  parseHookNotificationEvent,
  parseHookPermissionRequestEvent,
  parseHookPostResponseEvent,
  parseHookPostToolEvent,
  parseHookPrePromptEvent,
  parseHookPreToolEvent,
  parseHookProgramStatusEvent,
  parseHookRateLimitEvent,
  parseHookReviewCompletedEvent,
  parseHookReviewEndEvent,
  parseHookReviewFailedEvent,
  parseHookReviewPausedEvent,
  parseHookReviewStartEvent,
  parseHookSessionEndEvent,
  parseHookSessionErrorEvent,
  parseHookSessionStartEvent,
  parseHookStopEvent,
  parseHookSubagentCancelRequestedEvent,
  parseHookSubagentMessageEvent,
  parseHookSubagentProgressEvent,
  parseHookSubagentStartEvent,
  parseHookSubagentStopEvent,
  parseLearnProgressEvent,
  parseMcpInvokeRequestEvent,
  parseMcpToolsChangedEvent,
  parsePeerUpdateEvent,
  parsePingEvent,
  parseResourceUpdateEvent,
  parseScheduleTriggeredEvent,
  parseSkillAttachmentEvent,
  parseSwarmUpdateEvent,
  parseUpdateAvailableEvent,
} from '../validation/extension-notifications.js';

function scopedDecision(
  allowed: boolean,
  remember: boolean | undefined
): PermissionDecision {
  if (allowed) {
    return remember === true ? 'allow_session' : 'allow_once';
  }
  return remember === true ? 'deny_session' : 'deny_once';
}

function normalizePermissionResponse(params: PermissionResponseParams): PermissionResponseParams {
  if (params.decision === 'allow') {
    return {
      ...params,
      decision: scopedDecision(true, params.remember),
    };
  }

  if (params.decision === 'deny') {
    return {
      ...params,
      decision: scopedDecision(false, params.remember),
    };
  }

  if (params.decision === undefined && params.allowed !== undefined && params.remember === true) {
    return {
      ...params,
      decision: scopedDecision(params.allowed, params.remember),
    };
  }

  return params;
}

function toGoalRpcParams(
  params: CreateGoalParams | UpdateGoalParams
): Record<string, string | number | null> {
  const rpcParams: Record<string, string | number | null> = {};
  if (params.objective !== undefined) rpcParams.objective = params.objective;
  if ('status' in params && params.status !== undefined) rpcParams.status = params.status;
  if (params.tokenBudget !== undefined) rpcParams.token_budget = params.tokenBudget;
  if (params.timeBudgetSeconds !== undefined) rpcParams.time_budget_seconds = params.timeBudgetSeconds;
  if (params.minTokensBeforeWrapUp !== undefined) {
    rpcParams.min_tokens_before_wrap_up = params.minTokensBeforeWrapUp;
  }
  if (params.minTimeSecondsBeforeWrapUp !== undefined) {
    rpcParams.min_time_seconds_before_wrap_up = params.minTimeSecondsBeforeWrapUp;
  }
  return rpcParams;
}

function assertNonBlank(value: string, fieldName: string): void {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`${fieldName} must be a non-empty string.`);
  }
}

export function normalizeContextUsage(raw: unknown): ContextUsage {
  const record = typeof raw === 'object' && raw !== null && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
  const num = (value: unknown, fallback = 0): number =>
    typeof value === 'number' && Number.isFinite(value) ? value : fallback;

  const systemPrompt = num(record.systemPrompt);
  const tools = num(record.tools);
  const messages = num(record.messages);
  const mcpTools = num(record.mcpTools);
  const memoryFiles = num(record.memoryFiles);
  const total = typeof record.total === 'number' && Number.isFinite(record.total)
    ? record.total
    : typeof record.tokens === 'number' && Number.isFinite(record.tokens)
      ? record.tokens
      : systemPrompt + tools + messages + mcpTools + memoryFiles;

  const contextWindow = typeof record.contextWindow === 'number' && Number.isFinite(record.contextWindow)
    ? record.contextWindow
    : typeof record.limit === 'number' && Number.isFinite(record.limit)
      ? record.limit
      : undefined;

  const usagePercent = typeof record.usagePercent === 'number' && Number.isFinite(record.usagePercent)
    ? record.usagePercent
    : typeof record.percentage === 'number' && Number.isFinite(record.percentage)
      ? record.percentage <= 1 ? record.percentage * 100 : record.percentage
      : contextWindow !== undefined && contextWindow > 0
        ? (total / contextWindow) * 100
        : undefined;

  const isWarning = typeof record.isWarning === 'boolean'
    ? record.isWarning
    : typeof record.warning === 'boolean'
      ? record.warning
      : undefined;

  const isCritical = typeof record.isCritical === 'boolean'
    ? record.isCritical
    : undefined;

  const percentage = typeof record.percentage === 'number' && Number.isFinite(record.percentage)
    ? record.percentage
    : usagePercent !== undefined
      ? Number((usagePercent / 100).toPrecision(12))
      : 0;

  const normalized: ContextUsage = {
    systemPrompt,
    tools,
    messages,
    mcpTools,
    memoryFiles,
    total,
    tokens: typeof record.tokens === 'number' && Number.isFinite(record.tokens) ? record.tokens : total,
    limit: typeof record.limit === 'number' && Number.isFinite(record.limit) ? record.limit : (contextWindow ?? 0),
    percentage,
    warning: typeof record.warning === 'boolean' ? record.warning : (isWarning ?? false),
  };

  if (contextWindow !== undefined) normalized.contextWindow = contextWindow;
  if (usagePercent !== undefined) normalized.usagePercent = usagePercent;
  if (isWarning !== undefined) normalized.isWarning = isWarning;
  if (isCritical !== undefined) normalized.isCritical = isCritical;

  return normalized;
}

type EventWaiter = (result: IteratorResult<SDKEvent>) => void;

interface EventSubscriber {
  queue: BoundedRingQueue<SDKEvent>;
  waiters: FastQueue<EventWaiter>;
  closed: boolean;
}

const MAX_EVENT_BACKLOG = 1_024;

const HOOK_NOTIFICATION_PARSERS: ReadonlyArray<readonly [
  method: string,
  parser: (params: unknown) => SDKEvent | undefined,
]> = [
  ['autohand.updateAvailable', parseUpdateAvailableEvent],
  ['autohand.swarmUpdate', parseSwarmUpdateEvent],
  ['autohand.dreamUpdate', parseDreamUpdateEvent],
  ['autohand.schedule.triggered', parseScheduleTriggeredEvent],
  ['autohand.skillAttachment', parseSkillAttachmentEvent],
  ['autohand.peerUpdate', parsePeerUpdateEvent],
  ['autohand.resourceUpdate', parseResourceUpdateEvent],
  ['autohand.ping', parsePingEvent],
  ['autohand.hook.programStatus', parseHookProgramStatusEvent],
  ['autohand.hook.preTool', parseHookPreToolEvent],
  ['autohand.hook.postTool', parseHookPostToolEvent],
  ['autohand.hook.fileModified', parseHookFileModifiedEvent],
  ['autohand.hook.prePrompt', parseHookPrePromptEvent],
  ['autohand.hook.postResponse', parseHookPostResponseEvent],
  ['autohand.hook.sessionError', parseHookSessionErrorEvent],
  ['autohand.hook.rateLimit', parseHookRateLimitEvent],
  ['autohand.hook.stop', parseHookStopEvent],
  ['autohand.hook.sessionStart', parseHookSessionStartEvent],
  ['autohand.hook.sessionEnd', parseHookSessionEndEvent],
  ['autohand.hook.subagentStart', parseHookSubagentStartEvent],
  ['autohand.hook.subagentProgress', parseHookSubagentProgressEvent],
  ['autohand.hook.subagentMessage', parseHookSubagentMessageEvent],
  ['autohand.hook.subagentCancelRequested', parseHookSubagentCancelRequestedEvent],
  ['autohand.hook.subagentStop', parseHookSubagentStopEvent],
  ['autohand.hook.computerUseStart', parseHookComputerUseStartEvent],
  ['autohand.hook.computerUseProgress', parseHookComputerUseProgressEvent],
  ['autohand.hook.computerUseError', parseHookComputerUseErrorEvent],
  ['autohand.hook.computerUseStop', parseHookComputerUseStopEvent],
  ['autohand.hook.reviewStart', parseHookReviewStartEvent],
  ['autohand.hook.reviewEnd', parseHookReviewEndEvent],
  ['autohand.hook.reviewPaused', parseHookReviewPausedEvent],
  ['autohand.hook.reviewFailed', parseHookReviewFailedEvent],
  ['autohand.hook.reviewCompleted', parseHookReviewCompletedEvent],
  ['autohand.hook.permissionRequest', parseHookPermissionRequestEvent],
  ['autohand.hook.notification', parseHookNotificationEvent],
  ['autohand.hook.contextCompacted', parseHookContextCompactedEvent],
  ['autohand.hook.contextOverflow', parseHookContextOverflowEvent],
  ['autohand.hook.contextWarning', parseHookContextWarningEvent],
  ['autohand.hook.contextCritical', parseHookContextCriticalEvent],
];

export class RPCClient {
  private transport: Transport;
  private readonly sessionAwareness: SessionAwarenessMonitor;
  private readonly eventBacklog = new BoundedRingQueue<SDKEvent>(MAX_EVENT_BACKLOG);
  private readonly eventSubscribers = new Set<EventSubscriber>();
  private eventStreamsClosed = false;

  /**
   * Create a new RPCClient instance
   * 
   * @param config - Configuration options for the client
   */
  constructor(config: SDKConfig = {}) {
    if (config.sessions?.awareness !== undefined) {
      validateSessionAwarenessTier(config.sessions.awareness);
    }
    // Detect provider from model ID if not explicitly set
    const detectedProvider = config.model !== undefined
      ? detectProviderFromModel(config.model)
      : undefined;
    const provider = config.provider ?? detectedProvider;

    // Validate provider-specific configuration if provider is set
    if (provider !== undefined) {
      validateProviderConfig(provider, config);
    }

    // Process skills - extract names from file paths and resolve references
    const skillSettings = Array.isArray(config.skills) ? undefined : config.skills;
    const skillRefs: SkillReference[] = config.skillRefs
      ?? (Array.isArray(config.skills) ? config.skills : skillSettings?.skills)
      ?? [];
    const processedSkills: string[] = [];
    const skillFilesToCopy: string[] = [];

    for (let i = 0; i < skillRefs.length; i += 1) {
      const ref = skillRefs[i];
      if (ref === undefined) continue;
      const name = getSkillName(ref);
      const skillPath = getSkillPath(ref);
      if (skillPath !== undefined) {
        skillFilesToCopy.push(skillPath);
      }
      processedSkills.push(name);
    }

    const transportOptions: TransportOptions = {};

    if (config.runSettings !== undefined) transportOptions.runSettings = config.runSettings;
    if (config.sdkSettingsVersion !== undefined) {
      transportOptions.sdkSettingsVersion = config.sdkSettingsVersion;
    }
    if (config.features !== undefined) transportOptions.features = config.features;
    if (config.cwd !== undefined) transportOptions.cwd = config.cwd;
    if (config.cliPath !== undefined) transportOptions.cliPath = config.cliPath;
    if (config.debug !== undefined) transportOptions.debug = config.debug;
    if (config.timeout !== undefined) transportOptions.timeout = config.timeout;
    if (config.autoMode !== undefined) transportOptions.autoMode = config.autoMode;
    if (config.unrestricted !== undefined) transportOptions.unrestricted = config.unrestricted;
    if (config.restricted !== undefined) transportOptions.restricted = config.restricted;
    if (config.plan !== undefined) transportOptions.plan = config.plan;
    if (config.autoSkill !== undefined) transportOptions.autoSkill = config.autoSkill;
    if (skillSettings?.autoSkill !== undefined) transportOptions.autoSkill = skillSettings.autoSkill;
    if (config.autoCommit !== undefined) transportOptions.autoCommit = config.autoCommit;
    if (config.contextCompact !== undefined) transportOptions.contextCompact = config.contextCompact;
    if (config.context?.contextCompact !== undefined) {
      transportOptions.contextCompact = config.context.contextCompact;
    }
    if (config.maxIterations !== undefined) transportOptions.maxIterations = config.maxIterations;
    if (config.maxRuntime !== undefined) transportOptions.maxRuntime = config.maxRuntime;
    if (config.maxRequests !== undefined) transportOptions.maxRequests = config.maxRequests;
    if (config.maxDuration !== undefined) transportOptions.maxDuration = config.maxDuration;
    if (config.maxDurationSeconds !== undefined) {
      transportOptions.maxDurationSeconds = config.maxDurationSeconds;
    }
    if (config.maxCost !== undefined) transportOptions.maxCost = config.maxCost;
    if (config.bare !== undefined) transportOptions.bare = config.bare;
    if (config.daemon !== undefined) transportOptions.daemon = config.daemon;
    if (config.noDaemon !== undefined) transportOptions.noDaemon = config.noDaemon;
    if (config.offline !== undefined) transportOptions.offline = config.offline;
    if (config.worktree !== undefined) transportOptions.worktree = config.worktree;
    if (config.clientContext !== undefined) transportOptions.clientContext = config.clientContext;
    if (config.allowedTools !== undefined) transportOptions.allowedTools = config.allowedTools;
    if (config.disallowedTools !== undefined) {
      transportOptions.disallowedTools = config.disallowedTools;
    }
    if (config.searchEngine !== undefined) transportOptions.searchEngine = config.searchEngine;
    if (config.profile !== undefined) transportOptions.profile = config.profile;
    if (config.set !== undefined) transportOptions.set = config.set;
    if (config.configOverrides !== undefined) {
      transportOptions.configOverrides = config.configOverrides;
    }
    if (config.settingOverrides !== undefined) {
      transportOptions.settingOverrides = config.settingOverrides;
    }
    if (config.dream !== undefined) transportOptions.dream = config.dream;
    if (config.browser !== undefined) transportOptions.browser = config.browser;
    if (config.syncSettings !== undefined) transportOptions.syncSettings = config.syncSettings;
    if (config.idleLogout !== undefined) transportOptions.idleLogout = config.idleLogout;
    if (config.fork !== undefined) transportOptions.fork = config.fork;
    if (config.displayLanguage !== undefined) transportOptions.displayLanguage = config.displayLanguage;
    if (config.sysPrompt !== undefined) transportOptions.sysPrompt = config.sysPrompt;
    if (config.systemPrompt !== undefined) transportOptions.sysPrompt = config.systemPrompt;
    if (config.systemPromptFile !== undefined) {
      transportOptions.systemPromptFile = config.systemPromptFile;
    }
    if (config.appendSysPrompt !== undefined) {
      transportOptions.appendSysPrompt = config.appendSysPrompt;
    }
    if (config.appendSystemPrompt !== undefined) {
      transportOptions.appendSysPrompt = config.appendSystemPrompt;
    }
    if (config.appendSystemPromptFile !== undefined) {
      transportOptions.appendSystemPromptFile = config.appendSystemPromptFile;
    }
    if (config.mcpConfig !== undefined) transportOptions.mcpConfig = config.mcpConfig;
    if (config.agents !== undefined) transportOptions.agents = config.agents;
    if (config.pluginDir !== undefined) transportOptions.pluginDir = config.pluginDir;
    if (config.model !== undefined) transportOptions.model = config.model;
    if (config.temperature !== undefined) transportOptions.temperature = config.temperature;
    if (config.yolo !== undefined) transportOptions.yolo = config.yolo;
    if (config.yoloTimeout !== undefined) transportOptions.yoloTimeout = config.yoloTimeout;
    if (config.additionalDirectories !== undefined) {
      transportOptions.addDir = config.additionalDirectories;
    }
    if (config.addDir !== undefined) transportOptions.addDir = config.addDir;
    if (config.extraArgs !== undefined) transportOptions.extraArgs = config.extraArgs;
    if (config.sessions?.awareness !== undefined) {
      transportOptions.sessionAwareness = config.sessions.awareness;
    }
    if (config.persistSession !== undefined) transportOptions.persistSession = config.persistSession;
    if (config.session?.persist !== undefined) transportOptions.persistSession = config.session.persist;
    if (config.session?.persistSession !== undefined) {
      transportOptions.persistSession = config.session.persistSession;
    }
    if (config.ephemeral !== undefined) transportOptions.ephemeral = config.ephemeral;
    if (config.session?.ephemeral !== undefined) {
      transportOptions.ephemeral = config.session.ephemeral;
    }
    if (config.sessionId !== undefined) transportOptions.sessionId = config.sessionId;
    if (config.session?.sessionId !== undefined) {
      transportOptions.sessionId = config.session.sessionId;
    }
    if (config.sdkSessionReference !== undefined) {
      transportOptions.sdkSessionReference = config.sdkSessionReference;
    }
    if (config.session?.sdkSessionReference !== undefined) {
      transportOptions.sdkSessionReference = config.session.sdkSessionReference;
    }
    if (config.sdkResumeLast !== undefined) transportOptions.sdkResumeLast = config.sdkResumeLast;
    if (config.session?.sdkResumeLast !== undefined) {
      transportOptions.sdkResumeLast = config.session.sdkResumeLast;
    }
    if (config.resume !== undefined) transportOptions.resume = config.resume;
    if (config.session?.resume !== undefined) transportOptions.resume = config.session.resume;
    if (config.continue !== undefined) transportOptions.continue = config.continue;
    if (config.session?.continue !== undefined) transportOptions.continue = config.session.continue;
    if (config.session?.sessionPath !== undefined) {
      transportOptions.sessionPath = config.session.sessionPath;
    }
    if (config.session?.autoSaveInterval !== undefined) {
      transportOptions.autoSaveInterval = config.session.autoSaveInterval;
    }
    if (config.agentsMd?.enabled !== undefined) {
      transportOptions.agentsMdEnable = config.agentsMd.enabled;
    }
    if (config.agentsMd?.enable !== undefined) {
      transportOptions.agentsMdEnable = config.agentsMd.enable;
    }
    if (config.agentsMd?.createDefault !== undefined) {
      transportOptions.agentsMdCreate = config.agentsMd.createDefault;
    }
    if (config.agentsMd?.create !== undefined) {
      transportOptions.agentsMdCreate = config.agentsMd.create;
    }
    if (config.agentsMd?.path !== undefined) transportOptions.agentsMdPath = config.agentsMd.path;
    if (config.agentsMd?.autoUpdate !== undefined) {
      transportOptions.agentsMdAutoUpdate = config.agentsMd.autoUpdate;
    }
    if (config.context?.maxTokens !== undefined) transportOptions.maxTokens = config.context.maxTokens;
    if (config.context?.compactThreshold !== undefined) {
      transportOptions.compressionThreshold = config.context.compactThreshold;
    }
    if (config.context?.compressionThreshold !== undefined) {
      transportOptions.compressionThreshold = config.context.compressionThreshold;
    }
    if (config.context?.summarizationThreshold !== undefined) {
      transportOptions.summarizationThreshold = config.context.summarizationThreshold;
    }
    if (processedSkills.length > 0) transportOptions.skills = processedSkills;
    if (skillFilesToCopy.length > 0) transportOptions.skillFiles = skillFilesToCopy;
    if (skillSettings?.sources !== undefined) transportOptions.skillSources = skillSettings.sources;
    if (skillSettings?.installMissing !== undefined) {
      transportOptions.installMissingSkills = skillSettings.installMissing;
    }
    if (provider !== undefined) transportOptions.provider = provider;
    if (config.apiKey !== undefined) transportOptions.apiKey = config.apiKey;
    if (config.baseUrl !== undefined) transportOptions.baseUrl = config.baseUrl;
    if (config.autohandAIPlan !== undefined) transportOptions.autohandAIPlan = config.autohandAIPlan;
    const reasoningEffort = config.reasoningEffort ?? config.effort;
    if (reasoningEffort !== undefined) transportOptions.reasoningEffort = reasoningEffort;
    if (config.openaiAuthMode !== undefined) transportOptions.openaiAuthMode = config.openaiAuthMode;
    if (config.chatgptAccessToken !== undefined) {
      transportOptions.chatgptAccessToken = config.chatgptAccessToken;
    }
    if (config.chatgptAccountId !== undefined) {
      transportOptions.chatgptAccountId = config.chatgptAccountId;
    }
    if (config.xaiAuthMode !== undefined) transportOptions.xaiAuthMode = config.xaiAuthMode;
    if (config.bedrockApiMode !== undefined) transportOptions.bedrockApiMode = config.bedrockApiMode;
    if (config.bedrockAuthMode !== undefined) {
      transportOptions.bedrockAuthMode = config.bedrockAuthMode;
    }
    if (config.bedrockRegion !== undefined) transportOptions.bedrockRegion = config.bedrockRegion;
    if (config.azureAuthMethod !== undefined) {
      transportOptions.azureAuthMethod = config.azureAuthMethod;
    }
    if (config.azureTenantId !== undefined) transportOptions.azureTenantId = config.azureTenantId;
    if (config.azureClientId !== undefined) transportOptions.azureClientId = config.azureClientId;
    if (config.azureClientSecret !== undefined) {
      transportOptions.azureClientSecret = config.azureClientSecret;
    }
    if (config.azureResourceName !== undefined) {
      transportOptions.azureResourceName = config.azureResourceName;
    }
    if (config.azureDeploymentName !== undefined) {
      transportOptions.azureDeploymentName = config.azureDeploymentName;
    }
    if (config.azureApiVersion !== undefined) {
      transportOptions.azureApiVersion = config.azureApiVersion;
    }
    if (config.port !== undefined) transportOptions.port = config.port;
    if (config.env !== undefined) transportOptions.env = config.env;
    if (config.envVars !== undefined) transportOptions.envVars = config.envVars;
    if (config.hooks?.enabled !== undefined) transportOptions.hooksEnabled = config.hooks.enabled;
    if (config.hooks?.hooks !== undefined) transportOptions.hooksDefinitions = config.hooks.hooks;

    this.transport = new Transport(transportOptions);
    const workspaceRoot = path.resolve(config.cwd ?? process.cwd());
    const autohandHome = config.envVars?.AUTOHAND_HOME
      ?? config.env?.AUTOHAND_HOME
      ?? process.env.AUTOHAND_HOME
      ?? path.join(os.homedir(), '.autohand');
    this.sessionAwareness = new SessionAwarenessMonitor({
      workspaceRoot,
      reader: new ActiveAgentRegistryReader(path.join(autohandHome, 'active-agents')),
      onEvent: (event) => this.queueEvent(event),
      onError: (error) => this.queueEvent({
        type: 'session_awareness_error',
        operation: error.operation,
        message: error.message,
        recoverable: true,
        timestamp: new Date().toISOString(),
      }),
    });
    this.transport.onTermination(() => {
      this.sessionAwareness.stop();
      this.closeEventStreams();
    });

    this.setupNotificationHandlers();
  }

  /** Observe every raw JSON-RPC notification without replacing typed handlers. */
  onNotification(callback: (notification: WireNotification) => void): () => void {
    return this.transport.observeNotifications(callback);
  }

  /** Return any pre-flight `id: null` JSON-RPC error emitted by the CLI process. */
  getLastProtocolError(): JsonRpcProtocolError | null {
    return this.transport.getLastProtocolError();
  }

  /** Drain stdout and return any pre-flight `id: null` JSON-RPC error emitted by the CLI process. */
  async awaitProtocolError(): Promise<JsonRpcProtocolError | null> {
    return this.transport.awaitProtocolError();
  }

  /**
   * Start the client and initialize the transport
   * 
   * @throws {Error} If the transport fails to start
   */
  async start(): Promise<void> {
    await this.transport.start();
    this.eventStreamsClosed = false;
    this.sessionAwareness.setOwnPid(this.transport.getProcessId());
    await this.sessionAwareness.start();
  }

  /**
   * Stop the client and close the transport
   */
  async stop(): Promise<void> {
    this.sessionAwareness.stop();
    try {
      await this.transport.stop();
    } finally {
      this.closeEventStreams();
    }
  }

  /**
   * Send a prompt to the agent
   * 
   * @param params - Prompt parameters including message and context
   * @returns Result indicating success
   */
  async prompt(params: RpcPromptParams): Promise<PromptResult> {
    return this.transport.request('autohand.prompt', params) as Promise<PromptResult>;
  }

  /**
   * Resolve a CLI tool-step boundary requested by a stopWhen-controlled prompt.
   */
  async stepDecision(params: StepDecisionParams): Promise<StepDecisionResult> {
    const result = await this.transport.request(
      'autohand.stepDecision',
      params
    );
    return validateStepDecisionResult(result);
  }

  /**
   * Abort the current operation
   * 
   * @param params - Optional abort parameters
   * @returns Result indicating success
   */
  async abort(params: AbortParams = {}): Promise<AbortResult> {
    return this.transport.request('autohand.abort', params) as Promise<AbortResult>;
  }

  /**
   * Reset the current conversation and begin a new CLI session.
   */
  async reset(): Promise<ResetResult> {
    const result = await this.transport.request('autohand.reset', {});
    return validateSessionControlRpcResult('autohand.reset', result);
  }

  /**
   * Get the current state
   * 
   * @param params - Optional state query parameters
   * @returns Current agent state
   */
  async getState(params: GetStateParams = {}): Promise<GetStateResult> {
    return this.transport.request('autohand.getState', params) as Promise<GetStateResult>;
  }

  /**
   * Return live Autohand sessions sharing this client's workspace.
   *
   * The current CLI session is excluded once its session ID is known.
   */
  async getSessionPeers(): Promise<ActiveAgentRecord[]> {
    return this.sessionAwareness.refresh();
  }

  /**
   * Get conversation messages
   * 
   * @param params - Optional query parameters including limit
   * @returns Message history
   */
  async getMessages(params: GetMessagesParams = {}): Promise<GetMessagesResult> {
    return this.transport.request('autohand.getMessages', params) as Promise<GetMessagesResult>;
  }

  /** Negotiate browser extension tool capabilities with the CLI. */
  async setBrowserCapabilities(
    params: BrowserCapabilitiesSetParams
  ): Promise<BrowserCapabilitiesSetResult> {
    const result = await this.transport.request(
      'autohand.browserCapabilities.set',
      params
    );
    return validateExtensionRpcResult('autohand.browserCapabilities.set', result);
  }

  /**
   * Create a one-time browser handoff for the active session.
   */
  async createBrowserHandoff(
    params: BrowserHandoffCreateParams = {}
  ): Promise<BrowserHandoffCreateResult> {
    const result = await this.transport.request(
      'autohand.browserHandoff.create',
      params
    );
    return validateSessionControlRpcResult('autohand.browserHandoff.create', result);
  }

  /**
   * Consume a browser handoff token and attach its session.
   */
  async attachBrowserHandoff(
    params: BrowserHandoffAttachParams
  ): Promise<BrowserHandoffAttachResult> {
    const result = await this.transport.request(
      'autohand.browserHandoff.attach',
      params
    );
    return validateSessionControlRpcResult('autohand.browserHandoff.attach', result);
  }

  /**
   * Attach the newest unexpired browser handoff.
   */
  async attachLatestBrowserHandoff(): Promise<BrowserHandoffAttachResult> {
    const result = await this.transport.request(
      'autohand.browserHandoff.attachLatest',
      {}
    );
    return validateSessionControlRpcResult('autohand.browserHandoff.attachLatest', result);
  }

  // ============================================================================
  // Swarm Orchestration RPCs
  // ============================================================================

  /** Get the current swarm snapshot, roster, board, and token/cost budgets. */
  async getSwarmStatus(): Promise<SwarmSnapshot> {
    const result = await this.transport.request('autohand.swarm.status', {});
    return validateExtensionRpcResult('autohand.swarm.status', result);
  }

  /** Start a swarm session in the CLI. */
  async startSwarm(params: SwarmStartParams = {}): Promise<SwarmSnapshot> {
    const result = await this.transport.request('autohand.swarm.start', params);
    return validateExtensionRpcResult('autohand.swarm.start', result);
  }

  /** Execute a swarm roster/plan/lifecycle action. */
  async swarmAction(params: SwarmActionParams): Promise<SwarmActionResult> {
    const result = await this.transport.request('autohand.swarm.action', params);
    return validateExtensionRpcResult('autohand.swarm.action', result);
  }

  /** Post a message to the swarm board. */
  async postSwarm(params: SwarmPostParams): Promise<SwarmBoardPost> {
    assertNonBlank(params.body, 'Swarm post body');
    const result = await this.transport.request('autohand.swarm.post', params);
    return validateExtensionRpcResult('autohand.swarm.post', result);
  }

  /** Alias for `postSwarm` matching shared SDK docs. */
  async postSwarmMessage(params: SwarmPostParams): Promise<SwarmBoardPost> {
    return this.postSwarm(params);
  }

  /** Inspect workspace diffs for one or all swarm workers. */
  async diffSwarm(params: SwarmDiffParams = {}): Promise<SwarmDiffResult[]> {
    const result = await this.transport.request('autohand.swarm.diff', params);
    return validateExtensionRpcResult('autohand.swarm.diff', result);
  }

  /** Alias for `diffSwarm` matching shared SDK docs. */
  async getSwarmDiff(params: SwarmDiffParams = {}): Promise<SwarmDiffResult[]> {
    return this.diffSwarm(params);
  }

  /** Merge a swarm worker's isolated workspace changes into the coordinator workspace. */
  async mergeSwarm(params: SwarmMergeParams): Promise<SwarmMergeResult> {
    assertNonBlank(params.name, 'Swarm worker name');
    const result = await this.transport.request('autohand.swarm.merge', params);
    return validateExtensionRpcResult('autohand.swarm.merge', result);
  }

  /** Alias for `mergeSwarm` matching shared SDK docs. */
  async mergeSwarmWorker(params: SwarmMergeParams): Promise<SwarmMergeResult> {
    return this.mergeSwarm(params);
  }

  /** Shut down the active swarm and clean up isolated worker workspaces. */
  async shutdownSwarm(): Promise<SwarmShutdownResult> {
    const result = await this.transport.request('autohand.swarm.shutdown', {});
    return validateExtensionRpcResult('autohand.swarm.shutdown', result);
  }

  // ============================================================================
  // Dream Background Reflection RPCs
  // ============================================================================

  /** Inspect background dream reflection state and metrics. */
  async getDreamStatus(): Promise<DreamSnapshot> {
    const result = await this.transport.request('autohand.dream.status', {});
    return validateExtensionRpcResult('autohand.dream.status', result);
  }

  /** Trigger an immediate dream reflection cycle. */
  async dreamNow(): Promise<DreamNowResult> {
    const result = await this.transport.request('autohand.dream.now', {});
    return validateExtensionRpcResult('autohand.dream.now', result);
  }

  /** List unreviewed (and optionally stale) dream reflection insights. */
  async reviewDreams(params: DreamReviewParams = {}): Promise<DreamReviewResult> {
    const result = await this.transport.request('autohand.dream.review', params);
    return validateExtensionRpcResult('autohand.dream.review', result);
  }

  /** Accept and retain a dream reflection entry by ID. */
  async keepDream(params: DreamKeepParams): Promise<DreamKeepResult> {
    assertNonBlank(params.id, 'Dream entry id');
    const result = await this.transport.request('autohand.dream.keep', params);
    return validateExtensionRpcResult('autohand.dream.keep', result);
  }

  /** Dismiss a dream reflection entry by ID. */
  async dismissDream(params: DreamDismissParams): Promise<DreamDismissResult> {
    assertNonBlank(params.id, 'Dream entry id');
    const result = await this.transport.request('autohand.dream.dismiss', params);
    return validateExtensionRpcResult('autohand.dream.dismiss', result);
  }

  /** Prune expired dream reflection entries. */
  async pruneDreams(): Promise<DreamPruneResult> {
    const result = await this.transport.request('autohand.dream.prune', {});
    return validateExtensionRpcResult('autohand.dream.prune', result);
  }

  /** Update dream reflection enablement or idle timeout. */
  async configureDream(params: DreamConfigParams): Promise<DreamSnapshot> {
    const result = await this.transport.request('autohand.dream.config', params);
    return validateExtensionRpcResult('autohand.dream.config', result);
  }

  /**
   * Start an autonomous auto-mode session.
   */
  async startAutomode(params: AutomodeStartParams): Promise<AutomodeStartResult> {
    const result = await this.transport.request(
      'autohand.automode.start',
      params
    );
    return validateSessionControlRpcResult('autohand.automode.start', result);
  }

  /**
   * Get the current auto-mode runtime and persisted state.
   */
  async getAutomodeStatus(): Promise<AutomodeStatusResult> {
    const result = await this.transport.request(
      'autohand.automode.status',
      {}
    );
    return validateSessionControlRpcResult('autohand.automode.status', result);
  }

  /**
   * Pause the active auto-mode session.
   */
  async pauseAutomode(): Promise<AutomodeOperationResult> {
    const result = await this.transport.request(
      'autohand.automode.pause',
      {}
    );
    return validateSessionControlRpcResult('autohand.automode.pause', result);
  }

  /**
   * Resume a paused auto-mode session.
   */
  async resumeAutomode(): Promise<AutomodeOperationResult> {
    const result = await this.transport.request(
      'autohand.automode.resume',
      {}
    );
    return validateSessionControlRpcResult('autohand.automode.resume', result);
  }

  /**
   * Cancel the active auto-mode session.
   */
  async cancelAutomode(
    params: AutomodeCancelParams = {}
  ): Promise<AutomodeOperationResult> {
    const result = await this.transport.request(
      'autohand.automode.cancel',
      params
    );
    return validateSessionControlRpcResult('autohand.automode.cancel', result);
  }

  /**
   * Get typed auto-mode iteration log entries.
   */
  async getAutomodeLog(
    params: AutomodeGetLogParams = {}
  ): Promise<AutomodeGetLogResult> {
    const result = await this.transport.request(
      'autohand.automode.getLog',
      params
    );
    return validateSessionControlRpcResult('autohand.automode.getLog', result);
  }

  /**
   * Respond to a permission request
   * 
   * @param params - Permission response parameters
   * @returns Response result
   */
  async permissionResponse(params: PermissionResponseParams): Promise<unknown> {
    return this.transport.request('autohand.permissionResponse', normalizePermissionResponse(params));
  }

  /** Acknowledge receipt of a permission request before the user decides it. */
  async acknowledgePermission(
    params: PermissionAcknowledgedParams
  ): Promise<PermissionAcknowledgedResult> {
    const result = await this.transport.request('autohand.permissionAcknowledged', params);
    return validateExtensionRpcResult('autohand.permissionAcknowledged', result);
  }

  /** Resolve a pending workspace-directory access request. */
  async respondToDirectoryAccess(
    params: DirectoryAccessResponseParams
  ): Promise<DirectoryAccessResponseResult> {
    const result = await this.transport.request('autohand.directoryAccessResponse', params);
    return validateExtensionRpcResult('autohand.directoryAccessResponse', result);
  }

  /** Acknowledge receipt of a directory-access request before resolving it. */
  async acknowledgeDirectoryAccess(
    params: DirectoryAccessAcknowledgedParams
  ): Promise<DirectoryAccessAcknowledgedResult> {
    const result = await this.transport.request(
      'autohand.directoryAccessAcknowledged',
      params
    );
    return validateExtensionRpcResult('autohand.directoryAccessAcknowledged', result);
  }

  /** Apply or reject a batch of proposed file changes. */
  async decideChanges(params: ChangesDecisionParams): Promise<ChangesDecisionResult> {
    const result = await this.transport.request('autohand.changesDecision', params);
    return validateExtensionRpcResult('autohand.changesDecision', result);
  }

  /** Return paginated saved-session metadata. */
  async getHistory(params: GetHistoryParams = {}): Promise<GetHistoryResult> {
    const result = await this.transport.request('autohand.getHistory', params);
    return validateExtensionRpcResult('autohand.getHistory', result);
  }

  /** Return one saved session with its messages and workspace metadata. */
  async getSession(params: GetSessionParams): Promise<GetSessionResult> {
    const result = await this.transport.request('autohand.getSession', params);
    return validateExtensionRpcResult('autohand.getSession', result);
  }

  /** Attach this RPC connection to a saved session. */
  async attachSession(params: SessionAttachParams): Promise<SessionAttachResult> {
    const result = await this.transport.request('autohand.session.attach', params);
    return validateExtensionRpcResult('autohand.session.attach', result);
  }

  /** Enable or disable timed unrestricted mode through the canonical RPC. */
  async setYolo(params: YoloSetParams): Promise<YoloSetResult> {
    const result = await this.transport.request('autohand.yoloSet', params);
    return validateExtensionRpcResult('autohand.yoloSet', result);
  }

  /** Use the legacy dotted timed-YOLO method supported by older CLI builds. */
  async setYoloCompat(params: YoloSetParams): Promise<YoloSetResult> {
    const result = await this.transport.request('autohand.yolo.set', params);
    return validateExtensionRpcResult('autohand.yolo.set', result);
  }

  /** Replace the CLI's VS Code-hosted MCP tool descriptors. */
  async setVscodeMcpTools(
    params: McpSetVscodeToolsParams
  ): Promise<McpSetVscodeToolsResult> {
    const result = await this.transport.request('autohand.mcp.setVscodeTools', params);
    return validateExtensionRpcResult('autohand.mcp.setVscodeTools', result);
  }

  /** Resolve a VS Code-hosted MCP invocation requested by the CLI. */
  async respondToMcpInvocation(
    params: McpInvokeResponseParams
  ): Promise<McpInvokeResponseResult> {
    const result = await this.transport.request('autohand.mcp.invokeResponse', params);
    return validateExtensionRpcResult('autohand.mcp.invokeResponse', result);
  }

  /** Audit installed skills and recommend project-relevant additions. */
  async getLearningRecommendations(
    params: LearnRecommendParams = {}
  ): Promise<LearnRecommendResult> {
    const result = await this.transport.request('autohand.learn.recommend', params);
    return validateExtensionRpcResult('autohand.learn.recommend', result);
  }

  /** Update installed project skills from their registry sources. */
  async updateLearnedSkills(): Promise<LearnUpdateResult> {
    const result = await this.transport.request('autohand.learn.update', {});
    return validateExtensionRpcResult('autohand.learn.update', result);
  }

  /** Generate a reusable skill from the current project context. */
  async generateSkill(params: LearnGenerateParams): Promise<LearnGenerateResult> {
    const result = await this.transport.request('autohand.learn.generate', params);
    return validateExtensionRpcResult('autohand.learn.generate', result);
  }

  /** Return built-in, meta, and extension tool registry entries. */
  async getToolsRegistry(): Promise<GetToolsRegistryResult> {
    const result = await this.transport.request('autohand.getToolsRegistry', {});
    return validateExtensionRpcResult('autohand.getToolsRegistry', result);
  }

  /** Enable or disable automatic context compaction. */
  async setContextCompact(
    params: SetContextCompactParams
  ): Promise<SetContextCompactResult> {
    const result = await this.transport.request('autohand.setContextCompact', params);
    return validateExtensionRpcResult('autohand.setContextCompact', result);
  }

  /**
   * Set permission mode
   * 
   * @param mode - Permission mode to set
   * @returns Result of the operation
   */
  async setPermissionMode(mode: PermissionMode | LegacyPermissionMode): Promise<unknown> {
    return this.transport.request('autohand.permissionModeSet', { mode });
  }

  /**
   * Enable or disable CLI plan mode.
   *
   * Plan mode is separate from permission mode. When enabled, CLI-3 restricts
   * the agent to read-only planning tools until the plan is accepted.
   *
   * @param enabled - Whether plan mode should be active
   * @returns Result of the operation
   */
  async setPlanMode(enabled: boolean): Promise<PlanModeSetResult> {
    return this.transport.request('autohand.planModeSet', { enabled }) as Promise<PlanModeSetResult>;
  }

  /**
   * Set model
   * 
   * @param model - Model identifier to set
   * @returns Result of the operation
   */
  async setModel(model?: string): Promise<unknown> {
    return this.transport.request('autohand.modelSet', { model });
  }

  /**
   * Set max thinking tokens
   * 
   * @param maxThinkingTokens - Maximum thinking tokens, or null to disable
   * @returns Result of the operation
   */
  async setMaxThinkingTokens(maxThinkingTokens: number | null): Promise<unknown> {
    return this.transport.request('autohand.maxThinkingTokensSet', { maxThinkingTokens });
  }

  /**
   * Apply flag settings
   * 
   * @param settings - Settings to apply
   * @returns Result of the operation
   */
  async applyFlagSettings(settings: Record<string, unknown>): Promise<unknown> {
    return this.transport.request('autohand.applyFlagSettings', { settings });
  }

  /**
   * Get supported models
   * 
   * @returns List of supported models
   */
  async getSupportedModels(): Promise<unknown> {
    return this.transport.request('autohand.getSupportedModels', {});
  }

  /**
   * Get supported commands
   * 
   * @returns List of supported commands
   */
  async getSupportedCommands(): Promise<unknown> {
    return this.transport.request('autohand.getSupportedCommands', {});
  }

  /** Get the effective subagent registry for this session. */
  async getSupportedAgents() {
    const result = await this.transport.request('autohand.getSupportedAgents', {});
    return validateExtensionRpcResult('autohand.getSupportedAgents', result);
  }

  async getGoal(): Promise<GoalSnapshotResult> {
    return this.transport.request('autohand.goal.get', {}) as Promise<GoalSnapshotResult>;
  }

  async createGoal(params: CreateGoalParams): Promise<GoalMutationRpcResult> {
    return this.transport.request('autohand.goal.create', toGoalRpcParams(params)) as Promise<GoalMutationRpcResult>;
  }

  async updateGoal(params: UpdateGoalParams): Promise<GoalMutationRpcResult> {
    return this.transport.request('autohand.goal.update', toGoalRpcParams(params)) as Promise<GoalMutationRpcResult>;
  }

  async clearGoal(): Promise<GoalMutationRpcResult> {
    return this.transport.request('autohand.goal.clear', {}) as Promise<GoalMutationRpcResult>;
  }

  async queueGoal(params: QueueGoalParams): Promise<GoalMutationRpcResult> {
    return this.transport.request('autohand.goal.queue', toGoalRpcParams(params)) as Promise<GoalMutationRpcResult>;
  }

  async startQueuedGoal(): Promise<GoalMutationRpcResult> {
    return this.transport.request('autohand.goal.startQueued', {}) as Promise<GoalMutationRpcResult>;
  }

  async listGoalTemplates(): Promise<GoalTemplatesResult> {
    return this.transport.request('autohand.goal.listTemplates', {}) as Promise<GoalTemplatesResult>;
  }

  async startAutoresearch(params: AutoresearchStartParams): Promise<AutoresearchStartResult> {
    return this.transport.request('autohand.autoresearch.start', params) as Promise<AutoresearchStartResult>;
  }

  async getAutoresearchStatus(): Promise<AutoresearchStatusResult> {
    return this.transport.request('autohand.autoresearch.status', {}) as Promise<AutoresearchStatusResult>;
  }

  async stopAutoresearch(): Promise<AutoresearchStopResult> {
    return this.transport.request('autohand.autoresearch.stop', {}) as Promise<AutoresearchStopResult>;
  }

  async getAutoresearchHistory(): Promise<AutoresearchHistoryResult> {
    return this.transport.request('autohand.autoresearch.history', {}) as Promise<AutoresearchHistoryResult>;
  }

  async replayAutoresearch(params: AutoresearchReplayParams): Promise<AutoresearchReplayResult> {
    return this.transport.request('autohand.autoresearch.replay', params) as Promise<AutoresearchReplayResult>;
  }

  async rescoreAutoresearch(params: AutoresearchRescoreParams): Promise<AutoresearchRescoreResult> {
    return this.transport.request('autohand.autoresearch.rescore', params) as Promise<AutoresearchRescoreResult>;
  }

  async compareAutoresearch(params: AutoresearchCompareParams): Promise<AutoresearchCompareResult> {
    return this.transport.request('autohand.autoresearch.compare', params) as Promise<AutoresearchCompareResult>;
  }

  async getAutoresearchPareto(): Promise<AutoresearchParetoResult> {
    return this.transport.request('autohand.autoresearch.pareto', {}) as Promise<AutoresearchParetoResult>;
  }

  async pinAutoresearch(params: AutoresearchPinParams): Promise<AutoresearchPinResult> {
    return this.transport.request('autohand.autoresearch.pin', params) as Promise<AutoresearchPinResult>;
  }

  async pruneAutoresearch(params: AutoresearchPruneParams = {}): Promise<AutoresearchPruneResult> {
    return this.transport.request('autohand.autoresearch.prune', params) as Promise<AutoresearchPruneResult>;
  }

  /**
   * Get context usage breakdown
   * 
   * @returns Normalized CLI-3 context usage breakdown (with legacy aliases populated)
   */
  async getContextUsage(): Promise<ContextUsage> {
    const raw = await this.transport.request('autohand.getContextUsage', {});
    return normalizeContextUsage(raw);
  }

  /**
   * Reload plugins
   * 
   * @returns Reload result
   */
  async reloadPlugins(): Promise<unknown> {
    return this.transport.request('autohand.reloadPlugins', {});
  }

  /**
   * Get account info
   * 
   * @returns Account information
   */
  async getAccountInfo(): Promise<unknown> {
    return this.transport.request('autohand.getAccountInfo', {});
  }

  /** Return the community skills registry, optionally bypassing the cache. */
  async getSkillsRegistry(
    params: GetSkillsRegistryParams = {}
  ): Promise<GetSkillsRegistryResult> {
    return this.transport.request(
      'autohand.getSkillsRegistry',
      params
    ) as Promise<GetSkillsRegistryResult>;
  }

  /** Install a community skill into user or project scope. */
  async installSkill(params: InstallSkillParams): Promise<InstallSkillResult> {
    return this.transport.request(
      'autohand.installSkill',
      params
    ) as Promise<InstallSkillResult>;
  }

  /** List MCP servers and their live connection status. */
  async listMcpServers(): Promise<McpListServersResult> {
    return this.transport.request(
      'autohand.mcp.listServers',
      {}
    ) as Promise<McpListServersResult>;
  }

  /** List MCP tools, optionally restricted to one server. */
  async listMcpTools(params: McpListToolsParams = {}): Promise<McpListToolsResult> {
    return this.transport.request(
      'autohand.mcp.listTools',
      params
    ) as Promise<McpListToolsResult>;
  }

  /** Return the persisted MCP server configurations. */
  async getMcpServerConfigs(): Promise<McpGetServerConfigsResult> {
    return this.transport.request(
      'autohand.mcp.getServerConfigs',
      {}
    ) as Promise<McpGetServerConfigsResult>;
  }

  /**
   * Toggle MCP server
   * 
   * @param serverName - Name of the MCP server
   * @param enabled - Whether to enable or disable
   * @returns Result of the operation
   */
  async toggleMcpServer(serverName: string, enabled: boolean): Promise<unknown> {
    return this.transport.request('autohand.mcp.toggleServer', { serverName, enabled });
  }

  /**
   * Reconnect MCP server
   * 
   * @param serverName - Name of the MCP server
   * @returns Result of the operation
   */
  async reconnectMcpServer(serverName: string, enabled?: never): Promise<unknown> {
    void enabled;
    return this.transport.request('autohand.mcp.reconnectServer', { serverName });
  }

  /**
   * Set MCP servers
   * 
   * @param servers - Server configurations
   * @returns Result of the operation
   */
  async setMcpServers(servers: Record<string, unknown>): Promise<unknown> {
    return this.transport.request('autohand.mcp.setServers', { servers });
  }

  /**
   * Get all hooks and settings
   * 
   * @returns Hooks settings including all hook definitions
   */
  async getHooks(): Promise<GetHooksResult> {
    return this.transport.request('autohand.hooks.getHooks', {}) as Promise<GetHooksResult>;
  }

  /**
   * Add a new hook
   * 
   * @param params - Hook definition to add
   * @returns Result with success status and hook ID
   */
  async addHook(params: AddHookParams): Promise<AddHookResult> {
    return this.transport.request('autohand.hooks.addHook', params) as Promise<AddHookResult>;
  }

  /**
   * Remove a hook by event and index
   * 
   * @param params - Event type and hook index
   * @returns Result indicating success
   */
  async removeHook(params: RemoveHookParams): Promise<RemoveHookResult> {
    return this.transport.request('autohand.hooks.removeHook', params) as Promise<RemoveHookResult>;
  }

  /**
   * Toggle a hook's enabled status
   * 
   * @param params - Event type and hook index
   * @returns Result with new enabled status
   */
  async toggleHook(params: ToggleHookParams): Promise<ToggleHookResult> {
    return this.transport.request('autohand.hooks.toggleHook', params) as Promise<ToggleHookResult>;
  }

  /**
   * Test a hook with a sample context
   * 
   * @param params - Hook definition to test
   * @returns Execution result including stdout, stderr, and response
   */
  async testHook(params: TestHookParams): Promise<TestHookResult> {
    return this.transport.request('autohand.hooks.testHook', params) as Promise<TestHookResult>;
  }

  /**
   * Send a custom RPC request
   * 
   * @param method - RPC method name
   * @param params - Method parameters
   * @returns RPC response
   */
  async request(method: string, params?: JsonRpcParams): Promise<unknown> {
    return this.transport.request(method, params);
  }

  /**
   * Subscribe to events
   * 
   * Returns an async generator that yields SDK events as they are received
   * from the CLI. Events are queued and delivered in order.
   * 
   * @returns Async generator yielding SDK events
   */
  async *events(
    signal?: AbortSignal,
    includeBacklog: boolean = true
  ): AsyncGenerator<SDKEvent> {
    if (this.eventStreamsClosed || signal?.aborted === true) return;

    const subscriber: EventSubscriber = {
      queue: new BoundedRingQueue<SDKEvent>(MAX_EVENT_BACKLOG),
      waiters: new FastQueue<EventWaiter>(),
      closed: false,
    };
    if (includeBacklog && this.eventSubscribers.size === 0 && this.eventBacklog.length > 0) {
      this.eventBacklog.drainTo(subscriber.queue);
    }
    this.eventSubscribers.add(subscriber);

    const abort = (): void => this.closeEventSubscriber(subscriber);
    signal?.addEventListener('abort', abort, { once: true });

    try {
      while (!subscriber.closed) {
        const queued = subscriber.queue.shift();
        if (queued !== undefined) {
          yield queued;
          continue;
        }

        const result = await new Promise<IteratorResult<SDKEvent>>((resolve) => {
          if (subscriber.closed) {
            resolve({ done: true, value: undefined });
            return;
          }
          subscriber.waiters.push(resolve);
        });

        if (result.done === true) return;
        yield result.value;
      }
    } finally {
      signal?.removeEventListener('abort', abort);
      this.closeEventSubscriber(subscriber);
    }
  }

  /**
   * Setup notification handlers
   * 
   * Registers handlers for all CLI notifications and converts them to SDK events.
   * 
   * @private
   */
  private setupNotificationHandlers(): void {
    this.transport.onUnknownNotification((method, params) => {
      this.queueEvent({ type: 'unknown_notification', method, params });
    });

    // Agent lifecycle
    this.transport.onNotification('autohand.agentStart', (params) => {
      const p = params as {
        sessionId: string;
        model: string;
        workspace: string;
        contextPercent?: number;
        timestamp: string;
      };
      this.sessionAwareness.setOwnSessionId(p.sessionId);
      const event: AgentStartEvent = {
        type: 'agent_start',
        sessionId: p.sessionId,
        model: p.model,
        workspace: p.workspace,
        timestamp: p.timestamp,
      };
      if (typeof p.contextPercent === 'number' && Number.isFinite(p.contextPercent)) {
        event.contextPercent = p.contextPercent;
      }
      this.queueEvent(event);
    });

    this.transport.onNotification('autohand.agentEnd', (params) => {
      const p = params as { sessionId: string; reason: 'completed' | 'aborted' | 'error'; timestamp: string };
      const event: AgentEndEvent = {
        type: 'agent_end',
        sessionId: p.sessionId,
        reason: p.reason,
        timestamp: p.timestamp,
      };
      this.queueEvent(event);
    });

    // Turn lifecycle
    this.transport.onNotification('autohand.turnStart', (params) => {
      const p = params as { turnId: string; timestamp: string };
      this.queueEvent({ type: 'turn_start', turnId: p.turnId, timestamp: p.timestamp });
    });

    this.transport.onNotification('autohand.turnEnd', (params) => {
      const p = params as {
        turnId: string;
        timestamp: string;
        tokensUsed?: number;
        tokensUsageStatus?: 'actual' | 'unavailable';
        durationMs?: number;
        contextPercent?: number;
        reason?: 'completed' | 'aborted' | 'stop_condition';
      };
      // Map turn_end to agent_end for streamPrompt to detect completion
      const reason = p.reason === 'stop_condition'
        ? 'stopped'
        : p.reason === 'aborted'
          ? 'aborted'
          : 'completed';
      this.queueEvent({
        type: 'agent_end',
        reason,
        sessionId: p.turnId,
        timestamp: new Date().toISOString(),
      });
      const event: TurnEndEvent = {
        type: 'turn_end',
        turnId: p.turnId,
        timestamp: p.timestamp,
      };
      if (p.tokensUsed !== undefined) event.tokensUsed = p.tokensUsed;
      if (p.tokensUsageStatus !== undefined) event.tokensUsageStatus = p.tokensUsageStatus;
      if (p.durationMs !== undefined) event.durationMs = p.durationMs;
      if (p.contextPercent !== undefined) event.contextPercent = p.contextPercent;
      if (p.reason !== undefined) event.reason = p.reason;
      this.queueEvent(event);
    });

    // Message lifecycle
    this.transport.onNotification('autohand.messageStart', (params) => {
      const p = params as { messageId: string; role: 'assistant'; timestamp: string };
      this.queueEvent({ type: 'message_start', messageId: p.messageId, role: p.role, timestamp: p.timestamp });
    });

    this.transport.onNotification('autohand.messageUpdate', (params) => {
      const p = params as { messageId?: string; delta: string; thought?: string; timestamp: string };
      const event: MessageUpdateEvent = {
        type: 'message_update',
        delta: p.delta,
        timestamp: p.timestamp,
      };
      if (p.messageId !== undefined) event.messageId = p.messageId;
      if (p.thought !== undefined) event.thought = p.thought;
      this.queueEvent(event);
    });

    this.transport.onNotification('autohand.messageEnd', (params) => {
      const p = params as {
        messageId: string;
        content: string;
        aborted?: boolean;
        timestamp: string;
      };
      const event: MessageEndEvent = {
        type: 'message_end',
        messageId: p.messageId,
        content: p.content,
        timestamp: p.timestamp,
      };
      if (typeof p.aborted === 'boolean') event.aborted = p.aborted;
      this.queueEvent(event);
    });

    // Tool lifecycle
    this.transport.onNotification('autohand.toolStart', (params) => {
      const p = params as {
        toolId: string;
        parentToolId?: string;
        toolName: string;
        args: Record<string, unknown>;
        timestamp: string;
      };
      const event: ToolStartEvent = {
        type: 'tool_start',
        toolId: p.toolId,
        toolName: p.toolName,
        args: p.args,
        timestamp: p.timestamp,
      };
      if (typeof p.parentToolId === 'string') event.parentToolId = p.parentToolId;
      this.queueEvent(event);
    });

    this.transport.onNotification('autohand.toolUpdate', (params) => {
      const p = params as { toolId: string; output: string; stream: 'stdout' | 'stderr'; timestamp: string };
      this.queueEvent({ type: 'tool_update', toolId: p.toolId, output: p.output, stream: p.stream, timestamp: p.timestamp });
    });

    this.transport.onNotification('autohand.toolEnd', (params) => {
      const p = params as {
        toolId: string;
        parentToolId?: string;
        interrupted?: boolean;
        toolName: string;
        success: boolean;
        output?: string;
        error?: string;
        timestamp: string;
      };
      const event: ToolEndEvent = {
        type: 'tool_end',
        toolId: p.toolId,
        toolName: p.toolName,
        success: p.success,
        timestamp: p.timestamp,
      };
      if (typeof p.parentToolId === 'string') event.parentToolId = p.parentToolId;
      if (typeof p.interrupted === 'boolean') event.interrupted = p.interrupted;
      if (p.output !== undefined) event.output = p.output;
      if (p.error !== undefined) event.error = p.error;
      this.queueEvent(event);
    });

    this.transport.onNotification('autohand.stepEnd', (params) => {
      const event = parseStepEndEvent(params);
      this.queueEvent(event ?? {
        type: 'unknown_notification',
        method: 'autohand.stepEnd',
        params,
      });
    });

    // Permission requests
    this.transport.onNotification('autohand.permissionRequest', (params) => {
      const p = params as {
        requestId: string;
        tool: string;
        description: string;
        context: { command?: string; path?: string; args?: string[] };
        options?: string[];
        timestamp: string;
      };
      const event: PermissionRequestEvent = {
        type: 'permission_request',
        requestId: p.requestId,
        tool: p.tool,
        description: p.description,
        context: p.context,
        timestamp: p.timestamp,
      };
      if (p.options !== undefined) event.options = p.options;
      this.queueEvent(event);
    });

    this.transport.onNotification('autohand.automode.iteration', (params) => {
      const event = parseAutomodeIterationEvent(params);
      if (event !== undefined) this.queueEvent(event);
    });

    this.transport.onNotification('autohand.automode.complete', (params) => {
      const event = parseAutomodeCompleteEvent(params);
      if (event !== undefined) this.queueEvent(event);
    });

    this.transport.onNotification('autohand.automode.error', (params) => {
      const event = parseAutomodeErrorEvent(params);
      if (event !== undefined) this.queueEvent(event);
    });

    for (let i = 0; i < HOOK_NOTIFICATION_PARSERS.length; i += 1) {
      const entry = HOOK_NOTIFICATION_PARSERS[i];
      if (entry === undefined) continue;
      const [method, parser] = entry;
      this.transport.onNotification(method, (params) => {
        const event = parser(params);
        this.queueEvent(event ?? { type: 'unknown_notification', method, params });
      });
    }

    this.transport.onNotification('autohand.mcp.invokeRequest', (params) => {
      const event = parseMcpInvokeRequestEvent(params);
      if (event !== undefined) this.queueEvent(event);
    });

    this.transport.onNotification('autohand.mcp.toolsChanged', (params) => {
      const event = parseMcpToolsChangedEvent(params);
      if (event !== undefined) this.queueEvent(event);
    });

    this.transport.onNotification('autohand.learn.progress', (params) => {
      const event = parseLearnProgressEvent(params);
      if (event !== undefined) this.queueEvent(event);
    });

    const queueAutoresearchEvent = (phase: AutoresearchLifecycleEvent['phase'], params: unknown): void => {
      const p = params as Omit<AutoresearchLifecycleEvent, 'type' | 'phase'>;
      const event: AutoresearchLifecycleEvent = {
        type: 'autoresearch',
        phase,
        active: p.active,
        runsLogged: p.runsLogged,
        statusText: p.statusText,
        subcommand: p.subcommand,
        timestamp: p.timestamp,
      };
      if (p.goal !== undefined) event.goal = p.goal;
      if (p.iteration !== undefined) event.iteration = p.iteration;
      if (p.maxIterations !== undefined) event.maxIterations = p.maxIterations;
      if (p.message !== undefined) event.message = p.message;
      this.queueEvent(event);
    };

    this.transport.onNotification('autohand.autoresearch.start', (params) => {
      queueAutoresearchEvent('start', params);
    });
    this.transport.onNotification('autohand.autoresearch.status', (params) => {
      queueAutoresearchEvent('status', params);
    });
    this.transport.onNotification('autohand.autoresearch.pause', (params) => {
      queueAutoresearchEvent('pause', params);
    });
    this.transport.onNotification('autohand.autoresearch.event', (params) => {
      const p = params as Omit<AutoresearchOperationEvent, 'type'>;
      const event: AutoresearchOperationEvent = {
        type: 'autoresearch',
        operation: p.operation,
        phase: p.phase,
        success: p.success,
        timestamp: p.timestamp,
      };
      if (p.attemptId !== undefined) event.attemptId = p.attemptId;
      if (p.applied !== undefined) event.applied = p.applied;
      if (p.error !== undefined) event.error = p.error;
      this.queueEvent(event);
    });

    // Errors
    this.transport.onNotification('autohand.error', (params) => {
      const p = params as {
        code: number;
        message: string;
        recoverable: boolean;
        errorType?: string;
        timestamp: string;
      };
      const event: ErrorEvent = {
        type: 'error',
        code: p.code,
        message: p.message,
        recoverable: p.recoverable,
        timestamp: p.timestamp,
      };
      if (typeof p.errorType === 'string') event.errorType = p.errorType;
      this.queueEvent(event);
    });
  }

  /**
   * Queue an event for delivery
   * 
   * Either delivers the event immediately to a waiting resolver or queues it
   * in O(1) ring storage for later delivery.
   * 
   * @param event - The event to queue
   * @private
   */
  private queueEvent(event: SDKEvent): void {
    if (this.eventStreamsClosed) return;

    if (this.eventSubscribers.size === 0) {
      this.eventBacklog.push(event);
      return;
    }

    for (const subscriber of this.eventSubscribers) {
      const waiter = subscriber.waiters.shift();
      if (waiter !== undefined) {
        waiter({ done: false, value: event });
      } else {
        subscriber.queue.push(event);
      }
    }
  }

  private closeEventSubscriber(subscriber: EventSubscriber): void {
    if (subscriber.closed) return;
    subscriber.closed = true;
    subscriber.queue.clear();
    this.eventSubscribers.delete(subscriber);
    const waiters = subscriber.waiters.drain();
    for (let i = 0; i < waiters.length; i += 1) {
      waiters[i]?.({ done: true, value: undefined });
    }
  }

  private closeEventStreams(): void {
    this.eventStreamsClosed = true;
    this.eventBacklog.clear();
    for (const subscriber of [...this.eventSubscribers]) {
      this.closeEventSubscriber(subscriber);
    }
  }

  /**
   * Check if the client is connected
   * 
   * @returns true if the transport is running
   */
  isConnected(): boolean {
    return this.transport.isRunning();
  }
}
