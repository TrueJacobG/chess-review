import type { AnalysisStatus } from "../../shared/api.ts";
import { t } from "../strings.ts";

export const Progress = ({ analysis }: { analysis: AnalysisStatus }) => {
  const total = Math.max(analysis.total, 1);
  return (
    <div className="progress" data-testid="analysis-progress">
      <p>
        {analysis.state === "queued"
          ? t.queued
          : t.analyzingProgress(analysis.done, analysis.total, analysis.depth)}
      </p>
      <progress value={analysis.done} max={total} />
    </div>
  );
};
