import { describe, expect, it } from "vitest";
import {
  getExportableTrainingExamples,
  toJsonLines,
  type TrainingExample,
} from "@/lib/loopbench/data";

function example(overrides: Partial<TrainingExample> = {}): TrainingExample {
  return {
    id: "example-1",
    taskId: "task-1",
    task: "Verify the order before responding",
    category: "Missing verification",
    incorrectBehavior: "Promised delivery without checking stock.",
    desiredBehavior: "Check stock before confirming delivery.",
    reviewStatus: "Reviewed",
    split: "training",
    ...overrides,
  };
}

describe("LoopBench training exports", () => {
  it("excludes held-out examples from training export", () => {
    const training = example({ id: "training" });
    const heldOut = example({ id: "held-out", split: "held_out" });

    expect(getExportableTrainingExamples([training, heldOut]).map((row) => row.id)).toEqual(["training"]);
  });

  it("excludes examples that still need human review", () => {
    const reviewed = example({ id: "reviewed" });
    const pending = example({ id: "pending", reviewStatus: "Needs review" });

    expect(getExportableTrainingExamples([reviewed, pending]).map((row) => row.id)).toEqual(["reviewed"]);
  });

  it("writes reviewed examples as one valid chat-training JSONL record", () => {
    const content = toJsonLines([example()]);

    expect(content.split("\n")).toHaveLength(1);
    expect(JSON.parse(content)).toEqual({
      messages: [
        {
          role: "user",
          content: "Task: Verify the order before responding\nFailure pattern: Missing verification\nObserved incorrect behavior: Promised delivery without checking stock.",
        },
        { role: "assistant", content: "Check stock before confirming delivery." },
      ],
    });
  });
});