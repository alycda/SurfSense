import { Streamdown } from "streamdown"

import { SOURCE_CONTROLS } from "@/features/source-markdown/source-controls"
import { SOURCE_REHYPE_PLUGINS } from "@/features/source-markdown/source-rehype-plugins"
import { streamdownPlugins } from "@/features/studio/viewers/streamdown-config"

/** A cell's code, highlighted in its language; an unknown one shows plain. */
export function CodeBlock({
  code,
  language,
}: {
  code: string
  language: string
}) {
  const longest = Math.max(
    0,
    ...(code.match(/`+/g) ?? []).map((run) => run.length)
  )
  const fence = "`".repeat(Math.max(3, longest + 1))
  return (
    <Streamdown
      mode="static"
      controls={SOURCE_CONTROLS}
      plugins={streamdownPlugins}
      rehypePlugins={SOURCE_REHYPE_PLUGINS}
    >
      {`${fence}${language}\n${code}\n${fence}`}
    </Streamdown>
  )
}
