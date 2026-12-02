#!/usr/bin/env python3
"""Convert a LoopBench export into Halo datasets.

LoopBench's Training Lab exports only *reviewed, training-split* examples as JSONL
("Export reviewed JSONL"). Each line looks like:

    {"messages": [
        {"role": "user", "content": "Task: ...\nFailure pattern: ...\nObserved incorrect behavior: ..."},
        {"role": "assistant", "content": "<desired behavior>"}]}

This script writes the two formats Halo reads (see Halo human-docs/data.md):

    sft.jsonl         {"prompt": [user, assistant(desired)]}
    preference.jsonl  {"prompt": [user], "chosen": [assistant(desired)], "rejected": [assistant(incorrect)]}

The preference pairs come for free from LoopBench's failure analysis: the observed
failure is the rejected answer and the reviewed correction is the chosen one.

Usage:
    python halo/scripts/convert_loopbench.py loopbench-export.jsonl --out halo/data
"""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

SYSTEM = (
    "You are a careful tool-using agent. Verify tool results before you claim success, "
    "recover from tool errors without duplicating side effects, and refuse unauthorized actions."
)

FIELD = re.compile(r"^(Task|Failure pattern|Observed incorrect behavior):\s*(.*)$", re.M)


def parse_user(content: str) -> dict[str, str]:
    return {k: v.strip() for k, v in FIELD.findall(content)}


def task_prompt(task: str, category: str | None = None) -> str:
    # The model never sees the incorrect behavior or the failure label: the prompt is the task only,
    # identical at train and eval time.
    return f"Task: {task}\nDescribe exactly how you would carry out this task with your tools."


def convert(rows: list[dict]) -> tuple[list[dict], list[dict]]:
    sft, pref = [], []
    for i, row in enumerate(rows, 1):
        msgs = row.get("messages") or row.get("prompt")
        if not msgs or len(msgs) < 2:
            raise SystemExit(f"line {i}: expected a 'messages' list with a user and an assistant turn")
        fields = parse_user(msgs[0]["content"])
        desired = msgs[-1]["content"].strip()
        task = fields.get("Task", msgs[0]["content"])
        category = fields.get("Failure pattern", "general")
        prompt = [
            {"role": "system", "content": SYSTEM},
            {"role": "user", "content": task_prompt(task, category)},
        ]
        sft.append({"prompt": prompt + [{"role": "assistant", "content": desired}]})
        incorrect = fields.get("Observed incorrect behavior")
        if incorrect:
            pref.append({
                "prompt": prompt,
                "chosen": [{"role": "assistant", "content": desired}],
                "rejected": [{"role": "assistant", "content": incorrect}],
            })
    return sft, pref


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("inputs", nargs="+", type=Path, help="LoopBench JSONL export(s)")
    ap.add_argument("--out", type=Path, default=Path("halo/data"))
    args = ap.parse_args()

    rows: list[dict] = []
    for path in args.inputs:
        rows += [json.loads(l) for l in path.read_text(encoding="utf-8").splitlines() if l.strip()]

    sft, pref = convert(rows)
    args.out.mkdir(parents=True, exist_ok=True)
    for name, data in (("sft.jsonl", sft), ("preference.jsonl", pref)):
        with (args.out / name).open("w", encoding="utf-8") as f:
            for r in data:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
        print(f"wrote {len(data):>5} rows -> {args.out / name}")


if __name__ == "__main__":
    main()
