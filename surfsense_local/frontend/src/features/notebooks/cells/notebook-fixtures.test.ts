/// <reference types="node" />
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { ipynbCells } from "./ipynb"
import { marimoCells } from "./marimo"
import { plutoCells } from "./pluto"
import { quartoMarkdown } from "./quarto"

// The worker's fixtures: its pytest holds its reader to the same cells.json,
// so the view and the index cannot read a notebook differently.
const FIXTURES = join(process.cwd(), "../backend/tests/fixtures/notebooks")
const read = (name: string) => readFileSync(join(FIXTURES, name), "utf8")
const EXPECTED = JSON.parse(read("cells.json")) as Record<string, unknown[]>

const READERS = { ".ipynb": ipynbCells, ".jl": plutoCells, ".py": marimoCells }

describe("notebook cells, as the worker reads them", () => {
  it.each(Object.keys(EXPECTED))("%s", (name) => {
    const suffix = name.slice(name.lastIndexOf(".")) as keyof typeof READERS
    const cells = READERS[suffix](read(name)).map(
      ({ kind, language, source, id }) => ({ kind, language, source, id })
    )
    expect(cells).toEqual(EXPECTED[name])
  })

  it("turns Quarto's executable fences into plain ones, options kept", () => {
    expect(quartoMarkdown(read("week3.qmd"))).toBe(read("week3.expected.md"))
  })
})
