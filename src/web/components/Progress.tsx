import type { AnalysisStatus } from "../../shared/api.ts";
import { t } from "../strings.ts";
import { Card } from "./ui.tsx";

export const Progress = ({ analysis }: { analysis: AnalysisStatus }) => {
  const percent = analysis.total === 0 ? 0 : (analysis.done / analysis.total) * 100;
  return (
    <Card className="space-y-2" data-testid="analysis-progress">
      <p className="text-sm">
        {analysis.state === "queued"
          ? t.queued
          : t.analyzingProgress(analysis.done, analysis.total, analysis.depth)}
      </p>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-subtle"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
      >
        <div
          className={`h-full rounded-full bg-accent transition-[width] duration-500 ease-out ${analysis.state === "queued" ? "animate-pulse" : ""}`}
          style={{ width: `${Math.max(percent, 4)}%` }}
        />
      </div>
    </Card>
  );
};
