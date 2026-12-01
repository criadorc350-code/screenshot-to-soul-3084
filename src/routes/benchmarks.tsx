import { createFileRoute } from "@tanstack/react-router";
import { LoopBenchSection } from "@/components/loopbench/loopbench-section";

export const Route = createFileRoute("/benchmarks")({
  head: () => ({
    meta: [
      { title: "LoopBench | Benchmarks" },
      { name: "description", content: "Organize benchmark tasks, protect evaluation splits, and inspect run coverage." },
      { property: "og:title", content: "LoopBench | Benchmarks" },
      { property: "og:description", content: "Organize benchmark tasks, protect evaluation splits, and inspect run coverage." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BenchmarksPage,
});

function BenchmarksPage() {
  return <LoopBenchSection page="benchmarks" />;
}