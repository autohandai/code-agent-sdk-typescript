/**
 * Type definitions for Autohand CLI Wrapper SDK
 * Based on CLI RPC protocol at cli-3/src/modes/rpc/types.ts
 */

// ============================================================================
// JSON-RPC 2.0 Base Types
// ============================================================================

/** An unmodified CLI notification, including future methods and payload shapes. */
export interface WireNotification {
  readonly method: string;
  readonly params: unknown;
}

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  method: string;
  params?: JsonRpcParams;
  id?: JsonRpcId;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  result?: unknown;
  error?: JsonRpcError;
  id: JsonRpcId;
}

export interface JsonRpcError {
  code: number;
  message: string;
  data?: unknown;
}

/**
 * Structured JSON-RPC protocol error carrying CLI-3's numeric error code and
 * optional error payload (`data`), including pre-flight `id: null` startup errors.
 */
export class JsonRpcProtocolError extends Error {
  readonly code: number;
  readonly data?: unknown;

  constructor(code: number, message: string, data?: unknown) {
    super(message);
    this.name = 'JsonRpcProtocolError';
    this.code = code;
    if (data !== undefined) {
      this.data = data;
    }
  }
}

// ============================================================================
// Skills Registry RPC Types
// ============================================================================

/** Community skill metadata returned by the CLI registry. */
export interface RpcCommunitySkill {
  id: string;
  name: string;
  description: string;
  category: string;
  tags?: string[];
  rating?: number;
  downloadCount?: number;
  isFeatured?: boolean;
  isCurated?: boolean;
}

/** Options for refreshing the community skills registry. */
export interface GetSkillsRegistryParams {
  forceRefresh?: boolean;
}

/** Result returned by `autohand.getSkillsRegistry`. */
export interface GetSkillsRegistryResult {
  success: boolean;
  skills: RpcCommunitySkill[];
  categories: Array<{ name: string; count: number }>;
  error?: string;
}

/** Options for installing a community skill. */
export interface InstallSkillParams {
  skillName: string;
  scope: 'user' | 'project';
  force?: boolean;
}

/** Result returned by `autohand.installSkill`. */
export interface InstallSkillResult {
  success: boolean;
  skillName?: string;
  path?: string;
  error?: string;
}

export type JsonRpcId = string | number | null;
export type JsonRpcParams = Record<string, unknown> | unknown[];

// ============================================================================
// Provider Detection
// ============================================================================

/**
 * Canonical built-in providers in CLI-3 (17 total).
 */
export const BUILT_IN_PROVIDER_NAMES = [
  'autohandai',
  'openrouter',
  'anthropic',
  'ollama',
  'llamacpp',
  'openai',
  'mlx',
  'llmgateway',
  'azure',
  'zai',
  'sakana',
  'vertexai',
  'xai',
  'cerebras',
  'nvidia',
  'deepseek',
  'bedrock',
] as const;

/**
 * Available built-in providers in CLI-3
 */
export type BuiltInProviderName = (typeof BUILT_IN_PROVIDER_NAMES)[number];

export type CustomProviderId = `custom:${string}`;
export type ExtensionProviderId = `extension:${string}`;
export type BlueprintLocalProviderName = 'blueprint-local';
export type ProviderName =
  | BuiltInProviderName
  | CustomProviderId
  | ExtensionProviderId
  | BlueprintLocalProviderName;

export const REASONING_EFFORTS = [
  'none',
  'low',
  'medium',
  'high',
  'xhigh',
  'max',
] as const;

export type ReasoningEffort = (typeof REASONING_EFFORTS)[number];

export type XAIAuthMode = 'api-key' | 'oauth';
export type BedrockApiMode = 'converse' | 'openai-chat' | 'openai-responses';
export type BedrockAuthMode = 'aws-credentials' | 'bedrock-api-key';
export type ClientContext =
  | 'cli'
  | 'vscode'
  | 'browser'
  | 'chrome'
  | 'slack'
  | 'api'
  | 'restricted'
  | 'blueprint'
  | (string & Record<never, never>);
export type SearchEngineProvider =
  | 'autohand'
  | 'browser-profile'
  | 'exa'
  | 'google'
  | 'brave'
  | 'duckduckgo'
  | 'parallel'
  | (string & Record<never, never>);

const VALID_REASONING_EFFORTS = new Set<string>(REASONING_EFFORTS);
const VALID_OPENAI_AUTH_MODES = new Set<string>(['api-key', 'chatgpt']);
const VALID_AZURE_AUTH_METHODS = new Set<string>(['api-key', 'entra-id', 'managed-identity']);
const VALID_XAI_AUTH_MODES = new Set<string>(['api-key', 'oauth']);
const VALID_BEDROCK_API_MODES = new Set<string>(['converse', 'openai-chat', 'openai-responses']);
const VALID_BEDROCK_AUTH_MODES = new Set<string>(['aws-credentials', 'bedrock-api-key']);
const SKILL_PATH_SPLIT_REGEX = /[\\/]/;
const SKILL_MD_EXT_REGEX = /\.md$/i;
const LEADING_TILDE_REGEX = /^~/;

/**
 * AUTOHAND_ prefixed environment variables supported by CLI-3.
 * These are forwarded to the CLI subprocess when spawning.
 */
export interface AutohandEnvVars {
  /** CLI executable override; an explicit SDK cliPath takes precedence. */
  AUTOHAND_CLI_PATH?: string;
  /** Provider selection for the CLI process; explicit SDK provider takes precedence. */
  AUTOHAND_PROVIDER?: ProviderName;
  /** Private JSON settings envelope paired with `--sdk-settings-version 1`. */
  AUTOHAND_RUN_SETTINGS?: string;
  /** Base directory for all Autohand user data and configuration (default: ~/.autohand) */
  AUTOHAND_HOME?: string;
  /** API base URL for authentication and sync services */
  AUTOHAND_API_URL?: string;
  /** Web authentication URL override */
  AUTOHAND_AUTH_URL?: string;
  /** Authentication API base URL override */
  AUTOHAND_AUTH_API_URL?: string;
  /** Selected Autohand account ID for cloud, billing, and trace binding */
  AUTOHAND_ACCOUNT_ID?: string;
  /** Config file path override */
  AUTOHAND_CONFIG?: string;
  /** Autohand AI API key for SDK Cloud usage */
  AUTOHAND_AI_API_KEY?: string;
  /** Autohand AI base URL override */
  AUTOHAND_AI_BASE_URL?: string;
  /** Autohand AI plan style (cloud or local) */
  AUTOHAND_AI_PLAN?: string;
  /** Boolean override for Autohand AI inference */
  AUTOHAND_FEATURE_AUTOHAND_INFERENCE?: string;
  /** Alias boolean override for Autohand AI inference */
  AUTOHAND_INFERENCE_ENABLED?: string;
  /** Default model when AUTOHAND_AI_* environment credentials are used */
  AUTOHAND_MODEL?: string;
  /** Enable debug logging mode ('1' to enable) */
  AUTOHAND_DEBUG?: string;
  /** Enable the minimal explicit runtime used by --bare */
  AUTOHAND_CODE_SIMPLE?: string;
  /** Client identifier for calling surfaces (e.g., 'chrome', 'slack', 'desktop', 'mobile', 'vscode', 'zed') */
  AUTOHAND_CLIENT_NAME?: string;
  /** Client version string */
  AUTOHAND_CLIENT_VERSION?: string;
  /** Auth code for headless setup */
  AUTOHAND_CODE?: string;
  /** Display language locale override */
  AUTOHAND_LOCALE?: string;
  /** Suppress startup banner ('1' to suppress) */
  AUTOHAND_NO_BANNER?: string;
  /** Disable authenticated idle logout for long-running sessions */
  AUTOHAND_NO_IDLE_LOGOUT?: string;
  /** Force non-interactive mode ('1' to enable) */
  AUTOHAND_NON_INTERACTIVE?: string;
  /** Disable startup network operations & background update checks ('1' or 'true') */
  AUTOHAND_OFFLINE?: string;
  /** Permission callback timeout in milliseconds */
  AUTOHAND_PERMISSION_CALLBACK_TIMEOUT?: string;
  /** Permission callback URL for external approval */
  AUTOHAND_PERMISSION_CALLBACK_URL?: string;
  /** Company/enterprise secret for team features */
  AUTOHAND_SECRET?: string;
  /** Share API URL override */
  AUTOHAND_SHARE_URL?: string;
  /** Skip telemetry ping on startup ('1' to skip) */
  AUTOHAND_SKIP_PING?: string;
  /** Skip version check on startup ('1' to skip) */
  AUTOHAND_SKIP_UPDATE_CHECK?: string;
  /** Skip interactive update prompt ('1' to skip) */
  AUTOHAND_SKIP_UPDATE_PROMPT?: string;
  /** Disable automatic error reporting ('1' to disable) */
  AUTOHAND_DISABLE_AUTO_REPORT?: string;
  /** Stream tool output in real-time ('1' to enable) */
  AUTOHAND_STREAM_TOOL_OUTPUT?: string;
  /** Disable terminal regions for box drawing ('0' to disable) */
  AUTOHAND_TERMINAL_REGIONS?: string;
  /** Default thinking level (low, medium, high) */
  AUTOHAND_THINKING_LEVEL?: string;
  /** TMUX session indicator ('1' when launched from tmux) */
  AUTOHAND_TMUX_LAUNCHED?: string;
  /** Auto-confirm prompts without user interaction ('1' to enable) */
  AUTOHAND_YES?: string;
}

/**
 * Validation error for provider-specific options
 */
export class ProviderConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProviderConfigError';
  }
}

/**
 * Validate provider-specific configuration options
 * 
 * @throws {ProviderConfigError} If configuration is invalid for the specified provider
 */
export function validateProviderConfig(
  provider: ProviderName,
  config: SDKConfig,
  options: { allowInheritedConfig?: boolean } = {},
): void {
  const inherited = options.allowInheritedConfig === true;

  if (config.reasoningEffort !== undefined && !VALID_REASONING_EFFORTS.has(config.reasoningEffort)) {
    throw new ProviderConfigError(
      `Invalid reasoningEffort: ${config.reasoningEffort}. Must be one of: ${REASONING_EFFORTS.join(', ')}`
    );
  }

  switch (provider) {
    case 'openai':
      validateOpenAIConfig(config, inherited);
      break;
    case 'azure':
      validateAzureConfig(config, inherited);
      break;
    case 'xai':
      validateXAIConfig(config, inherited);
      break;
    case 'bedrock':
      validateBedrockConfig(config, inherited);
      break;
    case 'anthropic':
    case 'zai':
    case 'sakana':
    case 'openrouter':
    case 'llmgateway':
    case 'cerebras':
    case 'deepseek':
    case 'vertexai':
    case 'nvidia':
      validateCloudProviderConfig(provider, config, inherited);
      break;
    case 'autohandai':
      if (config.autohandAIPlan !== 'local') {
        validateCloudProviderConfig(provider, config, inherited);
      }
      break;
    case 'ollama':
    case 'llamacpp':
    case 'mlx':
      validateLocalProviderConfig(provider, config);
      break;
    case 'blueprint-local':
      break;
    default:
      if (provider.startsWith('custom:') || provider.startsWith('extension:')) {
        return;
      }
  }
}

function validateOpenAIConfig(config: SDKConfig, inherited: boolean): void {
  if (config.openaiAuthMode !== undefined && !VALID_OPENAI_AUTH_MODES.has(config.openaiAuthMode)) {
    throw new ProviderConfigError(
      `Invalid openaiAuthMode: ${config.openaiAuthMode}. Must be 'api-key' or 'chatgpt'`
    );
  }

  if (config.openaiAuthMode === 'chatgpt') {
    if ((!inherited && config.chatgptAccessToken === undefined) || config.chatgptAccessToken === '') {
      throw new ProviderConfigError('chatgptAccessToken is required when openaiAuthMode is chatgpt');
    }
    if ((!inherited && config.chatgptAccountId === undefined) || config.chatgptAccountId === '') {
      throw new ProviderConfigError('chatgptAccountId is required when openaiAuthMode is chatgpt');
    }
  } else {
    // api-key mode (default) requires an apiKey
    if ((!inherited && config.apiKey === undefined) || config.apiKey === '') {
      throw new ProviderConfigError("apiKey is required for provider 'openai'");
    }
  }
}

function validateXAIConfig(config: SDKConfig, inherited: boolean): void {
  if (config.xaiAuthMode !== undefined && !VALID_XAI_AUTH_MODES.has(config.xaiAuthMode)) {
    throw new ProviderConfigError(
      `Invalid xaiAuthMode: ${config.xaiAuthMode}. Must be 'api-key' or 'oauth'`
    );
  }
  if (config.xaiAuthMode === 'oauth') {
    return;
  }
  validateCloudProviderConfig('xai', config, inherited);
}

function validateBedrockConfig(config: SDKConfig, inherited: boolean): void {
  if (config.bedrockApiMode !== undefined && !VALID_BEDROCK_API_MODES.has(config.bedrockApiMode)) {
    throw new ProviderConfigError(
      `Invalid bedrockApiMode: ${config.bedrockApiMode}. Must be 'converse', 'openai-chat', or 'openai-responses'`
    );
  }
  if (config.bedrockAuthMode !== undefined && !VALID_BEDROCK_AUTH_MODES.has(config.bedrockAuthMode)) {
    throw new ProviderConfigError(
      `Invalid bedrockAuthMode: ${config.bedrockAuthMode}. Must be 'aws-credentials' or 'bedrock-api-key'`
    );
  }
  if (config.bedrockAuthMode === 'bedrock-api-key') {
    if ((!inherited && config.apiKey === undefined) || config.apiKey === '') {
      throw new ProviderConfigError("apiKey is required when bedrockAuthMode is 'bedrock-api-key'");
    }
  }
}

function validateAzureConfig(config: SDKConfig, inherited: boolean): void {
  if (config.azureAuthMethod !== undefined && !VALID_AZURE_AUTH_METHODS.has(config.azureAuthMethod)) {
    throw new ProviderConfigError(
      `Invalid azureAuthMethod: ${config.azureAuthMethod}. Must be 'api-key', 'entra-id', or 'managed-identity'`
    );
  }

  const authMethod = config.azureAuthMethod ?? 'api-key';

  if (authMethod === 'entra-id') {
    if ((!inherited && config.azureTenantId === undefined) || config.azureTenantId === '') {
      throw new ProviderConfigError('azureTenantId is required when azureAuthMethod is entra-id');
    }
    if ((!inherited && config.azureClientId === undefined) || config.azureClientId === '') {
      throw new ProviderConfigError('azureClientId is required when azureAuthMethod is entra-id');
    }
    if ((!inherited && config.azureClientSecret === undefined) || config.azureClientSecret === '') {
      throw new ProviderConfigError('azureClientSecret is required when azureAuthMethod is entra-id');
    }
  }

  if (authMethod === 'api-key' && ((!inherited && config.apiKey === undefined) || config.apiKey === '')) {
    throw new ProviderConfigError('apiKey is required when azureAuthMethod is api-key');
  }
}

function validateCloudProviderConfig(provider: ProviderName, config: SDKConfig, inherited: boolean): void {
  if ((!inherited && config.apiKey === undefined) || config.apiKey === '') {
    throw new ProviderConfigError(`apiKey is required for provider '${provider}'`);
  }
}

function validateLocalProviderConfig(provider: ProviderName, config: SDKConfig): void {
  if (config.port !== undefined && (config.port < 1 || config.port > 65535)) {
    throw new ProviderConfigError(
      `Invalid port: ${config.port}. Must be between 1 and 65535`
    );
  }

  void provider;
}

/**
 * Detect provider from model ID
 * Based on model ID patterns used by different providers
 */
export function detectProviderFromModel(model: string): ProviderName {
  if (!model) return 'openrouter';

  const modelLower = model.toLowerCase();

  if (modelLower === 'fantail' || modelLower === 'moa' || modelLower.startsWith('autohandai/')) {
    return 'autohandai';
  }

  if (modelLower === 'blueprint-local' || modelLower.startsWith('blueprint-local/')) {
    return 'blueprint-local';
  }

  if (modelLower.startsWith('custom:') || modelLower.startsWith('extension:')) {
    return modelLower as ProviderName;
  }

  // Zai models (glm-4.5, etc.)
  if (modelLower.includes('glm') || modelLower.includes('z-ai')) {
    return 'zai';
  }

  // Direct Anthropic namespace
  if (modelLower.startsWith('anthropic/')) {
    return 'anthropic';
  }

  // OpenRouter models (most models with /)
  if (modelLower.includes('/') && !modelLower.includes('gpt') && !modelLower.includes('claude')) {
    return 'openrouter';
  }

  // OpenAI models
  if (modelLower.includes('gpt') || modelLower.includes('o1') || modelLower.includes('o3') || modelLower.includes('o4') || modelLower.includes('chatgpt')) {
    return 'openai';
  }

  // Anthropic models (Claude): direct model IDs without vendor prefix use 'anthropic'
  if (modelLower.includes('claude')) {
    return modelLower.includes('/') ? 'openrouter' : 'anthropic';
  }

  // Azure models
  if (modelLower.includes('azure') || modelLower.startsWith('gpt-4') || modelLower.startsWith('gpt-5')) {
    return 'azure';
  }

  // xAI models (Grok)
  if (modelLower.includes('grok')) {
    return 'xai';
  }

  // DeepSeek models
  if (modelLower.includes('deepseek')) {
    return 'deepseek';
  }

  // Vertex AI models
  if (modelLower.includes('gemini') || modelLower.includes('vertex')) {
    return 'vertexai';
  }

  // NVIDIA models
  if (modelLower.includes('nvidia')) {
    return 'nvidia';
  }

  // Cerebras models
  if (modelLower.includes('cerebras')) {
    return 'cerebras';
  }

  // Local providers - default to ollama for common local model names
  if (modelLower.includes('llama') || modelLower.includes('mistral') || modelLower.includes('codellama')) {
    return 'ollama';
  }

  // Default to openrouter for unknown models
  return 'openrouter';
}

// ============================================================================
// Permission Types
// ============================================================================

/**
 * Permission modes matching CLI-3
 */
export type PermissionMode = 'interactive' | 'unrestricted' | 'restricted' | 'external';

/**
 * Legacy permission mode aliases accepted by older SDK call sites.
 *
 * New code should prefer PermissionMode for session policy and planMode for
 * planning-only execution.
 */
export type LegacyPermissionMode =
  | 'default'
  | 'acceptEdits'
  | 'bypassPermissions'
  | 'plan'
  | 'dontAsk'
  | 'auto'
  | 'ask'
  | 'yolo';

/**
 * CLI-3 permission prompt decisions.
 */
export type PermissionDecision =
  | 'allow_once'
  | 'deny_once'
  | 'allow_session'
  | 'deny_session'
  | 'allow_always_project'
  | 'allow_always_user'
  | 'deny_always_project'
  | 'deny_always_user'
  | 'alternative';

/**
 * Compatibility aliases accepted by the SDK and normalized before RPC.
 */
export type PermissionDecisionAlias = 'allow' | 'deny';

/**
 * Persistence scope for ergonomic permission helpers.
 */
export type PermissionDecisionScope = 'once' | 'session' | 'project' | 'user';

/**
 * Permission rule for fine-grained control
 */
export interface PermissionRule {
  /** Tool name (e.g., 'run_command', 'delete_path') */
  tool: string;
  /** Pattern to match (glob-style, e.g., 'npm *', 'git status') */
  pattern?: string;
  /** Action to take when matched */
  action: 'allow' | 'deny' | 'prompt';
}

/**
 * Permission settings matching CLI-3
 */
export interface PermissionSettings {
  /** Permission mode */
  mode?: PermissionMode;
  /** Commands/tools that never require approval */
  allowList?: string[];
  /** Commands/tools that are always blocked */
  denyList?: string[];
  /** Custom rules for fine-grained control */
  rules?: PermissionRule[];
  /** Remember user decisions for this session */
  rememberSession?: boolean;
  /** Patterns that are always denied (checked before allowPatterns) */
  denyPatterns?: string[];
  /** Patterns that are always allowed (checked after denyPatterns) */
  allowPatterns?: string[];
  /** If non-empty, only tools matching these patterns are allowed */
  availableTools?: string[];
  /** Tools matching these patterns are always excluded/denied */
  excludedTools?: string[];
  /** If true, all file-path tools are allowed without prompting */
  allPathsAllowed?: boolean;
  /** If true, all URL-fetching tools are allowed without prompting */
  allUrlsAllowed?: boolean;
}

// ============================================================================
// Skill Types
// ============================================================================

/**
 * Source locations where skills can be found
 */
export type SkillSource =
  | 'codex-user'       // ~/.codex/skills/**/SKILL.md (recursive)
  | 'codex-project'    // <cwd>/.codex/skills/**/SKILL.md (recursive)
  | 'claude-user'      // ~/.claude/skills/*/SKILL.md (one level)
  | 'claude-project'   // <cwd>/.claude/skills/*/SKILL.md (one level)
  | 'autohand-user'    // ~/.autohand/skills/**/SKILL.md (recursive)
  | 'autohand-project' // <cwd>/.autohand/skills/**/SKILL.md (recursive)
  | 'community';       // Downloaded from community API

/**
 * Skill frontmatter parsed from SKILL.md YAML header
 */
export interface SkillFrontmatter {
  /** Required: Skill name */
  name: string;
  /** Required: Description of what the skill does */
  description: string;
  /** Optional: License identifier */
  license?: string;
  /** Optional: Compatibility notes */
  compatibility?: string;
  /** Optional: Additional metadata */
  metadata?: Record<string, string>;
  /** Optional: Space-delimited list of allowed tools */
  'allowed-tools'?: string;
}

/**
 * Full skill definition
 */
export interface SkillDefinition extends SkillFrontmatter {
  /** Full markdown body content */
  body: string;
  /** Absolute path to the source SKILL.md file */
  path: string;
  /** Where this skill was loaded from */
  source: SkillSource;
  /** Whether this skill is currently active */
  isActive: boolean;
}

/**
 * Skill settings for SDK
 */
export interface SkillSettings {
  /** Enable automatic skill selection */
  autoSkill?: boolean;
  /** Specific skills to load (by name or file path) */
  skills?: SkillReference[];
  /** Skill sources to search */
  sources?: SkillSource[];
  /** Whether to install missing skills from community */
  installMissing?: boolean;
}

/**
 * Skill reference - either a skill name or a file path to a SKILL.md file.
 *
 * When a file path is detected (contains '/' or ends with '.md'), the SDK
 * copies the skill file to ~/.autohand/skills/ before starting the CLI.
 */
export type SkillReference =
  | string // Skill name or file path (auto-detected)
  | { name: string; path: string; scope?: 'user' | 'project' }; // Explicit skill with name and path

/**
 * Helper to detect if a skill reference is a file path
 */
export function isSkillFilePath(ref: SkillReference): ref is string {
  if (typeof ref === 'string') {
    return ref.includes('/') || ref.endsWith('.md');
  }
  return false;
}

/**
 * Extract skill name from a reference
 */
export function getSkillName(ref: SkillReference): string {
  if (typeof ref === 'string') {
    // For file paths, use directory name or basename without extension
    if (isSkillFilePath(ref)) {
      const parts = ref.split(SKILL_PATH_SPLIT_REGEX).filter(Boolean);
      const lastPart = parts[parts.length - 1];
      if (lastPart?.toLowerCase() === 'skill.md' && parts.length > 1) {
        return parts[parts.length - 2] ?? 'custom-skill';
      }
      return lastPart?.replace(SKILL_MD_EXT_REGEX, '') ?? 'custom-skill';
    }
    return ref;
  }
  return ref.name;
}

/**
 * Extract file path from a reference (if applicable)
 */
export function getSkillPath(ref: SkillReference): string | undefined {
  if (typeof ref === 'string' && isSkillFilePath(ref)) {
    return ref;
  }
  if (typeof ref === 'object') {
    return ref.path;
  }
  return undefined;
}

// ============================================================================
// Context Management Types
// ============================================================================

/**
 * Context usage breakdown returned by `autohand.getContextUsage` in CLI-3,
 * retaining legacy compatibility aliases (`tokens`, `limit`, `percentage`, `warning`).
 */
export interface ContextUsage {
  /** System prompt token count */
  systemPrompt: number;
  /** Built-in tool definitions token count */
  tools: number;
  /** Conversation messages token count */
  messages: number;
  /** MCP tool definitions token count */
  mcpTools: number;
  /** Memory / AGENTS.md files token count */
  memoryFiles: number;
  /** Total context tokens currently used */
  total: number;
  /** Maximum context window size in tokens */
  contextWindow?: number;
  /** Context window occupancy percentage */
  usagePercent?: number;
  /** Whether context usage is in the warning band */
  isWarning?: boolean;
  /** Whether context usage is in the critical band */
  isCritical?: boolean;
  /** Legacy alias for total token count */
  tokens: number;
  /** Legacy alias for maximum token limit */
  limit: number;
  /** Legacy alias for usage percentage (0-1) */
  percentage: number;
  /** Legacy alias for warning flag */
  warning: boolean;
}

export type GetContextUsageResult = ContextUsage;

/**
 * Context settings for SDK
 */
export interface ContextSettings {
  /** Enable context compaction */
  contextCompact?: boolean;
  /** Alias for compressionThreshold retained for config ergonomics */
  compactThreshold?: number;
  /** Maximum context window in tokens */
  maxTokens?: number;
  /** Threshold for starting compression (0-1) */
  compressionThreshold?: number;
  /** Threshold for starting summarization (0-1) */
  summarizationThreshold?: number;
  /** Callback when context is cropped */
  onCrop?: (croppedCount: number, reason: string) => void;
  /** Callback when approaching warning threshold */
  onWarning?: (usage: ContextUsage) => void;
}

// ============================================================================
// Stats Tracking Types
// ============================================================================

/**
 * Session statistics
 */
export interface SessionStats {
  /** Total cost in USD */
  totalCost: number;
  /** Total tokens used */
  totalTokens: number;
  /** Input tokens used */
  inputTokens: number;
  /** Output tokens used */
  outputTokens: number;
  /** Number of requests made */
  requestCount: number;
  /** Session duration in seconds */
  duration: number;
  /** Number of tool calls */
  toolCallCount: number;
  /** Start timestamp */
  startedAt: string;
  /** End timestamp */
  endedAt?: string;
}

// ============================================================================
// Session Management Types
// ============================================================================

/**
 * Session type
 */
export type SessionType = 'interactive' | 'automode';

/**
 * Session metadata
 */
export interface SessionMetadata {
  sessionId: string;
  createdAt: string;
  lastActiveAt: string;
  closedAt?: string;
  projectPath: string;
  projectName: string;
  model: string;
  messageCount: number;
  summary?: string;
  status: 'active' | 'completed' | 'crashed';
  exitCode?: number;
  type?: SessionType;
  automodePrompt?: string;
  automodeIterations?: number;
  client?: string;
  clientVersion?: string;
}

/**
 * Session settings for SDK
 */
export interface SessionSettings {
  /** Persist session to disk */
  persistSession?: boolean;
  /** Keep this run out of session history and synchronization (`--ephemeral`). */
  ephemeral?: boolean;
  /** Alias for persistSession */
  persist?: boolean;
  /** Session ID to resume */
  sessionId?: string;
  /** Saved session reference resolved by CLI before RPC initialization (`--sdk-session-reference`). */
  sdkSessionReference?: string;
  /** Resume workspace's most recent saved session in RPC mode (`--sdk-resume-last`). */
  sdkResumeLast?: boolean;
  /** Resume from last session */
  resume?: boolean;
  /** Continue from last session */
  continue?: boolean;
  /** Session storage path */
  sessionPath?: string;
  /** Auto-save interval in seconds */
  autoSaveInterval?: number;
}

/** How a session reacts to concurrent Autohand sessions in the same workspace. */
export type SessionAwarenessTier = 'passive' | 'warn' | 'coordinate';

/** Concurrent-session settings shared with CLI-3. */
export interface SessionsSettings {
  /** Defaults to `warn` in CLI-3. */
  awareness?: SessionAwarenessTier;
}

export type ActiveAgentMode = 'interactive' | 'command' | 'rpc' | 'acp' | 'teammate';
export type ActiveAgentStatus = 'idle' | 'working';
export type ActiveAgentPhase =
  | 'idle'
  | 'thinking'
  | 'editing'
  | 'running_command'
  | 'waiting_input';

/** Activity published by a live Autohand session. */
export interface ActiveAgentActivity {
  phase: ActiveAgentPhase;
  instruction?: string;
  command?: string;
  /** Workspace-relative paths, newest first. */
  pathsWritten: string[];
  /** Coordinate-tier path claims. */
  claims?: string[];
  headRef?: {
    branch: string | null;
    sha: string;
  };
}

/** Peer communication advertisement published in the active-agent registry. */
export interface PeerAdvertisement {
  [key: string]: unknown;
}

/** Peer coordination or resource event emitted by CLI-3. */
export interface PeerEvent {
  [key: string]: unknown;
}

/** Versioned record published by CLI-3 under `~/.autohand/active-agents`. */
export interface ActiveAgentRecord {
  version: 1;
  pid: number;
  sessionId: string;
  workspaceRoot: string;
  projectName: string;
  provider: string;
  model: string;
  mode: ActiveAgentMode;
  status: ActiveAgentStatus;
  startedAt: string;
  updatedAt: string;
  messageCount: number;
  contextPercent: number;
  tokensUsed: number;
  tokensUsageStatus?: 'actual' | 'unavailable';
  sessionTokensUsed?: number;
  activity?: ActiveAgentActivity;
  communication?: PeerAdvertisement;
}

// ============================================================================
// AGENTS.md Types
// ============================================================================

/**
 * AGENTS.md settings for SDK
 */
export interface AgentsMdSettings {
  /** Enable AGENTS.md usage */
  enable?: boolean;
  /** Alias for enable */
  enabled?: boolean;
  /** Create AGENTS.md if it doesn't exist */
  create?: boolean;
  /** Alias for create */
  createDefault?: boolean;
  /** Path to AGENTS.md (supports relative path, file:///, https://) */
  path?: string;
  /** Auto-update AGENTS.md with discovered patterns */
  autoUpdate?: boolean;
  /** Include tech stack in AGENTS.md */
  includeTechStack?: boolean;
  /** Include commands in AGENTS.md */
  includeCommands?: boolean;
  /** Include skills in AGENTS.md */
  includeSkills?: boolean;
  /** Include conventions in AGENTS.md */
  includeConventions?: boolean;
}

// ============================================================================
// Tool and Permission Enums
// ============================================================================

/**
 * Available tools for the agent
 * These match the actual tool names used in the CLI-3/library SDK
 */
export enum Tool {
  // Filesystem tools
  READ_FILE = 'read_file',
  WRITE_FILE = 'write_file',
  APPEND_FILE = 'append_file',
  APPLY_PATCH = 'apply_patch',
  FIND = 'find',
  SEARCH = 'search',
  SEARCH_REPLACE = 'search_replace',
  SEARCH_WITH_CONTEXT = 'search_with_context',
  SEMANTIC_SEARCH = 'semantic_search',
  LIST_TREE = 'list_tree',
  FILE_STATS = 'file_stats',
  CREATE_DIRECTORY = 'create_directory',
  DELETE_PATH = 'delete_path',
  RENAME_PATH = 'rename_path',
  COPY_PATH = 'copy_path',
  MULTI_FILE_EDIT = 'multi_file_edit',
  
  // Shell tools
  RUN_COMMAND = 'run_command',
  CUSTOM_COMMAND = 'custom_command',
  
  // Git tools
  GIT_STATUS = 'git_status',
  GIT_DIFF = 'git_diff',
  GIT_DIFF_RANGE = 'git_diff_range',
  GIT_LOG = 'git_log',
  GIT_ADD = 'git_add',
  GIT_COMMIT = 'git_commit',
  GIT_BRANCH = 'git_branch',
  GIT_SWITCH = 'git_switch',
  GIT_STASH = 'git_stash',
  GIT_STASH_LIST = 'git_stash_list',
  GIT_STASH_POP = 'git_stash_pop',
  GIT_STASH_APPLY = 'git_stash_apply',
  GIT_STASH_DROP = 'git_stash_drop',
  GIT_MERGE = 'git_merge',
  GIT_REBASE = 'git_rebase',
  GIT_CHERRY_PICK = 'git_cherry_pick',
  GIT_FETCH = 'git_fetch',
  GIT_PULL = 'git_pull',
  GIT_PUSH = 'git_push',
  AUTO_COMMIT = 'auto_commit',
  GIT_APPLY_PATCH = 'git_apply_patch',
  GIT_WORKTREE_LIST = 'git_worktree_list',
  GIT_WORKTREE_ADD = 'git_worktree_add',
  GIT_WORKTREE_REMOVE = 'git_worktree_remove',
  
  // Web tools
  WEB_SEARCH = 'web_search',
  
  // Notebook tools
  NOTEBOOK_READ = 'notebook_read',
  NOTEBOOK_EDIT = 'notebook_edit',
  
  // Dependency tools
  ADD_DEPENDENCY = 'add_dependency',
  REMOVE_DEPENDENCY = 'remove_dependency',
  
  // Memory tools
  SAVE_MEMORY = 'save_memory',
  RECALL_MEMORY = 'recall_memory',
  
  // Planning tools
  PLAN = 'plan',
  TODO_WRITE = 'todo_write',
  
  // Formatter tools
  FORMAT_FILE = 'format_file',
  FORMAT_DIRECTORY = 'format_directory',
  LIST_FORMATTERS = 'list_formatters',
  CHECK_FORMATTING = 'check_formatting',
  
  // Linter tools
  LINT_FILE = 'lint_file',
  LINT_DIRECTORY = 'lint_directory',
  LIST_LINTERS = 'list_linters',
}

// ============================================================================
// JSON-RPC 2.0 Standard Error Codes
// ============================================================================

export const JSON_RPC_ERROR_CODES = {
  PARSE_ERROR: -32700,
  INVALID_REQUEST: -32600,
  METHOD_NOT_FOUND: -32601,
  INVALID_PARAMS: -32602,
  INTERNAL_ERROR: -32603,
  EXECUTION_ERROR: -32000,
  PERMISSION_DENIED: -32001,
  TIMEOUT: -32002,
  AGENT_BUSY: -32003,
  ABORTED: -32004,
  INITIALIZATION_FAILED: -32010,
  AUTHENTICATION_REQUIRED: -32011,
  ANSWER_CONTRACT_INVALID: -32012,
  OUTPUT_LIMIT_EXCEEDED: -32013,
  PROFILE_VIOLATION: -32014,
  INFERENCE_DESTINATION_BLOCKED: -32015,
  OUTPUT_INVALID: -32016,
} as const;

export type JsonRpcErrorCode = (typeof JSON_RPC_ERROR_CODES)[keyof typeof JSON_RPC_ERROR_CODES];

// ============================================================================
// SDK Configuration
// ============================================================================

/**
 * Load SDK configuration from a file
 * 
 * Supports JSON, TOML, and YAML configuration files.
 * 
 * @param configPath - Path to the configuration file (e.g., ~/.autohand/config.json, ~/.autohand/config.toml, ~/.autohand/config.yaml)
 * @returns Parsed configuration object
 * @throws {Error} If the file cannot be read or parsed
 * 
 * @example
 * ```typescript
 * const config = loadConfigFrom('~/.autohand/config.json');
 * const sdk = new AutohandSDK(config);
 * ```
 * @example
 * ```typescript
 * const config = loadConfigFrom('~/.autohand/config.toml');
 * const sdk = new AutohandSDK(config);
 * ```
 */
export async function loadConfigFrom(configPath: string): Promise<SDKConfig> {
  const fs = await import('fs');
  const os = await import('os');
  
  // Expand ~ to home directory
  const expandedPath = configPath.replace(LEADING_TILDE_REGEX, os.homedir());
  
  try {
    const content = fs.readFileSync(expandedPath, 'utf-8');
    const ext = configPath.split('.').pop()?.toLowerCase();
    
    let config: SDKConfig;
    switch (ext) {
      case 'json':
        config = JSON.parse(content) as SDKConfig;
        break;
      case 'toml':
        try {
          const toml = await import('toml');
          config = toml.parse(content) as SDKConfig;
        } catch (e) {
          throw new Error('TOML parser not installed. Install with: npm install toml');
        }
        break;
      case 'yaml':
      case 'yml':
        try {
          const yaml = await import('yaml');
          config = yaml.parse(content) as SDKConfig;
        } catch (e) {
          throw new Error('YAML parser not installed. Install with: npm install yaml');
        }
        break;
      default:
        // Try JSON as fallback
        try {
          config = JSON.parse(content) as SDKConfig;
        } catch {
          throw new Error(`Unsupported config format: ${ext}. Supported formats: json, toml, yaml, yml`);
        }
    }
    
    // Merge with environment variables
    return mergeEnvVariables(config);
  } catch (error) {
    throw new Error(`Failed to load config from ${expandedPath}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Load config from workspace directory (merges with global config if available)
 */
export async function loadWorkspaceConfig(workspaceRoot?: string): Promise<SDKConfig> {
  const fs = await import('fs');
  const path = await import('path');
  const os = await import('os');
  
  const workspace = workspaceRoot ?? process.cwd();
  const workspaceConfigPath = path.join(workspace, '.autohand', 'config.json');
  const globalConfigPath = path.join(os.homedir(), '.autohand', 'config.json');
  
  let globalConfig: SDKConfig = {};
  let workspaceConfig: SDKConfig = {};
  
  // Load global config if it exists
  if (fs.existsSync(globalConfigPath)) {
    try {
      globalConfig = await loadConfigFrom(globalConfigPath);
    } catch {
      globalConfig = {};
    }
  }
  
  // Load workspace config if it exists
  if (fs.existsSync(workspaceConfigPath)) {
    try {
      workspaceConfig = await loadConfigFrom(workspaceConfigPath);
    } catch {
      workspaceConfig = {};
    }
  }
  
  // Merge workspace config over global config (workspace takes precedence)
  const mergedConfig = { ...globalConfig, ...workspaceConfig };
  
  // Merge with environment variables
  return mergeEnvVariables(mergedConfig);
}

/**
 * Merge environment variables into config
 */
function mergeEnvVariables(config: SDKConfig): SDKConfig {
  const merged = { ...config };
  const openrouterApiKey = process.env.OPENROUTER_API_KEY;
  const autohandAIApiKey = process.env.AUTOHAND_AI_API_KEY;
  const autohandAIBaseUrl = process.env.AUTOHAND_AI_BASE_URL;
  const autohandAIPlan = process.env.AUTOHAND_AI_PLAN;
  const anthropicApiKey = process.env.ANTHROPIC_API_KEY;
  const openaiApiKey = process.env.OPENAI_API_KEY;
  const azureApiKey = process.env.AZURE_API_KEY;
  const zaiApiKey = process.env.ZAI_API_KEY;
  const azureTenantId = process.env.AZURE_TENANT_ID;
  const azureClientId = process.env.AZURE_CLIENT_ID;
  const azureClientSecret = process.env.AZURE_CLIENT_SECRET;
  const autohandModel = process.env.AUTOHAND_MODEL;
  
  // Provider-specific environment variables
  if (autohandAIApiKey !== undefined && autohandAIApiKey !== '' && merged.apiKey === undefined) {
    merged.apiKey = autohandAIApiKey;
    merged.provider ??= 'autohandai';
  }
  if (autohandAIBaseUrl !== undefined && autohandAIBaseUrl !== '' && merged.baseUrl === undefined) {
    merged.baseUrl = autohandAIBaseUrl;
  }
  if ((autohandAIPlan === 'cloud' || autohandAIPlan === 'local') && merged.autohandAIPlan === undefined) {
    merged.autohandAIPlan = autohandAIPlan;
  }
  if (openrouterApiKey !== undefined && openrouterApiKey !== '' && merged.apiKey === undefined) {
    merged.apiKey = openrouterApiKey;
  }
  if (anthropicApiKey !== undefined && anthropicApiKey !== '' && merged.apiKey === undefined) {
    merged.apiKey = anthropicApiKey;
  }
  if (openaiApiKey !== undefined && openaiApiKey !== '' && merged.apiKey === undefined) {
    merged.apiKey = openaiApiKey;
  }
  if (azureApiKey !== undefined && azureApiKey !== '' && merged.apiKey === undefined) {
    merged.apiKey = azureApiKey;
  }
  if (zaiApiKey !== undefined && zaiApiKey !== '' && merged.apiKey === undefined) {
    merged.apiKey = zaiApiKey;
  }
  
  // Azure-specific environment variables
  if (azureTenantId !== undefined && azureTenantId !== '' && merged.azureTenantId === undefined) {
    merged.azureTenantId = azureTenantId;
  }
  if (azureClientId !== undefined && azureClientId !== '' && merged.azureClientId === undefined) {
    merged.azureClientId = azureClientId;
  }
  if (azureClientSecret !== undefined && azureClientSecret !== '' && merged.azureClientSecret === undefined) {
    merged.azureClientSecret = azureClientSecret;
  }
  
  // Model from environment
  if (autohandModel !== undefined && autohandModel !== '' && merged.model === undefined) {
    merged.model = autohandModel;
  }
  
  return merged;
}

/**
 * Load AGENTS.md content from various sources
 * 
 * Supports:
 * - Relative paths (e.g., './AGENTS.md', 'AGENTS.md')
 * - Absolute paths (e.g., '/path/to/AGENTS.md')
 * - file:/// URLs (e.g., 'file:///path/to/AGENTS.md')
 * - https:// URLs (e.g., 'https://example.com/AGENTS.md')
 * 
 * @param source - The source path or URL
 * @returns The content of AGENTS.md
 * @throws {Error} If the source cannot be loaded
 */
export async function loadAgentsMd(source: string): Promise<string> {
  const fs = await import('fs');
  const path = await import('path');
  const os = await import('os');
  
  // Handle file:/// URLs
  if (source.startsWith('file:///')) {
    const filePath = source.replace('file://', '');
    if (!fs.existsSync(filePath)) {
      throw new Error(`AGENTS.md not found at ${filePath}`);
    }
    return fs.readFileSync(filePath, 'utf-8');
  }
  
  // Handle https:// URLs
  if (source.startsWith('https://')) {
    try {
      const response = await fetch(source);
      if (!response.ok) {
        throw new Error(`Failed to fetch AGENTS.md from ${source}: ${response.statusText}`);
      }
      return await response.text();
    } catch (error) {
      throw new Error(`Failed to fetch AGENTS.md from ${source}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  
  // Handle relative and absolute paths
  let filePath: string;
  if (path.isAbsolute(source)) {
    filePath = source;
  } else {
    // Expand ~ to home directory
    filePath = source.replace(LEADING_TILDE_REGEX, os.homedir());
    // Resolve relative to current working directory
    filePath = path.resolve(process.cwd(), filePath);
  }
  
  if (!fs.existsSync(filePath)) {
    throw new Error(`AGENTS.md not found at ${filePath}`);
  }
  
  return fs.readFileSync(filePath, 'utf-8');
}

/**
 * Create a default AGENTS.md template
 * 
 * @param projectName - Optional project name
 * @returns The default AGENTS.md content
 */
export function createDefaultAgentsMd(projectName?: string): string {
  return `# Project Autopilot${projectName !== undefined && projectName !== '' ? ` - ${projectName}` : ''}

This file helps AI assistants understand your project structure, conventions, and workflows.

## Tech Stack

<!-- Add your project's tech stack here -->

## Commands

<!-- Add commonly used commands here -->

## Conventions

<!-- Add project-specific conventions here -->

## Skills

<!-- Add skills that are useful for this project -->

`;
}

export interface SDKConfig {
  /** Private process-only provider, feature, and session overrides (`AUTOHAND_RUN_SETTINGS`). */
  runSettings?: Record<string, unknown>;
  /** Protocol version for `--sdk-settings-version` when using `runSettings` (default: 1). */
  sdkSettingsVersion?: number;
  // ============================================================================
  // Basic Configuration
  // ============================================================================
  /** Working directory for the CLI */
  cwd?: string;
  /** Path to CLI binary (auto-detected if not provided) */
  cliPath?: string;
  /** Enable debug logging */
  debug?: boolean;
  /** Timeout for requests in milliseconds */
  timeout?: number;

  // ============================================================================
  // Provider Configuration
  // ============================================================================
  /** CLI configuration */
  config?: CLIConfig;
  /** Model to use (provider is auto-detected from model ID) */
  model?: string;
  /** Fallback model if primary fails */
  fallbackModel?: string;
  /** Maximum number of turns */
  maxTurns?: number;
  /** Maximum budget in USD */
  maxBudgetUsd?: number;
  /** Sampling temperature (0.0 to 2.0) */
  temperature?: number;

  // Provider-specific settings (these override auto-detection)
  /** Provider name (if not provided, auto-detected from model ID) */
  provider?: ProviderName;
  /** API key for the provider */
  apiKey?: string;
  /** Base URL for the provider API */
  baseUrl?: string;
  /** Autohand AI plan. SDK Cloud requires apiKey; Local delegates to CLI/local server config. */
  autohandAIPlan?: 'cloud' | 'local';

  // OpenAI-specific options
  /** OpenAI authentication mode */
  openaiAuthMode?: 'api-key' | 'chatgpt';
  /** Reasoning effort level (`none | low | medium | high | xhigh | max`) */
  reasoningEffort?: ReasoningEffort;
  /** OpenAI ChatGPT access token */
  chatgptAccessToken?: string;
  /** OpenAI ChatGPT account ID */
  chatgptAccountId?: string;

  // xAI-specific options
  /** xAI authentication mode (`api-key | oauth`) */
  xaiAuthMode?: XAIAuthMode;

  // Bedrock-specific options
  /** AWS Bedrock API surface (`converse | openai-chat | openai-responses`) */
  bedrockApiMode?: BedrockApiMode;
  /** AWS Bedrock authentication mode (`aws-credentials | bedrock-api-key`) */
  bedrockAuthMode?: BedrockAuthMode;
  /** AWS region for Bedrock */
  bedrockRegion?: string;

  // Azure-specific options
  /** Azure authentication method */
  azureAuthMethod?: 'api-key' | 'entra-id' | 'managed-identity';
  /** Azure tenant ID (for entra-id auth) */
  azureTenantId?: string;
  /** Azure client ID (for entra-id auth) */
  azureClientId?: string;
  /** Azure client secret (for entra-id auth) */
  azureClientSecret?: string;
  /** Azure resource name */
  azureResourceName?: string;
  /** Azure deployment name */
  azureDeploymentName?: string;
  /** Azure API version */
  azureApiVersion?: string;

  // Local provider options (ollama, llamacpp, mlx)
  /** Port for local provider */
  port?: number;

  // ============================================================================
  // Tool Configuration
  // ============================================================================
  /** Callback to determine if a tool can be used */
  canUseTool?: (toolName: string) => boolean | Promise<boolean>;

  // ============================================================================
  // Permission Configuration
  // ============================================================================
  /** Permission mode for the session. Prefer CLI-3 modes for new code. */
  permissionMode?: PermissionMode | LegacyPermissionMode;
  /** Full permission settings (CLI-3 compatible) */
  permissions?: PermissionSettings;
  /** Auto-approve tools matching pattern (e.g., "allow:read,write" or "deny:delete") */
  yoloPattern?: string;
  /** Auto-approve tool calls matching pattern (CLI flag: --yolo) */
  yolo?: string;
  /** Timeout for auto-approve mode in seconds */
  yoloTimeout?: number;
  /** Enable CLI-3 plan mode after the RPC session starts */
  planMode?: boolean;
  /** Start CLI directly in read-only plan mode (`--plan`) */
  plan?: boolean;
  /** Deny all dangerous operations automatically at startup (`--restricted`) */
  restricted?: boolean;

  // ============================================================================
  // Execution Mode Configuration
  // ============================================================================
  /** Enable auto-mode for autonomous execution */
  autoMode?: boolean;
  /** Run in unrestricted mode (bypasses certain safety checks) */
  unrestricted?: boolean;
  /** Enable auto-commit with LLM-generated message (`--auto-commit`) */
  autoCommit?: boolean;
  /** Max auto-mode iterations */
  maxIterations?: number;
  /** Max runtime in minutes */
  maxRuntime?: number;
  /**
   * Max API cost in dollars.
   * @deprecated Prefer `maxIterations`, `maxRuntime`, `maxTokens`, or `maxDuration` in CLI-3.
   */
  maxCost?: number;
  /** Minimal explicit runtime with implicit integrations disabled */
  bare?: boolean;
  /** Enable or disable background daemons/child services (`false` emits `--no-daemon`) */
  daemon?: boolean;
  /** Disable background daemons/child services (`--no-daemon`) */
  noDaemon?: boolean;
  /** Disable startup network operations (`--offline`) */
  offline?: boolean;
  /** Run RPC session in an isolated git worktree (`true` -> `--worktree`, string -> `--worktree <name>`, `false` -> `--no-worktree`) */
  worktree?: boolean | string;
  /** Calling client context (`--client-context <ctx>`) */
  clientContext?: ClientContext;
  /** Only offer and authorize these tool patterns this run (`--allowed-tools <csv>`) */
  allowedTools?: readonly string[];
  /** Never offer or authorize these tool patterns this run (`--disallowed-tools <csv>`) */
  disallowedTools?: readonly string[];
  /** Stop run after N model requests, sub-agents included (`--max-requests <n>`) */
  maxRequests?: number;
  /** Stop run after N seconds of wall time (`--max-duration <seconds>`) */
  maxDuration?: number;
  /** Alias for `maxDuration` in seconds (`--max-duration <seconds>`) */
  maxDurationSeconds?: number;
  /** Web search engine provider (`--search-engine <provider>`) */
  searchEngine?: SearchEngineProvider;
  /** Layer `profiles.<name>` from config onto this run (`--profile <name>`) */
  profile?: string;
  /** Run-only setting overrides (`--set <key=value>`, repeatable) */
  set?: readonly string[];
  /** Alias for `set`: run-only setting overrides (`--set <key=value>`, repeatable) */
  configOverrides?: readonly string[];
  /** Alias for `set`: run-only setting overrides (`--set <key=value>`, repeatable) */
  settingOverrides?: readonly string[];
  /** Enable or disable idle background reflection (`true` -> `--dream on`, `false` -> `--no-dream`) */
  dream?: boolean;
  /** Enable or disable browser integration (`true` -> `--browser`, `false` -> `--no-browser`) */
  browser?: boolean;
  /** Enable or disable background settings sync (`--sync-settings <bool>`) */
  syncSettings?: boolean;
  /** Keep authenticated idle logout enabled. Set false for long-running agents. */
  idleLogout?: boolean;

  // ============================================================================
  // Skills Configuration
  // ============================================================================
  /** Skill settings */
  skills?: SkillSettings | SkillReference[];
  /** Direct skill references (convenience - can use instead of skills.skills) */
  skillRefs?: SkillReference[];
  /** Enable auto-skill for automatic skill selection (legacy, use skills.autoSkill) */
  autoSkill?: boolean;

  // ============================================================================
  // Context Configuration
  // ============================================================================
  /** Context settings */
  context?: ContextSettings;
  /** Enable context compaction (legacy, use context.contextCompact) */
  contextCompact?: boolean;

  // ============================================================================
  // System Prompt Configuration
  // ============================================================================
  /** System prompt (inline string or file path) */
  sysPrompt?: string;
  /** Alias for sysPrompt */
  systemPrompt?: string;
  /** File path that replaces the entire system prompt */
  systemPromptFile?: string;
  /** Append to system prompt (inline string or file path) */
  appendSysPrompt?: string;
  /** Alias for appendSysPrompt */
  appendSystemPrompt?: string;
  /** File path appended to the system prompt */
  appendSystemPromptFile?: string;

  // ============================================================================
  // Session Configuration
  // ============================================================================
  /** Session settings */
  session?: SessionSettings;
  /** Concurrent-session awareness settings applied before CLI startup. */
  sessions?: SessionsSettings;
  /** Persist session to disk (legacy, use session.persistSession; use ephemeral to opt out) */
  persistSession?: boolean;
  /** Keep this run out of session history, auto-memory, and sync (`--ephemeral`) */
  ephemeral?: boolean;
  /** Session ID to resume (legacy, use session.sessionId) */
  sessionId?: string;
  /** Saved session reference resolved by CLI before RPC initialization (`--sdk-session-reference`) */
  sdkSessionReference?: string;
  /** Resume workspace's most recent saved session in RPC mode (`--sdk-resume-last`) */
  sdkResumeLast?: boolean;
  /** Resume from last session (legacy, use session.resume) */
  resume?: boolean;
  /** Continue from last session (legacy, use session.continue) */
  continue?: boolean;
  /** Fork an existing session before the RPC runtime starts */
  fork?: string;

  // ============================================================================
  // Workspace Configuration
  // ============================================================================
  /** Additional directories to include in workspace */
  additionalDirectories?: string[];

  // ============================================================================
  // Environment Configuration
  // ============================================================================
  /** Environment variables to pass to CLI */
  env?: Record<string, string>;
  /** AUTOHAND_ prefixed environment variables forwarded to the CLI subprocess */
  envVars?: AutohandEnvVars;

  // ============================================================================
  // Thinking Configuration
  // ============================================================================
  /** Thinking/reasoning depth */
  thinking?: 'none' | 'normal' | 'extended' | { type: 'enabled', budgetTokens?: number } | { type: 'adaptive' };
  /** Effort level (for models that support it) */
  effort?: ReasoningEffort;

  // ============================================================================
  // Sandbox Configuration
  // ============================================================================
  /** Sandbox settings */
  sandbox?: {
    enabled?: boolean;
    failIfUnavailable?: boolean;
    filesystem?: {
      allowWrite?: string[];
      denyWrite?: string[];
      denyRead?: string[];
      allowRead?: string[];
      allowManagedReadPathsOnly?: boolean;
    };
    network?: {
      allowedDomains?: string[];
      allowManagedDomainsOnly?: boolean;
      allowUnixSockets?: string[];
      allowAllUnixSockets?: boolean;
      allowLocalBinding?: boolean;
      allowMachLookup?: string[];
      httpProxyPort?: number;
      socksProxyPort?: number;
    };
    ignoreViolations?: Record<string, string[]>;
  };

  // ============================================================================
  // Additional Configuration
  // ============================================================================
  /** Additional directories to add to workspace */
  addDir?: string[];

  // ============================================================================
  // File Checkpointing
  // ============================================================================
  /** Enable file checkpointing for rewind */
  enableFileCheckpointing?: boolean;

  // ============================================================================
  // MCP Configuration
  // ============================================================================
  /** MCP server configurations */
  mcpServers?: Record<string, McpServerConfig>;
  /** Explicit MCP config file passed to the CLI */
  mcpConfig?: string;

  // ============================================================================
  // Hooks Configuration
  // ============================================================================
  /** Hooks settings matching CLI-3 HookManager */
  hooks?: HooksSettings;
  /** Elicitation callback for user input from MCP servers */
  onElicitation?: (params: unknown) => unknown;

  // ============================================================================
  // Plugin Configuration
  // ============================================================================
  /** Plugins to load */
  plugins?: string[];
  /** Explicit plugin/meta-tool directory passed to the CLI */
  pluginDir?: string;

  // ============================================================================
  // Agent and Feature Configuration
  // ============================================================================
  /** Inline agents JSON or an external agents directory */
  agents?: string;
  /** CLI display language locale */
  displayLanguage?: string;
  /** Current CLI feature and experiment settings */
  features?: FeatureFlagSettings;

  // ============================================================================
  // Output Configuration
  // ============================================================================
  /** Output format */
  outputFormat?: 'text' | 'json';

  // ============================================================================
  // AGENTS.md Configuration
  // ============================================================================
  /** AGENTS.md settings */
  agentsMd?: AgentsMdSettings;

  // ============================================================================
  // Advanced Configuration
  // ============================================================================
  /** CLI executable path override */
  pathToClaudeCodeExecutable?: string;
  /** Spawn CLI as subprocess (default: true) */
  spawnClaudeCodeProcess?: boolean;
  /** Additional CLI arguments */
  extraArgs?: string[];
  /** Debug file path */
  debugFile?: string;
  /** Strict MCP config validation */
  strictMcpConfig?: boolean;
  /** Beta features to enable */
  betas?: string[];
  /** Task budget */
  taskBudget?: number;
}

export interface FeatureFlagSettings {
  fullScreenMode?: boolean;
  multi_agent_v2?: {
    max_concurrent_threads_per_session?: number;
  };
  autohand_inference?: boolean;
  environment?: string;
  remoteOverrides?: Record<string, 'off'>;
  cliUsageV2?: boolean;
  usageV2?: boolean;
  awsBedrockProvider?: boolean;
  slashGoal?: boolean;
  codeMode?: boolean;
  tokenUsageStatus?: boolean;
  promptCaching?: boolean;
  automaticSpecialists?: boolean;
  experimentalFork?: boolean;
  experimentalClone?: boolean;
  experimentalHandoff?: boolean;
  experimentalBrowserToolsV2?: boolean;
  readStateLedger?: boolean;
  readStateDedup?: boolean;
  readBeforeWrite?: boolean;
}

export interface CLIConfig {
  provider?: string;
  sessions?: SessionsSettings;
  anthropic?: {
    apiKey?: string;
    model?: string;
    baseUrl?: string;
  };
  openrouter?: {
    apiKey?: string;
    model?: string;
    baseUrl?: string;
  };
  openai?: {
    apiKey?: string;
    model?: string;
    baseUrl?: string;
  };
  xai?: {
    apiKey?: string;
    model?: string;
    baseUrl?: string;
    authMode?: XAIAuthMode;
  };
  bedrock?: {
    region?: string;
    model?: string;
    endpoint?: string;
    apiMode?: BedrockApiMode;
    authMode?: BedrockAuthMode;
    apiKey?: string;
  };
  ollama?: {
    baseUrl?: string;
    model?: string;
  };
  azure?: {
    apiKey?: string;
    resourceName?: string;
    deploymentName?: string;
  };
  zai?: {
    apiKey?: string;
  };
  llmgateway?: {
    apiKey?: string;
  };
  llamacpp?: {
    model?: string;
  };
  mlx?: {
    model?: string;
  };
}

// ============================================================================
// RPC Method Parameters
// ============================================================================

export type SlashCommand = `/${string}`;
export type SlashCommandArguments = string | readonly string[];

export type GoalStatus = 'active' | 'paused' | 'budgetLimited' | 'complete';

export interface GoalState {
  goalId: string;
  objective: string;
  status: GoalStatus;
  tokenBudget?: number;
  timeBudgetSeconds?: number;
  minTokensBeforeWrapUp?: number;
  minTimeSecondsBeforeWrapUp?: number;
  tokensUsed: number;
  timeUsedSeconds: number;
  createdAt: number;
  updatedAt: number;
}

export interface QueuedGoal {
  queueId: string;
  objective: string;
  tokenBudget?: number;
  timeBudgetSeconds?: number;
  minTokensBeforeWrapUp?: number;
  minTimeSecondsBeforeWrapUp?: number;
  source: 'command' | 'tool' | 'rpc' | 'cli';
  template?: string;
  templateFlags?: Record<string, string>;
  templateArgs?: string;
  createdAt: number;
}

export interface CompletedGoal {
  goalId: string;
  objective: string;
  status: Extract<GoalStatus, 'complete' | 'budgetLimited'>;
  tokensUsed: number;
  timeUsedSeconds: number;
  createdAt: number;
  completedAt: number;
}

export interface GoalSnapshot {
  version: 1;
  goal: GoalState | null;
  queue: QueuedGoal[];
  completed: CompletedGoal[];
  updatedAt: number;
}

export interface GoalTemplateMetadata {
  name: string;
  path: string;
  description?: string;
  aliases: string[];
  allowCommands: boolean;
  requiredPlaceholders: string[];
  requiredFlags: string[];
  requiresArgs: boolean;
}

export interface GoalMutationResult {
  ok: boolean;
  goal: GoalState | null;
  queue: QueuedGoal[];
  telemetry?: {
    timeRemainingSeconds?: number;
    tokensRemaining?: number;
    completionFloorMet?: boolean;
  };
  message?: string;
  queued?: QueuedGoal[];
  started?: QueuedGoal;
  completed?: CompletedGoal;
  completedRun?: CompletedGoal[];
  dequeued?: QueuedGoal;
  removed?: QueuedGoal;
}

export interface GoalFeatureDisabledResult {
  ok: false;
  message: string;
}

export interface GoalBudgetParams {
  tokenBudget?: number;
  timeBudgetSeconds?: number;
  minTokensBeforeWrapUp?: number;
  minTimeSecondsBeforeWrapUp?: number;
}

export interface CreateGoalParams extends GoalBudgetParams {
  objective: string;
}

export interface UpdateGoalParams {
  objective?: string;
  status?: GoalStatus;
  tokenBudget?: number | null;
  timeBudgetSeconds?: number | null;
  minTokensBeforeWrapUp?: number | null;
  minTimeSecondsBeforeWrapUp?: number | null;
}

export type QueueGoalParams = CreateGoalParams;
export type GoalSnapshotResult = GoalSnapshot | GoalFeatureDisabledResult;
export type GoalMutationRpcResult = GoalMutationResult | GoalFeatureDisabledResult;
export type GoalTemplatesResult = GoalTemplateMetadata[] | GoalFeatureDisabledResult;

export type AutoresearchOptimizationDirection = 'lower' | 'higher';

export interface AutoresearchSubagentOptions {
  ideaGeneration?: boolean;
  measurementAnalysis?: boolean;
  finalization?: boolean;
}

export interface AutoresearchSecondaryObjective {
  name: string;
  unit: string;
  direction: AutoresearchOptimizationDirection;
}

export interface AutoresearchConstraint {
  metricName: string;
  operator: '<' | '<=' | '>' | '>=';
  threshold: number;
}

export interface AutoresearchSamplingOptions {
  minSamples?: number;
  maxSamples?: number;
  confidenceThreshold?: number;
}

export interface AutoresearchRetentionOptions {
  maxArtifactBytes?: number;
  maxArtifactAgeDays?: number;
}

export interface AutoresearchStartParams {
  objective: string;
  maxIterations?: number;
  timeoutMs?: number;
  metricName?: string;
  metricUnit?: string;
  direction?: AutoresearchOptimizationDirection;
  measureCommand?: string;
  measureScript?: string;
  checksCommand?: string;
  checksScript?: string;
  filesInScope?: string[];
  subagents?: AutoresearchSubagentOptions;
  secondaryObjectives?: AutoresearchSecondaryObjective[];
  constraints?: AutoresearchConstraint[];
  sampling?: AutoresearchSamplingOptions;
  retention?: AutoresearchRetentionOptions;
  environmentAllowlist?: string[];
}

export type AutoresearchJsonValue =
  | string
  | number
  | boolean
  | null
  | AutoresearchJsonValue[]
  | { [key: string]: AutoresearchJsonValue };

export interface AutoresearchMetricAggregate {
  median: number;
  mad: number;
  sampleCount: number;
}

export interface AutoresearchEvaluationSample {
  sequence: number;
  metrics: Record<string, number>;
  outputObject: string;
  durationMs: number;
  timestamp: string;
}

export interface AutoresearchEvaluationRecord {
  schemaVersion: 1;
  type: 'evaluation';
  id: string;
  attemptId: string;
  timestamp: string;
  context: Record<string, AutoresearchJsonValue>;
  evaluatorMode: 'original' | 'current';
  samples: AutoresearchEvaluationSample[];
  aggregates: Record<string, AutoresearchMetricAggregate>;
  checks: {
    passed: boolean;
    outputObject?: string;
  };
  execution: {
    outcome: 'passed' | 'benchmark_failed' | 'checks_failed' | 'cancelled';
    error?: string;
    outputObject?: string;
  };
  driftWarnings: string[];
}

export interface AutoresearchConstraintResult extends AutoresearchConstraint {
  conservativeValue: number;
  passed: boolean;
  conclusive: boolean;
}

export interface AutoresearchDecisionRecord {
  schemaVersion: 1;
  type: 'decision';
  id: string;
  attemptId: string;
  timestamp: string;
  context: Record<string, AutoresearchJsonValue>;
  policyVersion: string;
  evaluationId: string;
  source: 'original' | 'replay' | 'rescore';
  constraintResults: AutoresearchConstraintResult[];
  primaryImprovement: number;
  confidence: number;
  outcome: 'accepted' | 'rejected' | 'inconclusive' | 'checks_failed' | 'crashed';
  materialized: boolean;
  explanation: string;
}

export type AutoresearchMaterializationState =
  | 'baseline'
  | 'committed'
  | 'retained'
  | 'reverted'
  | 'none';

export interface AutoresearchHistoryAttempt {
  attemptId: string;
  description: string;
  timestamp: string;
  legacy: boolean;
  replayable: boolean;
  pinned: boolean;
  latestEvaluation?: AutoresearchEvaluationRecord;
  latestDecision?: AutoresearchDecisionRecord;
  materialization: AutoresearchMaterializationState;
}

export interface AutoresearchState {
  active: boolean;
  goal: string;
  iteration: number;
  maxIterations: number;
}

export interface AutoresearchStartResult {
  success: boolean;
  message?: string;
  instruction?: string;
  active?: boolean;
  state?: AutoresearchState;
  statusText?: string;
  runsLogged?: number;
  attempts?: AutoresearchHistoryAttempt[];
  paretoAttemptIds?: string[];
  error?: string;
}

export interface AutoresearchStatusResult {
  success: boolean;
  active: boolean;
  state?: AutoresearchState;
  statusText: string;
  runsLogged: number;
  attempts?: AutoresearchHistoryAttempt[];
  paretoAttemptIds?: string[];
  error?: string;
}

export interface AutoresearchStopResult {
  success: boolean;
  message?: string;
  active?: boolean;
  state?: AutoresearchState;
  statusText?: string;
  runsLogged?: number;
  attempts?: AutoresearchHistoryAttempt[];
  paretoAttemptIds?: string[];
  error?: string;
}

export interface AutoresearchHistoryResult {
  success: boolean;
  attempts: AutoresearchHistoryAttempt[];
  error?: string;
}

export interface AutoresearchReplayParams {
  attemptId: string;
  evaluator?: 'original' | 'current';
}

export interface AutoresearchReplayResult {
  success: boolean;
  attemptId?: string;
  evaluatorMode?: 'original' | 'current';
  metrics?: Record<string, number>;
  samples?: AutoresearchEvaluationSample[];
  decision?: AutoresearchDecisionRecord;
  driftWarnings?: string[];
  error?: string;
}

export type AutoresearchRescoreParams =
  | { attemptId: string; all?: false }
  | { attemptId?: never; all: true };

export interface AutoresearchRescoreResult {
  success: boolean;
  decisions: AutoresearchDecisionRecord[];
  error?: string;
}

export interface AutoresearchCompareParams {
  leftAttemptId: string;
  rightAttemptId: string;
}

export interface AutoresearchComparisonSide {
  attemptId: string;
  samples: AutoresearchEvaluationSample[];
  aggregates: Record<string, AutoresearchMetricAggregate>;
  checks: AutoresearchEvaluationRecord['checks'];
  execution: AutoresearchEvaluationRecord['execution'];
  decision?: AutoresearchDecisionRecord;
}

export interface AutoresearchComparison {
  left: AutoresearchComparisonSide;
  right: AutoresearchComparisonSide;
}

export interface AutoresearchCompareResult {
  success: boolean;
  comparison?: AutoresearchComparison;
  error?: string;
}

export interface AutoresearchParetoResult {
  success: boolean;
  attemptIds: string[];
  error?: string;
}

export interface AutoresearchPinParams {
  attemptId: string;
  pinned: boolean;
}

export interface AutoresearchPinResult {
  success: boolean;
  attemptId: string;
  pinned: boolean;
  error?: string;
}

export interface AutoresearchPruneParams {
  dryRun?: boolean;
  yes?: boolean;
}

export interface AutoresearchPruneCandidate {
  attemptId: string;
  objects: string[];
  bytes: number;
  protected: boolean;
  reason: string;
}

export interface AutoresearchPruneResult {
  success: boolean;
  applied: boolean;
  candidates: AutoresearchPruneCandidate[];
  bytesFreed: number;
  remainingBytes: number;
  error?: string;
}

export interface PromptParams {
  message: string;
  context?: {
    files?: string[];
    selection?: {
      file: string;
      startLine: number;
      endLine: number;
      text: string;
    };
    agentsMd?: {
      content?: string;
      path?: string;
      auto?: true;
    };
  };
  images?: ImageAttachment[];
  thinkingLevel?: 'none' | 'normal' | 'extended';
  /**
   * AGENTS.md content or path to inject into the prompt context.
   * Can be:
   * - Raw content string to use as AGENTS.md
   * - File path (absolute or relative) to load AGENTS.md from
   * - URL (https://) to fetch AGENTS.md from
   * - "auto" to automatically detect from workspace
   */
  agentsMd?: string | { path?: string; content?: string; auto?: boolean };
  /**
   * Stop the current result at a completed tool-step boundary.
   *
   * Conditions receive the ordered completed steps and may be asynchronous.
   * When an array is provided, the run stops when any condition returns true.
   */
  stopWhen?: StopCondition | readonly StopCondition[];
}

/** A tool call produced during one completed agent step. */
export interface AgentStepToolCall {
  id?: string;
  tool: string;
  args: Record<string, unknown>;
}

/** A tool result persisted during one completed agent step. */
export interface AgentStepToolResult {
  tool: string;
  success: boolean;
  output?: string;
  error?: string;
}

/** Serializable record of a completed tool step. */
export interface AgentStep {
  stepNumber: number;
  thought?: string;
  toolCalls: AgentStepToolCall[];
  toolResults: AgentStepToolResult[];
}

/** Input supplied to a stop condition after each completed tool step. */
export interface StopConditionContext {
  steps: readonly AgentStep[];
}

/** AI SDK-style predicate controlling whether another model step may start. */
export type StopCondition = (
  context: StopConditionContext
) => boolean | Promise<boolean>;

/** Wire-only prompt settings understood by CLI-3 RPC mode. */
export interface RpcPromptParams extends Omit<PromptParams, 'stopWhen'> {
  stopWhen?: { mode: 'host' };
}

export interface StepDecisionParams {
  stepId: string;
  stop: boolean;
}

export interface StepDecisionResult {
  success: boolean;
}

export interface ImageAttachment {
  data: string;
  mimeType: 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp';
  filename?: string;
}

export interface AbortParams {
  // No params needed
}

export interface GetStateParams {
  // No params needed
}

export interface GetMessagesParams {
  limit?: number;
}

export interface BrowserHandoffCreateParams {
  extensionId?: string;
  installUrl?: string;
}

export interface BrowserHandoffAttachParams {
  token: string;
}

export interface PermissionResponseParams {
  requestId: string;
  decision?: PermissionDecision | PermissionDecisionAlias;
  allowed?: boolean;
  alternative?: string;
  remember?: boolean;
}

/** Parameters for acknowledging receipt of a permission request. */
export interface PermissionAcknowledgedParams {
  requestId: string;
}

/** Result returned after a permission request is acknowledged. */
export interface PermissionAcknowledgedResult {
  success: boolean;
}

/** Parameters for resolving a requested workspace-directory access. */
export interface DirectoryAccessResponseParams {
  requestId: string;
  granted: boolean;
}

/** Result returned after resolving directory access. */
export interface DirectoryAccessResponseResult {
  success: boolean;
}

/** Parameters for acknowledging receipt of a directory-access request. */
export interface DirectoryAccessAcknowledgedParams {
  requestId: string;
}

/** Result returned after acknowledging a directory-access request. */
export interface DirectoryAccessAcknowledgedResult {
  success: boolean;
}

export type ChangesDecisionAction = 'accept_all' | 'reject_all' | 'accept_selected';

/** Decision for a CLI-proposed batch of file changes. */
export interface ChangesDecisionParams {
  batchId: string;
  action: ChangesDecisionAction;
  selectedChangeIds?: string[];
}

/** Outcome of applying a multi-file change decision. */
export interface ChangesDecisionResult {
  success: boolean;
  appliedCount: number;
  skippedCount: number;
  errors?: Array<{ changeId: string; error: string }>;
}

export interface GetHistoryParams {
  page?: number;
  pageSize?: number;
}

export interface RpcHistoryEntry {
  sessionId: string;
  createdAt: string;
  lastActiveAt: string;
  projectName: string;
  model: string;
  messageCount: number;
  status: 'active' | 'completed' | 'crashed';
}

export interface GetHistoryResult {
  sessions: RpcHistoryEntry[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
}

export interface GetSessionParams {
  sessionId: string;
}

export interface GetSessionSuccessResult {
  success: true;
  sessionId: string;
  projectName: string;
  model: string;
  messageCount: number;
  status: string;
  createdAt: string;
  lastActiveAt: string;
  summary?: string;
  messages: RpcMessage[];
  workspaceRoot: string;
}

export interface GetSessionFailureResult {
  success: false;
  error?: string;
}

export type GetSessionResult = GetSessionSuccessResult | GetSessionFailureResult;

export interface SessionAttachParams {
  sessionId: string;
}

export interface SessionAttachResult {
  success: boolean;
  sessionId?: string;
  workspaceRoot?: string;
  messageCount?: number;
  error?: string;
}

export interface YoloSetParams {
  pattern: string;
  timeoutSeconds?: number;
}

export interface YoloSetResult {
  success: boolean;
  expiresIn?: number;
}

export interface VscodeMcpToolDescriptor {
  name: string;
  description: string;
  serverName: string;
  inputSchema?: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
}

export interface McpSetVscodeToolsParams {
  tools: VscodeMcpToolDescriptor[];
}

export interface McpSetVscodeToolsResult {
  success: boolean;
}

export interface McpInvokeResponseParams {
  requestId: string;
  success: boolean;
  result?: string;
  error?: string;
}

export interface McpInvokeResponseResult {
  success: boolean;
}

export interface LearnRecommendParams {
  deep?: boolean;
}

export interface LearnAuditEntry {
  skill: string;
  status: 'redundant' | 'outdated' | 'conflicting';
  reason: string;
}

export interface LearnRecommendation {
  slug: string;
  score: number;
  reason: string;
}

export interface LearnRecommendResult {
  success: boolean;
  projectSummary: string;
  audit: LearnAuditEntry[];
  recommendations: LearnRecommendation[];
  gapAnalysis: string | null;
  error?: string;
}

export interface LearnUpdateEntry {
  name: string;
  status: 'updated' | 'unchanged' | 'failed';
}

export interface LearnUpdateResult {
  success: boolean;
  updated: number;
  unchanged: number;
  results: LearnUpdateEntry[];
  error?: string;
}

export interface LearnGenerateParams {
  scope: 'project' | 'user';
}

export interface LearnGenerateResult {
  success: boolean;
  skillName?: string;
  skillPath?: string;
  error?: string;
}

export interface ToolRegistryEntry {
  name: string;
  description: string;
  requiresApproval?: boolean;
  approvalMessage?: string;
  source: 'builtin' | 'meta' | 'extension';
  scope?: 'user' | 'project';
  disabled?: boolean;
  createdAt?: string;
  schemaVersion?: number;
  handlerPreview?: string;
  reuseHint?: string;
  extensionId?: string;
  extensionVersion?: string;
}

export interface GetToolsRegistryResult {
  tools: ToolRegistryEntry[];
  diagnostics: Array<{ file: string; reason: string }>;
}

export interface SetContextCompactParams {
  enabled: boolean;
}

export interface SetContextCompactResult {
  enabled: boolean;
}

// ============================================================================
// RPC Response Results
// ============================================================================

export interface PromptResult {
  success: boolean;
}

export interface AbortResult {
  success: boolean;
}

export interface PlanModeSetResult {
  success: boolean;
}

export interface ResetResult {
  sessionId: string;
}

export interface BrowserHandoffCreateResult {
  token: string;
  sessionId: string;
  workspaceRoot: string;
  createdAt: string;
  expiresAt: string;
  url: string;
}

export interface BrowserHandoffAttachResult {
  success: boolean;
  sessionId?: string;
  workspaceRoot?: string;
  messageCount?: number;
}

export interface AutomodeStartParams {
  prompt: string;
  maxIterations?: number;
  completionPromise?: string;
  useWorktree?: boolean;
  checkpointInterval?: number;
  maxRuntime?: number;
  maxCost?: number;
}

export interface AutomodeStartResult {
  success: boolean;
  sessionId?: string;
  error?: string;
}

export type AutomodeSessionStatus =
  | 'running'
  | 'paused'
  | 'completed'
  | 'cancelled'
  | 'failed';

export interface AutomodeCheckpoint {
  commit: string;
  message: string;
  timestamp: string;
}

export interface AutomodeState {
  sessionId: string;
  status: AutomodeSessionStatus;
  currentIteration: number;
  maxIterations: number;
  filesCreated: number;
  filesModified: number;
  branch?: string;
  lastCheckpoint?: AutomodeCheckpoint;
}

export interface AutomodeStatusResult {
  active: boolean;
  paused: boolean;
  state?: AutomodeState;
}

export interface AutomodeOperationResult {
  success: boolean;
  error?: string;
}

export interface AutomodeCancelParams {
  reason?: string;
}

export interface AutomodeGetLogParams {
  limit?: number;
}

export interface AutomodeLogCheckpoint {
  commit: string;
  message: string;
}

export interface AutomodeLogEntry {
  iteration: number;
  timestamp: string;
  actions: string[];
  tokensUsed?: number;
  cost?: number;
  checkpoint?: AutomodeLogCheckpoint;
}

export interface AutomodeGetLogResult {
  success: boolean;
  iterations: AutomodeLogEntry[];
  error?: string;
}

/** Negotiate the browser extension tool protocol with the CLI (`autohand.browserCapabilities.set`). */
export interface BrowserCapabilitiesSetParams {
  protocolVersion: number;
  extensionVersion: string;
  tools: string[];
}

export interface BrowserCapabilitiesSetResult {
  enabled: boolean;
  protocolVersion: 1 | 2;
  tools: string[];
}

// ============================================================================
// Swarm Orchestration RPC Types (CLI-3)
// ============================================================================

export type SwarmMemberState = 'waiting' | 'working' | 'stopped' | 'killed';
export type SwarmWorkspaceMode = 'inherit' | 'share' | 'branch' | 'zit';
export type SwarmWorkerEventKind = 'tool' | 'edit' | 'thinking' | 'status';
export type SwarmBoardPostKind = 'brief' | 'post' | 'system' | 'status';
export type SwarmActionName =
  | 'status'
  | 'models'
  | 'add'
  | 'model'
  | 'kill'
  | 'title'
  | 'plan'
  | 'shutdown';
export type SwarmMergeBackend = 'worktree' | 'zit';

export interface SwarmWorkerEvent {
  id: string;
  timestamp: string;
  kind: SwarmWorkerEventKind;
  text: string;
}

export interface SwarmMemberSnapshot {
  name: string;
  addedBy: string;
  provider: string;
  model: string;
  state: SwarmMemberState;
  workspaceMode: SwarmWorkspaceMode;
  workspacePath: string;
  runId: string;
  turnsCompleted: number;
  tokensUsed: number;
  costUsd: number;
  pendingMentions: number;
  liveEvents: SwarmWorkerEvent[];
  budgetExceeded?: boolean;
  zitWorkspaceId?: string;
  lastActivity?: string;
  lastError?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SwarmBoardPost {
  id: string;
  seq: number;
  author: string;
  mentions: string[];
  body: string;
  timestamp: string;
  kind: SwarmBoardPostKind;
}

export interface SwarmPlanThread {
  id: string;
  title: string;
  goal: string;
  tasks: string[];
}

export interface SwarmPlan {
  goal: {
    title: string;
    line: string;
  };
  tasks: Record<string, string>;
  threads: SwarmPlanThread[];
}

export interface SwarmBudgetConfig {
  maxTokens?: number;
  maxCostUsd?: number;
  perWorkerMaxTokens?: number;
  perWorkerMaxCostUsd?: number;
}

export interface SwarmSnapshot {
  active: boolean;
  id: string;
  title: string;
  coordinatorProvider: string;
  coordinatorModel: string;
  members: SwarmMemberSnapshot[];
  board: SwarmBoardPost[];
  plan?: SwarmPlan;
  totalTokensUsed: number;
  totalCostUsd: number;
  budget?: SwarmBudgetConfig;
  budgetExceeded?: boolean;
  defaultZit?: boolean;
  updatedAt: number;
}

export interface SwarmStartParams {
  title?: string;
  goal?: string;
}

export interface SwarmActionParams {
  action: SwarmActionName;
  name?: string;
  brief?: string;
  model?: string;
  n?: number;
  tasks?: string[];
  fork?: string;
  workspace?: SwarmWorkspaceMode;
  all?: boolean;
  title?: string;
  plan?: SwarmPlan;
  caller?: string;
}

export interface SwarmActionResult {
  ok: boolean;
  action: SwarmActionName;
  summary: string;
  data?: Record<string, unknown>;
}

export interface SwarmPostParams {
  body: string;
  author?: string;
  kind?: SwarmBoardPostKind;
}

export interface SwarmDiffParams {
  name?: string;
}

export interface SwarmDiffResult {
  worker: string;
  workspaceMode: SwarmWorkspaceMode;
  workspacePath: string;
  stat: string;
  diff: string;
  hasChanges: boolean;
}

export interface SwarmMergeParams {
  name: string;
  testCommand?: string;
  killAfter?: boolean;
  summary?: string;
}

export interface SwarmMergeResult {
  ok: boolean;
  worker: string;
  merged: boolean;
  backend: SwarmMergeBackend;
  changeId?: string | null;
  conflicts?: string[];
  testOutput?: string;
  summary: string;
}

export interface SwarmShutdownResult {
  success: boolean;
}

// ============================================================================
// Dream Background Reflection RPC Types (CLI-3)
// ============================================================================

export type DreamState =
  | 'disabled'
  | 'armed'
  | 'gathering'
  | 'reflecting'
  | 'saving'
  | 'cooldown';
export type DreamFocus = 'last-change' | 'repository';
export type DreamLensId = 'change' | 'user-learning' | 'health' | 'instructions';
export type DreamConfidence = 'high' | 'medium';

export interface DreamEvidenceAnchor {
  file: string;
  line?: number;
  commitSha?: string;
}

export interface DreamCycleSummary {
  startedAt: string;
  finishedAt: string;
  interrupted: boolean;
  savedCount: number;
  savedIds: string[];
  focus: DreamFocus;
  error?: string;
}

export interface DreamLiveInsight {
  content: string;
  confidence?: DreamConfidence;
  anchors?: DreamEvidenceAnchor[];
}

export interface DreamSnapshot {
  state: DreamState;
  enabled: boolean;
  idleTimeoutMs: number;
  isDreaming: boolean;
  lastActivityAt: number;
  lastDream?: DreamCycleSummary;
  totalSavedInSession: number;
  dreamsToday: number;
  maxDreamsPerDay: number;
  unreviewedCount: number;
  activeLenses: DreamLensId[];
  activityLog?: string[];
  liveInsights?: DreamLiveInsight[];
}

export interface DreamNowResult {
  summary: DreamCycleSummary | null;
  snapshot: DreamSnapshot;
}

export interface DreamReviewParams {
  includeStale?: boolean;
  autoExpire?: boolean;
}

export interface DreamReviewEntry {
  id: string;
  content: string;
  tags: string[];
  anchors: DreamEvidenceAnchor[];
  commitSha?: string;
  confidence?: DreamConfidence;
  stale: boolean;
  staleReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DreamReviewResult {
  entries: DreamReviewEntry[];
  snapshot: DreamSnapshot;
}

export interface DreamKeepParams {
  id: string;
}

export interface DreamKeepResult {
  success: boolean;
  id: string;
  snapshot: DreamSnapshot;
}

export type DreamDismissParams = DreamKeepParams;
export type DreamDismissResult = DreamKeepResult;

export interface DreamPruneResult {
  expiredCount: number;
  expiredIds: string[];
  snapshot: DreamSnapshot;
}

export interface DreamConfigParams {
  enabled?: boolean;
  idleTimeoutMinutes?: number;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  name?: string;
  avatarUrl?: string;
}

export interface GetStateResult {
  status: 'idle' | 'processing' | 'waiting_permission';
  sessionId: string | null;
  model: string;
  workspace: string;
  contextPercent: number;
  messageCount: number;
  authenticatedUser?: AuthenticatedUser;
}

export interface GetMessagesResult {
  messages: RpcMessage[];
}

export interface RpcMessage {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  timestamp: string;
  toolCalls?: Array<{
    id: string;
    name: string;
    args: Record<string, unknown>;
  }>;
}

// ============================================================================
// RPC Notification Parameters (Server -> Client)
// ============================================================================

export interface AgentStartParams {
  sessionId: string;
  model: string;
  workspace: string;
  contextPercent?: number;
  timestamp: string;
}

export interface AgentEndParams {
  sessionId: string;
  reason: 'completed' | 'aborted' | 'error';
  timestamp: string;
}

export interface TurnStartParams {
  turnId: string;
  timestamp: string;
}

export interface TurnEndParams {
  turnId: string;
  timestamp: string;
  tokensUsed?: number;
  tokensUsageStatus?: 'actual' | 'unavailable';
  durationMs?: number;
  contextPercent?: number;
}

export interface MessageStartParams {
  messageId: string;
  role: 'assistant';
  timestamp: string;
}

export interface MessageUpdateParams {
  messageId?: string;
  delta: string;
  thought?: string;
  timestamp: string;
}

export interface MessageEndParams {
  messageId: string;
  content: string;
  aborted?: boolean;
  timestamp: string;
}

export interface ToolStartParams {
  toolId: string;
  parentToolId?: string;
  toolName: string;
  args: Record<string, unknown>;
  timestamp: string;
}

export interface ToolUpdateParams {
  toolId: string;
  output: string;
  stream: 'stdout' | 'stderr';
  timestamp: string;
}

export interface ToolEndParams {
  toolId: string;
  parentToolId?: string;
  interrupted?: boolean;
  toolName: string;
  success: boolean;
  output?: string;
  error?: string;
  timestamp: string;
}

export interface PermissionRequestParams {
  requestId: string;
  tool: string;
  description: string;
  context: {
    command?: string;
    path?: string;
    args?: string[];
  };
  options?: string[];
  timestamp: string;
}

export interface ErrorNotificationParams {
  code: number;
  message: string;
  recoverable: boolean;
  errorType?: string;
  timestamp: string;
}

// ============================================================================
// SDK Event Types
// ============================================================================

export type SDKEvent =
  | AgentStartEvent
  | AgentEndEvent
  | TurnStartEvent
  | TurnEndEvent
  | MessageStartEvent
  | MessageUpdateEvent
  | MessageEndEvent
  | ToolStartEvent
  | ToolUpdateEvent
  | ToolEndEvent
  | StepEndEvent
  | FileModifiedEvent
  | PermissionRequestEvent
  | AutomodeIterationEvent
  | AutomodeCompleteEvent
  | AutomodeErrorEvent
  | HookPreToolEvent
  | HookPostToolEvent
  | HookPrePromptEvent
  | HookPostResponseEvent
  | HookSessionErrorEvent
  | HookRateLimitEvent
  | HookStopEvent
  | HookSessionStartEvent
  | HookSessionEndEvent
  | HookSubagentStartEvent
  | HookSubagentProgressEvent
  | HookSubagentMessageEvent
  | HookSubagentCancelRequestedEvent
  | HookSubagentStopEvent
  | HookComputerUseStartEvent
  | HookComputerUseProgressEvent
  | HookComputerUseErrorEvent
  | HookComputerUseStopEvent
  | HookReviewStartEvent
  | HookReviewEndEvent
  | HookReviewPausedEvent
  | HookReviewFailedEvent
  | HookReviewCompletedEvent
  | HookProgramStatusEvent
  | HookPermissionRequestEvent
  | HookNotificationEvent
  | HookContextCompactedEvent
  | HookContextOverflowEvent
  | HookContextWarningEvent
  | HookContextCriticalEvent
  | McpInvokeRequestEvent
  | McpToolsChangedEvent
  | LearnProgressEvent
  | UpdateAvailableEvent
  | SwarmUpdateEvent
  | DreamUpdateEvent
  | ScheduleTriggeredEvent
  | SkillAttachmentEvent
  | PeerUpdateEvent
  | ResourceUpdateEvent
  | PingEvent
  | UnknownNotificationEvent
  | SessionPeerEvent
  | SessionAwarenessErrorEvent
  | AutoresearchEvent
  | AutoresearchOperationEvent
  | ErrorEvent;

/** Payload emitted by `autohand.updateAvailable`. */
export interface UpdateAvailableEvent {
  type: 'update_available';
  currentVersion: string;
  latestVersion: string;
  channel: string;
  releaseUrl?: string;
  updateCommand: string;
}

/** Payload emitted by `autohand.swarmUpdate`. */
export interface SwarmUpdateEvent {
  type: 'swarm_update';
  snapshot: SwarmSnapshot;
  timestamp: string;
}

/** Payload emitted by `autohand.dreamUpdate`. */
export interface DreamUpdateEvent {
  type: 'dream_update';
  snapshot: DreamSnapshot;
  timestamp: string;
}

/** Payload emitted by `autohand.schedule.triggered`. */
export interface ScheduleTriggeredEvent {
  type: 'schedule_triggered';
  prompt?: string;
  scheduleId?: string;
  timestamp: string;
}

/** Payload emitted by `autohand.skillAttachment`. */
export interface SkillAttachmentEvent {
  type: 'skill_attachment';
  receipt: unknown;
  timestamp: string;
}

/** Payload emitted by `autohand.peerUpdate`. */
export interface PeerUpdateEvent {
  type: 'peer_update';
  event: PeerEvent;
  timestamp: string;
}

/** Payload emitted by `autohand.resourceUpdate`. */
export interface ResourceUpdateEvent {
  type: 'resource_update';
  event: PeerEvent;
  timestamp: string;
}

/** Keepalive heartbeat emitted by `autohand.ping` during long turns. */
export interface PingEvent {
  type: 'ping';
  timestamp?: string;
}

export type ProgramStatusState =
  | 'idle'
  | 'done'
  | 'error'
  | 'clear'
  | 'working'
  | 'blocked'
  | (string & Record<never, never>);

export type ProgramStatusKind = 'permission' | 'question' | 'auth' | (string & Record<never, never>);

/** Payload emitted by `autohand.hook.programStatus`. */
export interface HookProgramStatusEvent {
  type: 'hook_program_status';
  state: ProgramStatusState;
  id?: string;
  app?: string;
  title?: string;
  message?: string;
  progress?: number;
  kind?: ProgramStatusKind;
  timestamp: string;
}

export interface HookSubagentActivityPayload {
  subagentId: string;
  subagentName: string;
  subagentType: string;
  parentId?: string;
  source?: string;
  status?: string;
  workspace?: string;
  activity?: string;
  message?: string;
  timestamp: string;
}

export interface HookSubagentStartEvent extends HookSubagentActivityPayload {
  type: 'hook_subagent_start';
}

export interface HookSubagentProgressEvent extends HookSubagentActivityPayload {
  type: 'hook_subagent_progress';
}

export interface HookSubagentMessageEvent extends HookSubagentActivityPayload {
  type: 'hook_subagent_message';
}

export interface HookSubagentCancelRequestedEvent extends HookSubagentActivityPayload {
  type: 'hook_subagent_cancel_requested';
}

export type ComputerUseStatus =
  | 'running'
  | 'done'
  | 'unverified'
  | 'failed'
  | 'cancelled'
  | 'finished'
  | (string & Record<never, never>);

export interface HookComputerUsePayload {
  runId: string;
  status?: ComputerUseStatus;
  action?: string;
  tool?: string;
  toolCallId?: string;
  success?: boolean;
  error?: string;
  duration?: number;
  toolCallsCount?: number;
  timestamp: string;
}

export interface HookComputerUseStartEvent extends HookComputerUsePayload {
  type: 'hook_computer_use_start';
}

export interface HookComputerUseProgressEvent extends HookComputerUsePayload {
  type: 'hook_computer_use_progress';
}

export interface HookComputerUseErrorEvent extends HookComputerUsePayload {
  type: 'hook_computer_use_error';
}

export interface HookComputerUseStopEvent extends HookComputerUsePayload {
  type: 'hook_computer_use_stop';
}

export type ReviewHookEventName =
  | 'review:start'
  | 'review:end'
  | 'review:paused'
  | 'review:failed'
  | 'review:completed'
  | (string & Record<never, never>);

export interface HookReviewPayload {
  sessionId?: string;
  event: ReviewHookEventName;
  kind?: string;
  audience?: string;
  format?: string;
  surface?: string;
  status?: string;
  target?: string;
  base?: string;
  head?: string;
  focus?: string;
  duration?: number;
  success?: boolean;
  error?: string;
  timestamp: string;
}

export interface HookReviewStartEvent extends HookReviewPayload {
  type: 'hook_review_start';
}

export interface HookReviewEndEvent extends HookReviewPayload {
  type: 'hook_review_end';
}

export interface HookReviewPausedEvent extends HookReviewPayload {
  type: 'hook_review_paused';
}

export interface HookReviewFailedEvent extends HookReviewPayload {
  type: 'hook_review_failed';
}

export interface HookReviewCompletedEvent extends HookReviewPayload {
  type: 'hook_review_completed';
}

/** Raw fallback for a JSON-RPC notification introduced by a newer CLI. */
export interface UnknownNotificationEvent {
  type: 'unknown_notification';
  method: string;
  params: unknown;
}

/** Ordered peer lifecycle events emitted from the shared active-agent registry. */
export type SessionPeerEvent =
  | SessionPeerJoinedEvent
  | SessionPeerUpdatedEvent
  | SessionPeerLeftEvent;

export interface SessionPeerJoinedEvent {
  type: 'session_peer_joined';
  peer: ActiveAgentRecord;
  timestamp: string;
}

export interface SessionPeerUpdatedEvent {
  type: 'session_peer_updated';
  peer: ActiveAgentRecord;
  previous: ActiveAgentRecord;
  timestamp: string;
}

export interface SessionPeerLeftEvent {
  type: 'session_peer_left';
  peer: ActiveAgentRecord;
  timestamp: string;
}

/** Recoverable failure while observing the advisory active-session registry. */
export interface SessionAwarenessErrorEvent {
  type: 'session_awareness_error';
  operation: 'initial_read' | 'poll';
  message: string;
  recoverable: true;
  timestamp: string;
}

export interface AutomodeIterationEvent {
  type: 'automode_iteration';
  sessionId: string;
  iteration: number;
  actions: string[];
  tokensUsed?: number;
  timestamp: string;
}

export interface AutomodeCompleteEvent {
  type: 'automode_complete';
  sessionId: string;
  iterations: number;
  filesCreated: number;
  filesModified: number;
  timestamp: string;
}

export interface AutomodeErrorEvent {
  type: 'automode_error';
  sessionId: string;
  error: string;
  timestamp: string;
}

export interface HookPreToolEvent {
  type: 'hook_pre_tool';
  toolId: string;
  toolName: string;
  args: Record<string, unknown>;
  timestamp: string;
}

export interface HookPostToolEvent {
  type: 'hook_post_tool';
  toolId: string;
  toolName: string;
  success: boolean;
  duration: number;
  output?: string;
  timestamp: string;
}

export interface HookPrePromptEvent {
  type: 'hook_pre_prompt';
  instruction: string;
  mentionedFiles: string[];
  timestamp: string;
}

export interface HookPostResponseEvent {
  type: 'hook_post_response';
  tokensUsed: number;
  tokensUsageStatus?: HookTokenUsageStatus;
  toolCallsCount: number;
  duration: number;
  timestamp: string;
}

export type HookTokenUsageStatus = 'actual' | 'unavailable';
export type HookSessionStartType = 'startup' | 'resume' | 'clear';
export type HookSessionEndReason = 'quit' | 'clear' | 'exit' | 'error';

export interface HookSessionErrorEvent {
  type: 'hook_session_error';
  error: string;
  code?: string;
  context?: Record<string, unknown>;
  timestamp: string;
}

/**
 * Emitted when a provider rate limit ends the turn.
 *
 * The CLI does not session-retry rate limits — a quota cannot clear inside the
 * turn — so this fires once, immediately, alongside `hook_session_error`.
 * `retryAfterMs` is present only when the provider advertised a Retry-After.
 */
export interface HookRateLimitEvent {
  type: 'hook_rate_limit';
  error: string;
  code?: string;
  retryAfterMs?: number;
  httpStatus?: number;
  model?: string;
  provider?: string;
  timestamp: string;
}

export type TurnOutcome =
  | 'completed'
  | 'failed'
  | 'interrupted'
  | 'needs_review'
  | (string & Record<never, never>);

export interface HookStopEvent {
  type: 'hook_stop';
  outcome?: TurnOutcome;
  tokensUsed: number;
  tokensUsageStatus?: HookTokenUsageStatus;
  toolCallsCount: number;
  duration: number;
  timestamp: string;
}

export interface HookSessionStartEvent {
  type: 'hook_session_start';
  sessionType: HookSessionStartType;
  timestamp: string;
}

export interface HookSessionEndEvent {
  type: 'hook_session_end';
  reason: HookSessionEndReason;
  duration: number;
  timestamp: string;
}

export interface HookSubagentStopEvent {
  type: 'hook_subagent_stop';
  status?: string;
  reason?: 'iteration_limit' | (string & Record<never, never>);
  subagentId: string;
  subagentName: string;
  subagentType: string;
  success: boolean;
  duration: number;
  error?: string;
  timestamp: string;
}

export interface HookPermissionRequestEvent {
  type: 'hook_permission_request';
  tool: string;
  path?: string;
  command?: string;
  args?: Record<string, unknown>;
  timestamp: string;
}

export interface HookNotificationEvent {
  type: 'hook_notification';
  notificationType: string;
  message: string;
  timestamp: string;
}

export interface HookContextCompactedEvent {
  type: 'hook_context_compacted';
  croppedCount: number;
  summary?: string;
  usagePercent: number;
  reason: string;
  timestamp: string;
}

export interface HookContextOverflowEvent {
  type: 'hook_context_overflow';
  tokensBefore: number;
  tokensAfter: number;
  croppedCount: number;
  usagePercent: number;
  timestamp: string;
}

export interface HookContextWarningEvent {
  type: 'hook_context_warning';
  usagePercent: number;
  remainingTokens: number;
  timestamp: string;
}

export interface HookContextCriticalEvent {
  type: 'hook_context_critical';
  usagePercent: number;
  remainingTokens: number;
  timestamp: string;
}

export interface McpInvokeRequestEvent {
  type: 'mcp_invoke_request';
  requestId: string;
  toolName: string;
  args: Record<string, unknown>;
  timestamp: string;
}

export interface McpToolsChangedEvent {
  type: 'mcp_tools_changed';
  tools: McpToolSummary[];
  timestamp: string;
}

export type LearnProgressStatus =
  | 'analyzing'
  | 'loading-registry'
  | 'evaluating'
  | 'generating'
  | 'updating';

export interface LearnProgressEvent {
  type: 'learn_progress';
  status: LearnProgressStatus;
  timestamp: string;
}

export interface AutoresearchEvent {
  type: 'autoresearch';
  phase: 'start' | 'status' | 'pause';
  active: boolean;
  goal?: string;
  iteration?: number;
  maxIterations?: number;
  runsLogged: number;
  statusText: string;
  subcommand: 'start' | 'resume' | 'status' | 'stop';
  message?: string;
  timestamp: string;
}

export type AutoresearchOperation =
  | 'history'
  | 'replay'
  | 'rescore'
  | 'compare'
  | 'pareto'
  | 'pin'
  | 'prune';

export interface AutoresearchOperationEvent {
  type: 'autoresearch';
  operation: AutoresearchOperation;
  phase: 'started' | 'completed' | 'failed';
  attemptId?: string;
  success: boolean;
  applied?: boolean;
  error?: string;
  timestamp: string;
}

export type AutoresearchLifecycleEvent = AutoresearchEvent;

export interface AgentStartEvent {
  type: 'agent_start';
  sessionId: string;
  model: string;
  workspace: string;
  contextPercent?: number;
  timestamp: string;
}

export interface AgentEndEvent {
  type: 'agent_end';
  sessionId: string;
  reason: 'completed' | 'aborted' | 'stopped' | 'error';
  timestamp: string;
}

export interface TurnStartEvent {
  type: 'turn_start';
  turnId: string;
  timestamp: string;
}

export interface TurnEndEvent {
  type: 'turn_end';
  turnId: string;
  timestamp: string;
  tokensUsed?: number;
  tokensUsageStatus?: 'actual' | 'unavailable';
  durationMs?: number;
  contextPercent?: number;
  reason?: 'completed' | 'aborted' | 'stop_condition';
}

export interface MessageStartEvent {
  type: 'message_start';
  messageId: string;
  role: 'assistant';
  timestamp: string;
}

export interface MessageUpdateEvent {
  type: 'message_update';
  messageId?: string;
  delta: string;
  thought?: string;
  timestamp: string;
}

export interface MessageEndEvent {
  type: 'message_end';
  messageId: string;
  content: string;
  aborted?: boolean;
  timestamp: string;
}

export interface ToolStartEvent {
  type: 'tool_start';
  toolId: string;
  parentToolId?: string;
  toolName: string;
  args: Record<string, unknown>;
  timestamp: string;
}

export interface ToolUpdateEvent {
  type: 'tool_update';
  toolId: string;
  output: string;
  stream: 'stdout' | 'stderr';
  timestamp: string;
}

export interface ToolEndEvent {
  type: 'tool_end';
  toolId: string;
  parentToolId?: string;
  interrupted?: boolean;
  toolName: string;
  success: boolean;
  output?: string;
  error?: string;
  timestamp: string;
}

/** A completed tool step awaiting an optional host stop decision. */
export interface StepEndEvent {
  type: 'step_end';
  stepId: string;
  step: AgentStep;
  timestamp: string;
}

export interface FileModifiedEvent {
  type: 'file_modified';
  filePath: string;
  changeType: HookFileChangeType;
  toolId: string;
  timestamp: string;
}

export type HookFileChangeType = 'create' | 'modify' | 'delete';
export type HookFileModifiedEvent = FileModifiedEvent;

export interface PermissionRequestEvent {
  type: 'permission_request';
  requestId: string;
  tool: string;
  description: string;
  context: {
    command?: string;
    path?: string;
    args?: string[];
  };
  options?: string[];
  timestamp: string;
}

export interface ErrorEvent {
  type: 'error';
  code: number;
  message: string;
  recoverable: boolean;
  errorType?: string;
  timestamp: string;
}

// ============================================================================
// Additional Types for Advanced Features
// ============================================================================

/** Connection summary returned by `autohand.mcp.listServers`. */
export interface McpServerSummary {
  name: string;
  status: string;
  toolCount: number;
}

export interface McpListServersResult {
  servers: McpServerSummary[];
}

/** Optional server filter for `autohand.mcp.listTools`. */
export interface McpListToolsParams {
  serverName?: string;
}

/** MCP tool descriptor returned by the CLI. */
export interface McpToolSummary {
  name: string;
  description: string;
  serverName: string;
}

export interface McpListToolsResult {
  tools: McpToolSummary[];
}

/** Persisted MCP configuration returned by the CLI. */
export interface McpServerConfigEntry {
  name: string;
  transport: 'stdio' | 'sse' | 'http';
  command?: string;
  args?: string[];
  url?: string;
  env?: Record<string, string>;
  headers?: Record<string, string>;
  autoConnect?: boolean;
}

export interface McpGetServerConfigsResult {
  configs: McpServerConfigEntry[];
}

export interface McpServerConfig {
  transport: 'stdio' | 'sse' | 'http' | 'sdk';
  command?: string;
  args?: string[];
  url?: string;
  env?: Record<string, string>;
  headers?: Record<string, string>;
  autoConnect?: boolean;
}

// ============================================================================
// Hooks Types (matching CLI-3 HookManager)
// ============================================================================

/** All available hook events in the CLI */
export type HookEvent =
  | 'session-start'
  | 'session-end'
  | 'pre-clear'
  | 'pre-prompt'
  | 'pre-tool'
  | 'post-tool'
  | 'file-modified'
  | 'stop'
  | 'post-response'
  | 'program-status'
  | 'subagent-start'
  | 'subagent-progress'
  | 'subagent-message'
  | 'subagent-cancel-requested'
  | 'subagent-stop'
  | 'computer-use:start'
  | 'computer-use:progress'
  | 'computer-use:error'
  | 'computer-use:stop'
  | 'permission-request'
  | 'notification'
  | 'session-error'
  | 'rate-limit'
  // Auto-mode events
  | 'automode:start'
  | 'automode:iteration'
  | 'automode:checkpoint'
  | 'automode:pause'
  | 'automode:resume'
  | 'automode:cancel'
  | 'automode:complete'
  | 'automode:error'
  // Auto-research events
  | 'autoresearch:start'
  | 'autoresearch:pause'
  | 'autoresearch:init'
  | 'autoresearch:before'
  | 'autoresearch:run'
  | 'autoresearch:after'
  | 'autoresearch:log'
  | 'autoresearch:decision'
  | 'autoresearch:replay'
  | 'autoresearch:rescore'
  | 'autoresearch:prune'
  | 'autoresearch:complete'
  | 'autoresearch:error'
  // Learn events
  | 'pre-learn'
  | 'post-learn'
  // Goal authoring events
  | 'goal-written:completed'
  // Team events
  | 'team-created'
  | 'teammate-spawned'
  | 'teammate-idle'
  | 'task-assigned'
  | 'task-completed'
  | 'team-shutdown'
  // Review events
  | 'review:start'
  | 'review:end'
  | 'review:paused'
  | 'review:failed'
  | 'review:completed'
  // Mode events
  | 'mode-change'
  // Context lifecycle events
  | 'context:compact'
  | 'context:overflow'
  | 'context:warning'
  | 'context:critical';

/** Canonical hook event names accepted by the CLI */
export const HOOK_EVENTS = [
  'session-start',
  'session-end',
  'pre-clear',
  'pre-prompt',
  'pre-tool',
  'post-tool',
  'file-modified',
  'stop',
  'post-response',
  'program-status',
  'subagent-start',
  'subagent-progress',
  'subagent-message',
  'subagent-cancel-requested',
  'subagent-stop',
  'computer-use:start',
  'computer-use:progress',
  'computer-use:error',
  'computer-use:stop',
  'permission-request',
  'notification',
  'session-error',
  'rate-limit',
  'automode:start',
  'automode:iteration',
  'automode:checkpoint',
  'automode:pause',
  'automode:resume',
  'automode:cancel',
  'automode:complete',
  'automode:error',
  'autoresearch:start',
  'autoresearch:pause',
  'autoresearch:init',
  'autoresearch:before',
  'autoresearch:run',
  'autoresearch:after',
  'autoresearch:log',
  'autoresearch:decision',
  'autoresearch:replay',
  'autoresearch:rescore',
  'autoresearch:prune',
  'autoresearch:complete',
  'autoresearch:error',
  'pre-learn',
  'post-learn',
  'goal-written:completed',
  'team-created',
  'teammate-spawned',
  'teammate-idle',
  'task-assigned',
  'task-completed',
  'team-shutdown',
  'review:start',
  'review:end',
  'review:paused',
  'review:failed',
  'review:completed',
  'mode-change',
  'context:compact',
  'context:overflow',
  'context:warning',
  'context:critical',
] as const satisfies readonly HookEvent[];

/** Filter to limit when a hook fires */
export interface HookFilter {
  /** Only fire for specific tools (e.g., ["run_command", "write_file"]) */
  tool?: string[];
  /** Only fire for specific file paths (glob patterns like "src/*.ts") */
  path?: string[];
}

/** Hook definition for config-based hooks */
export interface HookDefinition {
  /** Event to hook into */
  event: HookEvent;
  /** Shell command to execute (receives context via env vars and JSON via stdin) */
  command: string;
  /** Description for hooks display */
  description?: string;
  /** Whether hook is enabled (default: true) */
  enabled?: boolean;
  /** Timeout in ms (default: 5000) */
  timeout?: number;
  /** Run async without blocking (default: false) */
  async?: boolean;
  /** Regex pattern to match tool names, notification types, session types, etc. */
  matcher?: string;
  /** Filter to specific tools or paths */
  filter?: HookFilter;
}

/** Hooks configuration settings */
export interface HooksSettings {
  /** Enable/disable hooks globally (default: true) */
  enabled?: boolean;
  /** Registered hook definitions */
  hooks?: HookDefinition[];
}

/** Hook response for control flow decisions (parsed from stdout JSON) */
export interface HookResponse {
  /** Decision for tool/permission hooks: allow, deny, ask, or block */
  decision?: 'allow' | 'deny' | 'ask' | 'block';
  /** Reason for decision (shown to agent or user) */
  reason?: string;
  /** Whether to continue execution (false stops the agent) */
  continue?: boolean;
  /** Message shown when continue is false */
  stopReason?: string;
  /** Modified tool input (for pre-tool/permission-request hooks) */
  updatedInput?: Record<string, unknown>;
  /** Additional context to add to conversation */
  additionalContext?: string;
}

/** Context passed to hooks via environment variables and JSON stdin */
export interface HookContext {
  /** Event that triggered the hook */
  event: HookEvent;
  /** Workspace root path */
  workspace: string;
  /** Session ID */
  sessionId?: string;
  /** Tool name (for tool events) */
  tool?: string;
  /** Tool call ID */
  toolCallId?: string;
  /** JSON-encoded tool args */
  args?: Record<string, unknown>;
  /** Tool success status (for post-tool) */
  success?: boolean;
  /** Tool output (for post-tool) */
  output?: string;
  /** Duration in ms (for post-tool, stop, session-end) */
  duration?: number;
  /** File path (for file-modified) */
  path?: string;
  /** Change type (for file-modified) */
  changeType?: 'create' | 'modify' | 'delete';
  /** User instruction (for pre-prompt) */
  instruction?: string;
  /** Mentioned files (for pre-prompt) */
  mentionedFiles?: string[];
  /** Tokens used (for stop) */
  tokensUsed?: number;
  /** Whether tokensUsed is actual provider-reported usage or unavailable */
  tokensUsageStatus?: 'actual' | 'unavailable';
  /** Goal identifier for goal authoring hooks */
  goalId?: string;
  /** Goal objective for goal authoring hooks */
  goalObjective?: string;
  /** Surface that created the goal */
  goalSource?: string;
  /** Tool calls count (for stop) */
  toolCallsCount?: number;
  /** Tool calls in this turn (for stop) */
  toolCallsInTurn?: number;
  /** Turn duration ms (for stop) */
  turnDuration?: number;
  /** Error message (for session-error) */
  error?: string;
  /** Error code (for session-error) */
  errorCode?: string;
  /** Session type for session-start (startup, resume, clear) */
  sessionType?: 'startup' | 'resume' | 'clear';
  /** Session end reason */
  sessionEndReason?: 'quit' | 'clear' | 'exit' | 'error';
  /** Subagent task ID (for subagent-stop) */
  subagentId?: string;
  /** Subagent name (for subagent-stop) */
  subagentName?: string;
  /** Subagent type (for subagent-stop) */
  subagentType?: string;
  /** Subagent success status (for subagent-stop) */
  subagentSuccess?: boolean;
  /** Subagent error message (for subagent-stop) */
  subagentError?: string;
  /** Subagent duration ms (for subagent-stop) */
  subagentDuration?: number;
  /** Permission type (for permission-request) */
  permissionType?: string;
  /** Notification type (for notification) */
  notificationType?: string;
  /** Notification message (for notification) */
  notificationMessage?: string;
  /** Auto-mode session ID */
  automodeSessionId?: string;
  /** Auto-mode prompt/task */
  automodePrompt?: string;
  /** Auto-mode current iteration */
  automodeIteration?: number;
  /** Auto-mode max iterations */
  automodeMaxIterations?: number;
  /** Auto-mode actions in current iteration */
  automodeActions?: string[];
  /** Auto-mode files created */
  automodeFilesCreated?: number;
  /** Auto-mode files modified */
  automodeFilesModified?: number;
  /** Auto-mode cancel reason */
  automodeCancelReason?: string;
  /** Auto-mode checkpoint commit hash */
  automodeCheckpointCommit?: string;
  /** Auto-mode total cost */
  automodeTotalCost?: number;
  /** Auto-research goal or objective text */
  autoresearchGoal?: string;
  /** Whether auto-research is active after the event */
  autoresearchActive?: boolean;
  /** Auto-research completed iteration count */
  autoresearchIteration?: number;
  /** Auto-research maximum iteration count */
  autoresearchMaxIterations?: number;
  /** Auto-research command that triggered the event */
  autoresearchSubcommand?: string;
  /** Review target path */
  reviewPath?: string;
  /** Review scope */
  reviewScope?: string;
  /** Review instructions/focus */
  reviewInstructions?: string;
  /** Review error message */
  reviewError?: string;
  /** Team name */
  teamName?: string;
  /** Teammate name */
  teammateName?: string;
  /** Teammate agent definition name */
  teammateAgentName?: string;
  /** Teammate process ID */
  teammatePid?: number;
  /** Team task ID */
  teamTaskId?: string;
  /** Team task owner */
  teamTaskOwner?: string;
  /** Team task result */
  teamTaskResult?: string;
  /** Total team members */
  teamMemberCount?: number;
  /** Completed tasks count */
  teamTasksCompleted?: number;
  /** Total tasks count */
  teamTasksTotal?: number;
  /** Additional workspace directories */
  additionalWorkspaces?: string[];
}

/** Result of hook execution */
export interface HookExecutionResult {
  hook: HookDefinition;
  success: boolean;
  stdout?: string;
  stderr?: string;
  error?: string;
  duration: number;
  /** Exit code from the process */
  exitCode?: number;
  /** Whether this was a blocking error (exit code 2) */
  blockingError?: boolean;
  /** Parsed JSON response from stdout (for control flow) */
  response?: HookResponse;
}

/** Parameters for adding a hook */
export interface AddHookParams {
  hook: HookDefinition;
}

/** Parameters for removing a hook */
export interface RemoveHookParams {
  event: HookEvent;
  index: number;
}

/** Parameters for toggling a hook */
export interface ToggleHookParams {
  event: HookEvent;
  index: number;
}

/** Parameters for testing a hook */
export interface TestHookParams {
  hook: HookDefinition;
}

/** Result of getting hooks */
export interface GetHooksResult {
  settings: HooksSettings;
}

/** Result of adding a hook */
export interface AddHookResult {
  success: boolean;
  hookId?: string;
}

/** Result of removing a hook */
export interface RemoveHookResult {
  success: boolean;
}

/** Result of toggling a hook */
export interface ToggleHookResult {
  success: boolean;
  enabled: boolean;
}

/** Result of testing a hook */
export interface TestHookResult extends HookExecutionResult {
  testMode: boolean;
}

export type HookFunction = (params: unknown) => HookResult | Promise<HookResult>;

export interface HookResult {
  continue: boolean;
  additionalContext?: string;
  sessionTitle?: string;
}

export interface ModelInfo {
  id: string;
  displayName: string;
  description?: string;
}

export interface AgentInfo {
  id: string;
  name: string;
  description: string;
  tools?: string[];
  model?: string;
  source?: string;
  extensionId?: string;
  extensionVersion?: string;
  extensionScope?: 'user' | 'project';
}

export interface AccountInfo {
  email: string;
  organization?: string;
  subscriptionType?: string;
}
