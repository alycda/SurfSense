"""Copy Compound Engineering's skills into the agent's skills folder, unlisted.

    git clone --depth 1 https://github.com/EveryInc/compound-engineering-plugin ce
    uv run scripts/vendor_compound_engineering.py ce

The set lives in skills/compound-engineering/, a folder deeper than opencode
and Claude Code list skills, and is replaced whole. The index the delegate
skill reads is rewritten beside it, so it always names what ships.
"""

import argparse
import json
import re
import shutil
import subprocess
from pathlib import Path

SKILLS = Path(__file__).resolve().parents[1] / "modules" / "agent" / "skills"
VENDORED = SKILLS / "compound-engineering"
INDEX = SKILLS / "surfsense-delegate" / "compound-engineering.md"
# Upstream skills that would collide with SurfSense's own names stay out.
OWN_PREFIX = "surfsense-"
_DESCRIPTION = re.compile(r"^description:\s*(.+)$", re.M)
# The first sentence: a full stop, a space and a capital, so "e.g. x" holds.
_SENTENCE_END = re.compile(r"(?<=[.!?])\s+(?=[A-Z])")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "checkout", type=Path, help="a compound-engineering-plugin clone"
    )
    checkout = parser.parse_args().checkout.resolve()

    plugin = json.loads((checkout / ".claude-plugin" / "plugin.json").read_text())
    commit = subprocess.run(
        ["git", "-C", str(checkout), "rev-parse", "HEAD"],
        check=True,
        capture_output=True,
        text=True,
    ).stdout.strip()
    incoming = sorted(
        skill
        for skill in (checkout / "skills").iterdir()
        if (skill / "SKILL.md").is_file() and not skill.name.startswith(OWN_PREFIX)
    )

    shutil.rmtree(VENDORED, ignore_errors=True)
    VENDORED.mkdir()
    for skill in incoming:
        shutil.copytree(skill, VENDORED / skill.name)
    shutil.copyfile(checkout / "LICENSE", VENDORED / "LICENSE")
    (VENDORED / "compound-engineering.json").write_text(
        json.dumps(
            {
                "source": "https://github.com/EveryInc/compound-engineering-plugin",
                "version": plugin["version"],
                # Short, as `git log --oneline` gives it: enough to check out.
                "commit": commit[:12],
                "skills": [skill.name for skill in incoming],
            },
            indent=2,
        )
        + "\n"
    )
    INDEX.write_text(_index(plugin["version"], incoming))
    print(f"compound-engineering {plugin['version']}: {len(incoming)} skills")


def _index(version: str, skills: list[Path]) -> str:
    lines = [
        f"# Compound Engineering {version}: the skills",
        "",
        "Written by scripts/vendor_compound_engineering.py; do not edit.",
        "Read the one that fits with `read`, by its path from this file's folder.",
        "",
    ]
    for skill in skills:
        summary = _first_sentence(_description(skill / "SKILL.md"))
        path = f"../compound-engineering/{skill.name}/SKILL.md"
        lines.append(f"- **{skill.name}**: {summary} `{path}`")
    return "\n".join(lines) + "\n"


def _description(skill_md: Path) -> str:
    front = skill_md.read_text(encoding="utf-8").split("---")[1]
    found = _DESCRIPTION.search(front)
    if found is None:
        raise SystemExit(f"{skill_md}: no description")
    value = found.group(1).strip()
    # A double-quoted YAML scalar reads as a JSON string; a plain one is the text.
    return json.loads(value) if value.startswith('"') else value


def _first_sentence(text: str) -> str:
    return _SENTENCE_END.split(text, maxsplit=1)[0]


if __name__ == "__main__":
    main()
