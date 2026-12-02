# LoopBench — from agent failures to a better model, with Halo

**LoopBench closes the loop between evaluating a tool-using agent and post-training it.**
Run benchmark tasks, inspect trajectories, diagnose *why* the agent failed, review corrections,
and turn every reviewed failure into training data that [Halo](https://github.com/whitecircle/halo)
can post-train on — then measure the result on a held-out set the model never saw.

- **Live app (built with Lovable):** https://screenshot-to-soul-3084.lovable.app
- **Halo pipeline:** [`halo/`](halo/README.md)
- Built for the White Circle Halo competition, Dec 2026.

## The loop

```
benchmark tasks ──► trajectories ──► failure analysis ──► reviewed corrections
      ▲                                                            │
      │                                                            ▼
held-out evaluation ◄── Halo post-training (SFT ► SMPO) ◄── Halo datasets (JSONL)
```

1. **Benchmarks** — tasks carry an explicit `training` / `held_out` split. Held-out tasks can never enter a training set (enforced in code and tests).
2. **Trajectories** — step-by-step trace of decisions, tool calls, tool errors and the final answer.
3. **Failure analysis** — each failure gets a category (missing verification, failed recovery, wrong tool, hallucinated completion, unauthorized action) and a severity.
4. **Training Lab** — a human reviews each correction; only *reviewed, training-split* examples export as JSONL.
5. **Halo** — [`halo/scripts/convert_loopbench.py`](halo/scripts/convert_loopbench.py) turns the export into Halo SFT data *and* preference pairs (observed failure = `rejected`, reviewed fix = `chosen`) for reference-free **SMPO**.
6. **Evaluation** — [`halo/scripts/eval_heldout.py`](halo/scripts/eval_heldout.py) scores base vs. trained model on the held-out tasks on the same five axes the app shows.

## Results

> Training runs are in progress during the competition (Dec 1–10, 2026). This table is filled from
> `halo/results/comparison.json` — no number appears here until it comes from a real run.

| Metric | Base (Qwen3-4B-Instruct) | After Halo (SFT + SMPO) | Δ |
|---|---|---|---|
| Task success rate | — | — | — |
| Tool selection accuracy | — | — | — |
| Argument correctness | — | — | — |
| Error recovery rate | — | — | — |
| Verification rate | — | — | — |

## Reproduce

```bash
# inside the Halo container (docker pull public.ecr.aws/whitecircle/halo:hopper)
export OPENROUTER_API_KEY=sk-or-...
bash halo/run.sh                      # generate data ► convert ► halo launch sft ► halo launch smpo
```
Then follow [halo/README.md](halo/README.md#evaluate) to evaluate. Seed 42, configs in [`halo/configs/`](halo/configs).

## Tech

- **App:** TanStack Start + React + Tailwind, built with [Lovable](https://lovable.dev); browser-local demo mode, Supabase-ready.
- **Training:** [Halo](https://github.com/whitecircle/halo) — LoRA SFT then SMPO on `Qwen/Qwen3-4B-Instruct-2507` (one 24 GB GPU).
- **Data & judging:** [OpenRouter](https://openrouter.ai) for synthetic variations of training-split failures and the LLM judge.

## Run the app locally

```sh
npm i
npm run dev
npm test
```

## License

[MIT](LICENSE)
