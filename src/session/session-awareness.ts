import type {
  ActiveAgentActivity,
  ActiveAgentRecord,
  SessionAwarenessTier,
  SessionPeerEvent,
} from '../types/index.js';

export const SESSION_AWARENESS_POLL_INTERVAL_MS = 5_000;
const SESSION_AWARENESS_TIERS = new Set<string>([
  'passive',
  'warn',
  'coordinate',
]);

export class SessionAwarenessConfigError extends Error {
  constructor(tier: unknown) {
    super(`Unsupported session awareness tier: ${String(tier)}`);
    this.name = 'SessionAwarenessConfigError';
  }
}

export function validateSessionAwarenessTier(
  tier: unknown,
): asserts tier is SessionAwarenessTier {
  if (typeof tier !== 'string' || !SESSION_AWARENESS_TIERS.has(tier)) {
    throw new SessionAwarenessConfigError(tier);
  }
}

export interface ActiveAgentReader {
  listActive(
    workspaceRoot?: string,
    ownSessionId?: string,
  ): Promise<ActiveAgentRecord[]>;
}

export interface SessionAwarenessMonitorOptions {
  workspaceRoot: string;
  ownSessionId?: string;
  ownPid?: number;
  reader: ActiveAgentReader;
  onEvent: (event: SessionPeerEvent) => void;
  onError: (error: SessionAwarenessRuntimeError) => void;
  now?: () => Date;
  pollIntervalMs?: number;
}

export class SessionAwarenessRuntimeError extends Error {
  readonly operation: 'initial_read' | 'poll';
  override readonly cause: unknown;

  constructor(operation: 'initial_read' | 'poll', cause: unknown) {
    super(cause instanceof Error ? cause.message : String(cause));
    this.name = 'SessionAwarenessRuntimeError';
    this.operation = operation;
    this.cause = cause;
  }
}

/** Diffs the shared registry into ordered SDK peer lifecycle events. */
export class SessionAwarenessMonitor {
  private readonly workspaceRoot: string;
  private ownSessionId: string | undefined;
  private ownPid: number | undefined;
  private readonly reader: ActiveAgentReader;
  private readonly onEvent: (event: SessionPeerEvent) => void;
  private readonly onError: (error: SessionAwarenessRuntimeError) => void;
  private readonly now: () => Date;
  private readonly pollIntervalMs: number;
  private readonly peers = new Map<string, ActiveAgentRecord>();
  private timer: ReturnType<typeof setInterval> | undefined;
  private refreshPromise: Promise<ActiveAgentRecord[]> | undefined;
  private lifecycleVersion = 0;

  constructor(options: SessionAwarenessMonitorOptions) {
    this.workspaceRoot = options.workspaceRoot;
    this.ownSessionId = options.ownSessionId;
    this.ownPid = options.ownPid;
    this.reader = options.reader;
    this.onEvent = options.onEvent;
    this.onError = options.onError;
    this.now = options.now ?? (() => new Date());
    this.pollIntervalMs = options.pollIntervalMs ?? SESSION_AWARENESS_POLL_INTERVAL_MS;
  }

  async start(): Promise<void> {
    if (this.timer !== undefined) return;
    const lifecycleVersion = this.lifecycleVersion;
    await this.refresh().catch((error: unknown) => {
      this.onError(new SessionAwarenessRuntimeError('initial_read', error));
      return this.getPeers();
    });
    if (lifecycleVersion !== this.lifecycleVersion) return;
    this.timer = setInterval(() => {
      void this.refresh().catch((error: unknown) => {
        this.onError(new SessionAwarenessRuntimeError('poll', error));
      });
    }, this.pollIntervalMs);
    this.timer.unref?.();
  }

  stop(): void {
    this.lifecycleVersion += 1;
    if (this.timer !== undefined) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
    this.peers.clear();
  }

  setOwnSessionId(sessionId: string): void {
    this.ownSessionId = sessionId;
    this.peers.delete(sessionId);
  }

  setOwnPid(pid: number | undefined): void {
    this.ownPid = pid;
    if (pid === undefined) return;
    for (const [sessionId, peer] of this.peers) {
      if (peer.pid === pid) this.peers.delete(sessionId);
    }
  }

  async refresh(): Promise<ActiveAgentRecord[]> {
    if (this.refreshPromise !== undefined) return this.refreshPromise;
    const operation = this.refreshOnce(this.lifecycleVersion);
    this.refreshPromise = operation;
    try {
      return await operation;
    } finally {
      if (this.refreshPromise === operation) this.refreshPromise = undefined;
    }
  }

  getPeers(): ActiveAgentRecord[] {
    const entries = [...this.peers.values()].map((peer) => ({
      peer,
      updatedAtMs: Date.parse(peer.updatedAt),
    }));
    entries.sort((left, right) => {
      const updatedDifference = right.updatedAtMs - left.updatedAtMs;
      return updatedDifference === 0
        ? left.peer.sessionId.localeCompare(right.peer.sessionId)
        : updatedDifference;
    });
    return entries.map((entry) => entry.peer);
  }

  private async refreshOnce(lifecycleVersion: number): Promise<ActiveAgentRecord[]> {
    const records = await this.reader.listActive(this.workspaceRoot, this.ownSessionId);
    if (lifecycleVersion !== this.lifecycleVersion) return this.getPeers();

    const current = new Map<string, ActiveAgentRecord>();
    for (let i = 0; i < records.length; i += 1) {
      const peer = records[i];
      if (peer !== undefined && peer.sessionId !== this.ownSessionId && peer.pid !== this.ownPid) {
        current.set(peer.sessionId, peer);
      }
    }
    const timestamp = this.now().toISOString();

    for (const [sessionId, peer] of current) {
      const previous = this.peers.get(sessionId);
      if (previous === undefined) {
        this.onEvent({ type: 'session_peer_joined', peer, timestamp });
      } else if (!arePeersSemanticallyEqual(peer, previous)) {
        this.onEvent({
          type: 'session_peer_updated',
          peer,
          previous,
          timestamp,
        });
      }
    }
    for (const [sessionId, peer] of this.peers) {
      if (!current.has(sessionId)) {
        this.onEvent({ type: 'session_peer_left', peer, timestamp });
      }
    }

    this.peers.clear();
    for (const [sessionId, peer] of current) this.peers.set(sessionId, peer);
    return this.getPeers();
  }
}

function areStringArraysEqual(
  left: readonly string[] | undefined,
  right: readonly string[] | undefined,
): boolean {
  if (left === right) return true;
  if (left === undefined || right === undefined || left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    if (left[i] !== right[i]) return false;
  }
  return true;
}

function areActivitiesEqual(
  left: ActiveAgentActivity | undefined,
  right: ActiveAgentActivity | undefined,
): boolean {
  if (left === right) return true;
  if (left === undefined || right === undefined) return false;
  if (
    left.phase !== right.phase
    || left.instruction !== right.instruction
    || left.command !== right.command
    || !areStringArraysEqual(left.pathsWritten, right.pathsWritten)
    || !areStringArraysEqual(left.claims, right.claims)
  ) {
    return false;
  }
  if (left.headRef === right.headRef) return true;
  if (left.headRef === undefined || right.headRef === undefined) return false;
  return left.headRef.branch === right.headRef.branch && left.headRef.sha === right.headRef.sha;
}

function areJsonValuesEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (typeof left !== typeof right || left === null || right === null) return false;
  if (typeof left !== 'object') return false;
  if (Array.isArray(left)) {
    if (!Array.isArray(right) || left.length !== right.length) return false;
    for (let i = 0; i < left.length; i += 1) {
      if (!areJsonValuesEqual(left[i], right[i])) return false;
    }
    return true;
  }
  if (Array.isArray(right)) return false;
  const leftObj = left as Record<string, unknown>;
  const rightObj = right as Record<string, unknown>;
  const leftKeys = Object.keys(leftObj);
  const rightKeys = Object.keys(rightObj);
  if (leftKeys.length !== rightKeys.length) return false;
  for (let i = 0; i < leftKeys.length; i += 1) {
    const key = leftKeys[i];
    if (key === undefined || !Object.prototype.hasOwnProperty.call(rightObj, key)) return false;
    if (!areJsonValuesEqual(leftObj[key], rightObj[key])) return false;
  }
  return true;
}

function arePeersSemanticallyEqual(
  left: ActiveAgentRecord,
  right: ActiveAgentRecord,
): boolean {
  return left.status === right.status
    && left.model === right.model
    && left.messageCount === right.messageCount
    && left.contextPercent === right.contextPercent
    && left.tokensUsed === right.tokensUsed
    && left.tokensUsageStatus === right.tokensUsageStatus
    && left.sessionTokensUsed === right.sessionTokensUsed
    && areActivitiesEqual(left.activity, right.activity)
    && areJsonValuesEqual(left.communication, right.communication);
}
