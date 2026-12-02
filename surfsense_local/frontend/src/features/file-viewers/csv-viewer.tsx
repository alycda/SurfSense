import { useMemo } from "react"

import { parseCsv } from "./parse-csv"
import type { FileViewerProps } from "./registry"
import { TextFile } from "./text-file"
import { TruncatedNote } from "./viewer-status"

// A thousand rows is past what anyone reads in a side panel and still lays
// out at once; the OS app has the rest.
const CSV_ROW_LIMIT = 1000

function CsvTable({ text }: { text: string }) {
  const { rows, truncated } = useMemo(
    () => parseCsv(text, CSV_ROW_LIMIT + 1),
    [text]
  )
  const [header = [], ...body] = rows
  return (
    <>
      <table className="w-max min-w-full border-collapse text-xs">
        <thead className="sticky top-0 bg-muted">
          <tr>
            {header.map((cell, index) => (
              <th
                key={index}
                className="border-b px-3 py-1.5 text-left font-medium whitespace-pre"
              >
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-b border-border/60">
              {row.map((cell, index) => (
                <td key={index} className="px-3 py-1 align-top whitespace-pre">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {truncated ? <TruncatedNote /> : null}
    </>
  )
}

export function CsvViewer({ url }: FileViewerProps) {
  return <TextFile url={url}>{(text) => <CsvTable text={text} />}</TextFile>
}
