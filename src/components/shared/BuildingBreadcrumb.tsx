import React from "react";
import { ChevronRight, MapPin } from "lucide-react";
import { BuildingConfig, FloorConfig } from "../../data/buildings";

interface BuildingBreadcrumbProps {
  building: BuildingConfig;
  floor: FloorConfig;
}

export function BuildingBreadcrumb({ building, floor }: BuildingBreadcrumbProps) {
  return (
    <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground mt-4">
      <MapPin className="h-3 w-3" />
      <span>MBFC Complex</span>
      <ChevronRight className="h-3 w-3" />
      <span style={{ color: building.accentColor }}>{building.shortName}</span>
      <ChevronRight className="h-3 w-3" />
      <span className="text-foreground">{floor.name} — {floor.company}</span>
    </div>
  );
}
