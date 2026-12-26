"use client";

import * as React from "react";
import { Save, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { AppButton, DashboardCard, LoadingState } from "@/components/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiClientError } from "@/services/api";
import { fetchReadinessConfig, saveReadinessConfig } from "@/services/readiness.service";
import type { ClassificationThresholds, ReadinessWeights } from "@/types/readiness";

const WEIGHT_LABELS: Array<{ key: keyof ReadinessWeights; label: string }> = [
  { key: "resumeQuality", label: "Resume Quality (%)" },
  { key: "technicalKnowledge", label: "Technical Knowledge (%)" },
  { key: "interviewPerformance", label: "Interview Performance (%)" },
  { key: "problemSolving", label: "Problem Solving (%)" },
  { key: "communication", label: "Communication (%)" },
  { key: "industryRelevance", label: "Industry Skill Relevance (%)" },
];

export function ReadinessConfigPanel() {
  const [weights, setWeights] = React.useState<ReadinessWeights | null>(null);
  const [thresholds, setThresholds] = React.useState<ClassificationThresholds | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);

  React.useEffect(() => {
    fetchReadinessConfig()
      .then((cfg) => {
        setWeights(cfg.weights);
        setThresholds(cfg.thresholds);
      })
      .catch((err) =>
        toast.error(err instanceof ApiClientError ? err.message : "Failed to load readiness config.")
      )
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading || !weights || !thresholds) {
    return <LoadingState variant="panel" />;
  }

  const totalWeight =
    weights.resumeQuality +
    weights.technicalKnowledge +
    weights.interviewPerformance +
    weights.problemSolving +
    weights.communication +
    weights.industryRelevance;

  const isValidSum = Math.abs(totalWeight - 100) < 0.001;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidSum) {
      toast.error("Weights must sum to exactly 100%.");
      return;
    }
    setIsSaving(true);
    try {
      const res = await saveReadinessConfig({ weights, thresholds });
      toast.success(res.message);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to save config.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <DashboardCard
      title="Placement Readiness Weights & Classification"
      description="Configure deterministic scoring weights (must sum to 100%) and candidate classification thresholds."
      headerAction={
        <Badge variant={isValidSum ? "success" : "destructive"} className="font-mono">
          Total: {totalWeight}%
        </Badge>
      }
    >
      <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
        {!isValidSum ? (
          <Alert variant="destructive">
            <AlertDescription>
              Scoring weights currently sum to {totalWeight}%. Adjust them so the total equals 100%.
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground flex items-center gap-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Scoring Weights
          </h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {WEIGHT_LABELS.map(({ key, label }) => (
              <div key={key} className="space-y-1.5">
                <Label htmlFor={`w-${key}`}>{label}</Label>
                <Input
                  id={`w-${key}`}
                  type="number"
                  min={0}
                  max={100}
                  value={weights[key]}
                  onChange={(e) =>
                    setWeights((prev) =>
                      prev ? { ...prev, [key]: Number(e.target.value) || 0 } : prev
                    )
                  }
                />
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Classification Thresholds
          </h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="t-ready">Placement Ready Min</Label>
              <Input
                id="t-ready"
                type="number"
                min={60}
                max={98}
                value={thresholds.placementReadyMin}
                onChange={(e) =>
                  setThresholds((p) =>
                    p ? { ...p, placementReadyMin: Number(e.target.value) || 0 } : p
                  )
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="t-improve">Needs Improvement Min</Label>
              <Input
                id="t-improve"
                type="number"
                min={20}
                max={79}
                value={thresholds.needsImprovementMin}
                onChange={(e) =>
                  setThresholds((p) =>
                    p ? { ...p, needsImprovementMin: Number(e.target.value) || 0 } : p
                  )
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="t-hp-score">High Potential Min Score</Label>
              <Input
                id="t-hp-score"
                type="number"
                min={40}
                max={90}
                value={thresholds.highPotentialMinScore}
                onChange={(e) =>
                  setThresholds((p) =>
                    p ? { ...p, highPotentialMinScore: Number(e.target.value) || 0 } : p
                  )
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="t-hp-growth">High Potential Min Growth</Label>
              <Input
                id="t-hp-growth"
                type="number"
                min={1}
                max={30}
                value={thresholds.highPotentialMinGrowth}
                onChange={(e) =>
                  setThresholds((p) =>
                    p ? { ...p, highPotentialMinGrowth: Number(e.target.value) || 0 } : p
                  )
                }
              />
            </div>
          </div>
        </div>

        <AppButton
          type="submit"
          disabled={!isValidSum}
          loading={isSaving}
          loadingText="Saving..."
          leftIcon={<Save className="h-4 w-4" />}
        >
          Save Scoring Configuration
        </AppButton>
      </form>
    </DashboardCard>
  );
}
