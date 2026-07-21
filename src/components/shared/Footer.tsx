import React from "react";
import { Radio } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-10 pt-6 border-t border-border/60 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-muted-foreground font-mono">
      <div>© BayOS · Building Operating System · 3 Buildings</div>
      <div className="flex items-center gap-4">
        <span className="flex items-center gap-1"><Radio className="h-3 w-3 text-teal pulse-dot" /> Telemetry OK</span>
        <span>14 Zones</span>
        <span>Latency 12ms</span>
      </div>
    </footer>
  );
}
