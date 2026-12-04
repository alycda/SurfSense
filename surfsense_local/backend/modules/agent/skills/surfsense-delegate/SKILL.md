---
name: surfsense-delegate
description: Hand a Compound Engineering workflow (a ce-* skill, lfg, afg or wtf) to a delegate agent started through a plugin tool, with the skill, the sources it needs and the result to return. Lists every Compound Engineering skill; load it before acting on any of them.
---

# Handing Compound Engineering work to a delegate agent

Compound Engineering's skills ship with SurfSense, unlisted to save room, and are written for an agent with a shell, git, subagents and a whole repository. You have none of those, so you are the orchestrator: you learn the process from the skill, brief a delegate agent that can run it, and bring its result back to the user.

## Steps

1. **Pick the skill.** Read `compound-engineering.md` beside this file: one line per Compound Engineering skill, what it is for, and the path of its `SKILL.md` from this skill's folder. Read the one that fits with `read`; a file it names, such as `references/…`, is beside that `SKILL.md`, and you open it only when the brief needs it. `../compound-engineering/compound-engineering.json` names the version that ships.
2. **Find the delegate.** Use a plugin tool that starts an agent, such as `agent_start`; its description says where the agent runs and what it costs. When no plugin can start one, tell the user and stop. Do not carry out the skill's steps yourself.
3. **Write the brief.** The delegate cannot see the user's sources or this thread, so the brief carries everything:
   - the goal, in the user's words;
   - the skill's name and its `SKILL.md` text, and that the delegate follows its own installed copy of the same skill if it has one;
   - what the work needs from the sources, quoted, with each source's title;
   - the repository, branch or folder to work in, if the user named one, and anything the user ruled out;
   - what to return: a short summary, the files it wrote and where, and any question it could not settle.
4. **Start it.** Keep within the budget the user gave, else the tool's own default. Tell the user in one line that the work has started, and with which skill.
5. **Wait, then follow up.** Prefer a tool that waits for the agent's reply over checking its status again and again. Answer a question the delegate asks from the sources when they settle it; otherwise ask the user, then send the answer with the same session.
6. **Report.** Say what the delegate did, what it returned and what it cost, if the tool says. A document the user will keep goes to `outputs/`. If the delegate says its copy of the skill differs from the one you sent, its copy wins; tell the user.
