/**
 * Buffered line reader for stdin/stdout streams
 * 
 * Handles partial messages and newline-delimited JSON by buffering
 * incoming data and yielding complete lines. This is essential for
 * reading JSON-RPC messages from the CLI subprocess.
 * 
 * @example
 * ```typescript
 * const reader = new LineReader(process.stdout);
 * 
 * for await (const line of reader) {
 *   const message = JSON.parse(line);
 *   console.log('Received:', message);
 * }
 * ```
 * 
 * @internal
 */

import { StringDecoder } from 'string_decoder';

const NON_WHITESPACE_REGEX = /\S/;
const COMPACT_HEAD_THRESHOLD = 64;

function hasNonWhitespace(line: string): boolean {
  const len = line.length;
  if (len === 0) return false;
  const first = line.charCodeAt(0);
  if (first > 0x20 && first < 0x7f) return true;
  return NON_WHITESPACE_REGEX.test(line);
}

/**
 * Unbounded O(1) amortized FIFO queue backed by a head-cursor array.
 * Avoids O(N) `Array.shift()` element moves on bursty stream reads.
 *
 * @internal
 */
export class FastQueue<T> {
  private items: Array<T | undefined> = [];
  private head = 0;

  get length(): number {
    return this.items.length - this.head;
  }

  push(item: T): void {
    this.items.push(item);
  }

  shift(): T | undefined {
    if (this.head >= this.items.length) {
      return undefined;
    }
    const item = this.items[this.head];
    this.items[this.head] = undefined;
    this.head += 1;

    if (this.head === this.items.length) {
      this.items.length = 0;
      this.head = 0;
    } else if (this.head >= COMPACT_HEAD_THRESHOLD && this.head * 2 >= this.items.length) {
      this.items = this.items.slice(this.head);
      this.head = 0;
    }

    return item;
  }

  drain(): T[] {
    if (this.head >= this.items.length) {
      this.items.length = 0;
      this.head = 0;
      return [];
    }
    const remaining = this.items.slice(this.head) as T[];
    this.items.length = 0;
    this.head = 0;
    return remaining;
  }

  clear(): void {
    this.items.length = 0;
    this.head = 0;
  }
}

/**
 * Fixed-capacity O(1) circular ring buffer that evicts the oldest entry when full.
 * Used for bounded event backlogs and slow-subscriber queues without `Array.shift()`.
 *
 * @internal
 */
export class BoundedRingQueue<T> {
  private readonly buffer: Array<T | undefined>;
  private head = 0;
  private count = 0;

  constructor(private readonly capacity: number) {
    this.buffer = new Array<T | undefined>(capacity);
  }

  get length(): number {
    return this.count;
  }

  push(item: T): void {
    if (this.capacity <= 0) return;
    if (this.count < this.capacity) {
      const tail = (this.head + this.count) % this.capacity;
      this.buffer[tail] = item;
      this.count += 1;
    } else {
      // Overwrite oldest element in O(1) and advance head
      this.buffer[this.head] = item;
      this.head = (this.head + 1) % this.capacity;
    }
  }

  pushMany(items: readonly T[]): void {
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item !== undefined) {
        this.push(item);
      }
    }
  }

  shift(): T | undefined {
    if (this.count === 0) return undefined;
    const item = this.buffer[this.head];
    this.buffer[this.head] = undefined;
    this.head = (this.head + 1) % this.capacity;
    this.count -= 1;
    return item;
  }

  drainTo(target: BoundedRingQueue<T>): void {
    while (this.count > 0) {
      const item = this.shift();
      if (item !== undefined) {
        target.push(item);
      }
    }
  }

  clear(): void {
    if (this.count === 0) return;
    this.buffer.fill(undefined);
    this.head = 0;
    this.count = 0;
  }
}

export class LineReader {
  private readonly decoder = new StringDecoder('utf8');
  private pendingChunks: string[] = [];
  private readonly lineQueue = new FastQueue<string>();
  private readonly resolvers = new FastQueue<{
    resolve: (line: string) => void;
    reject: (error: Error) => void;
  }>();
  private closed = false;
  private ended = false;

  private readonly onData = (chunk: Buffer | string): void => {
    const text = typeof chunk === 'string' ? chunk : this.decoder.write(chunk);
    if (text.length > 0) {
      this.handleText(text);
    }
  };

  private readonly onEnd = (): void => {
    this.handleEnd();
  };

  private readonly onClose = (): void => {
    this.handleClose();
  };

  /**
   * Create a new LineReader
   * 
   * @param stream - The readable stream to read from (e.g., process.stdout)
   */
  constructor(private readonly stream: NodeJS.ReadableStream) {
    this.stream.on('data', this.onData);
    this.stream.on('end', this.onEnd);
    this.stream.on('close', this.onClose);
  }

  /**
   * Scan incoming decoded text using index cursors without O(N^2) buffer slicing
   * or re-scanning previously buffered partial chunks.
   */
  private handleText(text: string): void {
    let newlineIndex = text.indexOf('\n');
    if (newlineIndex === -1) {
      this.pendingChunks.push(text);
      return;
    }

    let cursor = 0;
    if (this.pendingChunks.length > 0) {
      if (newlineIndex > 0) {
        this.pendingChunks.push(text.slice(0, newlineIndex));
      }
      let combined = this.pendingChunks.length === 1
        ? (this.pendingChunks[0] ?? '')
        : this.pendingChunks.join('');
      this.pendingChunks.length = 0;
      if (combined.length > 0 && combined.charCodeAt(combined.length - 1) === 0x0d) {
        combined = combined.slice(0, -1);
      }
      if (hasNonWhitespace(combined)) {
        this.deliverLine(combined);
      }
      cursor = newlineIndex + 1;
      newlineIndex = text.indexOf('\n', cursor);
    }

    while (newlineIndex !== -1) {
      let end = newlineIndex;
      if (end > cursor && text.charCodeAt(end - 1) === 0x0d) {
        end -= 1;
      }
      if (end > cursor) {
        const line = text.slice(cursor, end);
        if (hasNonWhitespace(line)) {
          this.deliverLine(line);
        }
      }
      cursor = newlineIndex + 1;
      newlineIndex = text.indexOf('\n', cursor);
    }

    if (cursor < text.length) {
      this.pendingChunks.push(text.slice(cursor));
    }
  }

  /**
   * Handle stream end event
   * 
   * Flushes any multi-byte UTF-8 decoder tail and delivers remaining buffered data.
   */
  private handleEnd(): void {
    if (this.ended) return;
    this.ended = true;

    const trailing = this.decoder.end();
    if (trailing.length > 0) {
      this.handleText(trailing);
    }

    if (this.pendingChunks.length > 0) {
      let remaining = this.pendingChunks.length === 1
        ? (this.pendingChunks[0] ?? '')
        : this.pendingChunks.join('');
      this.pendingChunks.length = 0;
      if (remaining.length > 0 && remaining.charCodeAt(remaining.length - 1) === 0x0d) {
        remaining = remaining.slice(0, -1);
      }
      if (hasNonWhitespace(remaining)) {
        this.deliverLine(remaining);
      }
    }

    this.close();
  }

  /**
   * Handle stream close event
   */
  private handleClose(): void {
    this.close();
  }

  /**
   * Deliver a line to a waiting resolver or queue it
   */
  private deliverLine(line: string): void {
    const waiter = this.resolvers.shift();
    if (waiter !== undefined) {
      waiter.resolve(line);
    } else {
      this.lineQueue.push(line);
    }
  }

  /**
   * Read a line from the stream
   * 
   * Returns the next available line from the queue, or waits for the next line
   * if the queue is empty. Throws an error if the stream is closed.
   * 
   * @returns The next complete line from the stream
   * @throws {Error} If the stream is closed and no lines are available
   */
  async readLine(): Promise<string> {
    const queued = this.lineQueue.shift();
    if (queued !== undefined) {
      return queued;
    }

    if (this.closed) {
      throw new Error('Stream closed');
    }

    return new Promise((resolve, reject) => {
      this.resolvers.push({ resolve, reject });
    });
  }

  /** Allow `for await (const line of reader)` consumption. */
  async *[Symbol.asyncIterator](): AsyncGenerator<string> {
    while (!this.closed || this.hasPendingLines()) {
      try {
        yield await this.readLine();
      } catch (error) {
        if (this.closed && !this.hasPendingLines()) {
          return;
        }
        throw error;
      }
    }
  }

  /** Close the reader, detach stream listeners, and reject waiting callers. */
  close(error: Error = new Error('Stream closed')): void {
    if (this.closed) return;
    this.closed = true;
    this.pendingChunks.length = 0;
    this.stream.removeListener('data', this.onData);
    this.stream.removeListener('end', this.onEnd);
    this.stream.removeListener('close', this.onClose);

    const waiters = this.resolvers.drain();
    for (let i = 0; i < waiters.length; i += 1) {
      waiters[i]?.reject(error);
    }
  }

  /**
   * Check if there are pending lines in the queue
   * 
   * @returns true if there are lines waiting to be read
   */
  hasPendingLines(): boolean {
    return this.lineQueue.length > 0;
  }

  /**
   * Check if the stream is closed
   * 
   * @returns true if the stream has ended or closed
   */
  isClosed(): boolean {
    return this.closed;
  }
}
