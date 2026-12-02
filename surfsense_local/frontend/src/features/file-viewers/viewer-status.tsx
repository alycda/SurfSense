import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { intl } from "@/i18n/intl"

export function ViewerLoading() {
  return (
    <div className="flex h-full items-center justify-center text-muted-foreground">
      <Spinner className="size-6" />
    </div>
  )
}

export function ViewerFailed({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-sm font-medium">
        {intl.formatMessage({
          id: "file_viewers_load_error_title",
          defaultMessage: "Couldn’t load this file",
        })}
      </p>
      <p className="text-xs text-muted-foreground">{message}</p>
      <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
        {intl.formatMessage({
          id: "file_viewers_retry_button",
          defaultMessage: "Try again",
        })}
      </Button>
    </div>
  )
}

/** Said under a text cut at the preview's limit. */
export function TruncatedNote() {
  return (
    <p className="px-5 pb-5 text-xs text-muted-foreground">
      {intl.formatMessage({
        id: "file_viewers_truncated_body",
        defaultMessage:
          "Only the start of this file is shown. Open it to see the rest.",
      })}
    </p>
  )
}
