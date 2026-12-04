const ALIASES: Record<string, string> = {
  python3: "python",
  "c++": "cpp",
  "c#": "csharp",
  "f#": "fsharp",
}

/** A kernel's language name as a fence tag: lowercase, as Shiki names them. */
export function fenceLanguage(name: unknown): string {
  if (typeof name !== "string" || !name.trim()) return "text"
  const lowered = name.trim().toLowerCase()
  return ALIASES[lowered] ?? lowered
}
