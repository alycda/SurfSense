---
status: proposed
code:
  - surfsense_local/backend/modules/agent/engines/
  - surfsense_local/backend/modules/chat/models.py
  - surfsense_local/backend/modules/llm/models.py
  - surfsense_local/backend/modules/agent/tool_endpoint/
  - surfsense_local/backend/modules/agent/plugin_tools/
---

# Claude Managed Agents as a third agent engine

> A `claude_managed` connection runs the agent on Anthropic's Claude Managed Agents: Anthropic hosts the agent loop, and SurfSense runs every tool. The default environment is `self_hosted`, so file tools run in the thread's folder on the user's machine through a worker inside the API, and no source is uploaded. SurfSense's tools and plugins reach the agent as custom tools, which SurfSense runs and approves with the rules it already has. It is a third engine behind the `AgentEngine` protocol, selected the way the Claude plan engine is: by the selected model's connection.

## Why

SurfSense is built around local models, but many machines cannot run a model good enough for Agentic mode: no GPU, too little memory, or an old CPU. Those users already leave the machine for the model. SurfSense supports that today in two ways:

- An API key connection, which runs opencode against a remote model. For Claude it goes through Anthropic's OpenAI compatibility endpoint, which drops prompt caching, returns no thinking and ignores `strict` ([OpenAI SDK compatibility](https://platform.claude.com/docs/en/api/openai-sdk)).
- A Claude plan connection, which runs the user's own Claude Code as a second engine ([ADR 0057](../adr/0057-a-claude-plan-runs-through-the-users-own-claude-code.md)). It needs a Claude subscription and a local Claude Code install.

Managed Agents fills the gap between them: an API key user gets an Anthropic-built agent loop with native Messages features, and needs no local binary and no subscription. The loop, context compaction and skill loading are Anthropic's to maintain.

What it adds over a native Messages provider for opencode (a separate, smaller request): skills the user writes run as real skills (see [Skills](#skills)), and context compaction and skill loading are maintained upstream rather than in SurfSense. It does not let a turn outlive the app: in a `self_hosted` environment the worker and every custom tool run in SurfSense, so a turn waits while the app is closed. If the native provider lands first, skills are the main case for this engine.

## What it builds on

| Seam | Where | Used for |
|---|---|---|
| `AgentEngine` protocol | `modules/agent/engines/agent_engine.py` | the third engine's interface |
| Engine selection by connection | `engines/thread_engine.py` (`selected_engine`) | `claude_managed` picks this engine as `claude_plan` picks Claude Code |
| Handover between engines | `engines/handover/take_over.py` | a thread can move between all three |
| Opencode-shaped events and `TurnFrames` | `engines/claude_code/opencode_shape.py`, `agent_threads/turn_frames.py` | one frame stream for the frontend, unchanged |
| Runs and replay | `modules/chat/runs/` | frontend reconnect and stop, unchanged |
| SurfSense's tool endpoint | `agent/tool_endpoint/` | the custom tools' implementation |
| Plugin gateway and rules | `agent/plugin_tools/`, `plugins/gateway/approval.py` | plugin tools as custom tools, with the same approvals |
| Thread folder and Gate rules | `agent/thread_folder/`, `engines/claude_code/gate.py` | where file tools may read and write |
| Egress consent | [ADR 0027](../adr/0027-egress-consent-per-host.md) | `api.anthropic.com` allowed per host |

## The connection

- **A new `auth_kind`, `claude_managed`**, added to the CHECK in `modules/llm/models.py`. It holds an Anthropic API key, the IDs of the agent and environment it created, and the environment key.
- **Setup creates the remote objects once.** It creates one agent and one `self_hosted` environment, and stores their IDs and the agent version. It never creates them per turn.
- **The environment key is the friction.** A self-hosted worker authenticates with an environment key the user generates in Anthropic's Console; the connection form asks for it. Whether an API can create it is an open question.
- **Its models are Claude models** from the remote catalog. The thread's selected model is set on the session, so a model change does not create a new agent version.

## Session per thread

- **One Managed Agents session per thread**, stored in a new `managed_session_id` column beside `opencode_session_id` and `claude_session_id`. `AgentEngineKind` gains `MANAGED_AGENTS`.
- **`open_session` / `ensure_session`** create the session against the stored agent version and environment, with the thread ID in `metadata`.
- **History.** SurfSense keeps its own copy of the event log, as it keeps Claude Code's in `claude_session_entries`, and shapes it into opencode messages for `thread_messages`. The copy is needed because Anthropic keeps a session until it is deleted, and the user's thread must not depend on that.
- **`forget_thread` deletes the remote session.** Deleting a thread in SurfSense is the user's explicit ask, and it is the only path that deletes anything remote.

## A turn

1. **Stream first, then send.** Open `GET /v1/sessions/{id}/events/stream` before posting `user.message`, so no event is missed.
2. **Map events to opencode-shaped events** in a new `managed_shape.py`, beside `opencode_shape.py`: `agent.message` text to `delta`, thinking to `reasoning` where the session returns a summary (whether the agent's thinking display can be set to summarized is not checked), and tool use to `agent-step`. `TurnFrames` and the frontend do not change.
3. **Custom tool calls** (`agent.custom_tool_use`) are answered by SurfSense; see [Tools](#tools).
4. **End of turn.** The turn ends on `session.status_idle` with a terminal stop reason, not on `requires_action`, which means the session is waiting on SurfSense.
5. **Dropped stream.** On reconnect, reopen the stream, list `GET /v1/sessions/{id}/events`, and drop events by ID that were already handled. Without this, a pending custom tool call deadlocks the session.
6. **Stop.** `Run.stop()` sends `user.interrupt`, then reads to idle within the existing `END_SECONDS`, as the Claude Code engine does.

## Tools

Managed Agents runs MCP servers from Anthropic's side, in both environment types. SurfSense's tool endpoint and plugin gateways are on loopback and must stay there ([ADR 0064](../adr/0064-agent-runtimes-reach-plugins-through-surfsenses-gateway.md)). So:

- **SurfSense's tools and plugin tools are custom tools.** At session start the engine lists the thread's tools from the tool endpoint (`tools/list`) and each plugin gateway, and sets them on the session with `sessions.update` while it is idle. The agent object stays the same for every thread.
- **Names.** Custom tool names cannot start with `mcp__` or `ant__`. SurfSense's tools keep `surfsense_<tool>`; plugin tools become `<plugin>__<tool>`. The mapping lives beside `tool_names.py`.
- **Calls.** On `agent.custom_tool_use`, the engine calls the same handler the endpoint uses (in process, with the launch key), and posts `user.custom_tool_result`. Errors go back as error results, not dropped.
- **Approvals.** Custom tools have no server-side permission policy; SurfSense is the one executing. The engine applies `needs_approval` and the Gate rules, emits `permission-request`, and waits for `POST /chat/threads/{id}/permissions/{request_id}`. "Once" and "reject" only, as today.
- **Large outputs.** Built-in and MCP tool outputs over 100,000 characters are offloaded to a file in the sandbox; whether custom tool results are too is not documented. Some SurfSense tools already cap their results for opencode's 50 KB cut (`surfsense_analyze_data`, per [agent](../architecture/agent.md)); the rest need checking. If the offload does happen in a self-hosted environment, the file is in the thread's folder and must land under a path the Gate allows.

## The environment: self-hosted first

| | `self_hosted` (default) | `cloud` (later, opt-in) |
|---|---|---|
| Where file tools run | a worker in SurfSense's API, in the thread's folder | Anthropic's container |
| Sources | stay on the machine | uploaded as `file` resources |
| Skills | copied into `{workdir}/skills/` by the worker | mounted by Anthropic |
| Network for tools | SurfSense's; the worker opens outbound connections only | Anthropic's, per `networking` |

- **The worker runs in the API process**, as the Claude Code engine's clients do, using the Python SDK's `EnvironmentWorker` or its mid-level poller. Each claimed work item maps to a thread through the session's `metadata`, and its working directory is that thread's folder.
- **Built-in tools:** `read`, `glob`, `grep`, `write` and `edit` on; `bash`, `web_search` and `web_fetch` off. That matches what opencode is denied today (`shell`, `webfetch`, `websearch` in [agent](../architecture/agent.md)).
- **Confinement.** Reads stay inside the thread folder, the skills folder and saved results; writes stay under `outputs/`, as `gate.py` enforces for Claude Code. The worker's file tools must apply the same rule. Whether the SDK's toolset takes a path hook, or the five tools must be wrapped, is an open question.
- **Tool inputs and outputs still reach Anthropic.** That is the model seeing the result, and it is the same as Claude Code today. Self-hosting keeps files and execution local, not the content the model reads.

## Skills

- **SurfSense's own skills** (`modules/agent/skills/`) are uploaded once with the Skills API and attached to the agent, as Claude Code gets them through `skills_plugin.py`. The tool-name rewrite there applies here too.
- **The user's own skills.** The connection can list custom skill IDs the user created with Anthropic's Skills API, attached to the agent. opencode turns off its own skill discovery, and pack skills must carry SurfSense's signature; this engine is where a user's skills run as skills.
- **Job-pack skills** are not uploaded in the first cut. A pack's content leaving the machine is a decision for pack authors.

## Cost and data

- **Billing.** Tokens at the model's price, plus session running time ($0.08 per hour at list price). The connection can set a session budget, a hard dollar cap per session; on `budget_reached` the turn ends with a frame like `plan-extra-usage`.
- **Retention.** Sessions are kept until deleted. Managed Agents is not eligible for zero data retention. The connection form says both.
- **Beta.** Managed Agents is in beta (`managed-agents-2026-04-01`). Withdrawing it is removing the connection kind and the engine, as ADR 0057 says of the Claude plan.

## Terms

[Skills and engines](file-agent/02-skills-and-engines.md) line 599 rejects "Agent SDK, Codex or Crush" partly for "Commercial Terms", citing E7, which no longer exists in the tree. This proposal assumes the basis is the same as for an API key connection today: the user's own key, under the user's own agreement with Anthropic, with SurfSense as the client. That needs a maintainer to confirm before Phase 1.

## Steps

| # | Step | Scope | Size (estimate) |
|---|---|---|---|
| 0 | Spike | A script against a `self_hosted` environment: worker in an asyncio task, one custom tool round trip, interrupt, reconnect with dedupe. Records the event payloads for the stand-in | S |
| 1 | Connection and engine shell | `claude_managed` auth kind, setup that creates agent and environment, egress consent, `MANAGED_AGENTS` kind, `managed_session_id`, text-only turns through `TurnFrames` | M |
| 2 | Custom tools | SurfSense's tools as custom tools, approvals, error results | M |
| 3 | Worker and file tools | the worker in the API, the five file tools confined like the Gate, large-output paths | M |
| 4 | Plugins | plugin tools as custom tools, status, changed-tool refresh | S |
| 5 | Skills | SurfSense's skills uploaded; user skill IDs on the connection | S |
| 6 | History and handover | event log copy, `thread_messages`, handover in and out, `forget_thread` | M |
| 7 | Tests | a scripted stand-in for the session event stream, like `tests/claude_agent_stand_in.py`; the three engines in `test_both_engines.py`'s comparison; a real-API contract test, opted in | M |

`cloud` environments are not in these steps.

## Not in scope

- Multiagent workflows, outcomes, memory stores and scheduled deployments. Each is an agent-object field that can follow once a turn works.
- `cloud` environments and uploading sources.
- Running Managed Agents on Bedrock, Vertex AI or Foundry, which do not offer it.

## Open questions

1. What did E7's "Commercial Terms" refer to, and does it apply to a user's own API key driving Managed Agents?
2. Can the environment key be created through the API, or only in the Console?
3. Does the Python SDK's toolset take a path hook for confinement, or must SurfSense wrap the file tools?
4. `anthropic` is a dev-only dependency today (`pyproject.toml` line 92, for the job eval). Does `2.5.0` ship the environments worker, and what does making it a runtime dependency add to the PyInstaller build?
5. Can an agent set summarized thinking display, and does a self-hosted session offload large custom tool results?
6. One agent per install, or one per connection? One per install is simpler; per connection allows two keys with different skill sets.
