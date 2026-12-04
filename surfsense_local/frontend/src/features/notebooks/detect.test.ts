/// <reference types="node" />
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { isScriptNotebook } from "./detect"

// The fixtures the server's upload check accepts.
const FIXTURES = join(process.cwd(), "../backend/tests/fixtures/notebooks")
const fixture = (name: string) => readFileSync(join(FIXTURES, name), "utf8")

describe("telling a notebook from a script", () => {
  it("knows Pluto and marimo notebooks by their markers", () => {
    expect(isScriptNotebook("day1.jl", fixture("day1.jl"))).toBe(true)
    expect(isScriptNotebook("explore.py", fixture("explore.py"))).toBe(true)
  })

  it("leaves a plain script a script, whatever it imports", () => {
    expect(isScriptNotebook("2015-12-01.jl", "println(1)\n")).toBe(false)
    expect(isScriptNotebook("run.py", "import marimo\nprint(1)\n")).toBe(false)
    expect(
      isScriptNotebook("notes.jl", "# ### A Pluto.jl notebook ###\nx = 1\n")
    ).toBe(false)
  })
})
