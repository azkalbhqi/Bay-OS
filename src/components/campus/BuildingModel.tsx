import React, { useMemo } from "react";
import { BuildingConfig } from "../../data/buildings";

interface BuildingModelProps {
  building: BuildingConfig;
  isActive: boolean;
  activeFloor: number;
  hoveredFloor: number | null;
  onBuildingClick: () => void;
  onFloorClick: (fid: number) => void;
  onFloorHover: (fid: number | null) => void;
}

export function BuildingModel({
  building,
  isActive,
  activeFloor,
  hoveredFloor,
  onBuildingClick,
  onFloorClick,
  onFloorHover,
}: BuildingModelProps) {
  const SLAB_GAP = 90; // px between slabs in 3D

  // Particles per floor — memoized per building state
  const particles = useMemo(() =>
    building.floors.flatMap((f) =>
      Array.from({ length: isActive && f.id === activeFloor ? 48 : 16 }, () => ({
        floor: f.id,
        color: f.color,
        x: Math.random() * 100,
        y: Math.random() * 100,
        dx: (Math.random() - 0.5) * 28,
        dy: (Math.random() - 0.5) * 28,
        delay: Math.random() * 5,
      }))
    ),
    [building.id, isActive, activeFloor]
  );

  return (
    <div
      className={`building-group ${isActive ? "active" : "inactive"}`}
      style={{ "--building-accent": building.accentColor } as React.CSSProperties}
      onClick={onBuildingClick}
    >
      {/* Ground shadow glow */}
      <div
        className="building-ground-glow"
        style={{ background: `radial-gradient(ellipse 120px 30px, ${building.accentColor}33, transparent 70%)` }}
      />

      {/* Floor slabs stacked */}
      <div className="building-stack" style={{ height: building.floors.length * SLAB_GAP }}>
        {building.floors.map((floor, idx) => {
          const zOffset = idx * SLAB_GAP;
          const isActiveFloor = isActive && floor.id === activeFloor;
          const isHovered = hoveredFloor === floor.id;

          return (
            <div
              key={floor.id}
              className="floor-slot absolute inset-x-0"
              style={{ bottom: zOffset, transform: `translateZ(${zOffset}px)` }}
              onClick={(e) => {
                e.stopPropagation();
                onFloorClick(floor.id);
              }}
              onMouseEnter={() => onFloorHover(floor.id)}
              onMouseLeave={() => onFloorHover(null)}
            >
              {/* Main slab */}
              <div
                className={`floor-slab-3d ${isActiveFloor ? "active" : ""} ${isHovered ? "hovered" : ""}`}
                style={{
                  "--floor-color": floor.color,
                  "--floor-color-dim": `${floor.color.replace("oklch(", "oklch(").replace(")", " / 0.08)")}`,
                } as React.CSSProperties}
              />

              {/* Particles */}
              {(isActive || isHovered) && particles
                .filter((p) => p.floor === floor.id)
                .map((p, i) => (
                  <span
                    key={i}
                    className="particle"
                    style={{
                      left: `${p.x}%`,
                      top: `${p.y}%`,
                      color: floor.color,
                      animationDelay: `${p.delay}s`,
                      ["--dx" as any]: `${p.dx}px`,
                      ["--dy" as any]: `${p.dy}px`,
                      opacity: isActiveFloor ? 1 : 0.5,
                    } as React.CSSProperties}
                  />
                ))}

              {/* Edge wire */}
              <div className="floor-edge-3d" />
            </div>
          );
        })}
      </div>

      {/* Building label below tower */}
      <div className="building-label">
        <span style={{ color: isActive ? building.accentColor : "oklch(0.55 0.02 210)" }}>
          {building.shortName.replace("Tower ", "T")}
        </span>
      </div>
    </div>
  );
}
