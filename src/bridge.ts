import * as fs from 'node:fs';
import * as path from 'node:path';
import { randomUUID } from 'node:crypto';

/** Unique immutable requests; AE executes the mailbox serially on its UI thread. */
export class Bridge {
  latest?: string;
  constructor(readonly directory: string) {}
  enqueue(command: string, args: Record<string, unknown> = {}, lifetimeMs = 60000): string {
    if (process.env.AE_MCP_READONLY === '1' && !['projectInspect', 'queueStatus', 'capabilities', 'fonts', 'inspect', 'listCompositions', 'getProjectInfo', 'getLayerInfo'].includes(command)) {
      throw new Error('READ_ONLY: mutations are disabled');
    }
    const id = randomUUID();
    const data = JSON.stringify({ id, command, args, createdAt: Date.now(), expiresAt: Date.now() + lifetimeMs });
    if (Buffer.byteLength(data) > 1024 * 1024) throw new Error('Request exceeds 1 MiB');
    const inbox = path.join(this.directory, 'requests');
    fs.mkdirSync(inbox, { recursive: true, mode: 0o700 });
    fs.mkdirSync(path.join(this.directory, 'results'), { recursive: true, mode: 0o700 });
    const temp = path.join(inbox, id + '.tmp');
    fs.writeFileSync(temp, data, { mode: 0o600, flag: 'wx' });
    fs.renameSync(temp, path.join(inbox, id + '.json'));
    this.latest = id;
    return id;
  }
  read(id = this.latest): string {
    if (!id || !/^[a-f0-9-]{36}$/.test(id)) throw new Error('A valid requestId is required');
    try {
      const text = fs.readFileSync(path.join(this.directory, 'results', id + '.json'), 'utf8');
      const result = JSON.parse(text);
      if (result.requestId !== id) throw new Error('Result correlation mismatch');
      return text;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT' || error instanceof SyntaxError) {
        return JSON.stringify({ requestId: id, status: 'pending', message: 'Not finished. Ensure the updated bridge panel is open.' });
      }
      throw error;
    }
  }
  async wait(id: string, timeoutMs = 10000): Promise<string> {
    const deadline = Date.now() + timeoutMs;
    do {
      const text = this.read(id);
      if (JSON.parse(text).status !== 'pending') return text;
      await new Promise(resolve => setTimeout(resolve, 100));
    } while (Date.now() < deadline);
    return JSON.stringify({ requestId: id, status: 'unknown', message: 'Wait timed out; execution may still occur. Poll this requestId; do not retry mutations blindly.' });
  }
}
