"""Copy Compound Engineering's skills into the skills folder the agent ships.

    git clone --depth 1 https://github.com/EveryInc/compound-engineering-plugin ce
    uv run scripts/vendor_compound_engineering.py ce

Replaces the set it copied last time, named in compound-engineering.json, so a
skill removed upstream goes too; SurfSense's own skills are never touched.
"""

import argparse
import json
import shutil
import subprocess
from pathlib import Path

SKILLS = Path(__file__).resolve().parents[1] / "modules" / "agent" / "skills"
RECORD = SKILLS / "compound-engineering.json"
LICENSE = SKILLS / "compound-engineering.LICENSE"
# Upstream skills that would collide with SurfSense's own names stay out.
OWN_PREFIX = "surfsense-"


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

    previous = json.loads(RECORD.read_text())["skills"] if RECORD.exists() else []
    for name in previous:
        shutil.rmtree(SKILLS / name, ignore_errors=True)
    for skill in incoming:
        shutil.copytree(skill, SKILLS / skill.name)
    shutil.copyfile(checkout / "LICENSE", LICENSE)
    RECORD.write_text(
        json.dumps(
            {
                "source": "https://github.com/EveryInc/compound-engineering-plugin",
                "version": plugin["version"],
                # Short, as `git log --oneline` gives it: enough to check out.
                "commit": commit[:12],
                "license": "compound-engineering.LICENSE",
                "skills": [skill.name for skill in incoming],
            },
            indent=2,
        )
        + "\n"
    )
    print(f"compound-engineering {plugin['version']}: {len(incoming)} skills")


if __name__ == "__main__":
    main()
