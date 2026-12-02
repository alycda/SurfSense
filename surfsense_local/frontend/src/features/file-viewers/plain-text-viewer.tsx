import type { FileViewerProps } from "./registry"
import { TextFile } from "./text-file"

export function PlainTextViewer({ url }: FileViewerProps) {
  return (
    <TextFile url={url}>
      {(text) => (
        <pre className="p-5 font-mono text-xs leading-5 break-words whitespace-pre-wrap">
          {text}
        </pre>
      )}
    </TextFile>
  )
}
