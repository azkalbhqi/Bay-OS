import React from "react";
import { Building2 } from "lucide-react";
import { BuildingConfig, FloorConfig } from "../../data/buildings";

interface CompanyPanelProps {
  floor: FloorConfig;
  building: BuildingConfig;
  zones: any;
}

export function CompanyPanel({ floor, building, zones }: CompanyPanelProps) {
  const getTempColor = (temp: number) => {
    if (temp < 20) return "radial-gradient(circle, oklch(0.58 0.18 245) 0%, oklch(0.2 0.03 220) 100%)";
    if (temp <= 22.5) return "radial-gradient(circle, oklch(0.75 0.14 195) 0%, oklch(0.2 0.03 220) 100%)";
    if (temp <= 24.5) return "radial-gradient(circle, oklch(0.8 0.13 90) 0%, oklch(0.2 0.03 220) 100%)";
    return "radial-gradient(circle, oklch(0.68 0.22 25) 0%, oklch(0.2 0.03 220) 100%)";
  };

  return (
    <div className="panel p-5">
      {/* Company header */}
      <div className="flex items-center gap-3 mb-3">
        <div
          className="h-9 w-9 rounded-md grid place-items-center border flex-shrink-0"
          style={{ borderColor: floor.color, background: `${floor.color}22` }}
        >
          <Building2 className="h-4 w-4" style={{ color: floor.color }} />
        </div>
        <div>
          <div className="font-display text-sm font-semibold truncate">{floor.company}</div>
          <div className="text-[10px] text-muted-foreground font-mono">
            {building.shortName} · {floor.name} · {floor.occ}/{floor.capacity} occ
          </div>
        </div>
      </div>

      <div className="text-xs text-muted-foreground mb-2">Live Zone Heatmap</div>

      {/* Zone heatmap grid */}
      <div
        className="grid gap-1.5 rounded-md overflow-hidden border border-border/50"
        style={{
          gridTemplateColumns:
            floor.zones.length === 1 ? "1fr" : "1fr 1fr",
          height: floor.zones.length <= 2 ? "140px" : "170px",
        }}
      >
        {floor.zones.map((zoneId) => {
          const zd = zones?.[zoneId];
          const s = zd?.liveSensors ?? {
            tempC: 22,
            humidity: 52,
            co2ppm: 440,
            lux: 400,
            occupancy: 0,
          };
          const meta = zd?.meta ?? { name: zoneId.split("-").pop() ?? zoneId, capacity: 10 };
          return (
            <div
              key={zoneId}
              className="relative p-2.5 transition-colors duration-500 flex flex-col justify-between"
              style={{ background: getTempColor(s.tempC) }}
            >
              <div className="flex justify-between items-start">
                <div>
                  <span className="font-display font-medium text-[11px] text-foreground tracking-tight block leading-tight">
                    {meta.name}
                  </span>
                  <span className="text-[9px] text-muted-foreground font-mono">
                    {s.occupancy}/{meta.capacity}
                  </span>
                </div>
                {s.occupancy > 0 && (
                  <span className="h-1.5 w-1.5 rounded-full bg-teal pulse-dot mt-0.5 flex-shrink-0" />
                )}
              </div>
              <div className="font-mono text-[9px] text-foreground/90 leading-tight">
                <div className="text-sm font-semibold text-glow">{s.tempC}°C</div>
                <div>
                  {s.humidity}% RH · {s.co2ppm} ppm
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Temp legend */}
      <div className="mt-2 flex items-center justify-between text-[9px] font-mono text-muted-foreground">
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.58_0.18_245)]" />
          Cold
        </span>
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.75_0.14_195)]" />
          Optimal
        </span>
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.8_0.13_90)]" />
          Warm
        </span>
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.68_0.22_25)]" />
          Hot
        </span>
      </div>
    </div>
  );
}
