# LoopBench × Halo

Everything needed to post-train a model on LoopBench failures with [Halo](https://github.com/whitecircle/halo) and prove it helped.

| File | What it does |
|---|---|
| `data/tasks.json` | The benchmark tasks with their `training` / `held_out` split (same as the app). |
| `data/seed-export.jsonl` | The app's "Export reviewed JSONL" output for the sample dataset. |
| `scripts/generate_data.py` | Grows reviewed failures into hundreds of varied examples via OpenRouter. **Training-split tasks only.** |
| `scripts/convert_loopbench.py` | LoopBench JSONL ► Halo `sft.jsonl` (`prompt`) + `preference.jsonl` (`prompt`/`chosen`/`rejected`). |
| `configs/sft-qwen3-4b-loopbench-lora.yaml` | Stage 1: LoRA SFT on the corrections. |
| `configs/smpo-qwen3-4b-loopbench-lora.yaml` | Stage 2: SMPO, failure = rejected, correction = chosen. |
| `scripts/eval_heldout.py` | Base vs. trained on held-out tasks, LLM-judged on five axes; writes `results/comparison.json`. |
| `run.sh` | Steps 1–3 in one command. |

## Train

```bash
docker pull public.ecr.aws/whitecircle/halo:hopper     # or :blackwell
# start the container with this repo mounted, then from the repo root:
export OPENROUTER_API_KEY=sk-or-...
bash halo/run.sh path/to/your-loopbench-export.jsonl
```

## Evaluate

```bash
vllm serve Qwen/Qwen3-4B-Instruct-2507 --port 8000 &
vllm serve Qwen/Qwen3-4B-Instruct-2507 --enable-lora \
  --lora-modules loopbench=checkpoints/smpo-qwen3-4b-loopbench-lora --port 8001 &

python halo/scripts/eval_heldout.py --base-url http://localhost:8000/v1 \
  --model Qwen/Qwen3-4B-Instruct-2507 --label base --out halo/results/base.json
python halo/scripts/eval_heldout.py --base-url http://localhost:8001/v1 \
  --model loopbench --label halo --out halo/results/halo.json
python halo/scripts/eval_heldout.py --compare halo/results/base.json halo/results/halo.json
```

Paste the printed table into the main README and commit `halo/results/`.

## Guarantees

- Held-out tasks never reach the generator, the converter or the trainer.
- The model sees only the task at train and eval time, never the failure label or the wrong answer.
- Fixed seed (42); every number in the README comes from `halo/results/`.
