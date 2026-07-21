import React from "react";
import { Building2, Thermometer, Users } from "lucide-react";
import { BuildingConfig } from "../../data/buildings";
import { PanelHeader } from "../shared/PanelHeader";

interface FloorNavigatorProps {
  building: BuildingConfig;
  activeFloor: number;
  setActiveFloor: (n: number) => void;
}

export function FloorNavigator({
  building,
  activeFloor,
  setActiveFloor,
}: FloorNavigatorProps) {
  return (
    <div className="panel p-4">
      <PanelHeader
        title={building.shortName}
        subtitle={`${building.floors.length} floors · ${building.address}`}
        icon={Building2}
        accentColor={building.accentColor}
      />
      {/* Scrollable container with max-height to handle large floor lists gracefully */}
      <div className="mt-3 space-y-2 max-h-[350px] overflow-y-auto pr-1 scrollbar-thin">
        {[...building.floors].reverse().map((f) => {
          const isActive = f.id === activeFloor;
          const isWarn = f.status === "Warning";
          return (
            <button
              key={f.id}
              onClick={() => setActiveFloor(f.id)}
              className={`w-full text-left rounded-lg border p-3 transition-all ${
                isActive
                  ? "border-teal/60 bg-teal/10 shadow-[var(--shadow-glow)]"
                  : "border-border/50 bg-background/30 hover:border-border"
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-xs flex items-center gap-2">
                    <span
                      className="inline-block h-2 w-2 rounded-sm flex-shrink-0"
                      style={{ background: f.color }}
                    />
                    {f.name}
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5 font-mono truncate max-w-[160px]">
                    {f.company}
                  </div>
                </div>
                <span
                  className={`text-[9px] px-1.5 py-0.5 rounded-full font-mono uppercase ${
                    isWarn
                      ? "bg-warning/15 text-warning border border-warning/30"
                      : "bg-success/15 text-success border border-success/30"
                  }`}
                >
                  {f.status}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground font-mono">
                <span className="flex items-center gap-1">
                  <Thermometer className="h-2.5 w-2.5" /> {f.temp}°C
                </span>
                <span className="flex items-center gap-1">
                  <Users className="h-2.5 w-2.5" /> {f.occ}/{f.capacity}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
