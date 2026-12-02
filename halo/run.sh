#!/usr/bin/env bash
# End-to-end LoopBench -> Halo pipeline. Run inside the Halo container from the repo root
# (docker pull public.ecr.aws/whitecircle/halo:hopper  or  :blackwell).
#   export OPENROUTER_API_KEY=sk-or-...
#   bash halo/run.sh [path/to/loopbench-export.jsonl]
set -euo pipefail
EXPORT="${1:-halo/data/seed-export.jsonl}"

# 1. Grow the reviewed failures into a trainable set (training-split tasks only).
python halo/scripts/generate_data.py --per-task 60 --out halo/data/generated.jsonl

# 2. Convert to Halo's SFT and preference formats.
python halo/scripts/convert_loopbench.py "$EXPORT" halo/data/generated.jsonl --out halo/data

# 3. Post-train with Halo: SFT, then SMPO on failure/correction pairs.
halo launch sft  halo/configs/sft-qwen3-4b-loopbench-lora.yaml
halo launch smpo halo/configs/smpo-qwen3-4b-loopbench-lora.yaml

echo "Done. Serve base and trained models with vLLM, then run halo/scripts/eval_heldout.py (see halo/README.md)."
