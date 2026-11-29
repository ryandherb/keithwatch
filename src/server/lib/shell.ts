/**
 * Thin wrapper around Bun.spawn for running external commands.
 *
 * Commands are always spawned with an argv array, never through a shell, so
 * user input passed in `args` can't be interpreted as shell syntax.
 */

export interface RunOptions {
  /** Extra environment variables, merged over the server's own environment. */
  env?: Record<string, string | undefined>;
  /** Text written to the process's stdin. Defaults to no stdin (/dev/null). */
  stdin?: string;
  /** Kill the process if it runs longer than this. */
  timeoutMs?: number;
  /** Kill the process when this signal aborts (e.g. the HTTP request was cancelled). */
  signal?: AbortSignal;
  cwd?: string;
}

export interface RunResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  /** Set when the process was killed by a signal (timeout, abort, ...). */
  signalCode: NodeJS.Signals | null;
}

export async function run(
  cmd: string,
  args: string[] = [],
  options: RunOptions = {},
): Promise<RunResult> {
  const proc = Bun.spawn([cmd, ...args], {
    cwd: options.cwd,
    env: { ...process.env, ...options.env },
    stdin: options.stdin !== undefined ? new Blob([options.stdin]) : "ignore",
    stdout: "pipe",
    stderr: "pipe",
    timeout: options.timeoutMs,
    signal: options.signal,
  });

  const [stdout, stderr] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);

  return { stdout, stderr, exitCode: proc.exitCode, signalCode: proc.signalCode as NodeJS.Signals | null };
}

/** Removes ANSI colour/cursor escape sequences (ani-cli prints plenty of them). */
export function stripAnsi(text: string): string {
  return text.replace(/\x1b\[[0-9;?]*[A-Za-z]|\r/g, "");
}

export interface SpawnLinesOptions {
  env?: Record<string, string | undefined>;
  cwd?: string;
  /** Kills the whole process group (the command and anything it started). */
  signal?: AbortSignal;
  /** Called for every line of stdout or stderr, ANSI codes stripped. */
  onLine?: (line: string) => void;
  /** How many trailing lines to keep for error messages. */
  tailLines?: number;
}

export interface SpawnLinesResult {
  exitCode: number | null;
  signalCode: NodeJS.Signals | null;
  /** The last few non-empty output lines (stdout and stderr interleaved). */
  tail: string[];
}

/**
 * Runs a long-lived command and reports its output as it arrives, for things
 * like download progress. No timeout. Lines are split on "\r" as well as
 * "\n", because progress bars (yt-dlp, ffmpeg, aria2c) redraw with "\r".
 *
 * The child runs in its own process group so aborting kills its children
 * too: killing just ani-cli would leave yt-dlp/ffmpeg downloading.
 */
export async function spawnLines(
  cmd: string,
  args: string[] = [],
  options: SpawnLinesOptions = {},
): Promise<SpawnLinesResult> {
  const { signal, onLine, tailLines = 20 } = options;
  signal?.throwIfAborted();

  const proc = Bun.spawn([cmd, ...args], {
    cwd: options.cwd,
    env: { ...process.env, ...options.env },
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
    detached: true,
  });

  const killGroup = () => {
    try {
      process.kill(-proc.pid, "SIGTERM");
    } catch {
      // Already gone.
    }
  };
  signal?.addEventListener("abort", killGroup, { once: true });

  const tail: string[] = [];
  const emit = (raw: string) => {
    const line = stripAnsi(raw).trim();
    if (!line) return;
    tail.push(line);
    if (tail.length > tailLines) tail.shift();
    onLine?.(line);
  };

  const pump = async (stream: ReadableStream<Uint8Array>) => {
    const decoder = new TextDecoder();
    let buffer = "";
    for await (const chunk of stream) {
      buffer += decoder.decode(chunk, { stream: true });
      const parts = buffer.split(/\r\n|\r|\n/);
      buffer = parts.pop() ?? "";
      parts.forEach(emit);
    }
    buffer += decoder.decode();
    if (buffer) emit(buffer);
  };

  try {
    await Promise.all([pump(proc.stdout), pump(proc.stderr), proc.exited]);
  } finally {
    signal?.removeEventListener("abort", killGroup);
  }

  return { exitCode: proc.exitCode, signalCode: proc.signalCode as NodeJS.Signals | null, tail };
}
