import { describe, expect, it } from "vitest"

import { parseCsv } from "./parse-csv"

describe("parseCsv", () => {
  it("reads quoted fields, escaped quotes and line breaks inside quotes", () => {
    expect(
      parseCsv('name,note\r\n"Smith, J","said ""hi""\nthen left"\nLee,\n', 10)
    ).toEqual({
      rows: [
        ["name", "note"],
        ["Smith, J", 'said "hi"\nthen left'],
        ["Lee", ""],
      ],
      truncated: false,
    })
  })

  it("stops after the row limit and says so", () => {
    expect(parseCsv("a\nb\nc\nd", 2)).toEqual({
      rows: [["a"], ["b"]],
      truncated: true,
    })
  })

  it("reads nothing from an empty file", () => {
    expect(parseCsv("", 5)).toEqual({ rows: [], truncated: false })
  })
})
