// Colour codes a kernel writes into tracebacks: the worker's reader strips the same.
// eslint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g

export function withoutAnsi(text: string): string {
  return text.replace(ANSI, "")
}
