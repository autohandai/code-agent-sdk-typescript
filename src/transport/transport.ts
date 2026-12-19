/**
 * Transport layer for CLI subprocess communication
 * 
 * Handles spawning the Autohand CLI subprocess, managing stdin/stdout communication,
 * and handling process lifecycle. This class provides a JSON-RPC 2.0 compliant
 * transport layer for communicating with the CLI.
 * 
 * @example
 * ```typescript
 * const transport = new Transport({
 *   cwd: '/path/to/project',
 *   debug: true,
 *   timeout: 300000,
 * });
 * 
 * await transport.start();
 * const result = await transport.request('autohand.getState', {});
 * await transport.stop();
 * ```
 * 
 * @internal
 */

import { spawn, ChildProcess } from 'child_process';
import { promises as fs } from 'fs';
import { StringDecoder } from 'string_decoder';
import * as path from 'path';
import * as os from 'os';
import { fileURLToPath } from 'url';
import {
  JsonRpcProtocolError,
  type AutohandEnvVars,
  type BedrockApiMode,
  type BedrockAuthMode,
  type ClientContext,
  type FeatureFlagSettings,
  type HookDefinition,
  type ProviderName,
  type ReasoningEffort,
  type SearchEngineProvider,
  type SessionAwarenessTier,
  type WireNotification,
  type XAIAuthMode,
} from '../types/index.js';
import { BoundedRingQueue, LineReader } from './line-reader.js';
import {
  prepareSessionAwarenessConfig,
  type PreparedSessionAwarenessConfig,
} from './session-awareness-config.js';
import { buildRuntimeSettings } from '../validation/runtime-settings.js';

const currentDirname = path.dirname(fileURLToPath(import.meta.url));
const MAX_STDERR_LINES = 50;
const SKILL_PATH_SPLIT_REGEX = /[\\/]/;
const SKILL_MD_EXT_REGEX = /\.md$/i;

interface PendingRequest {
  method: string;
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timeout: ReturnType<typeof setTimeout>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Configuration options for the Transport layer
 */
export interface TransportOptions {
  /** Private process-only provider, feature, and session overrides (`AUTOHAND_RUN_SETTINGS`) */
  runSettings?: Record<string, unknown>;
  /** Protocol version for `--sdk-settings-version` when using `runSettings` */
  sdkSettingsVersion?: number;
  /** Feature flag settings */
  features?: FeatureFlagSettings;
  /** Working directory for the CLI subprocess */
  cwd?: string;
  /** Path to CLI binary (auto-detected if not provided) */
  cliPath?: string;
  /** Enable debug logging */
  debug?: boolean;
  /** Request timeout in milliseconds */
  timeout?: number;
  /** Additional environment variables passed to the CLI subprocess */
  env?: Record<string, string>;
  /** Enable auto-mode for autonomous execution */
  autoMode?: boolean;
  /** Run in unrestricted mode (bypasses certain safety checks) */
  unrestricted?: boolean;
  /** Deny all dangerous operations automatically at startup (`--restricted`) */
  restricted?: boolean;
  /** Start in read-only plan mode (`--plan`) */
  plan?: boolean;
  /** Enable auto-skill for automatic skill selection */
  autoSkill?: boolean;
  /** Enable auto-commit with LLM-generated message (`--auto-commit`) */
  autoCommit?: boolean;
  /** Enable context compaction */
  contextCompact?: boolean;
  /** Max auto-mode iterations */
  maxIterations?: number;
  /** Max runtime in minutes */
  maxRuntime?: number;
  /**
   * Max API cost in dollars.
   * @deprecated Prefer `maxIterations`, `maxRuntime`, `maxTokens`, or `maxDuration` in CLI-3.
   */
  maxCost?: number;
  /** Minimal explicit runtime */
  bare?: boolean;
  /** Enable or disable background daemons (`false` emits `--no-daemon`) */
  daemon?: boolean;
  /** Disable background daemons (`--no-daemon`) */
  noDaemon?: boolean;
  /** Disable startup network operations (`--offline`) */
  offline?: boolean;
  /** Run RPC session in an isolated git worktree (`true`, string name, or `false` for `--no-worktree`) */
  worktree?: boolean | string;
  /** Calling client context (`--client-context <ctx>`) */
  clientContext?: ClientContext;
  /** Only offer and authorize these tool patterns (`--allowed-tools <csv>`) */
  allowedTools?: readonly string[];
  /** Never offer or authorize these tool patterns (`--disallowed-tools <csv>`) */
  disallowedTools?: readonly string[];
  /** Stop run after N model requests (`--max-requests <n>`) */
  maxRequests?: number;
  /** Stop run after N seconds of wall time (`--max-duration <seconds>`) */
  maxDuration?: number;
  /** Alias for `maxDuration` (`--max-duration <seconds>`) */
  maxDurationSeconds?: number;
  /** Web search engine provider (`--search-engine <provider>`) */
  searchEngine?: SearchEngineProvider;
  /** Layer `profiles.<name>` from config onto this run (`--profile <name>`) */
  profile?: string;
  /** Run-only setting overrides (`--set <key=value>`, repeatable) */
  set?: readonly string[];
  /** Alias for `set` (`--set <key=value>`, repeatable) */
  configOverrides?: readonly string[];
  /** Alias for `set` (`--set <key=value>`, repeatable) */
  settingOverrides?: readonly string[];
  /** Enable or disable idle background reflection (`true` -> `--dream on`, `false` -> `--no-dream`) */
  dream?: boolean;
  /** Enable or disable browser integration (`true` -> `--browser`, `false` -> `--no-browser`) */
  browser?: boolean;
  /** Enable or disable background settings sync (`--sync-settings <bool>`) */
  syncSettings?: boolean;
  /** Keep authenticated idle logout enabled */
  idleLogout?: boolean;
  /** Fork an existing session before startup */
  fork?: string;
  /** CLI display language locale */
  displayLanguage?: string;
  /** System prompt (inline string or file path) */
  sysPrompt?: string;
  /** File path that replaces the system prompt */
  systemPromptFile?: string;
  /** Append to system prompt (inline string or file path) */
  appendSysPrompt?: string;
  /** File path appended to the system prompt */
  appendSystemPromptFile?: string;
  /** Explicit MCP config file */
  mcpConfig?: string;
  /** Inline agents JSON or external agents directory */
  agents?: string;
  /** Explicit plugin/meta-tool directory */
  pluginDir?: string;
  /** Model to use */
  model?: string;
  /** Sampling temperature */
  temperature?: number;
  /** Auto-approve tool calls matching pattern */
  yolo?: string;
  /** Timeout in seconds for auto-approve mode */
  yoloTimeout?: number;
  /** Additional directories to add to workspace */
  addDir?: string[];
  /** Additional CLI arguments */
  extraArgs?: string[];
  /** Explicit CLI config path */
  configPath?: string;
  /** Concurrent-session awareness tier applied before CLI startup */
  sessionAwareness?: SessionAwarenessTier;

  // Session options
  /** Persist session to disk */
  persistSession?: boolean;
  /** Keep this run out of session history (`--ephemeral`) */
  ephemeral?: boolean;
  /** Session ID to resume */
  sessionId?: string;
  /** Saved session reference resolved by CLI before RPC initialization (`--sdk-session-reference`) */
  sdkSessionReference?: string;
  /** Resume workspace's most recent saved session in RPC mode (`--sdk-resume-last`) */
  sdkResumeLast?: boolean;
  /** Resume from last session */
  resume?: boolean;
  /** Continue from last session */
  continue?: boolean;
  /** Session storage path */
  sessionPath?: string;
  /** Auto-save interval in seconds */
  autoSaveInterval?: number;

  // AGENTS.md options
  /** Enable AGENTS.md usage */
  agentsMdEnable?: boolean;
  /** Create AGENTS.md if it doesn't exist */
  agentsMdCreate?: boolean;
  /** Path to AGENTS.md */
  agentsMdPath?: string;
  /** Auto-update AGENTS.md with discovered patterns */
  agentsMdAutoUpdate?: boolean;

  // Context options
  /** Maximum context window in tokens */
  maxTokens?: number;
  /** Threshold for starting compression (0-1) */
  compressionThreshold?: number;
  /** Threshold for starting summarization (0-1) */
  summarizationThreshold?: number;

  // Skills options
  /** Specific skills to load (by name) */
  skills?: string[];
  /** SKILL.md files to copy before loading skills by name */
  skillFiles?: string[];
  /** Skill sources to search */
  skillSources?: string[];
  /** Whether to install missing skills from community */
  installMissingSkills?: boolean;

  // Provider-specific options
  /** Provider name (optional, auto-detected from model ID) */
  provider?: ProviderName | undefined;
  /** API key for the provider */
  apiKey?: string;
  /** Base URL for the provider API */
  baseUrl?: string;
  /** Autohand AI plan style */
  autohandAIPlan?: 'cloud' | 'local';
  /** Reasoning effort level */
  reasoningEffort?: ReasoningEffort;
  /** OpenAI authentication mode */
  openaiAuthMode?: 'api-key' | 'chatgpt';
  /** OpenAI ChatGPT access token */
  chatgptAccessToken?: string;
  /** OpenAI ChatGPT account ID */
  chatgptAccountId?: string;
  /** xAI authentication mode */
  xaiAuthMode?: XAIAuthMode;
  /** Bedrock API mode */
  bedrockApiMode?: BedrockApiMode;
  /** Bedrock auth mode */
  bedrockAuthMode?: BedrockAuthMode;
  /** Bedrock AWS region */
  bedrockRegion?: string;
  /** Azure authentication method */
  azureAuthMethod?: 'api-key' | 'entra-id' | 'managed-identity';
  /** Azure tenant ID */
  azureTenantId?: string;
  /** Azure client ID */
  azureClientId?: string;
  /** Azure client secret */
  azureClientSecret?: string;
  /** Azure resource name */
  azureResourceName?: string;
  /** Azure deployment name */
  azureDeploymentName?: string;
  /** Azure API version */
  azureApiVersion?: string;
  /** Port for local provider */
  port?: number;

  // Environment variables
  /** AUTOHAND_ prefixed environment variables forwarded to the CLI subprocess */
  envVars?: AutohandEnvVars;

  // Hooks options
  /** Enable hooks globally */
  hooksEnabled?: boolean;
  /** Hook definitions to register */
  hooksDefinitions?: HookDefinition[];
}

export function buildCliArgs(options: TransportOptions): string[] {
  const args = ['--mode', 'rpc'];

  if (options.configPath !== undefined) args.push('--config', options.configPath);
  if (options.bare === true) args.push('--bare');
  if (options.noDaemon === true || options.daemon === false) args.push('--no-daemon');
  if (options.offline === true) args.push('--offline');
  if (options.ephemeral === true) args.push('--ephemeral');
  if (options.worktree === true) {
    args.push('--worktree');
  } else if (typeof options.worktree === 'string' && options.worktree !== '') {
    args.push('--worktree', options.worktree);
  } else if (options.worktree === false) {
    args.push('--no-worktree');
  }
  if (options.clientContext !== undefined) {
    args.push(
      '--client-context',
      options.clientContext === 'chrome' ? 'browser' : options.clientContext
    );
  }
  if (options.unrestricted === true) args.push('--unrestricted');
  if (options.restricted === true) args.push('--restricted');
  if (options.plan === true) args.push('--plan');
  if (options.autoMode === true) args.push('--auto-mode');
  if (options.autoSkill === true) args.push('--auto-skill');
  if (options.autoCommit === true) args.push('--auto-commit');
  if (options.idleLogout === false) args.push('--no-idle-logout');
  if (options.syncSettings !== undefined) args.push('--sync-settings', String(options.syncSettings));
  if (options.dream === true) args.push('--dream', 'on');
  if (options.dream === false) args.push('--no-dream');
  if (options.browser === true) args.push('--browser');
  if (options.browser === false) args.push('--no-browser');
  if (options.contextCompact === false) args.push('--no-context-compact');
  if (options.contextCompact === true) args.push('--context-compact');
  if (options.persistSession === true) args.push('--persist-session');
  if (options.sessionId !== undefined) args.push('--session-id', options.sessionId);
  if (options.sdkSessionReference !== undefined) {
    args.push('--sdk-session-reference', options.sdkSessionReference);
  }
  if (options.sdkResumeLast === true) args.push('--sdk-resume-last');
  if (options.resume === true) args.push('--resume');
  if (options.continue === true) args.push('--continue');
  if (options.fork !== undefined) args.push('--fork', options.fork);
  if (options.sessionPath !== undefined) args.push('--session-path', options.sessionPath);
  if (options.autoSaveInterval !== undefined) args.push('--auto-save-interval', String(options.autoSaveInterval));
  if (options.agentsMdEnable === false) args.push('--no-agents-md');
  if (options.agentsMdEnable === true) args.push('--agents-md');
  if (options.agentsMdCreate === true) args.push('--agents-md-create');
  if (options.agentsMdPath !== undefined) args.push('--agents-md-path', options.agentsMdPath);
  if (options.agentsMdAutoUpdate === true) args.push('--agents-md-auto-update');
  if (options.maxTokens !== undefined) args.push('--max-tokens', String(options.maxTokens));
  if (options.compressionThreshold !== undefined) args.push('--compression-threshold', String(options.compressionThreshold));
  if (options.summarizationThreshold !== undefined) args.push('--summarization-threshold', String(options.summarizationThreshold));
  if (options.skills !== undefined && options.skills.length > 0) args.push('--skills', options.skills.join(','));
  if (options.skillSources !== undefined && options.skillSources.length > 0) args.push('--skill-sources', options.skillSources.join(','));
  if (options.installMissingSkills === true) args.push('--install-missing-skills');
  if (options.allowedTools !== undefined && options.allowedTools.length > 0) {
    args.push('--allowed-tools', options.allowedTools.join(','));
  }
  if (options.disallowedTools !== undefined && options.disallowedTools.length > 0) {
    args.push('--disallowed-tools', options.disallowedTools.join(','));
  }
  if (options.maxIterations !== undefined) args.push('--max-iterations', String(options.maxIterations));
  if (options.maxRuntime !== undefined) args.push('--max-runtime', String(options.maxRuntime));
  if (options.maxRequests !== undefined) args.push('--max-requests', String(options.maxRequests));
  const maxDuration = options.maxDuration ?? options.maxDurationSeconds;
  if (maxDuration !== undefined) args.push('--max-duration', String(maxDuration));
  if (options.maxCost !== undefined) args.push('--max-cost', String(options.maxCost));
  if (options.searchEngine !== undefined) args.push('--search-engine', options.searchEngine);
  if (options.profile !== undefined) args.push('--profile', options.profile);
  const overrideGroups = [options.set, options.configOverrides, options.settingOverrides];
  for (let g = 0; g < overrideGroups.length; g += 1) {
    const group = overrideGroups[g];
    if (group === undefined) continue;
    for (let i = 0; i < group.length; i += 1) {
      const entry = group[i];
      if (entry !== undefined) {
        args.push('--set', entry);
      }
    }
  }
  if (options.displayLanguage !== undefined) args.push('--display-language', options.displayLanguage);
  if (options.sysPrompt !== undefined) args.push('--sys-prompt', options.sysPrompt);
  if (options.systemPromptFile !== undefined) args.push('--system-prompt-file', options.systemPromptFile);
  if (options.appendSysPrompt !== undefined) args.push('--append-sys-prompt', options.appendSysPrompt);
  if (options.appendSystemPromptFile !== undefined) args.push('--append-system-prompt-file', options.appendSystemPromptFile);
  if (options.mcpConfig !== undefined) args.push('--mcp-config', options.mcpConfig);
  if (options.agents !== undefined) args.push('--agents', options.agents);
  if (options.pluginDir !== undefined) args.push('--plugin-dir', options.pluginDir);
  if (options.model !== undefined) args.push('--model', options.model);
  if (options.temperature !== undefined) args.push('--temperature', String(options.temperature));
  if (options.yolo !== undefined) args.push('--yolo', options.yolo);
  if (options.yoloTimeout !== undefined) args.push('--yolo-timeout', String(options.yoloTimeout));
  if (options.addDir !== undefined) {
    for (let i = 0; i < options.addDir.length; i += 1) {
      const dir = options.addDir[i];
      if (dir !== undefined) args.push('--add-dir', dir);
    }
  }
  if (options.sdkSettingsVersion !== undefined) {
    args.push('--sdk-settings-version', String(options.sdkSettingsVersion));
  }
  if (options.extraArgs !== undefined) args.push(...options.extraArgs);

  return args;
}

function parseJsonRpcError(
  rawError: unknown,
  contextLabel: string
): JsonRpcProtocolError | Error {
  if (
    isRecord(rawError)
    && typeof rawError.message === 'string'
  ) {
    const code = typeof rawError.code === 'number' && Number.isFinite(rawError.code)
      ? rawError.code
      : -32000;
    return new JsonRpcProtocolError(code, rawError.message, rawError.data);
  }
  return new Error(`Malformed JSON-RPC error response for ${contextLabel}`);
}

export class Transport {
  private process: ChildProcess | null = null;
  private lineReader: LineReader | null = null;
  private pendingRequests = new Map<number | string, PendingRequest>();
  private notificationCallbacks = new Map<string, (params: unknown) => void>();
  private notificationObservers = new Set<(notification: WireNotification) => void>();
  private unknownNotificationCallback: ((method: string, params: unknown) => void) | null = null;
  private terminationCallbacks = new Set<(error: Error) => void>();
  private requestIdCounter = 0;
  private readonly debug: boolean;
  private startPromise: Promise<void> | null = null;
  private stopPromise: Promise<void> | null = null;
  private outputTerminationPromise: Promise<void> | null = null;
  private readerLoopPromise: Promise<void> | null = null;
  private readonly stderrLines = new BoundedRingQueue<string>(MAX_STDERR_LINES);
  private stderrPartial = '';
  private preparedSessionConfig: PreparedSessionAwarenessConfig | undefined;
  private lastProtocolError: JsonRpcProtocolError | null = null;

  /**
   * Create a new Transport instance
   * 
   * @param options - Transport configuration options
   */
  constructor(private options: TransportOptions = {}) {
    this.debug = options.debug ?? false;
  }

  /**
   * Start the CLI subprocess
   * 
   * Spawns the Autohand CLI in RPC mode and sets up communication channels.
   * The CLI is started with configurable flags based on TransportOptions.
   * 
   * @throws {Error} If the CLI process fails to start
   */
  async start(): Promise<void> {
    if (this.outputTerminationPromise !== null) await this.outputTerminationPromise;
    if (this.stopPromise !== null) await this.stopPromise;
    if (this.startPromise !== null) return this.startPromise;
    if (this.isRunning()) return;

    const operation = this.startProcess();
    this.startPromise = operation;
    try {
      await operation;
    } catch (error) {
      await this.cleanupPreparedSessionConfig();
      throw error;
    } finally {
      if (this.startPromise === operation) {
        this.startPromise = null;
      }
    }
  }

  private async startProcess(): Promise<void> {
    this.lastProtocolError = null;
    const explicitRunSettings = this.options.runSettings !== undefined
      || this.options.sdkSettingsVersion !== undefined;
    const builtSettings = (explicitRunSettings || this.options.provider !== undefined)
      ? buildRuntimeSettings(this.options)
      : undefined;
    const runtimeSettings = builtSettings !== undefined
      && (explicitRunSettings || Object.keys(builtSettings).length > 0)
      ? builtSettings
      : undefined;

    const cliPath = this.options.cliPath ?? await this.detectCLIBinary();
    const cwd = this.options.cwd ?? process.cwd();

    // Copy skill files before starting CLI
    if (this.options.skillFiles !== undefined) {
      await this.copySkillFiles(cwd);
    }

    if (this.debug) {
      this.log(`Starting CLI: ${cliPath}`);
      this.log(`Working directory: ${cwd}`);
    }

    await this.cleanupPreparedSessionConfig();
    this.preparedSessionConfig = this.options.sessionAwareness === undefined
      ? undefined
      : await prepareSessionAwarenessConfig({
        awareness: this.options.sessionAwareness,
        ...(this.options.configPath === undefined ? {} : { configPath: this.options.configPath }),
        ...(this.options.env === undefined ? {} : { env: this.options.env }),
        ...(this.options.envVars === undefined ? {} : { envVars: this.options.envVars }),
      });

    // Build CLI arguments
    const args = buildCliArgs({
      ...this.options,
      ...(this.preparedSessionConfig === undefined
        ? {}
        : { configPath: this.preparedSessionConfig.configPath }),
    });

    // Build environment variables to forward to CLI subprocess
    const env: Record<string, string> = {
      ...process.env,
      ...this.options.env,
    } as Record<string, string>;
    // Enable tool output streaming for SDK events
    env.AUTOHAND_STREAM_TOOL_OUTPUT = '1';
    if (this.options.provider === 'autohandai') {
      env.AUTOHAND_AI_PLAN = this.options.autohandAIPlan ?? 'cloud';
      if (this.options.apiKey !== undefined) {
        env.AUTOHAND_AI_API_KEY = this.options.apiKey;
      }
      if (this.options.baseUrl !== undefined) {
        env.AUTOHAND_AI_BASE_URL = this.options.baseUrl;
      }
    }
    if (this.options.envVars !== undefined) {
      for (const [key, value] of Object.entries(this.options.envVars)) {
        if (value !== undefined) {
          env[key] = value;
        }
      }
    }

    if (this.options.provider !== undefined) {
      env.AUTOHAND_PROVIDER = this.options.provider;
    }

    if (runtimeSettings !== undefined && env.AUTOHAND_RUN_SETTINGS === undefined) {
      env.AUTOHAND_RUN_SETTINGS = JSON.stringify(runtimeSettings);
    }
    if (
      env.AUTOHAND_RUN_SETTINGS !== undefined
      && this.options.sdkSettingsVersion === undefined
      && !args.includes('--sdk-settings-version')
    ) {
      args.push('--sdk-settings-version', '1');
    }

    if (this.debug) {
      this.log(`CLI args: ${args.join(' ')}`);
    }

    this.stderrLines.clear();
    this.stderrPartial = '';
    const stderrDecoder = new StringDecoder('utf8');

    const child = spawn(cliPath, args, {
      cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
      env,
    });
    this.process = child;

    child.stdin?.on('error', () => {
      // Handled via stdin.write callback and process/stdout termination handlers.
    });

    child.on('error', (error) => {
      const failure = this.lastProtocolError ?? new Error(`CLI process error: ${error.message}`);
      if (this.debug) this.log(failure.message);
      this.handleProcessTermination(child, failure);
    });

    // Setup line reader for stdout
    const stdout = child.stdout;
    if (stdout === null) {
      child.kill('SIGTERM');
      this.process = null;
      throw new Error('Process stdout not available');
    }
    const reader = new LineReader(stdout);
    this.lineReader = reader;
    const readerLoop = this.startReadingResponses(child, reader);
    this.readerLoopPromise = readerLoop;

    child.on('exit', (code, signal) => {
      void (async () => {
        await this.awaitReaderDrain(readerLoop);
        const tail = stderrDecoder.end();
        if (tail.length > 0) this.appendStderrText(tail);
        if (this.stderrPartial.length > 0) {
          this.stderrLines.push(this.stderrPartial);
          this.stderrPartial = '';
        }

        const protocolError = this.lastProtocolError;
        const detail = code !== null ? `code ${code}` : `signal ${signal ?? 'unknown'}`;
        const stderr = this.getStderrTail();
        const failure = protocolError
          ?? new Error(`CLI process exited with ${detail}${stderr === '' ? '' : `:\n${stderr}`}`);
        if (this.debug) this.log(failure.message);
        this.handleProcessTermination(child, failure);
      })();
    });

    // Keep stderr out of the JSON-RPC stdout channel using bounded O(1) ring storage.
    child.stderr?.on('data', (data: Buffer | string) => {
      const text = typeof data === 'string' ? data : stderrDecoder.write(data);
      if (text.length > 0) {
        this.appendStderrText(text);
        if (this.debug) this.log(`STDERR: ${text}`);
      }
    });

    // The spawn event means the subprocess exists and its stdin pipe is ready.
    // JSON-RPC input may safely be buffered while the CLI finishes initialization.
    await new Promise<void>((resolve, reject) => {
      const cleanup = (): void => {
        child.off('spawn', onSpawn);
        child.off('error', onError);
        child.off('exit', onExit);
      };
      const onSpawn = (): void => {
        cleanup();
        resolve();
      };
      const onError = (error: Error): void => {
        cleanup();
        reject(this.lastProtocolError ?? new Error(`Failed to start CLI: ${error.message}`));
      };
      const onExit = (code: number | null, signal: NodeJS.Signals | null): void => {
        cleanup();
        void this.awaitReaderDrain(readerLoop).then(() => {
          reject(
            this.lastProtocolError ?? new Error(
              `CLI process exited during startup (${code !== null ? `code ${code}` : `signal ${signal ?? 'unknown'}`})`
            )
          );
        });
      };

      child.once('spawn', onSpawn);
      child.once('error', onError);
      child.once('exit', onExit);
    });

    if (this.process !== child || child.exitCode !== null) {
      await this.awaitReaderDrain(readerLoop);
      throw this.lastProtocolError ?? new Error('CLI process exited before startup completed');
    }
  }

  private appendStderrText(text: string): void {
    let cursor = 0;
    let newlineIndex = text.indexOf('\n');
    while (newlineIndex !== -1) {
      let segment = text.slice(cursor, newlineIndex);
      if (this.stderrPartial.length > 0) {
        segment = this.stderrPartial + segment;
        this.stderrPartial = '';
      }
      if (segment.endsWith('\r')) {
        segment = segment.slice(0, -1);
      }
      if (segment.length > 0) {
        this.stderrLines.push(segment);
      }
      cursor = newlineIndex + 1;
      newlineIndex = text.indexOf('\n', cursor);
    }
    if (cursor < text.length) {
      this.stderrPartial += text.slice(cursor);
    }
  }

  /**
   * Stop the CLI subprocess
   * 
   * Gracefully terminates the CLI process using SIGTERM and waits for exit.
   */
  async stop(): Promise<void> {
    if (this.stopPromise !== null) return this.stopPromise;

    const operation = this.stopProcess();
    this.stopPromise = operation;
    try {
      await operation;
    } finally {
      if (this.stopPromise === operation) {
        this.stopPromise = null;
      }
    }
  }

  private async stopProcess(): Promise<void> {
    if (this.outputTerminationPromise !== null) await this.outputTerminationPromise;
    const starting = this.startPromise;
    if (starting !== null) {
      await starting.catch(() => undefined);
    }
    const child = this.process;
    const stopped = new Error('CLI process stopped');
    this.process = null;
    this.readerLoopPromise = null;
    this.lineReader?.close(stopped);
    this.lineReader = null;
    this.failPendingRequests(stopped);

    if (child === null || child.exitCode !== null) {
      child?.stdin?.removeAllListeners();
      child?.removeAllListeners();
      child?.stdout?.removeAllListeners();
      child?.stderr?.removeAllListeners();
      await this.cleanupPreparedSessionConfig();
      return;
    }

    if (this.debug) this.log('Stopping CLI process');
    child.stdin?.end();
    child.kill('SIGTERM');

    const exited = await this.waitForExit(child, 1_000);
    if (!exited && child.exitCode === null) {
      child.kill('SIGKILL');
      await this.waitForExit(child, 1_000);
    }
    child.stdin?.removeAllListeners();
    child.removeAllListeners();
    child.stdout?.removeAllListeners();
    child.stderr?.removeAllListeners();
    await this.cleanupPreparedSessionConfig();
  }

  /**
   * Send a JSON-RPC request
   * 
   * Sends a JSON-RPC 2.0 request to the CLI and waits for the response.
   * Requests are matched by ID and have a configurable timeout.
   * 
   * @param method - RPC method name
   * @param params - Method parameters
   * @returns Promise that resolves with the response result
   * @throws {Error} If the process is not started, request times out, or an error response is received
   */
  async request(method: string, params?: unknown): Promise<unknown> {
    const child = this.process;
    if (child === null || child.exitCode !== null || child.stdin === null || !child.stdin.writable) {
      if (this.readerLoopPromise !== null) {
        await this.awaitReaderDrain(this.readerLoopPromise);
      }
      if (this.lastProtocolError !== null) {
        throw this.lastProtocolError;
      }
      throw new Error('CLI process not started');
    }

    const id = ++this.requestIdCounter;
    const request = {
      jsonrpc: '2.0',
      method,
      params,
      id,
    };

    if (this.debug) {
      this.log(`Sending request: ${method} (id: ${id})`);
    }

    const serialized = `${JSON.stringify(request)}\n`;
    const activeReaderLoop = this.readerLoopPromise;
    const responsePromise = new Promise<unknown>((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pendingRequests.delete(id);
        reject(new Error(`Request timeout: ${method}`));
      }, this.options.timeout ?? 300000);

      this.pendingRequests.set(id, { method, resolve, reject, timeout });
    });

    try {
      child.stdin.write(serialized, (error) => {
        if (error !== null && error !== undefined) {
          void (async () => {
            if (activeReaderLoop !== null) {
              await this.awaitReaderDrain(activeReaderLoop);
            }
            this.failPendingRequest(
              id,
              this.lastProtocolError ?? new Error(`Failed to write RPC request ${method}: ${error.message}`)
            );
          })();
        }
      });
    } catch (error) {
      if (activeReaderLoop !== null) {
        await this.awaitReaderDrain(activeReaderLoop);
      }
      this.failPendingRequest(
        id,
        this.lastProtocolError ?? new Error(
          `Failed to write RPC request ${method}: ${error instanceof Error ? error.message : String(error)}`
        )
      );
    }

    return responsePromise;
  }

  /**
   * Register a notification callback
   * 
   * Registers a callback for a specific JSON-RPC notification method.
   * Notifications are server-to-client messages that don't have an ID.
   * 
   * @param method - Notification method name
   * @param callback - Callback function to handle the notification
   */
  onNotification(method: string, callback: (params: unknown) => void): void {
    this.notificationCallbacks.set(method, callback);
  }

  /** Observe every notification without replacing typed handlers. Delivery is synchronous and ordered. */
  observeNotifications(callback: (notification: WireNotification) => void): () => void {
    this.notificationObservers.add(callback);
    return () => {
      this.notificationObservers.delete(callback);
    };
  }

  /** Register the raw fallback invoked when no method-specific handler exists. */
  onUnknownNotification(callback: (method: string, params: unknown) => void): void {
    this.unknownNotificationCallback = callback;
  }

  /**
   * Remove a notification callback
   * 
   * Removes the callback for a specific notification method.
   * 
   * @param method - Notification method name
   */
  offNotification(method: string): void {
    this.notificationCallbacks.delete(method);
  }

  /** Register a callback that runs when the active CLI process exits unexpectedly. */
  onTermination(callback: (error: Error) => void): void {
    this.terminationCallbacks.add(callback);
  }

  /** Return any pre-flight `id: null` JSON-RPC error emitted by the CLI process. */
  getLastProtocolError(): JsonRpcProtocolError | null {
    return this.lastProtocolError;
  }

  /** Drain pending stdout frames (bounded) and return any pre-flight `id: null` JSON-RPC error. */
  async awaitProtocolError(): Promise<JsonRpcProtocolError | null> {
    if (this.readerLoopPromise !== null) {
      await this.awaitReaderDrain(this.readerLoopPromise);
    }
    return this.lastProtocolError;
  }

  /**
   * Start reading responses from stdout
   * 
   * Begins the loop that reads JSON-RPC responses from stdout
   * and dispatches them to the appropriate handlers.
   * 
   * @private
   */
  private async startReadingResponses(child: ChildProcess, reader: LineReader): Promise<void> {
    let failure: Error = new Error('CLI stdout closed');
    try {
      while (!reader.isClosed() || reader.hasPendingLines()) {
        const line = await reader.readLine();
        this.handleLine(line);
      }
    } catch (error) {
      failure = this.lastProtocolError ?? new Error(
        `CLI stdout closed: ${error instanceof Error ? error.message : String(error)}`
      );
    }

    if (this.lastProtocolError !== null) {
      failure = this.lastProtocolError;
    }

    if (this.debug) this.log(failure.message);
    if (this.process === child && this.lineReader === reader) {
      const operation = this.terminateAfterStdoutClosure(child, failure);
      this.outputTerminationPromise = operation;
      try {
        await operation;
      } finally {
        if (this.outputTerminationPromise === operation) {
          this.outputTerminationPromise = null;
        }
      }
    }
  }

  private async terminateAfterStdoutClosure(child: ChildProcess, failure: Error): Promise<void> {
    this.handleProcessTermination(child, failure);
    child.stdin?.destroy();
    if (child.exitCode !== null) {
      child.removeAllListeners();
      child.stdout?.removeAllListeners();
      child.stderr?.removeAllListeners();
      return;
    }

    child.kill('SIGTERM');
    const exited = await this.waitForExit(child, 1_000);
    if (!exited && child.exitCode === null) {
      child.kill('SIGKILL');
      await this.waitForExit(child, 1_000);
    }
    child.removeAllListeners();
    child.stdout?.removeAllListeners();
    child.stderr?.removeAllListeners();
  }

  /**
   * Handle a line from stdout
   * 
   * Parses a JSON-RPC message and dispatches it to either a request callback,
   * a pre-flight `id: null` startup error handler, or a notification callback.
   * 
   * @param line - Raw JSON line from stdout
   * @private
   */
  private handleLine(line: string): void {
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      if (this.debug) this.log(`Error parsing line: ${line}`);
      return;
    }

    if (!isRecord(parsed)) return;

    if (parsed.id !== undefined) {
      if (parsed.id === null) {
        // CLI-3 pre-flight startup error (`id: null`, e.g. -32010 / -32011)
        if ('error' in parsed) {
          const err = parseJsonRpcError(parsed.error, 'CLI startup');
          const protocolError = err instanceof JsonRpcProtocolError
            ? err
            : new JsonRpcProtocolError(-32010, err.message);
          this.lastProtocolError = protocolError;
          this.failPendingRequests(protocolError);
        }
        return;
      }

      if (typeof parsed.id !== 'number' && typeof parsed.id !== 'string') {
        return;
      }

      // Response to an in-flight request
      const pending = this.pendingRequests.get(parsed.id);
      if (pending !== undefined) {
        this.pendingRequests.delete(parsed.id);
        clearTimeout(pending.timeout);
        if ('error' in parsed) {
          pending.reject(parseJsonRpcError(parsed.error, pending.method));
        } else if ('result' in parsed) {
          pending.resolve(parsed.result);
        } else {
          pending.reject(new Error(`Malformed JSON-RPC response for ${pending.method}`));
        }
      }
      return;
    }

    // Server-to-client notification
    if (typeof parsed.method !== 'string') return;
    if (this.notificationObservers.size > 0) {
      for (const observer of this.notificationObservers) {
        try {
          observer({ method: parsed.method, params: structuredClone(parsed.params) });
        } catch {
          if (this.debug) this.log('Notification observer failed');
        }
      }
    }
    const callback = this.notificationCallbacks.get(parsed.method);
    if (callback !== undefined) {
      callback(parsed.params);
    } else {
      this.unknownNotificationCallback?.(parsed.method, parsed.params);
    }
  }

  /**
   * Detect the CLI binary for the current platform
   * 
   * Determines the appropriate binary name based on the operating system
   * and architecture, honoring `AUTOHAND_CLI_PATH` overrides before checking
   * the package `cli/` directory or system PATH.
   * 
   * @returns Path to the CLI binary
   * @throws {Error} If the platform is not supported
   * @private
   */
  private async detectCLIBinary(): Promise<string> {
    const override = this.options.envVars?.AUTOHAND_CLI_PATH
      ?? this.options.env?.AUTOHAND_CLI_PATH
      ?? process.env.AUTOHAND_CLI_PATH;
    if (override !== undefined && override.trim().length > 0) {
      return override;
    }

    const platform = os.platform();
    const arch = os.arch();

    let binaryName: string;

    switch (platform) {
      case 'darwin':
        binaryName = arch === 'arm64' ? 'autohand-macos-arm64' : 'autohand-macos-x64';
        break;
      case 'linux':
        binaryName = arch === 'arm64' ? 'autohand-linux-arm64' : 'autohand-linux-x64';
        break;
      case 'win32':
        binaryName = 'autohand-windows-x64.exe';
        break;
      default:
        throw new Error(`Unsupported platform: ${platform}`);
    }

    // Try to find binary in package
    const packagePath = path.join(currentDirname, '../../cli', binaryName);

    // Check if package binary exists
    try {
      await fs.access(packagePath);
      return packagePath;
    } catch {
      // Fall back to system PATH
      return binaryName;
    }
  }

  /**
   * Log a message if debug mode is enabled
   * 
   * @param message - Message to log
   * @private
   */
  private log(message: string): void {
    if (this.debug) {
      console.log(`[Transport] ${message}`);
    }
  }

  /**
   * Check if the process is running
   * 
   * @returns true if the process exists and has not been killed
   */
  isRunning(): boolean {
    return this.process !== null && this.process.exitCode === null;
  }

  /** Process ID of the active CLI subprocess, when available. */
  getProcessId(): number | undefined {
    return this.process?.pid;
  }

  /** Return the last stderr lines emitted by the CLI without mixing them into RPC stdout. */
  getStderrTail(): string {
    if (this.stderrLines.length === 0 && this.stderrPartial.length === 0) {
      return '';
    }
    const snapshot = new BoundedRingQueue<string>(MAX_STDERR_LINES);
    this.stderrLines.drainTo(snapshot);
    const lines: string[] = [];
    while (snapshot.length > 0) {
      const line = snapshot.shift();
      if (line !== undefined) {
        lines.push(line);
        this.stderrLines.push(line);
      }
    }
    if (this.stderrPartial.length > 0) {
      lines.push(this.stderrPartial);
    }
    return lines.join('\n');
  }

  private async awaitReaderDrain(readerLoop: Promise<void>): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        readerLoop.catch(() => undefined),
        new Promise<void>((resolve) => {
          timer = setTimeout(resolve, 50);
        }),
      ]);
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  private handleProcessTermination(child: ChildProcess, error: Error): void {
    if (this.process !== child) return;
    this.process = null;
    this.readerLoopPromise = null;
    this.lineReader?.close(error);
    this.lineReader = null;
    this.failPendingRequests(error);
    void this.cleanupPreparedSessionConfig();
    for (const callback of this.terminationCallbacks) {
      callback(error);
    }
  }

  private async cleanupPreparedSessionConfig(): Promise<void> {
    const prepared = this.preparedSessionConfig;
    this.preparedSessionConfig = undefined;
    await prepared?.cleanup();
  }

  private failPendingRequest(id: number | string, error: Error): void {
    const pending = this.pendingRequests.get(id);
    if (pending === undefined) return;
    this.pendingRequests.delete(id);
    clearTimeout(pending.timeout);
    if (error instanceof JsonRpcProtocolError) {
      pending.reject(
        new JsonRpcProtocolError(
          error.code,
          `${error.message} (pending RPC: ${pending.method})`,
          error.data
        )
      );
    } else {
      pending.reject(error);
    }
  }

  private failPendingRequests(error: Error): void {
    if (this.pendingRequests.size === 0) return;
    const requests = [...this.pendingRequests.values()];
    this.pendingRequests.clear();
    for (let i = 0; i < requests.length; i += 1) {
      const pending = requests[i];
      if (pending === undefined) continue;
      clearTimeout(pending.timeout);
      if (error instanceof JsonRpcProtocolError) {
        pending.reject(
          new JsonRpcProtocolError(
            error.code,
            `${error.message} (pending RPC: ${pending.method})`,
            error.data
          )
        );
      } else {
        pending.reject(new Error(`${error.message} (pending RPC: ${pending.method})`));
      }
    }
  }

  private async waitForExit(child: ChildProcess, timeoutMs: number): Promise<boolean> {
    if (child.exitCode !== null) return true;
    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        child.off('exit', onExit);
        resolve(false);
      }, timeoutMs);
      const onExit = (): void => {
        clearTimeout(timeout);
        resolve(true);
      };
      child.once('exit', onExit);
    });
  }

  /**
   * Copy skill files to the appropriate directories
   * 
   * Detects file paths in skills array and copies them to ~/.autohand/skills/
   * before starting the CLI. This enables using custom skill files via SDK config.
   * 
   * @param cwd - Working directory for resolving relative paths
   * @private
   */
  private async copySkillFiles(cwd: string): Promise<void> {
    const skillFiles = this.options.skillFiles;
    if (skillFiles === undefined || skillFiles.length === 0) return;

    const homeDir = os.homedir();
    const autohandSkillsDir = path.join(homeDir, '.autohand', 'skills');

    for (let i = 0; i < skillFiles.length; i += 1) {
      const skill = skillFiles[i];
      if (skill === undefined) continue;
      const srcPath = path.resolve(cwd, skill);

      try {
        await fs.access(srcPath);

        const parts = skill.split(SKILL_PATH_SPLIT_REGEX).filter(
          (p) => p !== '' && p !== '.' && p !== '..'
        );
        let skillName = parts[parts.length - 1];
        if (skillName === 'SKILL.md' && parts.length > 1) {
          skillName = parts[parts.length - 2];
        }
        skillName = skillName?.replace(SKILL_MD_EXT_REGEX, '') ?? 'custom-skill';

        const destDir = path.join(autohandSkillsDir, skillName);
        const destPath = path.join(destDir, 'SKILL.md');

        await fs.mkdir(destDir, { recursive: true });
        await fs.copyFile(srcPath, destPath);

        if (this.debug) this.log(`Copied skill file: ${srcPath} -> ${destPath}`);
      } catch (error) {
        if (this.debug) this.log(`Failed to copy skill file ${skill}: ${String(error)}`);
      }
    }
  }
}
