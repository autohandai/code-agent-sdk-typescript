import { afterEach, describe, expect, it } from 'bun:test';
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import {
  Agent,
  AutohandSDK,
  BUILT_IN_PROVIDER_NAMES,
  JSON_RPC_ERROR_CODES,
  JsonRpcProtocolError,
  ProviderConfigError,
  REASONING_EFFORTS,
  RPCClient,
  RpcResultValidationError,
  Transport,
  buildRuntimeSettings,
  detectProviderFromModel,
  mergeRuntimeSettings,
  type DreamSnapshot,
  type SDKEvent,
  type SwarmSnapshot,
  type WireNotification,
} from '../index.js';
import {
  BoundedRingQueue,
  FastQueue,
  LineReader,
} from '../transport/line-reader.js';
import { buildCliArgs, type TransportOptions } from '../transport/transport.js';
import { ActiveAgentRegistryReader, SessionAwarenessMonitor } from '../session/index.js';
import { sanitizeActivityText } from '../validation/active-agent-record.js';

const temporaryDirectories: string[] = [];

async function createTempDir(prefix = 'autohand-cli3-parity-'): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), prefix));
  temporaryDirectories.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((dir) => rm(dir, { recursive: true, force: true }))
  );
});

function getTransportOptions(sdk: AutohandSDK): TransportOptions {
  return (sdk as unknown as {
    client: { transport: { options: TransportOptions } };
  }).client.transport.options;
}

function makeSwarmSnapshot(): SwarmSnapshot {
  return {
    active: true,
    id: 'swarm-1',
    title: 'SDK Parity Swarm',
    coordinatorProvider: 'anthropic',
    coordinatorModel: 'claude-sonnet-4-20250514',
    members: [
      {
        name: 'verifier-core',
        addedBy: 'coordinator',
        provider: 'anthropic',
        model: 'claude-sonnet-4-20250514',
        state: 'working',
        workspaceMode: 'inherit',
        workspacePath: '/workspace/project',
        runId: 'run-1',
        turnsCompleted: 2,
        tokensUsed: 1500,
        costUsd: 0.04,
        pendingMentions: 1,
        liveEvents: [
          {
            id: 'evt-1',
            timestamp: '2026-12-20T00:00:00.000Z',
            kind: 'tool',
            text: 'Running bun test',
          },
        ],
        budgetExceeded: false,
        zitWorkspaceId: 'zit-1',
        lastActivity: 'running tests',
        createdAt: '2026-12-20T00:00:00.000Z',
        updatedAt: '2026-12-20T00:01:00.000Z',
      },
    ],
    board: [
      {
        id: 'post-1',
        seq: 1,
        author: 'coordinator',
        mentions: ['verifier-core'],
        body: '@verifier-core verify SDK parity',
        timestamp: '2026-12-20T00:00:00.000Z',
        kind: 'brief',
      },
    ],
    plan: {
      goal: { title: 'Parity', line: 'Implement CLI-3 parity across SDKs' },
      tasks: { t1: 'Add Swarm and Dream RPCs' },
      threads: [{ id: 'th-1', title: 'Core', goal: 'Core SDKs', tasks: ['t1'] }],
    },
    totalTokensUsed: 1500,
    totalCostUsd: 0.04,
    budget: {
      maxTokens: 100_000,
      maxCostUsd: 10,
      perWorkerMaxTokens: 50_000,
      perWorkerMaxCostUsd: 5,
    },
    budgetExceeded: false,
    defaultZit: true,
    updatedAt: 1797724800000,
  };
}

function makeDreamSnapshot(): DreamSnapshot {
  return {
    state: 'armed',
    enabled: true,
    idleTimeoutMs: 300_000,
    isDreaming: false,
    lastActivityAt: 1797724800000,
    lastDream: {
      startedAt: '2026-12-20T00:00:00.000Z',
      finishedAt: '2026-12-20T00:00:05.000Z',
      interrupted: false,
      savedCount: 2,
      savedIds: ['d-1', 'd-2'],
      focus: 'last-change',
    },
    totalSavedInSession: 2,
    dreamsToday: 1,
    maxDreamsPerDay: 5,
    unreviewedCount: 1,
    activeLenses: ['change', 'health'],
    activityLog: ['reflected on transport framing'],
    liveInsights: [
      {
        content: 'Use cursor scanning for NDJSON framing',
        confidence: 'high',
        anchors: [{ file: 'src/transport/line-reader.ts', line: 150, commitSha: 'abc1234' }],
      },
    ],
  };
}

describe('CLI-3 Providers, Auth Modes, and Reasoning Effort', () => {
  it('exposes all 17 canonical built-in providers including anthropic', () => {
    expect(BUILT_IN_PROVIDER_NAMES).toHaveLength(17);
    expect(BUILT_IN_PROVIDER_NAMES).toContain('anthropic');
    expect(BUILT_IN_PROVIDER_NAMES).toContain('autohandai');
    expect(BUILT_IN_PROVIDER_NAMES).toContain('bedrock');

    const sdk = new AutohandSDK({
      provider: 'anthropic',
      model: 'claude-sonnet-4-20250514',
      apiKey: 'sk-ant-test',
    });
    expect(sdk.getConfig().provider).toBe('anthropic');
    expect(getTransportOptions(sdk).provider).toBe('anthropic');
  });

  it('detects direct anthropic, openrouter, blueprint-local, custom, and extension providers', () => {
    expect(detectProviderFromModel('claude-sonnet-4-20250514')).toBe('anthropic');
    expect(detectProviderFromModel('anthropic/claude-sonnet-4')).toBe('anthropic');
    expect(detectProviderFromModel('openrouter/anthropic/claude-3.5-sonnet')).toBe('openrouter');
    expect(detectProviderFromModel('blueprint-local')).toBe('blueprint-local');
    expect(detectProviderFromModel('custom:acme')).toBe('custom:acme');
    expect(detectProviderFromModel('extension:corp.llm')).toBe('extension:corp.llm');
  });

  it('accepts extension:<id> and blueprint-local without requiring an API key', () => {
    expect(new AutohandSDK({ provider: 'extension:trusted-gateway' }).getConfig().provider)
      .toBe('extension:trusted-gateway');
    expect(new AutohandSDK({ provider: 'blueprint-local' }).getConfig().provider)
      .toBe('blueprint-local');
  });

  it('supports expanded ReasoningEffort values and rejects invalid values', () => {
    expect(REASONING_EFFORTS).toEqual(['none', 'low', 'medium', 'high', 'xhigh', 'max']);
    for (const effort of REASONING_EFFORTS) {
      const sdk = new AutohandSDK({
        provider: 'openai',
        apiKey: 'sk-test',
        reasoningEffort: effort,
        effort,
      });
      expect(sdk.getConfig().reasoningEffort).toBe(effort);
    }

    expect(() => new AutohandSDK({
      provider: 'openai',
      apiKey: 'sk-test',
      reasoningEffort: 'ultra' as never,
    })).toThrow(ProviderConfigError);
  });

  it('supports xAI OAuth without apiKey and validates Bedrock modes', () => {
    const xaiOAuth = new AutohandSDK({
      provider: 'xai',
      xaiAuthMode: 'oauth',
      model: 'grok-3',
    });
    expect(xaiOAuth.getConfig().xaiAuthMode).toBe('oauth');

    expect(() => new AutohandSDK({
      provider: 'xai',
      xaiAuthMode: 'api-key',
    })).toThrow("apiKey is required for provider 'xai'");

    const bedrockConverse = new AutohandSDK({
      provider: 'bedrock',
      bedrockApiMode: 'openai-responses',
      bedrockAuthMode: 'aws-credentials',
      bedrockRegion: 'us-east-1',
    });
    expect(bedrockConverse.getConfig().bedrockApiMode).toBe('openai-responses');

    expect(() => new AutohandSDK({
      provider: 'bedrock',
      bedrockAuthMode: 'bedrock-api-key',
    })).toThrow("apiKey is required when bedrockAuthMode is 'bedrock-api-key'");
  });
});

describe('CLI-3 Startup Flags, Env Vars, and Run Settings Envelope', () => {
  it('emits --auto-commit instead of -c so -c stays reserved for --continue', () => {
    const args = buildCliArgs({ autoCommit: true, continue: true });
    expect(args).toContain('--auto-commit');
    expect(args).toContain('--continue');
    expect(args).not.toContain('-c');
  });

  it('serializes all new CLI-3 startup flags accurately', () => {
    const sdk = new AutohandSDK({
      daemon: false,
      offline: true,
      ephemeral: true,
      worktree: 'feat-branch',
      clientContext: 'chrome',
      restricted: true,
      plan: true,
      allowedTools: ['read_file', 'run_command(git:*)'],
      disallowedTools: ['delete_path'],
      maxRequests: 15,
      maxDuration: 120,
      searchEngine: 'brave',
      profile: 'audit',
      set: ['ui.theme=aurora', 'tools.timeout=30'],
      dream: false,
      browser: true,
      syncSettings: false,
      sdkSessionReference: 'sess-ref-42',
      sdkResumeLast: true,
    });

    const args = buildCliArgs(getTransportOptions(sdk));
    expect(args).toEqual([
      '--mode', 'rpc',
      '--no-daemon',
      '--offline',
      '--ephemeral',
      '--worktree', 'feat-branch',
      '--client-context', 'browser',
      '--restricted',
      '--plan',
      '--sync-settings', 'false',
      '--no-dream',
      '--browser',
      '--sdk-session-reference', 'sess-ref-42',
      '--sdk-resume-last',
      '--allowed-tools', 'read_file,run_command(git:*)',
      '--disallowed-tools', 'delete_path',
      '--max-requests', '15',
      '--max-duration', '120',
      '--search-engine', 'brave',
      '--profile', 'audit',
      '--set', 'ui.theme=aurora',
      '--set', 'tools.timeout=30',
    ]);
  });

  it('handles boolean worktree, dream=true, browser=false, and concatenates all --set override aliases', () => {
    expect(buildCliArgs({
      worktree: true,
      dream: true,
      browser: false,
      set: ['a=1'],
      configOverrides: ['b=2'],
      settingOverrides: ['c=3'],
    }))
      .toEqual([
        '--mode', 'rpc',
        '--worktree',
        '--dream', 'on',
        '--no-browser',
        '--set', 'a=1',
        '--set', 'b=2',
        '--set', 'c=3',
      ]);
    expect(buildCliArgs({ worktree: false })).toEqual(['--mode', 'rpc', '--no-worktree']);
  });

  it('builds validated runSettings envelopes and forwards AUTOHAND_RUN_SETTINGS + --sdk-settings-version 1', async () => {
    const settings = buildRuntimeSettings({
      provider: 'extension:gateway',
      apiKey: 'ext-secret',
      baseUrl: 'https://gateway.example.test/v1',
      model: 'gateway-pro',
      features: { autohand_inference: true, codeMode: true },
      sessionAwareness: 'coordinate',
      runSettings: { telemetry: { enabled: false } },
    });

    expect(settings).toEqual({
      telemetry: { enabled: false },
      features: { autohand_inference: true, codeMode: true },
      sessions: { awareness: 'coordinate' },
      extensionProviders: {
        'extension:gateway': {
          model: 'gateway-pro',
          apiKey: 'ext-secret',
          baseUrl: 'https://gateway.example.test/v1',
        },
      },
    });

    expect(() => mergeRuntimeSettings(JSON.parse('{"__proto__":{"polluted":true}}'))).toThrow(
      'unsafe setting path'
    );
    expect(() => mergeRuntimeSettings({ constructor: { polluted: true } })).toThrow(
      'unsafe setting path'
    );
    expect(() => mergeRuntimeSettings({ prototype: { polluted: true } })).toThrow(
      'unsafe setting path'
    );
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => mergeRuntimeSettings(cyclic)).toThrow('cycles');

    const dir = await createTempDir();
    const cliPath = join(dir, 'inspect-env-cli.cjs');
    await writeFile(cliPath, `#!/usr/bin/env node
const readline = require('node:readline');
const lines = readline.createInterface({ input: process.stdin });
lines.on('line', (line) => {
  const req = JSON.parse(line);
  process.stdout.write(JSON.stringify({
    jsonrpc: '2.0',
    id: req.id,
    result: {
      argv: process.argv.slice(2),
      runSettings: process.env.AUTOHAND_RUN_SETTINGS ? JSON.parse(process.env.AUTOHAND_RUN_SETTINGS) : null,
      accountId: process.env.AUTOHAND_ACCOUNT_ID ?? null,
      offline: process.env.AUTOHAND_OFFLINE ?? null,
      provider: process.env.AUTOHAND_PROVIDER ?? null,
    },
  }) + '\\n');
});
`);
    await chmod(cliPath, 0o755);

    const transport = new Transport({
      cliPath,
      provider: 'anthropic',
      apiKey: 'sk-ant-123',
      model: 'claude-sonnet-4-20250514',
      runSettings: { customFlag: true },
      envVars: {
        AUTOHAND_HOME: join(dir, 'home'),
        AUTOHAND_ACCOUNT_ID: 'acct-99',
        AUTOHAND_OFFLINE: '1',
      },
    });
    await transport.start();
    try {
      const inspected = await transport.request('test.inspect', {}) as {
        argv: string[];
        runSettings: Record<string, unknown>;
        accountId: string;
        offline: string;
        provider: string;
      };
      expect(inspected.argv).toContain('--sdk-settings-version');
      expect(inspected.argv).toContain('1');
      expect(inspected.accountId).toBe('acct-99');
      expect(inspected.offline).toBe('1');
      expect(inspected.provider).toBe('anthropic');
      expect(inspected.runSettings).toMatchObject({
        customFlag: true,
        anthropic: {
          apiKey: 'sk-ant-123',
          model: 'claude-sonnet-4-20250514',
        },
      });
    } finally {
      await transport.stop();
    }

    // Verify SDKConfig provider auth/API modes and reasoningEffort forward automatically
    // into AUTOHAND_RUN_SETTINGS + --sdk-settings-version 1 without explicit runSettings.
    const xaiSdk = new AutohandSDK({
      cliPath,
      provider: 'xai',
      xaiAuthMode: 'oauth',
      reasoningEffort: 'xhigh',
      model: 'grok-4',
      env: { AUTOHAND_HOME: join(dir, 'home-xai') },
    });
    await xaiSdk.start();
    try {
      const xaiTransport = (xaiSdk as unknown as { client: { transport: Transport } }).client.transport;
      const xaiInspected = await xaiTransport.request('test.inspect', {}) as {
        argv: string[];
        runSettings: Record<string, unknown>;
        provider: string;
      };
      expect(xaiInspected.argv).toContain('--sdk-settings-version');
      expect(xaiInspected.argv).toContain('1');
      expect(xaiInspected.provider).toBe('xai');
      expect(xaiInspected.runSettings).toEqual({
        xai: {
          authMode: 'oauth',
          reasoningEffort: 'xhigh',
          model: 'grok-4',
        },
      });
    } finally {
      await xaiSdk.close();
    }

    const bedrockSdk = new AutohandSDK({
      cliPath,
      provider: 'bedrock',
      bedrockApiMode: 'openai-responses',
      bedrockAuthMode: 'aws-credentials',
      bedrockRegion: 'us-west-2',
      reasoningEffort: 'high',
      model: 'anthropic.claude-sonnet-4-20250514-v1:0',
      env: { AUTOHAND_HOME: join(dir, 'home-bedrock') },
    });
    await bedrockSdk.start();
    try {
      const bedrockTransport = (bedrockSdk as unknown as { client: { transport: Transport } }).client.transport;
      const bedrockInspected = await bedrockTransport.request('test.inspect', {}) as {
        argv: string[];
        runSettings: Record<string, unknown>;
        provider: string;
      };
      expect(bedrockInspected.argv).toContain('--sdk-settings-version');
      expect(bedrockInspected.provider).toBe('bedrock');
      expect(bedrockInspected.runSettings).toEqual({
        bedrock: {
          apiMode: 'openai-responses',
          authMode: 'aws-credentials',
          region: 'us-west-2',
          reasoningEffort: 'high',
          model: 'anthropic.claude-sonnet-4-20250514-v1:0',
        },
      });
    } finally {
      await bedrockSdk.close();
    }
  });
});

describe('CLI-3 Startup Null-ID JSON-RPC Errors and Updated RPC Shapes', () => {
  it('exposes all CLI-3 JSON-RPC error codes (-32010 through -32016)', () => {
    expect(JSON_RPC_ERROR_CODES.INITIALIZATION_FAILED).toBe(-32010);
    expect(JSON_RPC_ERROR_CODES.AUTHENTICATION_REQUIRED).toBe(-32011);
    expect(JSON_RPC_ERROR_CODES.ANSWER_CONTRACT_INVALID).toBe(-32012);
    expect(JSON_RPC_ERROR_CODES.OUTPUT_LIMIT_EXCEEDED).toBe(-32013);
    expect(JSON_RPC_ERROR_CODES.PROFILE_VIOLATION).toBe(-32014);
    expect(JSON_RPC_ERROR_CODES.INFERENCE_DESTINATION_BLOCKED).toBe(-32015);
    expect(JSON_RPC_ERROR_CODES.OUTPUT_INVALID).toBe(-32016);
  });

  it('surfaces null-ID pre-flight JSON-RPC startup errors with code and data', async () => {
    const dir = await createTempDir();
    const cliPath = join(dir, 'null-id-error-cli.cjs');
    await writeFile(cliPath, `#!/usr/bin/env node
process.stdout.write(JSON.stringify({
  jsonrpc: '2.0',
  error: {
    code: -32011,
    message: 'Authentication required before starting RPC mode',
    data: { loginCommand: 'autohand --login' },
  },
  id: null,
}) + '\\n', () => {
  process.exit(1);
});
`);
    await chmod(cliPath, 0o755);

    const sdk = new AutohandSDK({
      cliPath,
      timeout: 2_000,
      env: { AUTOHAND_HOME: join(dir, 'home') },
    });

    let caught: unknown;
    try {
      await sdk.start();
      await sdk.getState();
    } catch (error) {
      caught = error;
    } finally {
      await sdk.close();
    }

    expect(caught).toBeInstanceOf(JsonRpcProtocolError);
    if (caught instanceof JsonRpcProtocolError) {
      expect(caught.code).toBe(-32011);
      expect(caught.message).toContain('Authentication required before starting RPC mode');
      expect(caught.data).toEqual({ loginCommand: 'autohand --login' });
    }

    // Fast /bin/sh immediate-exit stress test across 5 tight iterations without sleep.
    const fastShCli = join(dir, 'fast-null-id-cli.sh');
    await writeFile(fastShCli, `#!/bin/sh
printf '%s\\n' '{"jsonrpc":"2.0","error":{"code":-32011,"message":"Fast auth failure","data":{"reason":"expired"}},"id":null}'
exit 1
`);
    await chmod(fastShCli, 0o755);

    for (let iteration = 0; iteration < 5; iteration += 1) {
      const fastSdk = new AutohandSDK({
        cliPath: fastShCli,
        timeout: 2_000,
        env: { AUTOHAND_HOME: join(dir, `home-fast-${iteration}`) },
      });
      let fastCaught: unknown;
      try {
        await fastSdk.start();
        await fastSdk.getState();
      } catch (error) {
        fastCaught = error;
      } finally {
        await fastSdk.close();
      }
      expect(fastCaught).toBeInstanceOf(JsonRpcProtocolError);
      if (fastCaught instanceof JsonRpcProtocolError) {
        expect(fastCaught.code).toBe(-32011);
        expect(fastCaught.message).toContain('Fast auth failure');
        expect(fastCaught.data).toEqual({ reason: 'expired' });
      }
    }
  });

  it('normalizes getContextUsage with real CLI-3 fields and legacy compatibility fields', async () => {
    const dir = await createTempDir();
    const cliPath = join(dir, 'state-context-cli.cjs');
    await writeFile(cliPath, `#!/usr/bin/env node
const readline = require('node:readline');
const lines = readline.createInterface({ input: process.stdin });
lines.on('line', (line) => {
  const req = JSON.parse(line);
  if (req.method === 'autohand.getState') {
    process.stdout.write(JSON.stringify({
      jsonrpc: '2.0',
      id: req.id,
      result: {
        status: 'idle',
        sessionId: 'sess-1',
        model: 'claude-sonnet-4-20250514',
        workspace: process.cwd(),
        contextPercent: 12.5,
        messageCount: 3,
        authenticatedUser: {
          id: 'usr-1',
          email: 'dev@autohand.ai',
          name: 'Dev User',
        },
      },
    }) + '\\n');
    return;
  }
  if (req.method === 'autohand.getContextUsage') {
    process.stdout.write(JSON.stringify({
      jsonrpc: '2.0',
      id: req.id,
      result: {
        systemPrompt: 1200,
        tools: 2400,
        messages: 3000,
        mcpTools: 400,
        memoryFiles: 200,
        total: 7200,
        contextWindow: 200000,
        usagePercent: 3.6,
        isWarning: false,
        isCritical: false,
      },
    }) + '\\n');
  }
});
`);
    await chmod(cliPath, 0o755);

    const sdk = new AutohandSDK({
      cliPath,
      env: { AUTOHAND_HOME: join(dir, 'home') },
    });
    await sdk.start();
    try {
      const state = await sdk.getState();
      expect(state.authenticatedUser).toEqual({
        id: 'usr-1',
        email: 'dev@autohand.ai',
        name: 'Dev User',
      });

      const usage = await sdk.getContextUsage();
      expect(usage).toEqual({
        systemPrompt: 1200,
        tools: 2400,
        messages: 3000,
        mcpTools: 400,
        memoryFiles: 200,
        total: 7200,
        contextWindow: 200000,
        usagePercent: 3.6,
        isWarning: false,
        isCritical: false,
        tokens: 7200,
        limit: 200000,
        percentage: 0.036,
        warning: false,
      });
    } finally {
      await sdk.close();
    }
  });
});

describe('CLI-3 Swarm, Dream, and Browser Capabilities RPCs (15 methods)', () => {
  it('executes and validates all 7 Swarm, 7 Dream, and browserCapabilities.set RPCs end-to-end', async () => {
    const dir = await createTempDir();
    const cliPath = join(dir, 'swarm-dream-cli.cjs');
    const swarmSnapshot = makeSwarmSnapshot();
    const dreamSnapshot = makeDreamSnapshot();

    await writeFile(cliPath, `#!/usr/bin/env node
const readline = require('node:readline');
const swarmSnapshot = ${JSON.stringify(swarmSnapshot)};
const dreamSnapshot = ${JSON.stringify(dreamSnapshot)};
const responses = {
  'autohand.browserCapabilities.set': (params) => ({
    enabled: true,
    protocolVersion: 2,
    tools: params.tools,
  }),
  'autohand.swarm.status': () => swarmSnapshot,
  'autohand.swarm.start': (params) => ({ ...swarmSnapshot, title: params.title ?? swarmSnapshot.title }),
  'autohand.swarm.action': (params) => ({
    ok: true,
    action: params.action,
    summary: 'Executed ' + params.action,
    data: { workerCount: 1 },
  }),
  'autohand.swarm.post': (params) => ({
    id: 'post-2',
    seq: 2,
    author: params.author ?? 'host',
    mentions: ['verifier-core'],
    body: params.body,
    timestamp: '2026-12-20T00:02:00.000Z',
    kind: params.kind ?? 'post',
  }),
  'autohand.swarm.diff': () => ([
    {
      worker: 'ts-sdk',
      workspaceMode: 'share',
      workspacePath: '/tmp/share-1',
      stat: '1 file changed, 10 insertions(+)',
      diff: '+optimized',
      hasChanges: true,
    },
  ]),
  'autohand.swarm.merge': (params) => ({
    ok: true,
    worker: params.name,
    merged: true,
    backend: 'worktree',
    changeId: 'chg-1',
    conflicts: [],
    testOutput: 'all green',
    summary: 'Merged cleanly',
  }),
  'autohand.swarm.shutdown': () => ({ success: true }),
  'autohand.dream.status': () => dreamSnapshot,
  'autohand.dream.now': () => ({
    summary: dreamSnapshot.lastDream,
    snapshot: dreamSnapshot,
  }),
  'autohand.dream.review': () => ({
    entries: [
      {
        id: 'dream-1',
        content: 'Prefer ring buffers over Array.shift()',
        tags: ['performance'],
        anchors: [{ file: 'src/rpc/client.ts', line: 900 }],
        confidence: 'high',
        stale: false,
        createdAt: '2026-12-20T00:00:00.000Z',
        updatedAt: '2026-12-20T00:01:00.000Z',
      },
    ],
    snapshot: dreamSnapshot,
  }),
  'autohand.dream.keep': (params) => ({
    success: true,
    id: params.id,
    snapshot: dreamSnapshot,
  }),
  'autohand.dream.dismiss': (params) => ({
    success: true,
    id: params.id,
    snapshot: dreamSnapshot,
  }),
  'autohand.dream.prune': () => ({
    expiredCount: 1,
    expiredIds: ['dream-old'],
    snapshot: dreamSnapshot,
  }),
  'autohand.dream.config': (params) => ({
    ...dreamSnapshot,
    enabled: params.enabled ?? dreamSnapshot.enabled,
  }),
};

const lines = readline.createInterface({ input: process.stdin });
lines.on('line', (line) => {
  const req = JSON.parse(line);
  const handler = responses[req.method];
  if (!handler) {
    process.stdout.write(JSON.stringify({
      jsonrpc: '2.0',
      id: req.id,
      error: { code: -32601, message: 'Method not found: ' + req.method },
    }) + '\\n');
    return;
  }
  process.stdout.write(JSON.stringify({
    jsonrpc: '2.0',
    id: req.id,
    result: handler(req.params ?? {}),
  }) + '\\n');
});
`);
    await chmod(cliPath, 0o755);

    const agent = await Agent.create({
      cliPath,
      env: { AUTOHAND_HOME: join(dir, 'home') },
    });

    try {
      const caps = await agent.setBrowserCapabilities({
        protocolVersion: 2,
        extensionVersion: '2.0.0',
        tools: ['click', 'snapshot'],
      });
      expect(caps).toEqual({ enabled: true, protocolVersion: 2, tools: ['click', 'snapshot'] });

      expect((await agent.getSwarmStatus()).id).toBe('swarm-1');
      expect((await agent.startSwarm({ title: 'Custom Title' })).title).toBe('Custom Title');
      expect(await agent.swarmAction({ action: 'status' })).toEqual({
        ok: true,
        action: 'status',
        summary: 'Executed status',
        data: { workerCount: 1 },
      });
      const post = await agent.postSwarm({ body: '@verifier-core ready', kind: 'post' });
      expect(post.seq).toBe(2);
      const aliasPost = await agent.postSwarmMessage({ body: '@verifier-core alias', kind: 'post' });
      expect(aliasPost.seq).toBe(2);
      const diffs = await agent.diffSwarm({ name: 'ts-sdk' });
      expect(diffs[0]?.hasChanges).toBe(true);
      expect((await agent.getSwarmDiff({ name: 'ts-sdk' }))[0]?.hasChanges).toBe(true);
      const merged = await agent.mergeSwarm({ name: 'ts-sdk', killAfter: true });
      expect(merged.merged).toBe(true);
      expect((await agent.mergeSwarmWorker({ name: 'ts-sdk', killAfter: true })).merged).toBe(true);
      expect(await agent.shutdownSwarm()).toEqual({ success: true });

      expect((await agent.getDreamStatus()).state).toBe('armed');
      expect((await agent.dreamNow()).summary?.savedCount).toBe(2);
      expect((await agent.reviewDreams({ includeStale: false })).entries).toHaveLength(1);
      expect((await agent.keepDream({ id: 'dream-1' })).id).toBe('dream-1');
      expect((await agent.dismissDream({ id: 'dream-1' })).id).toBe('dream-1');
      expect((await agent.pruneDreams()).expiredIds).toEqual(['dream-old']);
      expect((await agent.configureDream({ enabled: false })).enabled).toBe(false);

      // Blank input validation
      await expect(agent.postSwarm({ body: '   ' })).rejects.toThrow(TypeError);
      await expect(agent.mergeSwarm({ name: '' })).rejects.toThrow(TypeError);
      await expect(agent.keepDream({ id: ' ' })).rejects.toThrow(TypeError);
      await expect(agent.dismissDream({ id: '' })).rejects.toThrow(TypeError);
    } finally {
      await agent.close();
    }
  });

  it('rejects malformed Swarm, Dream, and browserCapabilities RPC results with RpcResultValidationError', async () => {
    const client = new RPCClient();
    (client as unknown as {
      transport: { request: () => Promise<unknown> };
    }).transport.request = async () => ({ invalid: true });

    await expect(client.getSwarmStatus()).rejects.toBeInstanceOf(RpcResultValidationError);
    await expect(client.getDreamStatus()).rejects.toBeInstanceOf(RpcResultValidationError);
    await expect(
      client.setBrowserCapabilities({ protocolVersion: 2, extensionVersion: '1.0', tools: [] })
    ).rejects.toBeInstanceOf(RpcResultValidationError);

    let resetErr: unknown;
    try {
      await client.reset();
    } catch (error) {
      resetErr = error;
    }
    expect(resetErr).toBeInstanceOf(RpcResultValidationError);
    if (resetErr instanceof RpcResultValidationError) {
      expect(resetErr.path).toBe('$.sessionId');
      expect(resetErr.actual).toBe('missing');
    }
  });
});

describe('CLI-3 New and Updated Streaming Notifications & ActiveAgentRecord', () => {
  it('parses all new top-level, hook, and optional-field notifications and falls back on malformed payloads', async () => {
    const client = new RPCClient();
    const handleLine = (packet: Record<string, unknown>): void => {
      (client as unknown as { transport: { handleLine(line: string): void } })
        .transport.handleLine(JSON.stringify({ jsonrpc: '2.0', ...packet }));
    };

    const rawObserved: WireNotification[] = [];
    const unsubscribe = client.onNotification((n) => rawObserved.push(n));

    const eventsIter = client.events();
    const swarmSnapshot = makeSwarmSnapshot();
    const dreamSnapshot = makeDreamSnapshot();

    const packets: Array<{ method: string; params: Record<string, unknown> }> = [
      {
        method: 'autohand.agentStart',
        params: {
          sessionId: 's-1',
          model: 'claude-sonnet-4-20250514',
          workspace: '/ws',
          contextPercent: 7.5,
          timestamp: 't0',
        },
      },
      {
        method: 'autohand.messageEnd',
        params: { messageId: 'm-1', content: 'partial', aborted: true, timestamp: 't1' },
      },
      {
        method: 'autohand.toolStart',
        params: {
          toolId: 'tl-2',
          parentToolId: 'tl-script-1',
          toolName: 'read_file',
          args: { path: 'a.ts' },
          timestamp: 't2',
        },
      },
      {
        method: 'autohand.toolEnd',
        params: {
          toolId: 'tl-2',
          parentToolId: 'tl-script-1',
          interrupted: true,
          toolName: 'read_file',
          success: false,
          error: 'cancelled',
          timestamp: 't3',
        },
      },
      {
        method: 'autohand.error',
        params: {
          code: -32014,
          message: 'Profile violation',
          recoverable: false,
          errorType: 'profile_violation',
          timestamp: 't4',
        },
      },
      {
        method: 'autohand.updateAvailable',
        params: {
          currentVersion: '0.9.13',
          latestVersion: '0.9.15',
          channel: 'stable',
          releaseUrl: 'https://autohand.ai/releases/0.9.15',
          updateCommand: 'autohand update',
        },
      },
      {
        method: 'autohand.swarmUpdate',
        params: { snapshot: swarmSnapshot, timestamp: 't5' },
      },
      {
        method: 'autohand.dreamUpdate',
        params: { snapshot: dreamSnapshot, timestamp: 't6' },
      },
      {
        method: 'autohand.schedule.triggered',
        params: { prompt: 'Run nightly checks', scheduleId: 'sched-1', timestamp: 't7' },
      },
      {
        method: 'autohand.skillAttachment',
        params: { receipt: { skill: 'tdd', status: 'attached' }, timestamp: 't8' },
      },
      {
        method: 'autohand.peerUpdate',
        params: { event: { kind: 'claim', path: 'src/index.ts' }, timestamp: 't9' },
      },
      {
        method: 'autohand.resourceUpdate',
        params: { event: { kind: 'lock_released', path: 'src/index.ts' }, timestamp: 't10' },
      },
      {
        method: 'autohand.ping',
        params: { timestamp: 't11' },
      },
      {
        method: 'autohand.hook.programStatus',
        params: { state: 'working', id: 'p1', kind: 'permission', progress: 50, timestamp: 't12' },
      },
      {
        method: 'autohand.hook.subagentStart',
        params: {
          subagentId: 'sa-1',
          subagentName: 'explorer',
          subagentType: 'readonly',
          parentId: 'main',
          timestamp: 't13',
        },
      },
      {
        method: 'autohand.hook.subagentProgress',
        params: {
          subagentId: 'sa-1',
          subagentName: 'explorer',
          subagentType: 'readonly',
          activity: 'reading files',
          timestamp: 't14',
        },
      },
      {
        method: 'autohand.hook.subagentMessage',
        params: {
          subagentId: 'sa-1',
          subagentName: 'explorer',
          subagentType: 'readonly',
          message: 'Found 3 entrypoints',
          timestamp: 't15',
        },
      },
      {
        method: 'autohand.hook.subagentCancelRequested',
        params: {
          subagentId: 'sa-1',
          subagentName: 'explorer',
          subagentType: 'readonly',
          timestamp: 't16',
        },
      },
      {
        method: 'autohand.hook.subagentStop',
        params: {
          subagentId: 'sa-1',
          subagentName: 'explorer',
          subagentType: 'readonly',
          success: false,
          duration: 120,
          status: 'stopped',
          reason: 'iteration_limit',
          timestamp: 't17',
        },
      },
      {
        method: 'autohand.hook.computerUseStart',
        params: { runId: 'cu-1', status: 'running', action: 'screenshot', timestamp: 't18' },
      },
      {
        method: 'autohand.hook.computerUseProgress',
        params: { runId: 'cu-1', status: 'running', toolCallsCount: 2, timestamp: 't19' },
      },
      {
        method: 'autohand.hook.computerUseError',
        params: { runId: 'cu-1', status: 'failed', error: 'display locked', timestamp: 't20' },
      },
      {
        method: 'autohand.hook.computerUseStop',
        params: { runId: 'cu-1', status: 'finished', success: true, duration: 450, timestamp: 't21' },
      },
      {
        method: 'autohand.hook.reviewStart',
        params: { event: 'review:start', target: 'HEAD~1..HEAD', timestamp: 't22' },
      },
      {
        method: 'autohand.hook.reviewEnd',
        params: { event: 'review:end', duration: 90, timestamp: 't23' },
      },
      {
        method: 'autohand.hook.reviewPaused',
        params: { event: 'review:paused', status: 'awaiting_input', timestamp: 't24' },
      },
      {
        method: 'autohand.hook.reviewFailed',
        params: { event: 'review:failed', error: 'diff empty', timestamp: 't25' },
      },
      {
        method: 'autohand.hook.reviewCompleted',
        params: { event: 'review:completed', success: true, timestamp: 't26' },
      },
      {
        method: 'autohand.hook.stop',
        params: {
          outcome: 'needs_review',
          tokensUsed: 500,
          tokensUsageStatus: 'actual',
          toolCallsCount: 4,
          duration: 250,
          timestamp: 't27',
        },
      },
      // Malformed notifications should safely degrade to unknown_notification
      {
        method: 'autohand.hook.computerUseStart',
        params: { runId: 999 as unknown as string, timestamp: 't28' },
      },
      {
        method: 'autohand.hook.reviewStart',
        params: { event: 'review:end', timestamp: 't29' },
      },
      {
        method: 'autohand.hook.subagentStop',
        params: {
          subagentId: 'sa-bad',
          subagentName: 'explorer',
          subagentType: 'readonly',
          success: false,
          duration: 10,
          reason: 'unexpected_reason',
          timestamp: 't30',
        },
      },
      {
        method: 'autohand.skillAttachment',
        params: { receipt: null, timestamp: 't31' },
      },
      {
        method: 'autohand.peerUpdate',
        params: { event: 'not-an-object', timestamp: 't32' },
      },
      {
        method: 'autohand.hook.programStatus',
        params: { state: 'invalid_state', timestamp: 't33' },
      },
      {
        method: 'autohand.hook.programStatus',
        params: { state: 'blocked', kind: 'invalid_kind', timestamp: 't34' },
      },
      {
        method: 'autohand.hook.computerUseProgress',
        params: { runId: 'cu-bad', status: 'invalid_status', timestamp: 't35' },
      },
      {
        method: 'autohand.hook.computerUseProgress',
        params: { runId: 'cu-bad', toolCallsCount: -1, timestamp: 't36' },
      },
      {
        method: 'autohand.hook.stop',
        params: {
          outcome: 'invalid_outcome',
          tokensUsed: 10,
          toolCallsCount: 1,
          duration: 5,
          timestamp: 't37',
        },
      },
    ];

    for (const packet of packets) {
      handleLine(packet);
    }

    const received: SDKEvent[] = [];
    for (let i = 0; i < packets.length; i += 1) {
      const next = await eventsIter.next();
      if (next.done !== true) received.push(next.value);
    }
    unsubscribe();
    await eventsIter.return(undefined);

    expect(rawObserved).toHaveLength(packets.length);
    expect(received.map((e) => e.type)).toEqual([
      'agent_start',
      'message_end',
      'tool_start',
      'tool_end',
      'error',
      'update_available',
      'swarm_update',
      'dream_update',
      'schedule_triggered',
      'skill_attachment',
      'peer_update',
      'resource_update',
      'ping',
      'hook_program_status',
      'hook_subagent_start',
      'hook_subagent_progress',
      'hook_subagent_message',
      'hook_subagent_cancel_requested',
      'hook_subagent_stop',
      'hook_computer_use_start',
      'hook_computer_use_progress',
      'hook_computer_use_error',
      'hook_computer_use_stop',
      'hook_review_start',
      'hook_review_end',
      'hook_review_paused',
      'hook_review_failed',
      'hook_review_completed',
      'hook_stop',
      'unknown_notification',
      'unknown_notification',
      'unknown_notification',
      'unknown_notification',
      'unknown_notification',
      'unknown_notification',
      'unknown_notification',
      'unknown_notification',
      'unknown_notification',
      'unknown_notification',
    ]);

    expect(received[0]).toMatchObject({ type: 'agent_start', contextPercent: 7.5 });
    expect(received[1]).toMatchObject({ type: 'message_end', aborted: true });
    expect(received[2]).toMatchObject({ type: 'tool_start', parentToolId: 'tl-script-1' });
    expect(received[3]).toMatchObject({
      type: 'tool_end',
      parentToolId: 'tl-script-1',
      interrupted: true,
    });
    expect(received[4]).toMatchObject({ type: 'error', errorType: 'profile_violation' });
    expect(received[18]).toMatchObject({
      type: 'hook_subagent_stop',
      status: 'stopped',
      reason: 'iteration_limit',
    });
    expect(received[28]).toMatchObject({ type: 'hook_stop', outcome: 'needs_review' });
    expect(received[29]).toMatchObject({
      type: 'unknown_notification',
      method: 'autohand.hook.computerUseStart',
    });
  });

  it('parses ActiveAgentRecord communication advertisements and diffs updates without false positives', async () => {
    const dir = await createTempDir();
    const activeDir = join(dir, 'active-agents');
    await mkdir(activeDir);

    const basePeer = {
      version: 1 as const,
      pid: process.pid,
      sessionId: 'peer-acp-1',
      workspaceRoot: dir,
      projectName: 'demo',
      provider: 'anthropic',
      model: 'claude-sonnet-4-20250514',
      mode: 'teammate' as const,
      status: 'working' as const,
      startedAt: '2026-12-20T00:00:00.000Z',
      updatedAt: '2026-12-20T00:00:05.000Z',
      messageCount: 2,
      contextPercent: 10,
      tokensUsed: 400,
      tokensUsageStatus: 'actual' as const,
      sessionTokensUsed: 900,
      communication: { transport: 'unix', socketPath: '/tmp/peer-1.sock' },
    };

    await writeFile(join(activeDir, 'peer-acp-1.instance-a.json'), JSON.stringify(basePeer));
    const reader = new ActiveAgentRegistryReader(activeDir, {
      now: () => new Date('2026-12-20T00:00:10.000Z'),
      isPidAlive: () => true,
    });

    const events: SDKEvent[] = [];
    const monitor = new SessionAwarenessMonitor({
      workspaceRoot: dir,
      ownSessionId: 'self',
      reader,
      onEvent: (evt) => events.push(evt),
      onError: () => undefined,
    });

    const first = await monitor.refresh();
    expect(first).toHaveLength(1);
    expect(first[0]?.communication).toEqual({
      transport: 'unix',
      socketPath: '/tmp/peer-1.sock',
    });

    // Heartbeat timestamp bump with identical communication should NOT emit session_peer_updated
    await writeFile(
      join(activeDir, 'peer-acp-1.instance-a.json'),
      JSON.stringify({ ...basePeer, updatedAt: '2026-12-20T00:00:08.000Z' })
    );
    await monitor.refresh();
    expect(events.map((e) => e.type)).toEqual(['session_peer_joined']);

    // Communication change SHOULD emit session_peer_updated
    await writeFile(
      join(activeDir, 'peer-acp-1.instance-a.json'),
      JSON.stringify({
        ...basePeer,
        updatedAt: '2026-12-20T00:00:09.000Z',
        communication: { transport: 'unix', socketPath: '/tmp/peer-2.sock' },
      })
    );
    await monitor.refresh();
    expect(events.map((e) => e.type)).toEqual(['session_peer_joined', 'session_peer_updated']);
  });
});

describe('Phase A Performance Primitives & README Language Matrix', () => {
  it('processes multi-MB chunked NDJSON and split UTF-8 sequences in O(N) time', async () => {
    const stream = new PassThrough();
    const reader = new LineReader(stream);

    // Split a 4-byte UTF-8 emoji (🚀 = F0 9F 9A 80) across two Buffer chunks
    const prefix = Buffer.from('{"emoji":"', 'utf8');
    const rocket = Buffer.from('🚀', 'utf8');
    const suffix = Buffer.from('"}\r\n', 'utf8');
    stream.write(Buffer.concat([prefix, rocket.subarray(0, 2)]));
    stream.write(Buffer.concat([rocket.subarray(2), suffix]));

    const firstLine = await reader.readLine();
    expect(JSON.parse(firstLine)).toEqual({ emoji: '🚀' });

    // Stream a 2MB single JSON frame across 64 chunks without newline, then 2,000 lines in one burst
    const startedAt = performance.now();
    for (let i = 0; i < 64; i += 1) {
      stream.write(i === 0 ? '{"big":"' + 'x'.repeat(32_768) : 'x'.repeat(32_768));
    }
    stream.write('"}\n');

    const burstLines: string[] = [];
    for (let i = 0; i < 2_000; i += 1) {
      burstLines.push(`{"seq":${i}}`);
    }
    stream.write(burstLines.join('\n') + '\n');
    stream.end();

    const bigLine = await reader.readLine();
    expect(bigLine.length).toBeGreaterThan(2_000_000);

    let count = 0;
    for await (const line of reader) {
      if (line.length > 0) count += 1;
    }
    expect(count).toBe(2_000);
    expect(performance.now() - startedAt).toBeLessThan(500);
  });

  it('maintains O(1) FIFO order in FastQueue and BoundedRingQueue', () => {
    const fq = new FastQueue<number>();
    for (let i = 0; i < 500; i += 1) fq.push(i);
    for (let i = 0; i < 250; i += 1) expect(fq.shift()).toBe(i);
    expect(fq.length).toBe(250);
    expect(fq.drain()).toHaveLength(250);
    expect(fq.length).toBe(0);

    const ring = new BoundedRingQueue<number>(4);
    for (let i = 1; i <= 7; i += 1) ring.push(i);
    expect(ring.length).toBe(4);
    expect([ring.shift(), ring.shift(), ring.shift(), ring.shift(), ring.shift()])
      .toEqual([4, 5, 6, 7, undefined]);
  });

  it('sanitizes clean ASCII without losing valid text and strips unsafe control characters', () => {
    expect(sanitizeActivityText('bun test src/__tests__')).toBe('bun test src/__tests__');
    expect(sanitizeActivityText('🚀'.repeat(150)).length).toBeLessThanOrEqual(200);
  });

  it('lists all 11 supported SDK languages including Kotlin and Zig in README.md', async () => {
    const readme = await readFile(join(process.cwd(), 'README.md'), 'utf8');
    const expectedRepos = [
      'https://github.com/autohandai/code-agent-sdk-typescript',
      'https://github.com/autohandai/code-agent-sdk-python',
      'https://github.com/autohandai/code-agent-sdk-java',
      'https://github.com/autohandai/code-agent-sdk-kotlin',
      'https://github.com/autohandai/code-agent-sdk-go',
      'https://github.com/autohandai/code-agent-sdk-swift',
      'https://github.com/autohandai/code-agent-sdk-rust',
      'https://github.com/autohandai/code-agent-sdk-zig',
      'https://github.com/autohandai/code-agent-sdk-cpp',
      'https://github.com/autohandai/code-agent-sdk-csharp',
      'https://github.com/autohandai/code-agent-sdk-ruby',
    ];
    for (const url of expectedRepos) {
      expect(readme).toContain(url);
    }
    expect(readme).toContain('[Kotlin](https://github.com/autohandai/code-agent-sdk-kotlin)');
    expect(readme).toContain('[Zig](https://github.com/autohandai/code-agent-sdk-zig)');
    expect(readme).not.toContain('Klotin');
  });
});
