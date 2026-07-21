import React from "react";
import { Building2 } from "lucide-react";
import { BuildingConfig } from "../../data/buildings";
import { PanelHeader } from "../shared/PanelHeader";

interface BuildingSelectorProps {
  buildings: BuildingConfig[];
  activeBuilding: string;
  setActiveBuilding: (id: string) => void;
}

export function BuildingSelector({
  buildings,
  activeBuilding,
  setActiveBuilding,
}: BuildingSelectorProps) {
  return (
    <div className="panel p-4">
      <PanelHeader title="Buildings" subtitle="CDL Buildings · 3 towers" icon={Building2} />
      <div className="mt-3 grid grid-cols-3 gap-2">
        {buildings.map((b) => {
          const isActive = b.id === activeBuilding;
          const hasWarning = b.floors.some((f) => f.status === "Warning");
          const totalCap = b.floors.reduce((s, f) => s + f.capacity, 0);
          const totalOcc = b.floors.reduce((s, f) => s + f.occ, 0);
          return (
            <button
              key={b.id}
              onClick={() => setActiveBuilding(b.id)}
              className={`flex flex-col items-center gap-1.5 rounded-lg border p-3 transition-all ${
                isActive
                  ? "border-teal/50 bg-teal/10 shadow-[0_0_20px_-4px_var(--teal)]"
                  : "border-border/50 bg-background/30 hover:border-border"
              }`}
            >
              <div
                className="h-8 w-8 rounded-md grid place-items-center border"
                style={{
                  borderColor: isActive ? b.accentColor : "oklch(0.35 0.03 215 / 50%)",
                  background: `${b.accentColor}22`,
                }}
              >
                <Building2 className="h-4 w-4" style={{ color: b.accentColor }} />
              </div>
              <div className="font-mono text-[10px] text-foreground text-center leading-tight">
                {b.shortName.replace("Tower ", "T")}
              </div>
              <div className="text-[9px] text-muted-foreground font-mono">
                {b.floors.length}F · {totalOcc}/{totalCap}
              </div>
              {hasWarning && <span className="text-[9px] text-warning">⚠ warn</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
