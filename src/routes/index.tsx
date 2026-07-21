import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BUILDINGS } from "../data/buildings";
import { useFirebaseData } from "../hooks/useFirebaseData";
import { useBayOSStore } from "../store/useBayOSStore";
import {
  AreaChart, Area, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid,
} from "recharts";
import { Cpu, Wifi, Radio } from "lucide-react";

// Components
import { Navbar } from "../components/shared/Navbar";
import { Hero } from "../components/shared/Hero";
import { CampusBreadcrumb } from "../components/shared/CampusBreadcrumb";
import { CampusKpiCard } from "../components/panels/CampusKpiCard";
import { BuildingSelector } from "../components/panels/BuildingSelector";
import { FloorNavigator } from "../components/panels/FloorNavigator";
import { CampusViz } from "../components/campus/CampusViz";
import { CompanyPanel } from "../components/panels/CompanyPanel";
import { UtilityPanel } from "../components/panels/UtilityPanel";
import { DeviceGrid } from "../components/panels/DeviceGrid";
import { PanelHeader } from "../components/shared/PanelHeader";
import { LegendDot } from "../components/shared/LegendDot";
import { Footer } from "../components/shared/Footer";

export const Route = createFileRoute("/")(({
  head: () => ({
    meta: [
      { title: "BayOS — Building Operating System" },
      { name: "description", content: "3-building digital twin with per-floor company analytics, event-driven HVAC, lighting, and workstation control." },
      { property: "og:title", content: "BayOS — Building OS" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
} as any));
function Dashboard() {
  const activeBuilding = useBayOSStore((state) => state.activeBuilding);
  const activeFloor = useBayOSStore((state) => state.activeFloor);
  const setActiveBuilding = useBayOSStore((state) => state.setActiveBuilding);
  const setActiveFloor = useBayOSStore((state) => state.setActiveFloor);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const {
    zones,
    devices,
    consumption,
    staff,
    sensorLogs,
    currentDs,
    currentHhmm,
    latestDateWithLogs,
    availableDates,
    loading,
    authError,
  } = useFirebaseData();

  const effectiveDs = useMemo(
    () => selectedDate || latestDateWithLogs || currentDs,
    [selectedDate, latestDateWithLogs, currentDs]
  );

  // ── Dynamic building/floor states from live Firebase zones ────────────────
  const dynamicBuildings = useMemo(() => {
    return BUILDINGS.map((bldg) => ({
      ...bldg,
      floors: bldg.floors.map((floor) => {
        let totalTemp = 0, totalOcc = 0, zoneCount = 0;
        floor.zones.forEach((zoneId) => {
          const zd = zones?.[zoneId];
          if (zd) {
            totalTemp += zd.liveSensors?.tempC ?? 22;
            totalOcc += zd.liveSensors?.occupancy ?? 0;
            zoneCount++;
          }
        });
        const avgTemp = zoneCount > 0 ? +(totalTemp / zoneCount).toFixed(1) : floor.temp;
        const status: "Optimal" | "Warning" | "Critical" =
          avgTemp > 24.5 || avgTemp < 19.5 ? "Warning" : "Optimal";
        return { ...floor, temp: avgTemp, occ: totalOcc, status };
      }),
    }));
  }, [zones]);

  const activeBldg = useMemo(
    () => dynamicBuildings.find((b) => b.id === activeBuilding) ?? dynamicBuildings[0],
    [dynamicBuildings, activeBuilding]
  );
  const activeFloorConfig = useMemo(
    () => activeBldg.floors.find((f) => f.id === activeFloor) ?? activeBldg.floors[0],
    [activeBldg, activeFloor]
  );

  // ── Campus-wide KPIs ───────────────────────────────────────────────────────
  const totalOccupancy = useMemo(() => {
    if (!zones) return 0;
    return Object.values(zones).reduce((sum: number, z: any) => sum + (z.liveSensors?.occupancy ?? 0), 0);
  }, [zones]);

  const totalKwhToday = useMemo(() => {
    if (!consumption || !effectiveDs) return 0;
    const byBuilding = consumption[effectiveDs]?.byBuilding;
    if (!byBuilding) return 0;
    return Object.values(byBuilding).reduce((sum: number, b: any) => sum + (b.kwhTotal ?? 0), 0);
  }, [consumption, effectiveDs]);

  // Per-building kWh for the KPI breakdown
  const buildingKwh = useMemo(() => {
    if (!consumption || !effectiveDs) return {} as Record<string, number>;
    const byBuilding = consumption[effectiveDs]?.byBuilding ?? {};
    const result: Record<string, number> = {};
    BUILDINGS.forEach((b) => {
      result[b.id] = +(byBuilding[b.id]?.kwhTotal ?? 0);
    });
    return result;
  }, [consumption, effectiveDs]);

  // Campus baseline comparison
  const baselineComparison = useMemo(() => {
    if (!consumption || Object.keys(consumption).length === 0) return "-0%";
    const dates = Object.keys(consumption);
    const totals = dates.map((d) => {
      const byBuilding = consumption[d]?.byBuilding;
      if (!byBuilding) return 0;
      return Object.values(byBuilding).reduce((s: number, b: any) => s + (b.kwhTotal ?? 0), 0);
    });
    const avg = totals.reduce((s, v) => s + v, 0) / dates.length;
    if (avg === 0) return "-0%";
    const diff = ((totalKwhToday - avg) / avg) * 100;
    return diff <= 0 ? `${diff.toFixed(0)}%` : `+${diff.toFixed(0)}%`;
  }, [consumption, totalKwhToday]);

  // ── Active floor utility data (per-floor byZone rollup) ───────────────────
  const utilityData = useMemo(() => {
    const def = [
      { name: "HVAC", value: 0 }, { name: "Monitors", value: 0 },
      { name: "Lighting", value: 0 }, { name: "Printers", value: 0 },
    ];
    if (!consumption || !effectiveDs) return def;
    const floorData = consumption[effectiveDs]?.byBuilding?.[activeBuilding]?.byFloor?.[activeFloorConfig.floorKey]?.byZone;
    if (!floorData) return def;
    let hvac = 0, monitor = 0, light = 0, printer = 0;
    Object.values(floorData).forEach((z: any) => {
      const t = z.kwhByType;
      if (t) {
        hvac += t.hvac ?? 0;
        monitor += t.monitor ?? 0;
        light += t.light ?? 0;
        printer += t.printer ?? 0;
      }
    });
    return [
      { name: "HVAC", value: +hvac.toFixed(2) },
      { name: "Monitors", value: +monitor.toFixed(2) },
      { name: "Lighting", value: +light.toFixed(2) },
      { name: "Printers", value: +printer.toFixed(2) },
    ];
  }, [consumption, effectiveDs, activeBuilding, activeFloorConfig]);

  // ── Occupancy vs Load chart for active floor ──────────────────────────────
  const chartData = useMemo(() => {
    const def = Array.from({ length: 12 }, (_, i) => ({
      t: `${8 + Math.floor(i * 0.5)}:${i % 2 === 0 ? "00" : "30"}`,
      occupancy: 0,
      load: 0,
    }));
    if (!sensorLogs || !effectiveDs || !activeFloorConfig) return def;
    const timeSlots = new Set<string>();
    activeFloorConfig.zones.forEach((zoneId) => {
      const zoneLogs = sensorLogs[zoneId]?.[effectiveDs];
      if (zoneLogs) Object.keys(zoneLogs).forEach((t) => timeSlots.add(t));
    });
    if (timeSlots.size === 0) return def;
    return Array.from(timeSlots).sort().map((hhmm) => {
      let occupancy = 0, totalLoadW = 0;
      activeFloorConfig.zones.forEach((zoneId) => {
        const log = sensorLogs[zoneId]?.[effectiveDs]?.[hhmm];
        if (log) {
          const occ = log.occupancy ?? 0;
          occupancy += occ;
          const zoneMeta = zones?.[zoneId]?.meta ?? { capacity: 10 };
          const cap = zoneMeta.capacity ?? 10;
          const hvacW = occ > 0 ? 1800 : 120;
          const lightW = occ > 0 ? 196 : 8;
          const printerW = occ > 0 ? 150 : 8;
          const monitorW = occ * 32 + Math.max(0, cap - occ) * 2;
          totalLoadW += hvacW + lightW + printerW + monitorW;
        }
      });
      return {
        t: `${hhmm.slice(0, 2)}:${hhmm.slice(2)}`,
        occupancy,
        load: +(totalLoadW / 1000).toFixed(2),
      };
    });
  }, [sensorLogs, effectiveDs, activeFloorConfig, zones]);

  // ── Autonomous events from staff activity ────────────────────────────────
  const dynamicEvents = useMemo(() => {
    const def = [
      { title: `HVAC setback — ${activeFloorConfig?.company ?? ""}`, meta: "Predictive: comfort mode active", saving: "Optimal" },
      { title: "Lighting dimmed to 40%", meta: "Daylight harvest mode active", saving: "Active" },
    ];
    if (!staff) return def;
    const list: any[] = [];
    Object.entries(staff).forEach(([staffId, s]: [string, any]) => {
      if (s.profile?.buildingId !== activeBuilding || s.profile?.floorKey !== activeFloorConfig?.floorKey) return;
      const name = s.profile?.name || staffId;
      const lastSeen = s.status?.lastSeen;
      const present = s.status?.present;
      if (lastSeen && lastSeen.startsWith(effectiveDs)) {
        const hhmm = lastSeen.split(" ")[1];
        list.push({
          title: present ? `${name} checked in` : `${name} checked out`,
          meta: `${s.profile?.deskId || "N/A"} · ${activeFloorConfig?.company} · ${hhmm}`,
          saving: present ? "Present" : "Away",
          timeKey: lastSeen,
        });
      }
    });
    list.sort((a, b) => b.timeKey.localeCompare(a.timeKey));
    return list.length > 0 ? list.slice(0, 5) : def;
  }, [staff, effectiveDs, activeBuilding, activeFloorConfig]);

  if (authError) {
    return (
      <div className="min-h-screen grid place-items-center bg-background text-foreground font-sans p-6">
        <div className="max-w-md w-full border border-red-500/20 rounded-xl bg-red-950/10 p-6 shadow-2xl">
          <div className="flex items-center gap-3 text-red-500 font-semibold text-lg">
            <Radio className="h-5 w-5 animate-pulse" /> Authentication Setup Required
          </div>
          <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
            Firebase Realtime Database requires Anonymous Sign-In to be enabled.
          </p>
          <div className="mt-4 p-4 rounded-lg bg-background/50 border border-border/80 text-xs font-mono text-muted-foreground">
            <div className="text-teal font-semibold mb-1">Diagnostic:</div>
            <div>{authError}</div>
          </div>
          <button
            onClick={() => window.location.reload()}
            className="mt-5 w-full px-4 py-2 bg-teal text-background rounded-md text-xs font-semibold tracking-wide hover:bg-teal/80 transition-all font-mono"
          >
            RELOAD DASHBOARD
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-background text-teal font-mono">
        <div className="text-center">
          <div className="h-10 w-10 border-4 border-teal border-t-transparent rounded-full animate-spin mx-auto" />
          <div className="mt-4 text-xs tracking-widest uppercase animate-pulse">Initializing Digital Twin...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-foreground font-sans bg-background">
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link
        href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&family=JetBrains+Mono:wght@400;500&display=swap"
        rel="stylesheet"
      />

      <Navbar
        currentHhmm={currentHhmm}
        isLive={effectiveDs === currentDs}
        effectiveDs={effectiveDs}
        availableDates={availableDates}
        setSelectedDate={setSelectedDate}
        activeBuilding={activeBuilding}
        setActiveBuilding={(id) => {
          setActiveBuilding(id);
          setActiveFloor(1);
        }}
      />

      <main className="mx-auto max-w-[1600px] px-6 pb-10">
        <Hero />

        {/* Campus breadcrumb */}
        <CampusBreadcrumb building={activeBldg} floor={activeFloorConfig} />

        <div className="mt-4 grid grid-cols-12 gap-5">
          {/* Left — KPI + Building Selector + Floor Navigator */}
          <section className="col-span-12 lg:col-span-3 space-y-4">
            <CampusKpiCard
              totalOccupancy={totalOccupancy}
              totalKwhToday={totalKwhToday}
              baselineComparison={baselineComparison}
              buildingKwh={buildingKwh}
              dynamicBuildings={dynamicBuildings}
            />
            <BuildingSelector
              buildings={dynamicBuildings}
              activeBuilding={activeBuilding}
              setActiveBuilding={(id) => {
                setActiveBuilding(id);
                setActiveFloor(1);
              }}
            />
            <FloorNavigator
              building={activeBldg}
              activeFloor={activeFloor}
              setActiveFloor={setActiveFloor}
            />
          </section>
          {/* Center — 3D Campus Visualization */}
          <section className="col-span-12 lg:col-span-6">
            <CampusViz buildings={dynamicBuildings} />
          </section>
          {/* Right — Company Telemetry + Utility */}
          <section className="col-span-12 lg:col-span-3 space-y-4">
            <CompanyPanel floor={activeFloorConfig} building={activeBldg} zones={zones} />
            <UtilityPanel utilityData={utilityData} accentColor={activeBldg.accentColor} />
          </section>
        </div>

        {/* Charts row */}
        <div className="mt-5 grid grid-cols-12 gap-5">
          <div className="col-span-12 lg:col-span-8 panel p-5">
            <PanelHeader
              title="Occupancy vs. Load"
              subtitle={`${activeFloorConfig.company} — ${activeBldg.shortName} ${activeFloorConfig.name} · ${effectiveDs}`}
              icon={Wifi}
            />
            <div className="h-64 mt-3">
              <ResponsiveContainer>
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="occ" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="oklch(0.88 0.15 190)" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="oklch(0.88 0.15 190)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="load" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="oklch(0.82 0.14 90)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="oklch(0.82 0.14 90)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="oklch(0.35 0.03 215 / 0.3)" vertical={false} />
                  <XAxis dataKey="t" stroke="oklch(0.72 0.02 210)" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="oklch(0.72 0.02 210)" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: "oklch(0.19 0.025 220 / 0.95)",
                      border: "1px solid oklch(0.35 0.03 215)",
                      borderRadius: 8,
                      color: "white",
                    }}
                  />
                  <Area type="monotone" dataKey="occupancy" stroke="oklch(0.88 0.15 190)" strokeWidth={2} fill="url(#occ)" name="Occupants" />
                  <Area type="monotone" dataKey="load" stroke="oklch(0.82 0.14 90)" strokeWidth={2} fill="url(#load)" name="Load (kW)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="flex gap-6 mt-2 text-xs text-muted-foreground">
              <LegendDot color="oklch(0.88 0.15 190)" label="Wi-Fi occupancy" />
              <LegendDot color="oklch(0.82 0.14 90)" label="Total power load (kW)" />
            </div>
          </div>

          {/* Autonomous Events */}
          <div className="col-span-12 lg:col-span-4 panel p-5">
            <PanelHeader title="Autonomous Events" subtitle={`${activeFloorConfig.company} — last actions`} icon={Cpu} />
            <ul className="mt-4 space-y-3">
              {dynamicEvents.map((e, i) => (
                <li key={i} className="flex items-start gap-3 text-sm">
                  <div className="mt-1 h-2 w-2 rounded-full bg-teal pulse-dot flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-foreground/90 truncate">{e.title}</div>
                    <div className="text-xs text-muted-foreground font-mono truncate">{e.meta}</div>
                  </div>
                  <span
                    className={`text-xs font-mono flex-shrink-0 ${
                      e.saving === "Present" || e.saving === "Active" || e.saving === "Optimal"
                        ? "text-teal"
                        : "text-warning"
                    }`}
                  >
                    {e.saving}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Device grid */}
        <div className="mt-5">
          <DeviceGrid
            devices={devices}
            zones={zones}
            staff={staff}
            activeBuilding={activeBuilding}
            activeFloorKey={activeFloorConfig.floorKey}
          />
        </div>

        <Footer />
      </main>
    </div>
  );
}
