import { Streamdown } from "streamdown"

import {
  STREAMDOWN_LINK_SAFETY,
  streamdownPlugins,
  UNTRUSTED_REHYPE_PLUGINS,
} from "@/features/studio/viewers/streamdown-config"

import type { FileViewerProps } from "./registry"
import { TextFile } from "./text-file"

// A source is untrusted: no raw HTML runs and no remote image loads without
// egress consent, as for a reply.
export function MarkdownViewer({ url }: FileViewerProps) {
  return (
    <TextFile url={url}>
      {(text) => (
        <div className="p-5 text-sm leading-7 wrap-anywhere">
          <Streamdown
            mode="static"
            plugins={streamdownPlugins}
            rehypePlugins={UNTRUSTED_REHYPE_PLUGINS}
            linkSafety={STREAMDOWN_LINK_SAFETY}
          >
            {text}
          </Streamdown>
        </div>
      )}
    </TextFile>
  )
}
