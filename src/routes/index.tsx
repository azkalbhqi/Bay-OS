import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, useEffect } from "react";
import { BUILDINGS } from "../data/buildings";
import { useFirebaseData } from "../hooks/useFirebaseData";
import { useBayOSStore } from "../store/useBayOSStore";
import {
  AreaChart, Area, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid,
} from "recharts";
import {
  Cpu, Wifi, Radio, Search, Bell, Mail, LayoutDashboard, Building2,
  Calendar, TrendingUp, Users, Settings, HelpCircle, LogOut, ArrowRight,
  Clock, Play, Pause, RefreshCw, Eye, Sparkles, MapPin
} from "lucide-react";

// Components
import { BuildingBreadcrumb } from "../components/shared/BuildingBreadcrumb";
import { BuildingSelector } from "../components/panels/BuildingSelector";
import { FloorNavigator } from "../components/panels/FloorNavigator";
import { CampusViz } from "../components/campus/CampusViz";
import { CompanyPanel } from "../components/panels/CompanyPanel";
import { UtilityPanel } from "../components/panels/UtilityPanel";
import { DeviceGrid } from "../components/panels/DeviceGrid";
import { PanelHeader } from "../components/shared/PanelHeader";
import { LegendDot } from "../components/shared/LegendDot";
import { Footer } from "../components/shared/Footer";
import { Sidebar } from "../components/shared/Sidebar";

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

  // Search filter
  const [searchQuery, setSearchQuery] = useState("");

  // Live Timer State
  const [timeStr, setTimeStr] = useState("00:00:00");
  const [timerRunning, setTimerRunning] = useState(true);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      const now = new Date();
      setTimeStr(now.toLocaleTimeString([], { hour12: false }));
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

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
    () => latestDateWithLogs || currentDs,
    [latestDateWithLogs, currentDs]
  );

  // Dynamic building status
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

  // KPIs
  const liveOccupants = useMemo(() => {
    if (!staff) return [];
    const list: any[] = [];
    Object.entries(staff).forEach(([staffId, s]: [string, any]) => {
      if (
        s.profile?.buildingId === activeBuilding &&
        s.profile?.floorKey === activeFloorConfig?.floorKey &&
        s.status?.present
      ) {
        list.push({
          name: s.profile?.name || staffId,
          desk: s.profile?.deskId || "N/A",
          task: s.profile?.role || "Active on-site",
          status: "In Progress",
          avatar: s.profile?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(s.profile?.name || staffId)}&background=random`,
          lastSeen: s.status?.lastSeen,
        });
      }
    });
    list.sort((a, b) => b.lastSeen?.localeCompare(a.lastSeen || "") || 0);
    return list;
  }, [staff, activeBuilding, activeFloorConfig]);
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

  const buildingKwh = useMemo(() => {
    if (!consumption || !effectiveDs) return {} as Record<string, number>;
    const byBuilding = consumption[effectiveDs]?.byBuilding ?? {};
    const result: Record<string, number> = {};
    BUILDINGS.forEach((b) => {
      result[b.id] = +(byBuilding[b.id]?.kwhTotal ?? 0);
    });
    return result;
  }, [consumption, effectiveDs]);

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
    <div className="min-h-screen flex bg-[#f8fafc] text-[#0f172a] font-sans antialiased overflow-hidden">
      {/* 1. LEFT SIDEBAR */}
      <Sidebar activeTab="dashboard" />

      {/* RIGHT SIDE MAIN VIEWPORT CONTAINER */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden relative z-10">
        
        {/* 2. TOP HEADER BAR */}
        <header className="h-16 border-b border-[#e2e8f0] bg-white px-8 flex items-center justify-between shrink-0">
          
          {/* Top Search Input */}
          <div className="relative w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search zones, floors or tenants..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-12 py-2 rounded-xl bg-[#f8fafc] border border-[#e2e8f0] text-xs font-medium placeholder-slate-400 focus:outline-none focus:border-[#0d9488]"
            />
            <span className="absolute right-3 top-2 px-1.5 py-0.5 rounded bg-slate-200 border border-slate-300 text-slate-500 text-[9px] font-mono font-bold tracking-tight">
              ⌘F
            </span>
          </div>

          {/* User & Notification Controls */}
          <div className="flex items-center gap-4">
            <button className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-all relative">
              <Mail className="w-4.5 h-4.5" />
            </button>

            <button className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-all relative">
              <Bell className="w-4.5 h-4.5" />
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#0d9488] ring-2 ring-white" />
            </button>

            <div className="w-px h-6 bg-slate-200" />

            <div className="flex items-center gap-3">
              <img
                src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80"
                alt="Profile"
                className="w-9 h-9 rounded-full object-cover border border-[#0d9488]/40"
              />
              <div className="text-left">
                <div className="text-xs font-bold text-slate-900 leading-tight">Totok Michael</div>
                <div className="text-[10px] text-slate-400 font-mono mt-0.5 font-medium">tmichael20@mail.com</div>
              </div>
            </div>
          </div>
        </header>

        {/* 3. MAIN DASHBOARD CONTENT AREA */}
        <div className="flex-1 overflow-y-auto p-8 bg-[#f8fafc] space-y-6">
          
          {/* Dashboard Header Bar */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold font-display text-slate-900 tracking-tight">
                Dashboard
              </h2>
              <p className="text-xs text-slate-400 mt-1 font-medium">
                Monitor, manage, and optimize Marina Bay Finance Centre towers with ease.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                className="px-4.5 py-2 rounded-xl bg-[#0d9488] hover:bg-[#0f766e] text-white text-xs font-bold tracking-wide shadow-md shadow-[#0d9488]/20 transition-all active:scale-95 flex items-center gap-1"
              >
                <span>+ Add Tower</span>
              </button>
            </div>
          </div>

          {/* Row 1: KPI Cards */}
          <div className="grid grid-cols-4 gap-5">
            {/* Card 1: Green Gradient */}
            <div className="p-5 rounded-3xl bg-gradient-to-br from-[#0d9488] to-[#0f766e] text-white shadow-md relative overflow-hidden flex flex-col justify-between min-h-[140px] group">
              <div className="absolute top-0 right-0 w-24 h-24 bg-white/5 rounded-full blur-xl pointer-events-none" />
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-teal-100">
                  Total Energy Load
                </span>
                <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <div className="text-3xl font-bold font-display tracking-tight mt-3">
                {totalKwhToday.toFixed(1)} kWh
              </div>
              <div className="text-[10px] text-teal-200 font-medium flex items-center gap-1 mt-2">
                <span className="px-1.5 py-0.2 rounded bg-white/15">Active</span>
                <span>Increased from last month</span>
              </div>
            </div>

            {/* Card 2: Occupants */}
            <div className="p-5 rounded-3xl bg-white border border-[#e2e8f0] text-slate-800 shadow-2xs flex flex-col justify-between min-h-[140px] relative">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Active Occupants
                </span>
                <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <div className="text-3xl font-bold font-display tracking-tight text-slate-900 mt-3">
                {totalOccupancy}
              </div>
              <div className="text-[10px] text-slate-500 font-medium flex items-center gap-1 mt-2">
                <span className="px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                  Live
                </span>
                <span>Realtime check-in sessions</span>
              </div>
            </div>

            {/* Card 3: Online Devices */}
            <div className="p-5 rounded-3xl bg-white border border-[#e2e8f0] text-slate-800 shadow-2xs flex flex-col justify-between min-h-[140px] relative">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Telemetry Zones
                </span>
                <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600">
                  <Cpu className="w-4 h-4" />
                </div>
              </div>
              <div className="text-3xl font-bold font-display tracking-tight text-slate-900 mt-3">
                {Object.keys(zones || {}).length}
              </div>
              <div className="text-[10px] text-slate-500 font-medium flex items-center gap-1 mt-2">
                <span className="px-1.5 py-0.2 rounded bg-teal-50 text-[#0d9488] border border-teal-200 font-bold">
                  100%
                </span>
                <span>All sensors online & operational</span>
              </div>
            </div>

            {/* Card 4: Alerts */}
            <div className="p-5 rounded-3xl bg-white border border-[#e2e8f0] text-slate-800 shadow-2xs flex flex-col justify-between min-h-[140px] relative">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Comfort Alerts
                </span>
                <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600">
                  <Radio className="w-4 h-4" />
                </div>
              </div>
              <div className="text-3xl font-bold font-display tracking-tight text-slate-900 mt-3">
                0
              </div>
              <div className="text-[10px] text-slate-500 font-medium flex items-center gap-1 mt-2">
                <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-bold">
                  OK
                </span>
                <span>No active threshold overrides</span>
              </div>
            </div>
          </div>

          {/* Row 2: Building Selector, 3D Building View (CampusViz), and Tenant Panel (FRONT AND CENTER) */}
          <div className="grid grid-cols-12 gap-5 items-stretch">
            {/* Left Card: Building Selector & Floor Navigator */}
            <div className="col-span-12 lg:col-span-3 flex flex-col gap-4">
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
            </div>

            {/* Center Card: 3D Towers Building Visualizer (CampusViz) */}
            <div className="col-span-12 lg:col-span-6 bg-white border border-[#e2e8f0] p-5 rounded-3xl shadow-2xs flex flex-col justify-between min-h-[420px] relative">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#0d9488] flex items-center justify-center">
                    <Building2 className="w-4.5 h-4.5" />
                  </div>
                  <span className="text-xs font-bold text-slate-900 font-display">
                    {activeBldg.name} 3D Digital Twin
                  </span>
                </div>
                <span className="text-[10px] font-mono bg-teal-50 text-[#0d9488] border border-teal-200 px-2 py-0.5 rounded-full font-bold">
                  Active Floor: {activeFloorConfig.name}
                </span>
              </div>
              <div className="flex-1 w-full relative min-h-[340px]">
                <CampusViz buildings={dynamicBuildings} />
              </div>
            </div>

            {/* Right Card: Tenant Panel & Utility details */}
            <div className="col-span-12 lg:col-span-3 flex flex-col gap-4">
              <CompanyPanel floor={activeFloorConfig} building={activeBldg} zones={zones} />
              <UtilityPanel utilityData={utilityData} accentColor={activeBldg.accentColor} />
            </div>
          </div>

          {/* Row 3: Team Collaboration, Progress, Time Tracker */}
          <div className="grid grid-cols-12 gap-5">
            {/* Team Collaboration: Checked-In Occupants */}
            <div className="col-span-12 lg:col-span-5 p-6 bg-white border border-[#e2e8f0] rounded-3xl shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Active Occupants</h3>
                  <p className="text-[10px] text-slate-400">Live workstation presence on active floor</p>
                </div>
                <button className="px-3 py-1.5 rounded-full border border-slate-200 text-slate-700 text-[10px] font-bold font-mono hover:bg-slate-50">
                  + Add Member
                </button>
              </div>

              <div className="space-y-3">
                {liveOccupants.length > 0 ? (
                  liveOccupants.slice(0, 5).map((col, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs border-b border-slate-100 pb-2 last:border-0 last:pb-0">
                      <div className="flex items-center gap-3">
                        <img src={col.avatar} alt={col.name} className="w-7 h-7 rounded-full object-cover border border-slate-200" />
                        <div>
                          <div className="font-bold text-slate-900">{col.name}</div>
                          <div className="text-[9px] font-mono text-slate-400 mt-0.5">{col.task} · {col.desk}</div>
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold ${
                        col.status === "Completed" 
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : col.status === "In Progress"
                          ? "bg-teal-50 text-teal-700 border border-teal-200"
                          : "bg-amber-50 text-amber-700 border border-amber-200"
                      }`}>
                        {col.status}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="text-xs text-slate-500 italic py-4 text-center">No active occupants on this floor.</div>
                )}
              </div>
            </div>

            {/* Portfolio Eco Target Progress Gauge */}
            <div className="col-span-12 lg:col-span-4 p-6 bg-white border border-[#e2e8f0] rounded-3xl shadow-2xs flex flex-col">
              <div className="text-left mb-2">
                <h3 className="text-sm font-bold text-slate-900 font-display">Carbon Target Progress</h3>
                <p className="text-[10px] text-slate-400">Eco-efficiency goals checklist progress</p>
              </div>

              {/* Half-circle gauge */}
              <div className="flex-1 flex flex-col items-center justify-center py-2">
                <div className="relative w-52 h-32">
                  <svg viewBox="0 0 200 110" className="w-full h-full overflow-visible">
                    {/* Background track (half circle) */}
                    <path
                      d="M 20 100 A 80 80 0 0 1 180 100"
                      fill="none"
                      stroke="#f1f5f9"
                      strokeWidth="14"
                      strokeLinecap="round"
                    />
                    {/* Progress arc — 72% */}
                    <path
                      d="M 20 100 A 80 80 0 0 1 180 100"
                      fill="none"
                      stroke="url(#gaugeGrad)"
                      strokeWidth="14"
                      strokeLinecap="round"
                      strokeDasharray="251.3"
                      strokeDashoffset={251.3 * (1 - 0.72)}
                      className="transition-all duration-1000"
                    />
                    <defs>
                      <linearGradient id="gaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#2dd4bf" />
                        <stop offset="100%" stopColor="#0d9488" />
                      </linearGradient>
                    </defs>
                    {/* Needle dot at end of progress */}
                    <circle
                      cx={100 + 80 * Math.cos(Math.PI - Math.PI * 0.72)}
                      cy={100 - 80 * Math.sin(Math.PI * 0.72)}
                      r="7"
                      fill="#0d9488"
                      stroke="white"
                      strokeWidth="2.5"
                    />
                  </svg>
                  {/* Center label */}
                  <div className="absolute bottom-0 left-0 right-0 flex flex-col items-center">
                    <span className="text-2xl font-bold font-display text-slate-900 tracking-tight leading-none">72%</span>
                    <span className="text-[9px] font-mono text-slate-400 font-bold uppercase tracking-wider mt-0.5">Target Met</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-around text-[10px] font-mono text-slate-500 font-bold pt-3 border-t border-slate-100">
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#0d9488]" /> Saved</span>
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-slate-300" /> Pending</span>
              </div>
            </div>

            {/* Portfolio Time Tracker Card */}
            <div className="col-span-12 lg:col-span-3 p-6 bg-gradient-to-br from-[#0f172a] to-[#0d9488] text-white rounded-3xl shadow-xl flex flex-col justify-between min-h-[220px] relative overflow-hidden group">
              <div className="absolute inset-0 opacity-15 pointer-events-none">
                <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                  <path d="M0,50 Q25,70 50,50 T100,50 L100,100 L0,100 Z" fill="#2dd4bf" />
                  <path d="M0,60 Q25,80 50,60 T100,60 L100,100 L0,100 Z" fill="#0d9488" />
                </svg>
              </div>

              <div>
                <span className="text-[10px] font-mono text-teal-200 uppercase font-bold tracking-widest">
                  Live Telemetry Run Clock
                </span>
                <h4 className="text-3xl font-mono font-extrabold text-teal-300 tracking-tight mt-4">
                  {timeStr}
                </h4>
              </div>

              <div className="flex items-center gap-3 pt-2 relative z-10">
                <button
                  onClick={() => setTimerRunning(!timerRunning)}
                  className="w-10 h-10 rounded-full bg-white text-slate-900 grid place-items-center hover:scale-105 active:scale-95 transition-all shadow-md"
                >
                  {timerRunning ? <Pause className="w-4.5 h-4.5" /> : <Play className="w-4.5 h-4.5" />}
                </button>
                <button
                  onClick={() => setTimeStr("00:00:00")}
                  className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white grid place-items-center hover:scale-105 active:scale-95 transition-all"
                >
                  <RefreshCw className="w-4.5 h-4.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Row 4: Occupancy vs Load and Activity Logs */}
          <div className="grid grid-cols-12 gap-5">
            {/* Occupancy and load sensor chart */}
            <div className="col-span-12 lg:col-span-8 p-6 bg-white border border-[#e2e8f0] rounded-3xl shadow-2xs">
              <PanelHeader
                title="Live Telemetry: Occupancy vs. Load"
                subtitle={`${activeFloorConfig.company} — ${activeBldg.shortName} ${activeFloorConfig.name} · ${effectiveDs}`}
                icon={Wifi}
              />
              <div className="h-64 mt-3">
                <ResponsiveContainer>
                  <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="occ" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0d9488" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="#0d9488" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="load" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.2} />
                        <stop offset="100%" stopColor="#f59e0b" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="t" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        background: "#0f172a",
                        border: "none",
                        borderRadius: 8,
                        color: "white",
                      }}
                    />
                    <Area type="monotone" dataKey="occupancy" stroke="#0d9488" strokeWidth={2} fill="url(#occ)" name="Occupants" />
                    <Area type="monotone" dataKey="load" stroke="#f59e0b" strokeWidth={2} fill="url(#load)" name="Load (kW)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Dynamic activity feed logs */}
            <div className="col-span-12 lg:col-span-4 p-6 bg-white border border-[#e2e8f0] rounded-3xl shadow-2xs">
              <PanelHeader title="Autonomous Event Logs" subtitle="Last detected actions" icon={Cpu} />
              <ul className="mt-4 space-y-3">
                {dynamicEvents.map((e, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm border-b border-slate-50 pb-2.5 last:border-0 last:pb-0">
                    <div className="mt-1 h-2 w-2 rounded-full bg-teal-600 pulse-dot flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="text-slate-800 font-bold text-xs truncate">{e.title}</div>
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5 truncate">{e.meta}</div>
                    </div>
                    <span className={`text-[10px] font-mono font-bold flex-shrink-0 ${
                      e.saving === "Present" || e.saving === "Active" || e.saving === "Optimal"
                        ? "text-[#0d9488]"
                        : "text-amber-600"
                    }`}>
                      {e.saving}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Device Controls Grid */}
          <div className="p-6 bg-white border border-[#e2e8f0] rounded-3xl shadow-2xs">
            <DeviceGrid
              devices={devices}
              zones={zones}
              staff={staff}
              activeBuilding={activeBuilding}
              activeFloorKey={activeFloorConfig.floorKey}
            />
          </div>

          <Footer />
        </div>
      </div>
    </div>
  );
}
