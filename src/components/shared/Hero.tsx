import React from "react";

export function Hero() {
  return (
    <div className="pt-8 pb-2">
      <div className="text-xs font-mono text-teal uppercase tracking-[0.2em]">
        3 Buildings · Floor-Level Analytics · Autonomous
      </div>
      <h1 className="mt-3 font-display text-3xl md:text-4xl font-semibold tracking-tight max-w-3xl">
        Building OS that reacts to <span className="text-teal text-glow">every company</span>,
        on every floor.
      </h1>
      <p className="mt-3 text-sm md:text-base text-muted-foreground max-w-2xl">
        BayOS monitors 3 buildings, 10 tenant companies, and 14 zones — fusing live IoT telemetry with
        predictive behavioral models to autonomously control HVAC, lighting, and workstations per floor.
      </p>
    </div>
  );
}
