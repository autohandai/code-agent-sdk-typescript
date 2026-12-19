import { promises as fs } from 'fs';
import path from 'path';
import type { ActiveAgentRecord } from '../types/index.js';
import { parseActiveAgentRecord } from '../validation/active-agent-record.js';

export const ACTIVE_AGENT_STALE_MS = 15_000;

export interface ActiveAgentRegistryReaderDependencies {
  now?: () => Date;
  isPidAlive?: (pid: number) => boolean;
}

export class ActiveAgentRegistryReadError extends Error {
  readonly path: string;
  override readonly cause: unknown;

  constructor(filePath: string, cause: unknown) {
    super(`Failed to read active-agent registry path: ${filePath}`);
    this.name = 'ActiveAgentRegistryReadError';
    this.path = filePath;
    this.cause = cause;
  }
}

interface ParsedRegistryEntry {
  record: ActiveAgentRecord;
  updatedAtMs: number;
}

/**
 * Read-only SDK view of CLI-3's active-agent registry.
 *
 * Invalid, stale, and dead records are ignored. Cleanup remains owned by CLI-3.
 */
export class ActiveAgentRegistryReader {
  private readonly now: () => Date;
  private readonly isPidAlive: (pid: number) => boolean;

  constructor(
    private readonly directory: string,
    dependencies: ActiveAgentRegistryReaderDependencies = {},
  ) {
    this.now = dependencies.now ?? (() => new Date());
    this.isPidAlive = dependencies.isPidAlive ?? isProcessAlive;
  }

  async listActive(
    workspaceRoot?: string,
    ownSessionId?: string,
  ): Promise<ActiveAgentRecord[]> {
    let filenames: string[];
    try {
      filenames = await fs.readdir(this.directory);
    } catch (error) {
      if (isMissingPathError(error)) return [];
      throw new ActiveAgentRegistryReadError(this.directory, error);
    }

    const normalizedWorkspace = workspaceRoot === undefined
      ? undefined
      : path.resolve(workspaceRoot);
    const nowMs = this.now().getTime();

    const jsonFiles: string[] = [];
    for (let i = 0; i < filenames.length; i += 1) {
      const filename = filenames[i];
      if (filename !== undefined && filename.endsWith('.json')) {
        jsonFiles.push(path.join(this.directory, filename));
      }
    }
    if (jsonFiles.length === 0) return [];

    const entries = await Promise.all(
      jsonFiles.map((filePath) => this.readRecord(filePath, nowMs, normalizedWorkspace, ownSessionId))
    );

    const active: ParsedRegistryEntry[] = [];
    for (let i = 0; i < entries.length; i += 1) {
      const entry = entries[i];
      if (entry !== undefined) {
        active.push(entry);
      }
    }

    active.sort(compareParsedEntries);
    return active.map((entry) => entry.record);
  }

  private async readRecord(
    filePath: string,
    nowMs: number,
    normalizedWorkspace: string | undefined,
    ownSessionId: string | undefined,
  ): Promise<ParsedRegistryEntry | undefined> {
    let content: string;
    try {
      content = await fs.readFile(filePath, 'utf8');
    } catch (error) {
      if (isMissingPathError(error)) return undefined;
      throw new ActiveAgentRegistryReadError(filePath, error);
    }
    let value: unknown;
    try {
      value = JSON.parse(content);
    } catch {
      return undefined;
    }
    const record = parseActiveAgentRecord(value);
    if (record === undefined) return undefined;
    if (ownSessionId !== undefined && record.sessionId === ownSessionId) return undefined;
    if (
      normalizedWorkspace !== undefined
      && path.resolve(record.workspaceRoot) !== normalizedWorkspace
    ) {
      return undefined;
    }
    if (!this.isPidAlive(record.pid)) return undefined;
    const updatedAtMs = Date.parse(record.updatedAt);
    if (!Number.isFinite(updatedAtMs) || nowMs - updatedAtMs > ACTIVE_AGENT_STALE_MS) {
      return undefined;
    }
    return { record, updatedAtMs };
  }
}

function compareParsedEntries(
  left: ParsedRegistryEntry,
  right: ParsedRegistryEntry,
): number {
  const updatedDifference = right.updatedAtMs - left.updatedAtMs;
  return updatedDifference === 0
    ? left.record.sessionId.localeCompare(right.record.sessionId)
    : updatedDifference;
}

function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return isRecord(error) && error.code === 'EPERM';
  }
}

function isMissingPathError(error: unknown): boolean {
  return isRecord(error) && error.code === 'ENOENT';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
