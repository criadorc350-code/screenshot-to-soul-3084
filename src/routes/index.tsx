import { createFileRoute } from "@tanstack/react-router";
import { LoopBenchSection } from "@/components/loopbench/loopbench-section";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "LoopBench | Overview" },
      { name: "description", content: "Track agent behavior from benchmark runs through verified improvement." },
      { property: "og:title", content: "LoopBench | Overview" },
      { property: "og:description", content: "Track agent behavior from benchmark runs through verified improvement." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <LoopBenchSection page="overview" />;
}
