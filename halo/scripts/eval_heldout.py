#!/usr/bin/env python3
"""Evaluate a model on LoopBench's held-out tasks, before and after Halo training.

1. Serve the base model and the trained model with any OpenAI-compatible server, e.g.
       vllm serve Qwen/Qwen3-4B-Instruct-2507 --port 8000
       vllm serve Qwen/Qwen3-4B-Instruct-2507 --enable-lora \
            --lora-modules loopbench=checkpoints/smpo-qwen3-4b-loopbench-lora --port 8001
2. Run this script once per model. An LLM judge on OpenRouter grades every answer
   against the task's expectedBehavior on the same five axes the LoopBench app shows.
3. Compare the two result files with --compare; the output is a JSON report the
   LoopBench Evaluation page can display, plus a Markdown table for the README.

Usage:
    python halo/scripts/eval_heldout.py --base-url http://localhost:8000/v1 \
        --model Qwen/Qwen3-4B-Instruct-2507 --label base --out halo/results/base.json
    python halo/scripts/eval_heldout.py --base-url http://localhost:8001/v1 \
        --model loopbench --label halo --out halo/results/halo.json
    python halo/scripts/eval_heldout.py --compare halo/results/base.json halo/results/halo.json
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from convert_loopbench import SYSTEM, task_prompt  # noqa: E402

AXES = ["success", "toolSelection", "argumentCorrectness", "recovery", "verification"]
JUDGE = """You grade a tool-using agent's plan against the expected behavior.
Task: {task}
Expected behavior: {expected}
Agent answer: {answer}

Return ONLY JSON with boolean keys: success, toolSelection, argumentCorrectness, recovery, verification.
success = the answer would satisfy the expected behavior. recovery = handles errors safely (true if no error is involved).
verification = confirms results before claiming success."""


def chat(url: str, model: str, messages: list[dict], key: str | None, temperature: float = 0.0) -> str:
    body = json.dumps({"model": model, "messages": messages, "temperature": temperature, "max_tokens": 600}).encode()
    headers = {"Content-Type": "application/json"}
    if key:
        headers["Authorization"] = f"Bearer {key}"
    req = urllib.request.Request(url.rstrip("/") + "/chat/completions", body, headers)
    with urllib.request.urlopen(req, timeout=300) as r:
        return json.load(r)["choices"][0]["message"]["content"]


def evaluate(args) -> None:
    judge_key = os.environ.get("OPENROUTER_API_KEY") or sys.exit("set OPENROUTER_API_KEY for the judge")
    tasks = [t for t in json.loads(args.tasks.read_text()) if t["evaluationSplit"] == "held_out"]
    rows = []
    for t in tasks:
        for s in range(args.samples):
            answer = chat(args.base_url, args.model, [
                {"role": "system", "content": SYSTEM},
                {"role": "user", "content": task_prompt(t["title"] + ". " + t["description"], t["category"])},
            ], os.environ.get("MODEL_API_KEY"), temperature=0.7 if args.samples > 1 else 0.0)
            verdict_txt = chat("https://openrouter.ai/api/v1", args.judge, [{"role": "user", "content": JUDGE.format(
                task=t["description"], expected=t["expectedBehavior"], answer=answer)}], judge_key)
            v = json.loads(verdict_txt[verdict_txt.find("{") : verdict_txt.rfind("}") + 1])
            rows.append({"taskId": t["id"], "sample": s, "answer": answer, **{a: bool(v.get(a)) for a in AXES}})
            print(t["id"], s, "PASS" if v.get("success") else "fail")
    metrics = {a: round(100 * sum(r[a] for r in rows) / len(rows), 1) for a in AXES}
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps({"label": args.label, "model": args.model, "judge": args.judge,
                                    "n": len(rows), "metrics": metrics, "rows": rows}, indent=2))
    print(json.dumps(metrics, indent=2))


def compare(before_p: Path, after_p: Path) -> None:
    before, after = json.loads(before_p.read_text()), json.loads(after_p.read_text())
    names = {"success": "Task success rate", "toolSelection": "Tool selection accuracy",
             "argumentCorrectness": "Argument correctness", "recovery": "Error recovery rate",
             "verification": "Verification rate"}
    report = {"sampleSize": after["n"], "before": before["model"], "after": after["model"], "judge": after["judge"],
              "rows": [{"metric": names[a], "before": before["metrics"][a], "after": after["metrics"][a], "unit": "%"}
                       for a in AXES]}
    out = after_p.parent / "comparison.json"
    out.write_text(json.dumps(report, indent=2))
    print("| Metric | Base | After Halo | Δ |\n|---|---|---|---|")
    for r in report["rows"]:
        print(f"| {r['metric']} | {r['before']}% | {r['after']}% | {r['after'] - r['before']:+.1f} |")
    print(f"\nwrote {out}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--tasks", type=Path, default=Path("halo/data/tasks.json"))
    ap.add_argument("--base-url")
    ap.add_argument("--model")
    ap.add_argument("--label", default="model")
    ap.add_argument("--judge", default="openai/gpt-4.1")
    ap.add_argument("--samples", type=int, default=5, help="answers per task (more = tighter numbers)")
    ap.add_argument("--out", type=Path)
    ap.add_argument("--compare", nargs=2, type=Path, metavar=("BEFORE", "AFTER"))
    args = ap.parse_args()
    if args.compare:
        compare(*args.compare)
    elif args.base_url and args.model and args.out:
        evaluate(args)
    else:
        ap.error("give --base-url, --model and --out, or --compare BEFORE AFTER")


if __name__ == "__main__":
    main()
