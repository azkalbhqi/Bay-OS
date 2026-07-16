import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { FLOORS } from "../data/floors";
import { useFirebaseData } from "../hooks/useFirebaseData";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid,
} from "recharts";
import { Activity, Building2, Cpu, Gauge, Lightbulb, Printer, Monitor, Wind, Thermometer, Zap, Wifi, Users, TrendingDown, Radio } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "BayOS — Autonomous Building Operating System" },
      { name: "description", content: "Occupant-centric building OS: event-driven HVAC, lighting, and workstation control powered by real-time telemetry and predictive behavioral modeling." },
      { property: "og:title", content: "BayOS — Autonomous Building OS" },
      { property: "og:description", content: "A responsive digital twin that eliminates energy waste from legacy schedule-based systems." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const [activeFloor, setActiveFloor] = useState(3);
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
    authError
  } = useFirebaseData();

  // Pick the effective date (user selection, latest cache date, or ticker date)
  const effectiveDs = useMemo(() => {
    return selectedDate || latestDateWithLogs || currentDs;
  }, [selectedDate, latestDateWithLogs, currentDs]);

  // Aggregate dynamic floor states to get the zones list first
  const dynamicFloors = useMemo(() => {
    return FLOORS.map((f) => {
      let totalTemp = 0;
      let totalOcc = 0;
      let zoneCount = 0;

      f.zones.forEach((zoneId) => {
        const zoneData = zones?.[zoneId];
        if (zoneData) {
          totalTemp += zoneData.liveSensors?.tempC ?? 22;
          totalOcc += zoneData.liveSensors?.occupancy ?? 0;
          zoneCount++;
        }
      });

      const avgTemp = zoneCount > 0 ? +(totalTemp / zoneCount).toFixed(1) : f.temp;
      const status = avgTemp > 24.5 || avgTemp < 19.5 ? "Warning" : "Optimal";

      return {
        ...f,
        temp: avgTemp,
        occ: totalOcc,
        status,
      };
    });
  }, [zones]);

  const active = useMemo(() => {
    return dynamicFloors.find((f) => f.id === activeFloor) || dynamicFloors[0];
  }, [dynamicFloors, activeFloor]);

  // Live total occupancy sum
  const totalOccupancy = useMemo(() => {
    if (!zones) return 0;
    return Object.values(zones).reduce((sum: number, z: any) => sum + (z.liveSensors?.occupancy ?? 0), 0);
  }, [zones]);

  // Live total energy consumed today across all zones
  const totalKwhToday = useMemo(() => {
    if (!consumption || !effectiveDs) return 0;
    const dailyData = consumption[effectiveDs]?.byZone;
    if (!dailyData) return 0;
    return Object.values(dailyData).reduce((sum: number, z: any) => sum + (z.kwhTotal ?? 0), 0);
  }, [consumption, effectiveDs]);

  // Dynamic baseline comparison: compares selected day's kWh to average of all historic dates in database
  const baselineComparison = useMemo(() => {
    if (!consumption || Object.keys(consumption).length === 0) return "-0%";
    const dates = Object.keys(consumption);
    const totals = dates.map(d => {
      const dailyData = consumption[d]?.byZone;
      if (!dailyData) return 0;
      return Object.values(dailyData).reduce((sum: number, z: any) => sum + (z.kwhTotal ?? 0), 0);
    });
    const avg = totals.reduce((s, v) => s + v, 0) / dates.length;
    if (avg === 0) return "-0%";

    const diffPercent = ((totalKwhToday - avg) / avg) * 100;
    return diffPercent <= 0 ? `${diffPercent.toFixed(0)}%` : `+${diffPercent.toFixed(0)}%`;
  }, [consumption, totalKwhToday]);

  // Cumulative daily utility breakdown
  const utilityData = useMemo(() => {
    const defaultData = [
      { name: "HVAC", value: 0 },
      { name: "Monitors", value: 0 },
      { name: "Lighting", value: 0 },
      { name: "Printers", value: 0 },
    ];
    if (!consumption || !effectiveDs) return defaultData;
    const dailyData = consumption[effectiveDs]?.byZone;
    if (!dailyData) return defaultData;

    let hvac = 0;
    let monitor = 0;
    let light = 0;
    let printer = 0;

    Object.values(dailyData).forEach((zoneConsumption: any) => {
      const breakdown = zoneConsumption.kwhByType;
      if (breakdown) {
        hvac += breakdown.hvac ?? 0;
        monitor += breakdown.monitor ?? 0;
        light += breakdown.light ?? 0;
        printer += breakdown.printer ?? 0;
      }
    });

    return [
      { name: "HVAC", value: +hvac.toFixed(2) },
      { name: "Monitors", value: +monitor.toFixed(2) },
      { name: "Lighting", value: +light.toFixed(2) },
      { name: "Printers", value: +printer.toFixed(2) },
    ];
  }, [consumption, effectiveDs]);

  // Occupancy vs Real Load chart history
  const chartData = useMemo(() => {
    const defaultChart = Array.from({ length: 12 }, (_, i) => ({
      t: `${8 + Math.floor(i * 0.5)}:${i % 2 === 0 ? "00" : "30"}`,
      occupancy: 0,
      load: 0,
    }));

    if (!sensorLogs || !effectiveDs || !active) return defaultChart;

    const timeSlots = new Set<string>();
    active.zones.forEach((zoneId) => {
      const zoneLogs = sensorLogs[zoneId]?.[effectiveDs];
      if (zoneLogs) {
        Object.keys(zoneLogs).forEach((t) => timeSlots.add(t));
      }
    });

    if (timeSlots.size === 0) return defaultChart;

    const sortedTimes = Array.from(timeSlots).sort();
    return sortedTimes.map((hhmm) => {
      let occupancy = 0;
      let totalLoadW = 0;

      active.zones.forEach((zoneId) => {
        const log = sensorLogs[zoneId]?.[effectiveDs]?.[hhmm];
        if (log) {
          const occCount = log.occupancy ?? 0;
          occupancy += occCount;

          // Estimate historical dynamic power based on the device config in the database:
          // HVAC: 1800W active, 120W standby
          const hvacW = occCount > 0 ? 1800 : 120;
          // Lighting: 196W active, 8W standby
          const lightW = occCount > 0 ? 196 : 8;
          // Printer: 150W average when occupied, 8W standby
          const printerW = occCount > 0 ? 150 : 8;
          // Monitors: 32W per active occupant, 2W standby for inactive workstations (capacity = 15, 12, etc.)
          const zoneMeta = zones?.[zoneId]?.meta || { capacity: 10 };
          const zoneCap = zoneMeta.capacity ?? 10;
          const monitorW = (occCount * 32) + (Math.max(0, zoneCap - occCount) * 2);

          totalLoadW += hvacW + lightW + printerW + monitorW;
        }
      });

      const formattedTime = `${hhmm.slice(0, 2)}:${hhmm.slice(2)}`;

      return {
        t: formattedTime,
        occupancy,
        load: +(totalLoadW / 1000).toFixed(2), // kW
      };
    });
  }, [sensorLogs, effectiveDs, active, zones]);

  // Autonomous event list
  const dynamicEvents = useMemo(() => {
    const defaultEvents = [
      { title: "HVAC setback — East wing, Floor 3", meta: "Predictive: comfort mode active", saving: "Optimal" },
      { title: "Lighting dimmed to 40% — Zone B", meta: "Daylight harvest mode active", saving: "Active" },
    ];
    
    // Scan staff statuses for active check-ins/outs
    if (!staff) return defaultEvents;

    const list: any[] = [];
    Object.entries(staff).forEach(([staffId, s]: [string, any]) => {
      const name = s.profile?.name || staffId;
      const lastSeen = s.status?.lastSeen;
      const present = s.status?.present;
      if (lastSeen && lastSeen.startsWith(effectiveDs)) {
        const hhmm = lastSeen.split(" ")[1];
        list.push({
          title: present ? `${name} checked in` : `${name} checked out`,
          meta: `At workstation ${s.profile?.deskId || "N/A"} · ${hhmm}`,
          saving: present ? "Present" : "Away",
          timeKey: lastSeen,
        });
      }
    });

    // Sort events latest first
    list.sort((a, b) => b.timeKey.localeCompare(a.timeKey));
    return list.length > 0 ? list.slice(0, 5) : defaultEvents;
  }, [staff, effectiveDs]);

  if (authError) {
    return (
      <div className="min-h-screen grid place-items-center bg-background text-foreground font-sans p-6">
        <div className="max-w-md w-full border border-red-500/20 rounded-xl bg-red-950/10 p-6 shadow-2xl">
          <div className="flex items-center gap-3 text-red-500 font-semibold text-lg">
            <Radio className="h-5 w-5 animate-pulse" /> Authentication Setup Required
          </div>
          
          <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
            The Firebase Realtime Database enforces secure read access. To load the digital twin, you must enable **Anonymous Sign-In** in the Firebase console.
          </p>

          <div className="mt-4 p-4 rounded-lg bg-background/50 border border-border/80 text-xs font-mono space-y-2 text-muted-foreground">
            <div className="text-teal font-semibold">Diagnostic Code:</div>
            <div>{authError}</div>
          </div>

          <div className="mt-5 space-y-3.5">
            <div className="text-xs font-semibold text-foreground uppercase tracking-wider">How to resolve:</div>
            <ol className="list-decimal list-inside text-xs text-muted-foreground space-y-2">
              <li>Open the <a href="https://console.firebase.google.com/" target="_blank" rel="noopener" className="text-teal underline hover:text-teal/80">Firebase Console</a>.</li>
              <li>Select your project (<span className="text-foreground">bay-os-b1c9d</span>).</li>
              <li>Go to <span className="text-foreground font-medium">Authentication</span> in the left sidebar menu.</li>
              <li>Click on the <span className="text-foreground font-medium">Sign-in method</span> tab at the top.</li>
              <li>Click <span className="text-foreground font-medium">Add new provider</span> and select <span className="text-foreground font-medium">Anonymous</span>.</li>
              <li>Toggle the switch to <span className="text-foreground font-medium">Enable</span> and click <span className="text-foreground">Save</span>.</li>
            </ol>
          </div>

          <div className="mt-6 text-center">
            <button 
              onClick={() => window.location.reload()} 
              className="px-4 py-2 bg-teal text-background rounded-md text-xs font-semibold tracking-wide hover:bg-teal/80 transition-all font-mono"
            >
              RELOAD DASHBOARD
            </button>
          </div>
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

      <TopBar 
        currentHhmm={currentHhmm} 
        isLive={effectiveDs === currentDs} 
        effectiveDs={effectiveDs}
        availableDates={availableDates}
        setSelectedDate={setSelectedDate}
      />

      <main className="mx-auto max-w-[1600px] px-6 pb-10">
        <Hero />

        <div className="mt-6 grid grid-cols-12 gap-5">
          {/* Left column */}
          <section className="col-span-12 lg:col-span-3 space-y-5">
            <KpiCard totalOccupancy={totalOccupancy} totalKwhToday={totalKwhToday} baselineComparison={baselineComparison} />
            <BuildingNavigator active={activeFloor} setActive={setActiveFloor} floors={dynamicFloors} />
          </section>

          {/* Center 3D */}
          <section className="col-span-12 lg:col-span-6">
            <BuildingViz active={activeFloor} floors={dynamicFloors} />
          </section>

          {/* Right telemetry */}
          <section className="col-span-12 lg:col-span-3 space-y-5">
            <TelemetryPanel floor={active} zones={zones} />
            <UtilityPanel utilityData={utilityData} />
          </section>
        </div>

        <div className="mt-5 grid grid-cols-12 gap-5">
          {/* Chart area */}
          <div className="col-span-12 lg:col-span-8 panel p-5">
            <PanelHeader
              title="Occupancy vs. Load"
              subtitle={`${active.name} — live Wi-Fi occupancy & total power load (showing ${effectiveDs})`}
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

          {/* Autonomous Event feed */}
          <div className="col-span-12 lg:col-span-4 panel p-5">
            <PanelHeader title="Autonomous Events" subtitle="Actions taken in the last hour" icon={Cpu} />
            <ul className="mt-4 space-y-3">
              {dynamicEvents.map((e, i) => (
                <li key={i} className="flex items-start gap-3 text-sm">
                  <div className="mt-1 h-2 w-2 rounded-full bg-teal pulse-dot" />
                  <div className="flex-1">
                    <div className="text-foreground/90">{e.title}</div>
                    <div className="text-xs text-muted-foreground font-mono">{e.meta}</div>
                  </div>
                  <span className={`text-xs font-mono ${e.saving === "Present" || e.saving === "Away" ? "text-teal" : "text-warning"}`}>{e.saving}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Dynamic Device status grid */}
        <div className="mt-5">
          <DeviceGrid devices={devices} zones={zones} staff={staff} />
        </div>

        <Footer />
      </main>
    </div>
  );
}

function TopBar({
  currentHhmm,
  isLive,
  effectiveDs,
  availableDates,
  setSelectedDate,
}: {
  currentHhmm: string;
  isLive: boolean;
  effectiveDs: string;
  availableDates: string[];
  setSelectedDate: (d: string) => void;
}) {
  return (
    <header className="sticky top-0 z-30 backdrop-blur bg-background/60 border-b border-border/60">
      <div className="mx-auto max-w-[1600px] px-6 h-14 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="relative h-8 w-8 rounded-md bg-teal/20 border border-teal/40 grid place-items-center">
            <div className="h-3 w-3 rounded-sm bg-teal shadow-[0_0_12px_var(--teal)]" />
          </div>
          <div className="font-display font-semibold tracking-tight">
            Bay<span className="text-teal">OS</span>
          </div>
          <span className="ml-3 text-xs text-muted-foreground font-mono hidden sm:block">
            v3.4 · {isLive ? "live mode" : "cached simulation"} · Sim Time: {currentHhmm}
          </span>
        </div>
        <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
          <a className="hover:text-foreground" href="#">Overview</a>
          <a className="hover:text-foreground" href="#">Buildings</a>
          <Link to="/workforce" className="hover:text-foreground">Workforce</Link>
          <a className="hover:text-foreground" href="#">Policies</a>
        </nav>
        <div className="flex items-center gap-3">
          <select 
            value={effectiveDs} 
            onChange={(e) => setSelectedDate(e.target.value)}
            className="bg-background/80 border border-border/60 rounded px-2.5 py-1 text-xs font-mono text-teal focus:outline-none"
          >
            {availableDates.map(d => (
              <option key={d} value={d} className="bg-popover text-foreground">{d}</option>
            ))}
          </select>
          <div className={`hidden sm:flex items-center gap-2 text-xs font-mono ${isLive ? "text-teal" : "text-amber-500"}`}>
            <Radio className="h-3.5 w-3.5 pulse-dot" /> {isLive ? "LIVE" : "SIMULATION"} · 350 Main St.
          </div>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <div className="pt-8 pb-2">
      <div className="text-xs font-mono text-teal uppercase tracking-[0.2em]">
        Occupant-centric · Event-driven · Autonomous
      </div>
      <h1 className="mt-3 font-display text-3xl md:text-4xl font-semibold tracking-tight max-w-3xl">
        The building operating system that reacts to <span className="text-teal text-glow">people</span>,
        not schedules.
      </h1>
      <p className="mt-3 text-sm md:text-base text-muted-foreground max-w-2xl">
        BayOS fuses IoT telemetry with predictive behavioral modeling to actively control HVAC,
        lighting, and workstations — a responsive digital twin that eliminates the energy waste
        of legacy, schedule-based systems.
      </p>
    </div>
  );
}

function KpiCard({ totalOccupancy, totalKwhToday, baselineComparison }: { totalOccupancy: number; totalKwhToday: number; baselineComparison: string }) {
  return (
    <div className="panel p-5">
      <div className="text-xs font-mono text-muted-foreground uppercase tracking-wider">
        BayOS · Campus Analytics
      </div>
      <div className="mt-3 text-sm text-muted-foreground">Total Energy Used Today</div>
      <div className="mt-1 font-display text-4xl font-semibold text-teal text-glow">
        {totalKwhToday.toFixed(2)} <span className="text-2xl text-muted-foreground font-sans">kWh</span>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        <MiniStat icon={Building2} label="Buildings" value="1" />
        <MiniStat icon={Users} label="Occupants" value={String(totalOccupancy)} />
        <MiniStat icon={TrendingDown} label="vs. baseline" value={baselineComparison} />
      </div>
    </div>
  );
}

function MiniStat({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="rounded-md border border-border/60 bg-background/40 p-2">
      <Icon className="h-3.5 w-3.5 text-teal mx-auto" />
      <div className="mt-1 font-mono text-sm text-foreground">{value}</div>
      <div className="text-[10px] text-muted-foreground uppercase tracking-wider">{label}</div>
    </div>
  );
}

function BuildingNavigator({
  active,
  setActive,
  floors,
}: {
  active: number;
  setActive: (n: number) => void;
  floors: typeof FLOORS;
}) {
  return (
    <div className="panel p-5">
      <PanelHeader title="Building Navigator" subtitle="350 Main St. · 3 floors" icon={Building2} />
      <div className="mt-3 space-y-2">
        {floors.map((f) => {
          const isActive = f.id === active;
          const isWarn = f.status === "Warning";
          return (
            <button
              key={f.id}
              onClick={() => setActive(f.id)}
              className={`w-full text-left rounded-lg border p-3 transition-all ${isActive
                  ? "border-teal/60 bg-teal/10 shadow-[var(--shadow-glow)]"
                  : "border-border/60 bg-background/40 hover:border-teal/30"
                }`}
            >
              <div className="flex items-center justify-between">
                <div className="font-medium text-sm">{f.name}</div>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-mono uppercase tracking-wider ${isWarn
                      ? "bg-warning/15 text-warning border border-warning/40"
                      : "bg-success/15 text-success border border-success/40"
                    }`}
                >
                  {f.status}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground font-mono">
                <span className="flex items-center gap-1">
                  <Thermometer className="h-3 w-3" /> {f.temp}°C
                </span>
                <span className="flex items-center gap-1">
                  <Users className="h-3 w-3" /> {f.occ} / {f.capacity}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function BuildingViz({ active, floors }: { active: number; floors: typeof FLOORS }) {
  const particles = useMemo(
    () =>
      floors.flatMap((f) =>
        Array.from({ length: f.id === active ? 60 : 26 }, () => ({
          floor: f.id,
          color: f.color,
          x: Math.random() * 100,
          y: Math.random() * 100,
          dx: (Math.random() - 0.5) * 30,
          dy: (Math.random() - 0.5) * 30,
          delay: Math.random() * 5,
        })),
      ),
    [active, floors],
  );

  return (
    <div className="panel p-5 h-full min-h-[560px] relative overflow-hidden">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs font-mono text-muted-foreground uppercase tracking-wider">
            BayOS · 350 Main St.
          </div>
          <div className="mt-1 font-display text-lg font-semibold">Energy Performance Dashboard</div>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-teal">
          <Activity className="h-3.5 w-3.5 pulse-dot" /> Digital Twin — Live
        </div>
      </div>

      <div className="scene mt-2 h-[440px] w-full grid place-items-center">
        <div className="building relative" style={{ width: 320, height: 320 }}>
          {/* base grid */}
          <div
            className="absolute grid-floor"
            style={{
              width: 520,
              height: 520,
              left: -100,
              top: -100,
              transform: "translateZ(-10px)",
              opacity: 0.4,
              maskImage: "radial-gradient(closest-side, black, transparent 80%)",
            }}
          />

          {/* Vertical wire edges */}
          {[
            [0, 0], [1, 0], [0, 1], [1, 1],
          ].map(([x, y], i) => (
            <div
              key={i}
              className="absolute"
              style={{
                left: x ? "100%" : 0,
                top: y ? "100%" : 0,
                width: 1,
                height: 300,
                background: "oklch(0.78 0.14 195 / 0.35)",
                transform: `translateZ(0) rotateX(-90deg) translateY(-150px)`,
                transformOrigin: "top",
              }}
            />
          ))}

          {floors.map((f, idx) => {
            const z = (idx - 1) * 90;
            const isActive = f.id === active;
            return (
              <div
                key={f.id}
                className="absolute inset-0"
                style={{ transform: `translateZ(${z}px)` }}
              >
                <div className={`floor-slab ${isActive ? "active" : ""}`} />
                <div className="floor-edge" />
                {/* particles */}
                {particles
                  .filter((p) => p.floor === f.id)
                  .map((p, i) => (
                    <span
                      key={i}
                      className="particle"
                      style={
                        {
                          left: `${p.x}%`,
                          top: `${p.y}%`,
                          color: f.color,
                          animationDelay: `${p.delay}s`,
                          ["--dx" as any]: `${p.dx}px`,
                          ["--dy" as any]: `${p.dy}px`,
                        } as React.CSSProperties
                      }
                    />
                  ))}
                {/* floor label */}
                <div
                  className="absolute -right-24 top-1/2 -translate-y-1/2 font-mono text-[10px] uppercase tracking-widest"
                  style={{
                    color: isActive ? "oklch(0.95 0.14 185)" : "oklch(0.72 0.02 210)",
                    transform: "rotateZ(32deg) rotateX(-58deg)",
                    transformOrigin: "left center",
                  }}
                >
                  {f.name} · {f.temp}°C
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between text-[11px] font-mono text-muted-foreground">
        <span>Orientation · N 32° W</span>
        <span className="text-teal">Active layer: Floor {active.id}</span>
        <span>Rotation · auto</span>
      </div>
    </div>
  );
}

function TelemetryPanel({ floor, zones }: { floor: typeof FLOORS[number]; zones: any }) {
  // Helper to resolve oklch temperature color based on value
  const getTempColor = (temp: number) => {
    if (temp < 20) return "radial-gradient(circle, oklch(0.58 0.18 245) 0%, oklch(0.2 0.03 220) 100%)";
    if (temp <= 22.5) return "radial-gradient(circle, oklch(0.75 0.14 195) 0%, oklch(0.2 0.03 220) 100%)";
    if (temp <= 24.5) return "radial-gradient(circle, oklch(0.8 0.13 90) 0%, oklch(0.2 0.03 220) 100%)";
    return "radial-gradient(circle, oklch(0.68 0.22 25) 0%, oklch(0.2 0.03 220) 100%)";
  };

  return (
    <div className="panel p-5">
      <PanelHeader
        title={`${floor.name}: Digital Twin Plan`}
        subtitle="Live Room Telemetry Heatmap"
        icon={Gauge}
      />
      <div className="mt-3 aspect-[16/10] rounded-md relative overflow-hidden border border-border/60 bg-background/20">
        
        {/* Floor layout representation */}
        {floor.id === 1 && (
          <div className="absolute inset-0 grid grid-cols-2 h-full w-full">
            {/* Zone B: Sales Bullpen (Left half) */}
            {(() => {
              const zoneData = zones?.["zoneB"];
              const s = zoneData?.liveSensors || { tempC: 23, humidity: 55, occupancy: 0, co2ppm: 400 };
              const meta = zoneData?.meta || { name: "Sales Bullpen", capacity: 12 };
              return (
                <div 
                  className="relative p-2 border-r border-border/60 transition-colors duration-500 flex flex-col justify-between"
                  style={{ background: getTempColor(s.tempC) }}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="font-display font-medium text-[11px] text-foreground tracking-tight block">{meta.name}</span>
                      <span className="text-[9px] text-muted-foreground font-mono">{s.occupancy} / {meta.capacity}</span>
                    </div>
                    {s.occupancy > 0 && <span className="h-2 w-2 rounded-full bg-teal pulse-dot mt-1" />}
                  </div>
                  <div className="font-mono text-[10px] text-glow text-foreground leading-snug">
                    <div className="text-sm font-semibold">{s.tempC}°C</div>
                    <div>{s.humidity}% RH</div>
                    <div>{s.co2ppm} ppm</div>
                  </div>
                </div>
              );
            })()}

            {/* Right column divided into Zone C and Zone E */}
            <div className="grid grid-rows-2 h-full">
              {/* Zone C: Ops Control Room (Top Right) */}
              {(() => {
                const zoneData = zones?.["zoneC"];
                const s = zoneData?.liveSensors || { tempC: 22, humidity: 55, occupancy: 0, co2ppm: 400 };
                const meta = zoneData?.meta || { name: "Ops Control", capacity: 8 };
                return (
                  <div 
                    className="relative p-2 border-b border-border/60 transition-colors duration-500 flex flex-col justify-between"
                    style={{ background: getTempColor(s.tempC) }}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="font-display font-medium text-[11px] text-foreground tracking-tight block">{meta.name}</span>
                        <span className="text-[9px] text-muted-foreground font-mono">{s.occupancy} / {meta.capacity}</span>
                      </div>
                      {s.occupancy > 0 && <span className="h-2 w-2 rounded-full bg-teal pulse-dot mt-1" />}
                    </div>
                    <div className="font-mono text-[9px] text-foreground leading-tight flex justify-between items-end">
                      <div>
                        <div>{s.tempC}°C</div>
                        <div>{s.humidity}% RH</div>
                      </div>
                      <div className="text-right">{s.co2ppm} ppm</div>
                    </div>
                  </div>
                );
              })()}

              {/* Zone E: Support Desk (Bottom Right) */}
              {(() => {
                const zoneData = zones?.["zoneE"];
                const s = zoneData?.liveSensors || { tempC: 22, humidity: 55, occupancy: 0, co2ppm: 400 };
                const meta = zoneData?.meta || { name: "Support Desk", capacity: 7 };
                return (
                  <div 
                    className="relative p-2 transition-colors duration-500 flex flex-col justify-between"
                    style={{ background: getTempColor(s.tempC) }}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="font-display font-medium text-[11px] text-foreground tracking-tight block">{meta.name}</span>
                        <span className="text-[9px] text-muted-foreground font-mono">{s.occupancy} / {meta.capacity}</span>
                      </div>
                      {s.occupancy > 0 && <span className="h-2 w-2 rounded-full bg-teal pulse-dot mt-1" />}
                    </div>
                    <div className="font-mono text-[9px] text-foreground leading-tight flex justify-between items-end">
                      <div>
                        <div>{s.tempC}°C</div>
                        <div>{s.humidity}% RH</div>
                      </div>
                      <div className="text-right">{s.co2ppm} ppm</div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {floor.id === 2 && (
          /* Zone A: Engineering Floor (Full floor) */
          (() => {
            const zoneData = zones?.["zoneA"];
            const s = zoneData?.liveSensors || { tempC: 21.5, humidity: 55, occupancy: 0, co2ppm: 400 };
            const meta = zoneData?.meta || { name: "Engineering Floor", capacity: 15 };
            return (
              <div 
                className="absolute inset-0 p-4 transition-colors duration-500 flex flex-col justify-between"
                style={{ background: getTempColor(s.tempC) }}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <span className="font-display font-medium text-sm text-foreground tracking-tight block">{meta.name}</span>
                    <span className="text-xs text-muted-foreground font-mono">{s.occupancy} / {meta.capacity} present</span>
                  </div>
                  {s.occupancy > 0 && <span className="h-2 w-2 rounded-full bg-teal pulse-dot" />}
                </div>
                <div className="flex items-baseline justify-between mt-8">
                  <div className="font-display text-3xl font-semibold text-foreground text-glow">{s.tempC}<span className="text-lg">°C</span></div>
                  <div className="font-mono text-xs text-muted-foreground text-right">
                    <div>Humidity: {s.humidity}%</div>
                    <div>CO₂: {s.co2ppm} ppm</div>
                    <div>Light: {s.lux} lux</div>
                  </div>
                </div>
              </div>
            );
          })()
        )}

        {floor.id === 3 && (
          /* Zone D: Design Studio (Full floor) */
          (() => {
            const zoneData = zones?.["zoneD"];
            const s = zoneData?.liveSensors || { tempC: 22.5, humidity: 55, occupancy: 0, co2ppm: 400 };
            const meta = zoneData?.meta || { name: "Design Studio", capacity: 8 };
            return (
              <div 
                className="absolute inset-0 p-4 transition-colors duration-500 flex flex-col justify-between"
                style={{ background: getTempColor(s.tempC) }}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <span className="font-display font-medium text-sm text-foreground tracking-tight block">{meta.name}</span>
                    <span className="text-xs text-muted-foreground font-mono">{s.occupancy} / {meta.capacity} present</span>
                  </div>
                  {s.occupancy > 0 && <span className="h-2 w-2 rounded-full bg-teal pulse-dot" />}
                </div>
                <div className="flex items-baseline justify-between mt-8">
                  <div className="font-display text-3xl font-semibold text-foreground text-glow">{s.tempC}<span className="text-lg">°C</span></div>
                  <div className="font-mono text-xs text-muted-foreground text-right">
                    <div>Humidity: {s.humidity}%</div>
                    <div>CO₂: {s.co2ppm} ppm</div>
                    <div>Light: {s.lux} lux</div>
                  </div>
                </div>
              </div>
            );
          })()
        )}
      </div>

      {/* Mini Legend */}
      <div className="mt-2 flex items-center justify-between text-[10px] font-mono text-muted-foreground">
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[oklch(0.58_0.18_245)]" />&lt;20°C</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[oklch(0.75_0.14_195)]" />21-22°C</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[oklch(0.8_0.13_90)]" />23-24°C</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[oklch(0.68_0.22_25)]" />&gt;24°C</span>
      </div>
    </div>
  );
}

function UtilityPanel({ utilityData }: { utilityData: any[] }) {
  return (
    <div className="panel p-5">
      <PanelHeader title="Energy Consumption by Utility" subtitle="Today's usage (kWh)" icon={Zap} />
      <div className="mt-3 h-40">
        <ResponsiveContainer>
          <BarChart data={utilityData} layout="vertical" margin={{ top: 5, right: 20, left: 0, bottom: 0 }}>
            <XAxis type="number" stroke="oklch(0.72 0.02 210)" fontSize={10} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey="name" stroke="oklch(0.72 0.02 210)" fontSize={11} tickLine={false} axisLine={false} width={60} />
            <Tooltip
              cursor={{ fill: "oklch(0.78 0.14 195 / 0.1)" }}
              contentStyle={{
                background: "oklch(0.19 0.025 220 / 0.95)",
                border: "1px solid oklch(0.35 0.03 215)",
                borderRadius: 8,
                color: "white",
              }}
            />
            <Bar dataKey="value" fill="oklch(0.78 0.14 195)" radius={[0, 6, 6, 0]} name="Consumption (kWh)" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function PanelHeader({ title, subtitle, icon: Icon }: { title: string; subtitle?: string; icon?: any }) {
  return (
    <div className="flex items-start gap-3">
      {Icon && (
        <div className="h-8 w-8 rounded-md border border-teal/30 bg-teal/10 grid place-items-center">
          <Icon className="h-4 w-4 text-teal" />
        </div>
      )}
      <div>
        <div className="font-display text-sm font-semibold tracking-tight">{title}</div>
        {subtitle && <div className="text-xs text-muted-foreground">{subtitle}</div>}
      </div>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className="h-2 w-2 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}

function Footer() {
  return (
    <footer className="mt-10 pt-6 border-t border-border/60 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-muted-foreground font-mono">
      <div>© BayOS · Autonomous Building Systems</div>
      <div className="flex items-center gap-4">
        <span className="flex items-center gap-1"><Radio className="h-3 w-3 text-teal pulse-dot" /> Telemetry OK</span>
        <span>Latency 12ms</span>
        <span>Uptime 99.999%</span>
      </div>
    </footer>
  );
}

/* 65 Devices Status Grid panel */
function DeviceGrid({ devices, zones, staff }: { devices: any; zones: any; staff: any }) {
  if (!devices || !zones || !staff) return null;

  // Group devices by type
  const majorDevices = useMemo(() => {
    const list: any[] = [];
    Object.entries(devices).forEach(([id, dev]: [string, any]) => {
      const type = dev.meta?.type;
      if (type !== "monitor") {
        list.push({
          id,
          name: id.replace("_", " ").toUpperCase(),
          zoneName: zones[dev.meta.zoneId]?.meta?.name || dev.meta.zoneId,
          type: dev.meta.type,
          power: dev.liveState?.powerW ?? 0,
          maxPower: dev.meta?.ratedWattage ?? 1000,
          status: dev.liveState?.status ?? "off",
          setpoint: dev.liveState?.setpoint ?? null,
        });
      }
    });
    return list;
  }, [devices, zones]);

  // Extract workstation monitors
  const monitorsList = useMemo(() => {
    const list: any[] = [];
    Object.entries(devices).forEach(([id, dev]: [string, any]) => {
      const type = dev.meta?.type;
      if (type === "monitor" && dev.meta.ownerStaffId) {
        const owner = staff[dev.meta.ownerStaffId];
        list.push({
          id,
          ownerName: owner?.profile?.name || "Vacant Desk",
          deskId: owner?.profile?.deskId || "N/A",
          dept: owner?.profile?.dept || "Unknown",
          status: dev.liveState?.status ?? "off",
          power: dev.liveState?.powerW ?? 0,
        });
      }
    });
    return list;
  }, [devices, staff]);

  return (
    <div className="panel p-5 grid grid-cols-12 gap-6">
      <div className="col-span-12">
        <PanelHeader title="Live Infrastructure Status" subtitle="Overview of all 65 building devices and workstation controllers" icon={Cpu} />
      </div>

      {/* Main utilities (HVAC, Lighting, Printers) */}
      <div className="col-span-12 lg:col-span-6 space-y-4">
        <div className="text-xs font-mono uppercase tracking-widest text-muted-foreground">HVAC, LIGHTING & UTILITIES (15)</div>
        <div className="max-h-[300px] overflow-y-auto space-y-2.5 pr-2">
          {majorDevices.map((d) => (
            <div key={d.id} className="flex items-center justify-between p-3 rounded-lg border border-border/50 bg-background/30 hover:border-border transition-all">
              <div className="flex items-center gap-3">
                <span className={`h-2.5 w-2.5 rounded-full ${
                  d.status === "on" || d.status === "active" ? "bg-teal pulse-dot" : 
                  d.status === "standby" || d.status === "idle" ? "bg-amber-500" : "bg-zinc-600"
                }`} />
                <div>
                  <div className="font-display font-medium text-xs text-foreground/90">{d.name}</div>
                  <div className="text-[10px] text-muted-foreground">{d.zoneName}</div>
                </div>
              </div>
              
              <div className="flex items-center gap-4 font-mono text-xs text-right">
                {d.setpoint && (
                  <div className="text-muted-foreground text-[10px]">
                    Setpoint: <span className="text-teal">{d.setpoint}°C</span>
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

      {/* Workstation Monitors Seating Chart Grid */}
      <div className="col-span-12 lg:col-span-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="text-xs font-mono uppercase tracking-widest text-muted-foreground">WORKSTATION POWER MATRIX (50 MONITORS)</div>
          <div className="flex gap-3 text-[9px] font-mono text-muted-foreground">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-teal" /> Active</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-amber-500" /> Standby</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-zinc-700" /> Off</span>
          </div>
        </div>

        <div className="grid grid-cols-10 gap-2 p-4 rounded-xl border border-border/50 bg-background/20 h-[300px] content-center">
          {monitorsList.map((m) => (
            <div
              key={m.id}
              className={`aspect-square rounded flex items-center justify-center border transition-all cursor-pointer group relative ${
                m.status === "on" || m.status === "active" ? "bg-teal/20 border-teal shadow-[0_0_6px_var(--teal-color)]" : 
                m.status === "standby" || m.status === "idle" ? "bg-amber-500/20 border-amber-500" : "bg-zinc-800/40 border-zinc-700/60"
              }`}
            >
              <Monitor className={`h-4.5 w-4.5 ${
                m.status === "on" || m.status === "active" ? "text-teal" : 
                m.status === "standby" || m.status === "idle" ? "text-amber-500" : "text-zinc-600"
              }`} />
              
              {/* Custom tooltip */}
              <div className="hidden group-hover:block absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-30 w-44 rounded-md border border-border bg-popover/95 backdrop-blur p-2.5 shadow-xl font-sans text-left pointer-events-none">
                <div className="font-display font-semibold text-[11px] text-foreground leading-tight">{m.ownerName}</div>
                <div className="text-[10px] text-muted-foreground mt-0.5">{m.deskId} · {m.dept}</div>
                <div className="border-t border-border/50 mt-1.5 pt-1.5 flex justify-between text-[10px] font-mono leading-none">
                  <span className="uppercase text-muted-foreground">{m.status}</span>
                  <span className="text-teal font-medium">{m.power}W</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
