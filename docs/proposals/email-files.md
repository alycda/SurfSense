---
status: proposed
code:
  - surfsense_local/backend/modules/documents/email_files/
  - surfsense_local/backend/modules/documents/storage.py
  - surfsense_local/backend/worker/ingestion/email_files/
  - surfsense_local/backend/worker/ingestion/parsing.py
  - surfsense_local/frontend/src/features/sources/api.ts
  - www/content/docs/v2/sources.mdx
---

# Reading email files

> An `.eml` file becomes a source: one message, one document. Its text is a short header block (subject, sender, recipients, date, attachment names) and then the message body. The reader is our own, on Python's `email` package, with no new dependency. Attachments are listed, not read, and nothing is cut from the body. Reading attachments and joining messages into threads both need a place to record how sources relate, which this proposal does not add.

Facts were checked against the repo on 22 Dec 2026. Estimates are marked. Numbers under [Measured](#measured) come from a throwaway script on generated messages, not from real mail and not from the app.

## Today

- `.eml` is not an accepted upload: `validate_upload` in [`storage.py`](../../surfsense_local/backend/modules/documents/storage.py) refuses any suffix outside its list ([documents](../architecture/documents.md#upload)).
- [01](file-agent/01-sources-and-folders.md) leaves `.eml` and `.msg` to a follow-up proposal (Scan). This is that proposal, for `.eml`.
- One uploaded file makes one `documents` row, and ingest writes back only that row's `content` ([Ingest pipeline](../architecture/documents.md#ingest-pipeline)). Nothing makes a second document out of a file.
- A reader that does not start in Docling already exists in two shapes: a text file is read off disk, and a Kindle book is read by our own code into HTML that Docling's HTML reader takes ([Kindle books](../architecture/documents.md#kindle-books)).
- A source's only relation to another source is its folder. [#2541](https://github.com/MODSetter/SurfSense/pull/2541) proposes edges between sources and is waiting on this reader.

## What changes

| | Today | With this |
|---|---|---|
| Uploading `message.eml` | rejected, "`.eml` are not supported" | a `FILE` row with `mime_type` `message/rfc822` |
| Its text | none | header block, then the body |
| Its attachments | none | named in the header block with type and size; not read |
| Opening it | not applicable | the operating system's mail app, as any type with no viewer |
| `.msg`, mbox | rejected | rejected, each with its own reason |

## Decisions

1. **`.eml` only: one message per file.** An mbox file and Outlook's `.msg` are refused at upload, with "a mailbox of several messages" and "Outlook's `.msg` format" as reasons. *Reason:* an mbox is one file that must become many documents, which no path does today. A `.msg` is not text but a compound file, a second reader of its own.
2. **Our own reader, on the standard library.** `email.parser.BytesParser` with `policy.default`. *Reason:* it read all 15 generated shapes below, 14 without help; packages on top of it add a dependency and no format.
3. **One message is one document.** A forwarded message attached to another is an attachment of it, not a second document.
4. **The text opens with a header block.** The subject as a heading, then `From`, `To`, `Cc`, `Date` and `Attachments`, one line each, then the body. Encoded names and subjects are decoded. `Bcc`, `Received` and every other header are left out. *Reason:* who wrote to whom, and when, is what gets asked about a message, and the keyword index can only find what is in the text.
5. **The body is the plain-text part when there is one.** With only an HTML part, Docling's HTML reader takes it, as it takes a Kindle book's. With neither, the document is its header block. *Reason:* plain text needs no reader and cannot hide markup. This is the decision least supported by evidence: see [Open questions](#open-questions).
6. **Nothing is cut from the body.** Quoted replies and signatures stay. A line starting with `>` is already a Markdown quote. *Reason:* a wrong cut loses the user's text with no sign of it, and how each mail client marks a quote was not measured. The cost is known: a ten-reply thread holds its first message up to ten times.
7. **Attachments are listed, not read.** *Reason:* an attachment worth reading is worth opening, citing and ticking for a chat, so it is a document, and then something must record which message it came from. Folding its text into the message's document is the alternative ([rejected below](#options-considered-and-rejected)).
8. **Thread headers are parsed and not stored.** The reader's result carries `Message-ID`, `In-Reply-To` and `References`, and phase 1 drops them. *Reason:* nothing reads them yet, and reading them again later is cheap: a header-only parse took 0.3 ms, so 100,000 messages is about 30 s of parsing.
9. **The reader never reaches the network.** A remote image in an HTML body is not fetched. *Reason:* fetching it tells the sender the message was opened, and where.
10. **A damaged message is read as far as it goes.** A missing closing boundary, a cut-off base64 body and bytes with no charset named do not fail the source. A charset Python does not know is decoded as UTF-8 with replacement characters. Only a file with no readable header block fails, as `UnreadableFileError`, so it is not retried.
11. **An `.eml` over 50 MB is refused.** *Reason:* the parser's peak memory was 7.6 times the file, so 50 MB costs about 385 MB and the general 500 MB cap would cost 3.8 GB. The number 50 is a proposal, not a measurement of real mail.
12. **The title stays the file's name.** *Reason:* ingest never writes `title`, so a rename made during ingest stands. The subject is the text's first heading.
13. **Message text is untrusted, as every source's is.** `From` is what the sender typed, not who sent it. The header block is text for the model like any other, and nothing acts on it.

## Design

### Upload check

`modules/documents/email_files/upload_check.py`, called from `validate_upload` as the Kindle check is. It reads the first 64 KB and accepts when all hold:

- no NUL byte;
- it does not start with `From ` (an mbox) or with `D0 CF 11 E0` (a compound file, so a renamed `.msg`);
- at least two of `From`, `Date`, `Message-ID`, `Received`, `Subject` and `To` are present before the first blank line.

It is not the UTF-8 check text files get: older mail carries 8-bit bytes in other charsets.

### Reader

`worker/ingestion/email_files/`, one file per responsibility:

| File | Does |
|---|---|
| `message.py` | parses the bytes into `{subject, sender, recipients, date, body, attachments, thread_headers}` |
| `body.py` | picks the plain or HTML part and decodes it, with the charset fallback |
| `header_block.py` | writes the heading and the header lines |
| `markdown.py` | `message_markdown(path)`: the header block and the body, HTML through `convert_html` |

`markdown_for` in [`parsing.py`](../../surfsense_local/backend/worker/ingestion/parsing.py) calls `message_markdown` for an `.eml` before Docling is reached. `message.py` is the seam the later phases read from: attachments' bytes for phase 2, `thread_headers` for threads.

### Tests, at public seams

- Uploading each generated shape under [Measured](#measured) gives a `ready` document whose `content` holds the subject, the sender and the body's text.
- An HTML-only message with a remote image is read while every outgoing connection fails the test.
- An mbox, a renamed `.msg` and a 51 MB `.eml` are each rejected with their reason.
- A message whose charset is unknown is `ready`, not `failed`.

### What this does not do

- No attachment is read, and no inline image is kept as a figure.
- No threads, and no link from a reply to its parent.
- No `.msg`, no mbox, no reading from a mail account. `winmail.dat`, where Outlook puts a rich-text body, is listed as an attachment and not opened.
- No in-app viewer for a message.
- The same message exported twice with different bytes is two documents: `dedup_key` is the bytes' hash.

## Measured

A throwaway script built messages with `email.message.EmailMessage`, or by hand for the damaged ones, and read them back on Python 3.13.18. No real mail was measured: the public archive used for [#2541](https://github.com/MODSetter/SurfSense/pull/2541) now sits behind a bot check, and the script did not go around it. Docling was not installed, so nothing here times the HTML path.

**Shapes.** 15 generated messages, read with `get_body(preferencelist=("plain", "html"))`.

| Shape | Result |
|---|---|
| Plain text, 7-bit; the same with CRLF line ends | read |
| Plain text, Latin-1, quoted-printable | read |
| Plain text, UTF-8, base64, with encoded Japanese subject and sender | read |
| Plain and HTML alternatives | plain part chosen |
| HTML only | HTML part returned |
| Plain and calendar alternatives | plain part chosen |
| Plain with a PDF attached | read; attachment named |
| A forward as an attached message | read; listed as `message/rfc822` |
| Outlook rich text with `winmail.dat` | plain part read; `winmail.dat` named |
| 8-bit bytes with no charset named | read |
| No `Message-ID` and no `Date` | read |
| Multipart with no closing boundary | read, with a recorded defect |
| Base64 body cut short | read, with a recorded defect |
| A charset Python does not know | `LookupError` from `get_content()` |

**Upload check.** It accepted all 15 messages, refused an mbox, and accepted none of 4,374 text files in this repository (`.md`, `.txt`, `.py`, `.csv`, `.html`, `.json`, `.yml`, `.ts`).

**Cost.** One message with a random attachment, base64-encoded. Time is a median of 5 runs, 30 for the two smallest. Memory is Python's own allocations at their peak, as a multiple of the file's size.

| File | Full parse | Headers only | Peak memory |
|---|---|---|---|
| 10 KB | 1.4 ms | 0.13 ms | 11.3x |
| 1 MB | 10.7 ms | 0.31 ms | 7.7x |
| 10 MB | 124 ms | 0.31 ms | 7.6x |
| 25 MB | 302 ms | 0.32 ms | 7.6x |
| 51 MB | 625 ms | 0.41 ms | 7.6x |

## Options considered and rejected

| Option | Why not |
|---|---|
| Fold each attachment's text into the message's document | The cheapest way to make attachments searchable, and it needs no new table. But the attachment cannot be opened, cited or ticked for a chat by itself, a 200-page PDF buries the message it came with, and one ingest job would run several readers. Still the fallback if attachments as documents is turned down |
| Each attachment a document, its message recorded in `document_metadata` | One more relation in JSON on one side, with no foreign key: delete the message and the attachment keeps a dead id |
| The HTML part first | Needs Docling for every message. It may still be right for mail whose plain part is a stub; unmeasured |
| Cutting quoted replies by pattern | Each client and language marks them its own way, and a wrong match deletes real text |
| A mail-parsing package on top of `email` | A dependency for what four small files do |
| `.msg` in the same change | A compound-file format with its own reader. The Python reader known to the author is believed to be GPL, which the app cannot ship; to be checked |
| Converting a message to PDF or HTML first | Adds a renderer to read what is already text |
| The subject as the document's title | Ingest would have to write `title`, and would overwrite a rename |

## Phases

| # | Phase | Scope | Depends on | Size |
|---|---|---|---|---|
| 1 | **Read a message** | the upload check, the reader, the 50 MB cap, `.eml` in the frontend's suffix mirror, [`documents.md`](../architecture/documents.md) and the [user page](../../www/content/docs/v2/sources.mdx) | nothing | **S** (an estimate): no migration, no new dependency |
| 2 | **Attachments as documents** | each attachment a source beside its message | a decision on how sources relate ([#2541](https://github.com/MODSetter/SurfSense/pull/2541)), and a path for one upload to make several documents | not estimated |
| 3 | **Threads** | replies joined to what they answer | #2541 | in #2541 |
| 4 | **Quoted text out of the index** | only after measuring real mail from several clients | real mail | not estimated |

Phase 1 stands without the others. When it ships, 01's scan rule for `.eml` changes from `unsupported` to read.

## Open questions

1. **Real mail.** Nothing here was measured on mail from Outlook, Exchange, Gmail or Apple Mail. How often is the plain part a stub, or missing? How much of a body is quoted? Does anyone have a corpus that can be used?
2. **Plain or HTML first** (decision 5) follows from question 1.
3. **Is 50 MB the right cap?** It should sit above what mail servers accept. Their limits are not checked here.
4. **Attachments: documents, or text folded into the message?** This decides whether phase 2 needs #2541 at all.
5. **Does Docling's HTML reader fetch remote images?** Not checked; Docling was not installed. If it does, `body.py` removes remote references first.
6. **`.msg`.** Classic Outlook on Windows saves `.msg` when a message is dragged out (from memory, to be checked), so `.eml` alone may miss the users with the most mail.
