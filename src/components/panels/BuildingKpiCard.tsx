import React from "react";
import { Building2, Users, TrendingDown } from "lucide-react";
import { BuildingConfig } from "../../data/buildings";

interface BuildingKpiCardProps {
  totalOccupancy: number;
  totalKwhToday: number;
  baselineComparison: string;
  buildingKwh: Record<string, number>;
  dynamicBuildings: BuildingConfig[];
}

export function BuildingKpiCard({
  totalOccupancy,
  totalKwhToday,
  baselineComparison,
  buildingKwh,
  dynamicBuildings,
}: BuildingKpiCardProps) {
  return (
    <div className="panel p-5">
      <div className="text-xs font-mono text-muted-foreground uppercase tracking-wider">
        BayOS · MBFC Portfolio Analytics
      </div>
      <div className="mt-3 text-sm text-muted-foreground">Total Energy Today</div>
      <div className="mt-1 font-display text-4xl font-semibold text-teal text-glow">
        {totalKwhToday.toFixed(1)}{" "}
        <span className="text-2xl text-muted-foreground font-sans">kWh</span>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        <MiniStat icon={Building2} label="Towers" value="3" />
        <MiniStat icon={Users} label="Occupants" value={String(totalOccupancy)} />
        <MiniStat icon={TrendingDown} label="vs. baseline" value={baselineComparison} />
      </div>
      {/* Per-building breakdown */}
      <div className="mt-4 space-y-2">
        {dynamicBuildings.map((b) => {
          const kwh = buildingKwh[b.id] ?? 0;
          const hasWarning = b.floors.some((f) => f.status === "Warning");
          return (
            <div key={b.id} className="flex items-center gap-2 text-xs font-mono">
              <span
                className="h-2 w-2 rounded-sm flex-shrink-0"
                style={{ background: b.accentColor }}
              />
              <span className="text-muted-foreground flex-1 truncate">{b.shortName}</span>
              <span className="text-foreground">{kwh.toFixed(1)} kWh</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] uppercase ${
                  hasWarning ? "text-warning bg-warning/10" : "text-success bg-success/10"
                }`}
              >
                {hasWarning ? "⚠" : "●"}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface MiniStatProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}

function MiniStat({ icon: Icon, label, value }: MiniStatProps) {
  return (
    <div className="rounded-md border border-border/60 bg-background/40 p-2">
      <Icon className="h-3.5 w-3.5 text-teal mx-auto" />
      <div className="mt-1 font-mono text-sm text-foreground">{value}</div>
      <div className="text-[10px] text-muted-foreground uppercase tracking-wider">{label}</div>
    </div>
  );
}
