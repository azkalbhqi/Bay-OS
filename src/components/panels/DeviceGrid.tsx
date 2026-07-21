import React, { useMemo } from "react";
import { Cpu } from "lucide-react";
import { PanelHeader } from "../shared/PanelHeader";

interface DeviceGridProps {
  devices: any;
  zones: any;
  staff: any;
  activeBuilding: string;
  activeFloorKey: string;
}

export function DeviceGrid({
  devices,
  zones,
  staff,
  activeBuilding,
  activeFloorKey,
}: DeviceGridProps) {
  if (!devices || !zones || !staff) return null;

  const majorDevices = useMemo(() => {
    const list: any[] = [];
    Object.entries(devices).forEach(([id, dev]: [string, any]) => {
      if (
        dev.meta?.type !== "monitor" &&
        dev.meta?.buildingId === activeBuilding &&
        dev.meta?.floorKey === activeFloorKey
      ) {
        list.push({
          id,
          name: id.replace(/_/g, " ").toUpperCase(),
          zoneName: zones[dev.meta.zoneId]?.meta?.name || dev.meta.zoneId,
          type: dev.meta.type,
          power: dev.liveState?.powerW ?? 0,
          status: dev.liveState?.status ?? "off",
          setpoint: dev.liveState?.setpoint ?? null,
        });
      }
    });
    return list;
  }, [devices, zones, activeBuilding, activeFloorKey]);

  const monitorsList = useMemo(() => {
    const list: any[] = [];
    Object.entries(devices).forEach(([id, dev]: [string, any]) => {
      if (
        dev.meta?.type === "monitor" &&
        dev.meta?.buildingId === activeBuilding &&
        dev.meta?.floorKey === activeFloorKey &&
        dev.meta?.ownerStaffId
      ) {
        const owner = staff[dev.meta.ownerStaffId];
        list.push({
          id,
          ownerName: owner?.profile?.name || "Vacant",
          deskId: owner?.profile?.deskId || "N/A",
          dept: owner?.profile?.role || "Unknown",
          status: dev.liveState?.status ?? "off",
          power: dev.liveState?.powerW ?? 0,
        });
      }
    });
    return list;
  }, [devices, staff, activeBuilding, activeFloorKey]);

  if (majorDevices.length === 0 && monitorsList.length === 0) return null;

  return (
    <div className="panel p-5 grid grid-cols-12 gap-6">
      <div className="col-span-12">
        <PanelHeader
          title="Live Infrastructure"
          subtitle={`Active floor devices — ${activeFloorKey}`}
          icon={Cpu}
        />
      </div>

      <div className="col-span-12 lg:col-span-6 space-y-3">
        <div className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
          HVAC, LIGHTING & UTILITIES ({majorDevices.length})
        </div>
        <div className="max-h-[260px] overflow-y-auto space-y-2 pr-1">
          {majorDevices.map((d) => (
            <div
              key={d.id}
              className="flex items-center justify-between p-3 rounded-lg border border-border/40 bg-background/30 hover:border-border/60 transition-all"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`h-2.5 w-2.5 rounded-full flex-shrink-0 ${
                    d.status === "on" || d.status === "active"
                      ? "bg-teal pulse-dot"
                      : d.status === "standby" || d.status === "idle"
                        ? "bg-amber-500"
                        : "bg-zinc-600"
                  }`}
                />
                <div>
                  <div className="font-display font-medium text-xs text-foreground/90">
                    {d.name}
                  </div>
                  <div className="text-[10px] text-muted-foreground">{d.zoneName}</div>
                </div>
              </div>
              <div className="flex items-center gap-3 font-mono text-xs text-right">
                {d.setpoint && (
                  <div className="text-muted-foreground text-[10px]">
                    SP: <span className="text-teal">{d.setpoint}°C</span>
                  </div>
                )}
                <div>
                  <div className="text-foreground">{d.power}W</div>
                  <div className="text-[9px] text-muted-foreground uppercase">{d.status}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="col-span-12 lg:col-span-6 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
            WORKSTATIONS ({monitorsList.length})
          </div>
          <div className="flex gap-2 text-[9px] font-mono text-muted-foreground">
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded bg-teal" />
              Active
            </span>
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded bg-amber-500" />
              Standby
            </span>
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded bg-zinc-700" />
              Off
            </span>
          </div>
        </div>
        <div className="grid grid-cols-8 gap-1.5 p-3 rounded-xl border border-border/40 bg-background/20 min-h-[120px] content-start">
          {monitorsList.map((m) => (
            <div
              key={m.id}
              className={`aspect-square rounded flex items-center justify-center border transition-all cursor-pointer group relative ${
                m.status === "on" || m.status === "active"
                  ? "bg-teal/20 border-teal shadow-[0_0_6px_var(--teal-color)]"
                  : m.status === "standby" || m.status === "idle"
                    ? "bg-amber-500/20 border-amber-500/60"
                    : "bg-zinc-800/40 border-zinc-700/40"
              }`}
            >
              <div
                className={`h-2.5 w-2.5 rounded-sm ${
                  m.status === "on" || m.status === "active"
                    ? "bg-teal"
                    : m.status === "standby" || m.status === "idle"
                      ? "bg-amber-500"
                      : "bg-zinc-600"
                }`}
              />
              <div className="hidden group-hover:block absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-30 w-40 rounded-md border border-border bg-popover/95 backdrop-blur p-2 shadow-xl font-sans text-left pointer-events-none">
                <div className="font-display font-semibold text-[11px] text-foreground">
                  {m.ownerName}
                </div>
                <div className="text-[10px] text-muted-foreground mt-0.5">
                  {m.deskId} · {m.dept}
                </div>
                <div className="border-t border-border/40 mt-1 pt-1 flex justify-between text-[10px] font-mono">
                  <span className="text-muted-foreground uppercase">{m.status}</span>
                  <span className="text-teal">{m.power}W</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
