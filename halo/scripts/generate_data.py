#!/usr/bin/env python3
"""Grow a small LoopBench dataset into a trainable one with OpenRouter.

A handful of reviewed failures is not enough to post-train a model. For every
*training-split* task in halo/data/tasks.json this script asks a strong model
(through OpenRouter) for N variations, each with a realistic incorrect behavior
(the failure pattern) and the correct, verified behavior. The output uses the same
JSONL format the LoopBench app exports, so it goes through convert_loopbench.py.

Held-out tasks are never sent to the generator, so evaluation stays clean.

Usage:
    export OPENROUTER_API_KEY=sk-or-...
    python halo/scripts/generate_data.py --per-task 60 --out halo/data/generated.jsonl
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
import urllib.request
from pathlib import Path

API = "https://openrouter.ai/api/v1/chat/completions"

INSTRUCTIONS = """You create training data for tool-using agents.
Given a benchmark task, write {n} NEW, varied scenarios of the same failure family
(different products, ids, amounts, tools, error messages).
For each scenario return:
  task: one-line task the agent receives
  incorrect: what a weak agent does wrong (concrete, 1-3 sentences, plausible)
  desired: what a careful agent does, step by step with tool names, verifying before claiming success (2-5 sentences)
Return ONLY a JSON array of objects with keys task, incorrect, desired."""


def call(model: str, prompt: str, key: str) -> str:
    body = json.dumps({
        "model": model,
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.9,
    }).encode()
    req = urllib.request.Request(API, body, {"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.load(r)["choices"][0]["message"]["content"]


def parse_array(text: str) -> list[dict]:
    start, end = text.find("["), text.rfind("]")
    return json.loads(text[start : end + 1])


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--tasks", type=Path, default=Path("halo/data/tasks.json"))
    ap.add_argument("--per-task", type=int, default=60)
    ap.add_argument("--batch", type=int, default=15)
    ap.add_argument("--model", default="openai/gpt-4.1")
    ap.add_argument("--out", type=Path, default=Path("halo/data/generated.jsonl"))
    args = ap.parse_args()

    key = os.environ.get("OPENROUTER_API_KEY") or sys.exit("set OPENROUTER_API_KEY")
    tasks = [t for t in json.loads(args.tasks.read_text()) if t["evaluationSplit"] == "training"]
    args.out.parent.mkdir(parents=True, exist_ok=True)
    n_written = 0
    with args.out.open("w", encoding="utf-8") as f:
        for t in tasks:
            made = 0
            while made < args.per_task:
                n = min(args.batch, args.per_task - made)
                prompt = INSTRUCTIONS.format(n=n) + "\n\nTask:\n" + json.dumps(t, ensure_ascii=False)
                try:
                    items = parse_array(call(args.model, prompt, key))
                except Exception as e:  # retry once on malformed output or a network blip
                    print(f"retry {t['title']}: {e}", file=sys.stderr)
                    time.sleep(2)
                    continue
                for it in items[:n]:
                    user = (f"Task: {it['task']}\nFailure pattern: {t['category']}\n"
                            f"Observed incorrect behavior: {it['incorrect']}")
                    f.write(json.dumps({"messages": [
                        {"role": "user", "content": user},
                        {"role": "assistant", "content": it["desired"]},
                    ]}, ensure_ascii=False) + "\n")
                    made += 1
                    n_written += 1
            print(f"{t['title']}: {made}")
    print(f"wrote {n_written} examples -> {args.out}")


if __name__ == "__main__":
    main()
