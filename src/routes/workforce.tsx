import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useFirebaseData } from "../hooks/useFirebaseData";
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  LineChart, Line,
} from "recharts";
import { TrendingUp, Radio, Search, Building2, ChevronRight, Zap, Activity, Users } from "lucide-react";
import { buildBuildingsFromZones, BuildingConfig, FloorConfig } from "../data/buildings";
import { Navbar } from "../components/shared/Navbar";
import { Sidebar } from "../components/shared/Sidebar";

export const Route = createFileRoute("/workforce")({
  head: () => ({
    meta: [
      { title: "Workforce & Seating Analytics — BayOS" },
      { name: "description", content: "Group-wide workforce directories, occupant seating distribution, and per-company leaderboard statistics." },
      { property: "og:title", content: "Workforce Analytics — BayOS" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: WorkforcePage,
});

// Mapping department key to display label + color
const DEPT_METADATA: Record<string, { label: string; color: string }> = {
  engineering: { label: "Engineering", color: "oklch(0.72 0.14 220)" },
  sales:       { label: "Sales",       color: "oklch(0.78 0.14 195)" },
  ops:         { label: "Operations",  color: "oklch(0.62 0.16 270)" },
  design:      { label: "Design",      color: "oklch(0.88 0.15 190)" },
  logistics:   { label: "Logistics",   color: "oklch(0.84 0.18 60)"  },
  fintech:     { label: "FinTech",     color: "oklch(0.80 0.16 50)"  },
  medical:     { label: "MedData",     color: "oklch(0.76 0.15 45)"  },
  ai:          { label: "CloudScale",  color: "oklch(0.72 0.13 40)"  },
  research:    { label: "Research",    color: "oklch(0.76 0.19 325)" },
};

function WorkforcePage() {
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"all" | "bldg-a" | "bldg-b" | "bldg-c">("all");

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
  } = useFirebaseData();

  const effectiveDs = useMemo(() => {
    return selectedDate || latestDateWithLogs || currentDs;
  }, [selectedDate, latestDateWithLogs, currentDs]);

  const buildings = useMemo(() => buildBuildingsFromZones(zones), [zones]);

  // 1. Process metadata counts for filtering
  const activeBldgConfig = useMemo(() => {
    if (activeTab === "all") return null;
    return buildings.find((b) => b.id === activeTab) || null;
  }, [activeTab, buildings]);

  // 2. Computed analytics metrics depending on active tab ("all" or specific building)
  const processedData = useMemo(() => {
    if (!staff || !zones) {
      return {
        totalOnSite: 0,
        capacity: 0,
        positionsList: [],
        consumptionByDept: [],
        loadTrend: [],
        totalKwh: 0,
        savingsMwh: "0.00",
      };
    }

    // Filter staff & zones depending on activeTab
    const filteredStaffList = Object.entries(staff).filter(([_, s]: [string, any]) => {
      if (activeTab === "all") return true;
      return s.profile?.buildingId === activeTab;
    });

    const totalCapacity = filteredStaffList.length;

    let onSite = 0;
    const deptOnSiteCounts: Record<string, number> = {};
    const deptKwhTotals: Record<string, number> = {};
    const deptHeadcounts: Record<string, number> = {};

    filteredStaffList.forEach(([staffId, s]: [string, any]) => {
      const dept = s.profile?.dept || "other";
      deptHeadcounts[dept] = (deptHeadcounts[dept] ?? 0) + 1;

      if (s.status?.present) {
        onSite++;
        deptOnSiteCounts[dept] = (deptOnSiteCounts[dept] ?? 0) + 1;
      }
    });

    // Sub-select daily consumption
    const dailyStaffKwh = consumption?.[effectiveDs]?.byStaff || {};
    filteredStaffList.forEach(([staffId, s]: [string, any]) => {
      const dept = s.profile?.dept || "other";
      const kwh = dailyStaffKwh[staffId]?.kwhAttributed ?? 0;
      deptKwhTotals[dept] = (deptKwhTotals[dept] ?? 0) + kwh;
    });

    const totalKwh = Object.values(deptKwhTotals).reduce((sum, v) => sum + v, 0);

    // Dynamic savings calculator: sum daily ratings against baseline capacities
    let totalSavingsKwh = 0;
    if (consumption) {
      Object.keys(consumption).forEach((d) => {
        const byBuilding = consumption[d]?.byBuilding;
        if (!byBuilding) return;

        let dayTotal = 0;
        if (activeTab === "all") {
          dayTotal = Object.values(byBuilding).reduce((s: number, b: any) => s + (b.kwhTotal ?? 0), 0);
        } else {
          dayTotal = byBuilding[activeTab]?.kwhTotal ?? 0;
        }

        // Baseline draws: 150 kWh baseline per building per day
        const baseline = activeTab === "all" ? 450 : 150;
        const daySavings = Math.max(0, baseline - dayTotal);
        totalSavingsKwh += daySavings;
      });
    }
    const savingsMwh = (totalSavingsKwh / 1000).toFixed(2);

    // Positions mapping
    const positionsList = Object.entries(DEPT_METADATA)
      .map(([deptKey, meta]) => {
        const count = deptOnSiteCounts[deptKey] ?? 0;
        return {
          name: meta.label,
          count,
          value: onSite > 0 ? +((count / onSite) * 100).toFixed(1) : 0,
          color: meta.color,
        };
      })
      .filter((p) => p.count > 0 || (activeTab === "all" && deptHeadcounts[p.name.toLowerCase()] > 0));

    // Consumption list mapping
    const consumptionByDept = Object.entries(DEPT_METADATA)
      .map(([deptKey, meta]) => {
        const kwh = deptKwhTotals[deptKey] ?? 0;
        return {
          name: meta.label,
          kwh: +kwh.toFixed(1),
          share: totalKwh > 0 ? Math.round((kwh / totalKwh) * 100) : 0,
          color: meta.color,
        };
      })
      .filter((c) => c.kwh > 0);

    // Hourly load trend calculation
    const hoursList = ["0800", "0900", "1000", "1100", "1200", "1300", "1400", "1500", "1600", "1700", "1800"];
    const trend = hoursList.map((hhmm) => {
      const hourTrend: any = { t: `${hhmm.slice(0, 2)}:00` };

      if (activeTab === "all") {
        // Mode 1: Group by Building total load
        buildings.forEach((bldg) => {
          let bldgPowerW = 0;
          bldg.floors.forEach((f) => {
            f.zones.forEach((zoneId) => {
              const log = sensorLogs[zoneId]?.[effectiveDs]?.[hhmm];
              if (log) {
                const occ = log.occupancy ?? 0;
                const hvac = occ > 0 ? 1800 : 120;
                const lights = occ > 0 ? 196 : 8;
                const monitors = occ * 32;
                const printer = occ > 0 ? 150 : 8;
                bldgPowerW += hvac + lights + monitors + printer;
              }
            });
          });
          hourTrend[bldg.shortName] = Math.round(bldgPowerW);
        });
      } else {
        // Mode 2: Group by Floor total load in this active building
        const activeBldg = buildings.find((b) => b.id === activeTab);
        if (activeBldg) {
          activeBldg.floors.forEach((floor) => {
            let floorPowerW = 0;
            floor.zones.forEach((zoneId) => {
              const log = sensorLogs[zoneId]?.[effectiveDs]?.[hhmm];
              if (log) {
                const occ = log.occupancy ?? 0;
                const hvac = occ > 0 ? 1800 : 120;
                const lights = occ > 0 ? 196 : 8;
                const monitors = occ * 32;
                const printer = occ > 0 ? 150 : 8;
                floorPowerW += hvac + lights + monitors + printer;
              }
            });
            hourTrend[floor.name] = Math.round(floorPowerW);
          });
        }
      }
      return hourTrend;
    });

    return {
      totalOnSite: onSite,
      capacity: totalCapacity,
      positionsList,
      consumptionByDept,
      loadTrend: trend,
      totalKwh: +totalKwh.toFixed(1),
      savingsMwh,
    };
  }, [staff, zones, consumption, sensorLogs, effectiveDs, activeTab]);

  // 3. Dynamic Floor Leaderboard
  // Calculates the energy efficiency ranking of the floors/companies
  const floorLeaderboard = useMemo(() => {
    if (!consumption || !effectiveDs) return [];
    const dateData = consumption[effectiveDs] ?? {};
    const byBuilding = dateData.byBuilding ?? {};

    const list: {
      rank: number;
      buildingName: string;
      floorName: string;
      company: string;
      kwh: number;
      color: string;
      occ: number;
      efficiency: number; // kWh per occupant
    }[] = [];

    buildings.forEach((bldg) => {
      // Filter if viewing a specific building
      if (activeTab !== "all" && bldg.id !== activeTab) return;

      bldg.floors.forEach((floor) => {
        const floorKwh = byBuilding[bldg.id]?.byFloor?.[floor.floorKey]?.kwhTotal ?? 0;

        // Calculate live occupants count on this floor
        let liveOcc = 0;
        floor.zones.forEach((zoneId) => {
          liveOcc += zones?.[zoneId]?.liveSensors?.occupancy ?? 0;
        });

        // Efficiency metric (kWh / occupant) — handle edge case where occupancy is 0
        const eff = liveOcc > 0 ? +(floorKwh / liveOcc).toFixed(2) : 0;

        list.push({
          rank: 0, // Assigned below after sorting
          buildingName: bldg.shortName,
          floorName: floor.name,
          company: floor.company,
          kwh: +floorKwh.toFixed(1),
          color: floor.color,
          occ: liveOcc,
          efficiency: eff,
        });
      });
    });

    // Sort by lower kWh first (efficiency goal)
    list.sort((a, b) => a.kwh - b.kwh);
    list.forEach((item, idx) => {
      item.rank = idx + 1;
    });

    return list;
  }, [consumption, zones, effectiveDs, activeTab]);

  // 4. Seating & Presence Directory list
  const presenceDirectory = useMemo(() => {
    if (!staff) return [];
    const list = Object.entries(staff).map(([id, s]: [string, any]) => {
      const bldg = buildings.find((b) => b.id === s.profile?.buildingId);
      const floor = bldg?.floors.find((f) => f.floorKey === s.profile?.floorKey);
      return {
        id,
        name: s.profile?.name || id,
        email: s.profile?.email || "N/A",
        dept: s.profile?.role || "Unknown",
        buildingName: bldg?.shortName || "Unknown",
        floorName: floor?.name || "N/A",
        deskId: s.profile?.deskId || "N/A",
        present: s.status?.present ?? false,
        lastSeen: s.status?.lastSeen || "N/A",
        buildingId: s.profile?.buildingId || "",
      };
    });

    // Filter by building tab
    const tabFiltered = list.filter((s) => {
      if (activeTab === "all") return true;
      return s.buildingId === activeTab;
    });

    // Filter by search query
    if (!searchQuery) return tabFiltered;
    const q = searchQuery.toLowerCase();
    return tabFiltered.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.dept.toLowerCase().includes(q) ||
        s.deskId.toLowerCase().includes(q) ||
        s.floorName.toLowerCase().includes(q) ||
        s.buildingName.toLowerCase().includes(q)
    );
  }, [staff, searchQuery, activeTab]);

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-background text-teal font-mono">
        <div className="text-center">
          <div className="h-10 w-10 border-4 border-teal border-t-transparent rounded-full animate-spin mx-auto" />
          <div className="mt-4 text-xs tracking-widest uppercase animate-pulse">Initializing Directory...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex font-sans text-foreground bg-background overflow-hidden">
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link
        href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&family=JetBrains+Mono:wght@400;500&display=swap"
        rel="stylesheet"
      />
      <Sidebar activeTab="workforce" />

      <div className="flex-1 flex flex-col h-screen overflow-hidden relative z-10">
        <Navbar
          currentHhmm={currentHhmm}
          isLive={effectiveDs === currentDs}
          effectiveDs={effectiveDs}
          availableDates={availableDates}
          setSelectedDate={setSelectedDate}
        />

        <main className="flex-1 overflow-y-auto mx-auto w-full max-w-[1600px] px-6 py-8">
          {/* Main Tab Switcher */}
        <div className="flex items-center justify-between border-b border-border/60 pb-4 mb-6">
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab("all")}
              className={`px-4 py-2 rounded-lg text-xs font-mono font-medium transition-all flex items-center gap-2 border ${
                activeTab === "all"
                  ? "bg-teal/15 text-teal border-teal/40 shadow-[0_0_15px_-3px_var(--teal)]"
                  : "bg-background/20 text-muted-foreground border-border/50 hover:border-border"
              }`}
            >
              <Building2 className="h-3.5 w-3.5" /> All Buildings
            </button>
            <span className="h-8 w-px bg-border/50 align-self-center mx-1" />
            {buildings.map((b) => (
              <button
                key={b.id}
                onClick={() => setActiveTab(b.id as any)}
                className={`px-4 py-2 rounded-lg text-xs font-mono font-medium transition-all flex items-center gap-2 border ${
                  activeTab === b.id
                    ? "bg-teal/15 text-teal border-teal/40"
                    : "bg-background/20 text-muted-foreground border-border/50 hover:border-border"
                }`}
                style={{
                  color: activeTab === b.id ? b.accentColor : undefined,
                  borderColor: activeTab === b.id ? `${b.accentColor}60` : undefined,
                  boxShadow: activeTab === b.id ? `0 0 15px -3px ${b.accentColor}33` : undefined,
                }}
              >
                <Building2 className="h-3.5 w-3.5" style={{ color: b.accentColor }} />
                {b.shortName}
              </button>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-2 text-xs font-mono text-muted-foreground">
            <span>Viewing:</span>
            <span className="text-foreground font-semibold">
              {activeTab === "all" ? "All Buildings (3 Towers)" : activeBldgConfig?.name}
            </span>
          </div>
        </div>

        {/* Hero KPIs */}
        <div className="grid grid-cols-12 gap-5">
          <div className="col-span-12 md:col-span-6 lg:col-span-3 panel p-6 relative overflow-hidden">
            <div className="text-xs font-mono text-muted-foreground uppercase tracking-widest">
              In the building now
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <div className="font-display text-7xl font-semibold text-teal text-glow leading-none">
                {processedData.totalOnSite}
              </div>
              <div className="text-2xl text-muted-foreground font-mono">
                / {processedData.capacity}
              </div>
            </div>
            <div className="mt-2 text-sm text-muted-foreground">
              {activeTab === "all" ? "Employees on site today" : `${activeBldgConfig?.shortName} employees`}
            </div>
            <div className="mt-5 h-2 rounded-full bg-background/60 border border-border overflow-hidden">
              <div
                className="h-full transition-all duration-500"
                style={{
                  width: `${
                    processedData.capacity > 0 ? (processedData.totalOnSite / processedData.capacity) * 100 : 0
                  }%`,
                  background:
                    activeTab === "all"
                      ? "linear-gradient(90deg, oklch(0.78 0.14 195), oklch(0.9 0.14 185))"
                      : `linear-gradient(90deg, ${activeBldgConfig?.accentColor}, oklch(0.985 0.005 200))`,
                  boxShadow: `0 0 20px ${
                    activeTab === "all" ? "oklch(0.85 0.16 190 / 0.6)" : `${activeBldgConfig?.accentColor}60`
                  }`,
                }}
              />
            </div>
            <div className="mt-1 flex justify-between text-[10px] font-mono text-muted-foreground">
              <span>
                {processedData.capacity > 0
                  ? Math.round((processedData.totalOnSite / processedData.capacity) * 100)
                  : 0}
                % occupancy
              </span>
              <span>capacity {processedData.capacity}</span>
            </div>
            <Users className="absolute -right-4 -bottom-4 h-32 w-32 text-teal/5" />
          </div>
          <StatCard
            icon={Zap}
            label="Attributed Daily Load"
            value={`${processedData.totalKwh}`}
            unit="kWh"
            hint={activeTab === "all" ? "Attributed total load today" : `Attributed ${activeBldgConfig?.shortName} load`}
            accentColor={activeBldgConfig?.accentColor}
          />
          <StatCard
            icon={TrendingUp}
            label="Per-capita Draw"
            value={`${
              processedData.totalOnSite > 0 ? (processedData.totalKwh / processedData.totalOnSite).toFixed(2) : "0.00"
            }`}
            unit="kWh/person"
            hint="Compared to group standard"
            tone="success"
            accentColor={activeBldgConfig?.accentColor}
          />
          <StatCard
            icon={Activity}
            label="Autonomous savings"
            value={processedData.savingsMwh}
            unit="MWh"
            hint="Virtual total calculated from logs"
            accentColor={activeBldgConfig?.accentColor}
          />
        </div>

        {/* Row: Position Distribution + Consumption + Leaderboards */}
        <div className="mt-5 grid grid-cols-12 gap-5">
          {/* Position pie */}
          <div className="col-span-12 lg:col-span-4 panel p-5">
            <PanelHeader
              title="Workforce Distribution"
              subtitle={`${processedData.totalOnSite} present, grouped by department`}
            />
            {processedData.positionsList.length === 0 ? (
              <div className="h-72 grid place-items-center text-xs text-muted-foreground font-mono">
                No active occupants
              </div>
            ) : (
              <div className="relative h-72 mt-2">
                <ResponsiveContainer>
                  <PieChart>
                    <defs>
                      {processedData.positionsList.map((p, i) => (
                        <linearGradient key={i} id={`pos-${i}`} x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor={p.color} stopOpacity={1} />
                          <stop offset="100%" stopColor={p.color} stopOpacity={0.55} />
                        </linearGradient>
                      ))}
                    </defs>
                    <Pie
                      data={processedData.positionsList}
                      dataKey="count"
                      innerRadius={70}
                      outerRadius={105}
                      paddingAngle={3}
                      stroke="oklch(0.16 0.02 220)"
                      strokeWidth={3}
                    >
                      {processedData.positionsList.map((_, i) => (
                        <Cell key={i} fill={`url(#pos-${i})`} />
                      ))}
                    </Pie>
                    <Tooltip content={<DarkTip suffix="%" />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 grid place-items-center pointer-events-none">
                  <div className="text-center">
                    <div className="font-display text-3xl font-semibold text-teal">
                      {processedData.totalOnSite}
                    </div>
                    <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
                      on site
                    </div>
                  </div>
                </div>
              </div>
            )}
            <ul className="mt-3 grid grid-cols-2 gap-2 text-xs">
              {processedData.positionsList.slice(0, 6).map((p) => (
                <li
                  key={p.name}
                  className="flex items-center gap-2 p-2 rounded-md bg-background/40 border border-border/60"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-sm flex-shrink-0"
                    style={{ background: p.color, boxShadow: `0 0 8px ${p.color}` }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-foreground/90 truncate">{p.name}</div>
                    <div className="font-mono text-[10px] text-muted-foreground">
                      {p.count}p · {p.value}%
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Consumption Chart */}
          <div className="col-span-12 lg:col-span-5 panel p-5">
            <PanelHeader
              title="Electricity by Role"
              subtitle="Daily load breakdown attributed to occupant tasks (kWh)"
            />
            {processedData.consumptionByDept.length === 0 ? (
              <div className="h-72 grid place-items-center text-xs text-muted-foreground font-mono">
                No consumption records
              </div>
            ) : (
              <div className="h-72 mt-2">
                <ResponsiveContainer>
                  <BarChart
                    data={processedData.consumptionByDept}
                    margin={{ top: 20, right: 20, left: 0, bottom: 0 }}
                    barCategoryGap="25%"
                  >
                    <defs>
                      {processedData.consumptionByDept.map((r, i) => (
                        <linearGradient key={i} id={`bar-${i}`} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={r.color} stopOpacity={1} />
                          <stop offset="100%" stopColor={r.color} stopOpacity={0.25} />
                        </linearGradient>
                      ))}
                    </defs>
                    <CartesianGrid stroke="oklch(0.35 0.03 215 / 0.25)" vertical={false} />
                    <XAxis
                      dataKey="name"
                      stroke="oklch(0.72 0.02 210)"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis stroke="oklch(0.72 0.02 210)" fontSize={11} tickLine={false} axisLine={false} unit=" kWh" />
                    <Tooltip cursor={{ fill: "oklch(0.78 0.14 195 / 0.08)" }} content={<DarkTip suffix=" kWh" />} />
                    <Bar dataKey="kwh" radius={[8, 8, 2, 2]}>
                      {processedData.consumptionByDept.map((_, i) => (
                        <Cell
                          key={i}
                          fill={`url(#bar-${i})`}
                          stroke={processedData.consumptionByDept[i].color}
                          strokeWidth={1}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className="mt-2 grid grid-cols-4 gap-1.5 text-center">
              {processedData.consumptionByDept.slice(0, 4).map((r) => (
                <div key={r.name} className="rounded-md border border-border/60 bg-background/40 p-2">
                  <div className="font-mono text-sm text-foreground">{r.share}%</div>
                  <div className="text-[9px] uppercase tracking-wider text-muted-foreground truncate">
                    {r.name}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="col-span-12 lg:col-span-3 panel p-5">
            <PanelHeader
              title={activeTab === "all" ? "Group Leaderboard" : `${activeBldgConfig?.shortName} Leaderboard`}
              subtitle="Efficiency rank grouped by floor (kWh today)"
            />
            <div className="mt-3 overflow-y-auto rounded-md border border-border/60 max-h-[380px] pr-1">
              <table className="w-full text-sm">
                <thead className="text-[10px] uppercase tracking-wider text-muted-foreground bg-background/90 backdrop-blur sticky top-0 z-10">
                  <tr>
                    <th className="text-left px-3 py-2 bg-background/90 backdrop-blur">Rank</th>
                    <th className="text-left px-3 py-2 bg-background/90 backdrop-blur">Floor</th>
                    <th className="text-right px-3 py-2 bg-background/90 backdrop-blur">kWh</th>
                    <th className="text-right px-3 py-2 bg-background/90 backdrop-blur">Occ</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-xs">
                  {floorLeaderboard.map((item) => (
                    <tr
                      key={`${item.buildingName}-${item.floorName}`}
                      className="border-t border-border/60 hover:bg-background/20 transition-all"
                    >
                      <td className="px-3 py-2.5 font-semibold text-foreground">
                        {item.rank === 1 ? "🥇 1" : item.rank === 2 ? "🥈 2" : item.rank === 3 ? "🥉 3" : item.rank}
                      </td>
                      <td className="px-3 py-2.5 flex items-center gap-2">
                        <span className="h-2 w-2 rounded-sm" style={{ background: item.color }} />
                        <div className="font-sans text-left leading-tight">
                          <div className="font-semibold text-foreground">{item.floorName}</div>
                          {activeTab === "all" && (
                            <div className="text-[9px] text-muted-foreground">{item.buildingName}</div>
                          )}
                        </div>
                      </td>
                      <td className="text-right px-3 py-2.5 text-foreground">{item.kwh}</td>
                      <td className="text-right px-3 py-2.5 text-muted-foreground">{item.occ}</td>
                    </tr>
                  ))}
                  {floorLeaderboard.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-3 py-6 text-center text-muted-foreground font-mono">
                        No leaderboard data
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Load Trend (dynamic depending on tab) */}
        <div className="mt-5 grid grid-cols-12 gap-5">
          <div className="col-span-12 lg:col-span-8 panel p-5">
            <PanelHeader
              title={activeTab === "all" ? "Building Load Trends" : "Floor Load Trends"}
              subtitle={
                activeTab === "all"
                  ? "Comparing total instantaneous load (W) across the 3 towers"
                  : `Comparing floor loads (W) within ${activeBldgConfig?.name}`
              }
            />
            <div className="h-72 mt-3">
              <ResponsiveContainer>
                <LineChart data={processedData.loadTrend} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                  <CartesianGrid stroke="oklch(0.35 0.03 215 / 0.25)" vertical={false} />
                  <XAxis dataKey="t" stroke="oklch(0.72 0.02 210)" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="oklch(0.72 0.02 210)" fontSize={11} tickLine={false} axisLine={false} unit=" W" />
                  <Tooltip content={<DarkTip suffix=" W" />} />
                  {activeTab === "all"
                    ? buildings.map((b) => (
                        <Line
                          key={b.id}
                          type="monotone"
                          dataKey={b.shortName}
                          stroke={b.accentColor}
                          strokeWidth={2.5}
                          dot={{ r: 3, stroke: b.accentColor, fill: "oklch(0.16 0.02 220)", strokeWidth: 2 }}
                        />
                      ))
                    : activeBldgConfig?.floors.map((f) => (
                        <Line
                          key={f.floorKey}
                          type="monotone"
                          dataKey={f.name}
                          stroke={f.color}
                          strokeWidth={2.5}
                          dot={{ r: 3, stroke: f.color, fill: "oklch(0.16 0.02 220)", strokeWidth: 2 }}
                        />
                      ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap gap-4 mt-2 text-xs text-muted-foreground font-mono">
              {activeTab === "all"
                ? buildings.map((b) => (
                    <span key={b.id} className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full" style={{ background: b.accentColor }} />
                      {b.shortName}
                    </span>
                  ))
                : activeBldgConfig?.floors.map((f) => (
                    <span key={f.floorKey} className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-sm" style={{ background: f.color }} />
                      {f.name} ({f.company})
                    </span>
                  ))}
            </div>
          </div>
          <div className="col-span-12 lg:col-span-4 panel p-5">
            <PanelHeader title="Efficiency Ledger" subtitle={activeTab === "all" ? "Building Group Summary" : `${activeBldgConfig?.shortName} Summary`} />
            <div className="mt-3 overflow-y-auto rounded-md border border-border/60 max-h-[380px] pr-1">
              <table className="w-full text-sm">
                <thead className="text-[10px] uppercase tracking-wider text-muted-foreground bg-background/90 backdrop-blur sticky top-0 z-10">
                  <tr>
                    <th className="text-left px-3 py-2 bg-background/90 backdrop-blur">Floor/Company</th>
                    <th className="text-right px-3 py-2 bg-background/90 backdrop-blur">Live Occ</th>
                    <th className="text-right px-3 py-2 bg-background/90 backdrop-blur">Total kWh</th>
                    <th className="text-right px-3 py-2 bg-background/90 backdrop-blur">Per-cap</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-xs">
                  {floorLeaderboard.map((item) => (
                    <tr key={`${item.buildingName}-${item.floorName}`} className="border-t border-border/60">
                      <td className="px-3 py-2 flex items-center gap-2">
                        <span className="h-2 w-2 rounded-sm" style={{ background: item.color }} />
                        <div className="font-sans leading-tight text-left">
                          <span className="font-medium text-foreground">{item.floorName}</span>
                          <span className="text-[10px] text-muted-foreground block">{item.company}</span>
                        </div>
                      </td>
                      <td className="text-right px-3 py-2">{item.occ}</td>
                      <td className="text-right px-3 py-2 text-foreground">{item.kwh}</td>
                      <td className="text-right px-3 py-2 text-teal">{item.efficiency}</td>
                    </tr>
                  ))}
                  <tr className="border-t border-border bg-teal/5">
                    <td className="px-3 py-2 text-foreground font-semibold font-sans">Total</td>
                    <td className="text-right px-3 py-2">{processedData.totalOnSite}</td>
                    <td className="text-right px-3 py-2 text-teal">{processedData.totalKwh}</td>
                    <td className="text-right px-3 py-2 text-teal">
                      {processedData.totalOnSite > 0 ? (processedData.totalKwh / processedData.totalOnSite).toFixed(2) : "0.00"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Workforce Presence Directory */}
        <div className="mt-5 grid grid-cols-12 gap-5">
          <div className="col-span-12 panel p-5">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <PanelHeader
                title="Workforce Presence Directory"
                subtitle={`Live occupancy directory (${presenceDirectory.length} active records)`}
              />
              <div className="relative w-full sm:w-80">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search name, desk, company, floor, role..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-background border border-border/80 rounded px-8 py-1.5 text-xs text-foreground focus:outline-none focus:border-teal"
                />
              </div>
            </div>

            <div className="mt-4 rounded-md border border-border/60 max-h-[360px] overflow-y-auto pr-1">
              <table className="w-full text-sm">
                <thead className="text-[10px] uppercase tracking-wider text-muted-foreground bg-background/40 sticky top-0 z-10">
                  <tr>
                    <th className="text-left px-4 py-2 bg-background/90 backdrop-blur">Name</th>
                    <th className="text-left px-4 py-2 bg-background/90 backdrop-blur">Location</th>
                    <th className="text-left px-4 py-2 bg-background/90 backdrop-blur">Desk ID</th>
                    <th className="text-left px-4 py-2 bg-background/90 backdrop-blur">Role</th>
                    <th className="text-center px-4 py-2 bg-background/90 backdrop-blur">Status</th>
                    <th className="text-right px-4 py-2 bg-background/90 backdrop-blur">Last Seen</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-xs">
                  {presenceDirectory.map((s) => (
                    <tr key={s.id} className="border-t border-border/60 hover:bg-background/20 transition-all">
                      <td className="px-4 py-2.5 text-foreground font-sans font-medium">{s.name}</td>
                      <td className="px-4 py-2.5 text-muted-foreground font-sans">
                        <span className="font-semibold text-foreground/80">{s.buildingName}</span> · {s.floorName}
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground">{s.deskId}</td>
                      <td className="px-4 py-2.5 text-muted-foreground uppercase text-[10px]">{s.dept}</td>
                      <td className="px-4 py-2.5 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-mono text-[9px] uppercase tracking-wide border ${
                            s.present
                              ? "bg-teal/15 text-teal border-teal/40 animate-pulse"
                              : "bg-zinc-800/60 text-zinc-500 border-zinc-700/60"
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${s.present ? "bg-teal" : "bg-zinc-600"}`} />
                          {s.present ? "Present" : "Away"}
                        </span>
                      </td>
                      <td className="text-right px-4 py-2.5 text-muted-foreground">{s.lastSeen}</td>
                    </tr>
                  ))}
                  {presenceDirectory.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-muted-foreground font-mono">
                        No employees found matching criteria
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
      </div>
    </div>
  );
}

interface StatCardProps {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  label: string;
  value: string;
  unit: string;
  hint?: string;
  tone?: "success";
  accentColor?: string;
}

function StatCard({ icon: Icon, label, value, unit, hint, tone, accentColor }: StatCardProps) {
  return (
    <div className="col-span-12 sm:col-span-4 lg:col-span-3 panel p-5">
      <div className="flex items-center justify-between">
        <div className="text-xs font-mono text-muted-foreground uppercase tracking-widest">{label}</div>
        <Icon className="h-4 w-4" style={{ color: accentColor ?? "oklch(0.78 0.14 195)" }} />
      </div>
      <div className="mt-4 flex items-baseline gap-1">
        <div
          className="font-display text-4xl font-semibold"
          style={{ color: tone === "success" ? "var(--success)" : undefined }}
        >
          {value}
        </div>
        <div className="text-sm text-muted-foreground font-mono">{unit}</div>
      </div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

function PanelHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div>
      <div className="font-display text-sm font-semibold tracking-tight text-teal uppercase">{title}</div>
      {subtitle && <div className="text-xs text-muted-foreground mt-0.5">{subtitle}</div>}
    </div>
  );
}

function DarkTip({ active, payload, label, suffix = "", nameKey, valueKey }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-border bg-popover/95 backdrop-blur px-3 py-2 shadow-lg">
      <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
        {nameKey ? payload[0].payload[nameKey] : label ?? payload[0].name}
      </div>
      <div className="mt-1 space-y-0.5">
        {payload.map((p: any, i: number) => (
          <div key={i} className="flex items-center gap-2 text-xs">
            <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.fill || p.payload?.color }} />
            <span className="text-foreground">{p.name}</span>
            <span className="ml-auto font-mono text-teal">
              {valueKey ? p.payload[valueKey] : p.value}
              {suffix}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
