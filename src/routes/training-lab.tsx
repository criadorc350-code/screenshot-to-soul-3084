import { createFileRoute } from "@tanstack/react-router";
import { LoopBenchSection } from "@/components/loopbench/loopbench-section";

export const Route = createFileRoute("/training-lab")({
  head: () => ({
    meta: [
      { title: "LoopBench | Training Lab" },
      { name: "description", content: "Prepare reviewed training examples and inspect training job previews." },
      { property: "og:title", content: "LoopBench | Training Lab" },
      { property: "og:description", content: "Prepare reviewed training examples and inspect training job previews." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TrainingLabPage,
});

function TrainingLabPage() {
  return <LoopBenchSection page="training-lab" />;
}