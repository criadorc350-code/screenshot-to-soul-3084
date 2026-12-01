import { createFileRoute } from "@tanstack/react-router";
import { LoopBenchSection } from "@/components/loopbench/loopbench-section";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "LoopBench | Settings" },
      { name: "description", content: "Review workspace data status and the Python training-service connection boundary." },
      { property: "og:title", content: "LoopBench | Settings" },
      { property: "og:description", content: "Review workspace data status and the Python training-service connection boundary." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  return <LoopBenchSection page="settings" />;
}