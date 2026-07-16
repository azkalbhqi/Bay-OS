import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useFirebaseData } from "../hooks/useFirebaseData";
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  LineChart, Line, RadialBarChart, RadialBar, PolarAngleAxis,
} from "recharts";
import { Users, Zap, Activity, TrendingUp, ArrowLeft, Radio, Search } from "lucide-react";

export const Route = createFileRoute("/workforce")({
  head: () => ({
    meta: [
      { title: "Workforce Analytics — BayOS" },
      { name: "description", content: "Live occupancy, position distribution, and per-role electricity consumption inside the BayOS-monitored building." },
      { property: "og:title", content: "Workforce Analytics — BayOS" },
      { property: "og:description", content: "Who is in the building, and how much energy each role consumes." },
      { property: "og:type", content: "website" },
    ],
  }),
  component: WorkforcePage,
});

function WorkforcePage() {
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const {
    zones,
    devices,
    consumption,
    staff,
    leaderboard,
    sensorLogs,
    currentDs,
    currentHhmm,
    latestDateWithLogs,
    availableDates,
    loading
  } = useFirebaseData();

  // Selected date fallback
  const effectiveDs = useMemo(() => {
    return selectedDate || latestDateWithLogs || currentDs;
  }, [selectedDate, latestDateWithLogs, currentDs]);

  // Workforce analytics data processor
  const data = useMemo(() => {
    const deptMetadata: Record<string, { label: string; color: string; baselineCount: number }> = {
      engineering: { label: "Engineering", color: "oklch(0.72 0.14 220)", baselineCount: 15 },
      sales: { label: "Sales", color: "oklch(0.78 0.14 195)", baselineCount: 12 },
      ops: { label: "Operations", color: "oklch(0.62 0.16 270)", baselineCount: 8 },
      design: { label: "Design", color: "oklch(0.88 0.15 190)", baselineCount: 8 },
      support: { label: "Support", color: "oklch(0.68 0.12 30)", baselineCount: 7 },
    };

    if (!staff || !zones) {
      return {
        totalOnSite: 0,
        capacity: 50,
        positionsList: Object.entries(deptMetadata).map(([_, m]) => ({ name: m.label, value: 0, count: 0, color: m.color })),
        consumptionByRole: Object.entries(deptMetadata).map(([_, m]) => ({ role: m.label, kwh: 0, share: 0, color: m.color })),
        perCapita: Object.entries(deptMetadata).map(([_, m]) => ({ role: m.label, perCap: 0, headcount: m.baselineCount, kwh: 0, color: m.color })),
        loadTrend: [],
        totalKwh: 0,
        savingsMwh: "0.00",
      };
    }

    const cap = Object.keys(staff).length;
    let onSite = 0;
    const deptOnSiteCounts: Record<string, number> = {};
    const deptKwhTotals: Record<string, number> = {};
    const deptHeadcounts: Record<string, number> = {};

    // Group presence & profiles
    Object.entries(staff).forEach(([staffId, s]: [string, any]) => {
      const dept = s.profile?.dept || "other";
      deptHeadcounts[dept] = (deptHeadcounts[dept] ?? 0) + 1;

      // Realtime presence state checks
      const isPresent = s.status?.present ?? false;
      if (isPresent) {
        onSite++;
        deptOnSiteCounts[dept] = (deptOnSiteCounts[dept] ?? 0) + 1;
      }
    });

    // Sub-select daily logs
    const dailyStaffKwh = consumption?.[effectiveDs]?.byStaff || {};
    Object.keys(staff).forEach((staffId) => {
      const s = staff[staffId];
      const dept = s.profile?.dept || "other";
      const kwh = dailyStaffKwh[staffId]?.kwhAttributed ?? 0;
      deptKwhTotals[dept] = (deptKwhTotals[dept] ?? 0) + kwh;
    });

    const totalKwh = Object.values(deptKwhTotals).reduce((sum, v) => sum + v, 0);

    // Dynamic savings calculator: sum daily ratings against baseline capacities
    let totalSavingsKwh = 0;
    if (consumption) {
      Object.keys(consumption).forEach((d) => {
        const dayTotal = Object.values(consumption[d]?.byZone || {}).reduce((s: number, z: any) => s + (z.kwhTotal ?? 0), 0);
        // Max capacity baseline: 5 zones * 10 hrs * 3kW typical load = 150 kWh baseline draw per day
        const daySavings = Math.max(0, 150 - dayTotal);
        totalSavingsKwh += daySavings;
      });
    }
    const savingsMwh = (totalSavingsKwh / 1000).toFixed(2);

    const positions = Object.entries(deptMetadata).map(([deptKey, meta]) => {
      const count = deptOnSiteCounts[deptKey] ?? 0;
      return {
        name: meta.label,
        count,
        value: onSite > 0 ? +((count / onSite) * 100).toFixed(1) : 0,
        color: meta.color,
      };
    });

    const consumptionList = Object.entries(deptMetadata).map(([deptKey, meta]) => {
      const kwh = deptKwhTotals[deptKey] ?? 0;
      return {
        role: meta.label,
        kwh: +kwh.toFixed(2),
        share: totalKwh > 0 ? Math.round((kwh / totalKwh) * 100) : 0,
        color: meta.color,
      };
    });

    const perCapList = Object.entries(deptMetadata).map(([deptKey, meta]) => {
      const kwh = deptKwhTotals[deptKey] ?? 0;
      const count = deptOnSiteCounts[deptKey] ?? 0;
      return {
        role: meta.label,
        perCap: count > 0 ? +(kwh / count).toFixed(2) : 0,
        headcount: deptHeadcounts[deptKey] ?? meta.baselineCount,
        kwh: +kwh.toFixed(2),
        color: meta.color,
      };
    });

    // Real dynamic hourly load trend: calculate per-department power draw across the day
    const hoursList = ["0800", "0900", "1000", "1100", "1200", "1300", "1400", "1500", "1600", "1700", "1800"];
    const trend = hoursList.map((hhmm) => {
      const hourTrend: any = { t: `${hhmm.slice(0, 2)}:00` };
      
      Object.entries(deptMetadata).forEach(([deptKey, meta]) => {
        let deptPowerW = 0;
        // Find zones for this department
        const deptZones = Object.entries(zones).filter(([_, z]: [string, any]) => z.meta?.dept === deptKey).map(([id]) => id);

        deptZones.forEach((zoneId) => {
          const log = sensorLogs[zoneId]?.[effectiveDs]?.[hhmm];
          if (log) {
            const occ = log.occupancy ?? 0;
            // Draw calculations matching database infrastructure definitions:
            const hvac = occ > 0 ? 1800 : 120;
            const lights = occ > 0 ? 196 : 8;
            const monitors = occ * 32;
            const printer = occ > 0 ? 150 : 8;
            deptPowerW += hvac + lights + monitors + printer;
          }
        });
        hourTrend[meta.label] = Math.round(deptPowerW);
      });
      return hourTrend;
    });

    return {
      totalOnSite: onSite,
      capacity: cap,
      positionsList: positions,
      consumptionByRole: consumptionList,
      perCapita: perCapList,
      loadTrend: trend,
      totalKwh: +totalKwh.toFixed(2),
      savingsMwh
    };
  }, [staff, zones, consumption, sensorLogs, effectiveDs]);

  // Ranked efficiency leaderboard from Firebase DB
  const leaderboardList = useMemo(() => {
    if (!leaderboard || !staff) return [];
    
    // Check if we have leaderboard data for June 2026
    const monthData = leaderboard["2026-06"];
    if (!monthData) return [];

    return Object.entries(monthData).map(([staffId, entry]: [string, any]) => {
      const s = staff[staffId];
      return {
        id: staffId,
        name: s?.profile?.name || staffId,
        dept: s?.profile?.dept || "Unknown",
        kwhAttributed: +(entry.kwhAttributed ?? 0).toFixed(2),
        rank: entry.rank ?? 99,
        score: entry.score ?? 0,
      };
    }).sort((a, b) => a.rank - b.rank).slice(0, 8);
  }, [leaderboard, staff]);

  // Filtered staff list for search directory
  const filteredStaff = useMemo(() => {
    if (!staff) return [];
    const list = Object.entries(staff).map(([id, s]: [string, any]) => ({
      id,
      name: s.profile?.name || id,
      email: s.profile?.email || "N/A",
      dept: s.profile?.dept || "Other",
      deskId: s.profile?.deskId || "N/A",
      present: s.status?.present ?? false,
      lastSeen: s.status?.lastSeen || "N/A",
    }));

    if (!searchQuery) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(s => s.name.toLowerCase().includes(q) || s.dept.toLowerCase().includes(q) || s.deskId.toLowerCase().includes(q));
  }, [staff, searchQuery]);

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
    <div className="min-h-screen font-sans text-foreground bg-background">
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />

      <header className="sticky top-0 z-30 backdrop-blur bg-background/60 border-b border-border/60">
        <div className="mx-auto max-w-[1600px] px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground font-mono">
              <ArrowLeft className="h-4 w-4" /> BACK
            </Link>
            <span className="text-border">/</span>
            <div className="font-display font-semibold tracking-tight">Workforce · <span className="text-teal">Analytics</span></div>
          </div>
          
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
            <div className="flex items-center gap-2 text-xs font-mono text-teal">
              <Radio className="h-3.5 w-3.5 pulse-dot" /> LIVE · 350 Main St.
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] px-6 py-8">
        {/* Hero KPIs */}
        <div className="grid grid-cols-12 gap-5">
          <div className="col-span-12 md:col-span-6 lg:col-span-3 panel p-6 relative overflow-hidden">
            <div className="text-xs font-mono text-muted-foreground uppercase tracking-widest">In the building now</div>
            <div className="mt-3 flex items-baseline gap-2">
              <div className="font-display text-7xl font-semibold text-teal text-glow leading-none">{data.totalOnSite}</div>
              <div className="text-2xl text-muted-foreground font-mono">/ {data.capacity}</div>
            </div>
            <div className="mt-2 text-sm text-muted-foreground">Employees on site</div>
            <div className="mt-5 h-2 rounded-full bg-background/60 border border-border overflow-hidden">
              <div
                className="h-full"
                style={{
                  width: `${data.capacity > 0 ? (data.totalOnSite / data.capacity) * 100 : 0}%`,
                  background: "linear-gradient(90deg, oklch(0.78 0.14 195), oklch(0.9 0.14 185))",
                  boxShadow: "0 0 20px oklch(0.85 0.16 190 / 0.6)",
                }}
              />
            </div>
            <div className="mt-1 flex justify-between text-[10px] font-mono text-muted-foreground">
              <span>{data.capacity > 0 ? Math.round((data.totalOnSite / data.capacity) * 100) : 0}% occupancy</span>
              <span>capacity {data.capacity}</span>
            </div>
            <Users className="absolute -right-4 -bottom-4 h-32 w-32 text-teal/5" />
          </div>

          <StatCard icon={Zap} label="Attributed Daily Load" value={`${data.totalKwh}`} unit="kWh" hint="from occupied workstations today" />
          <StatCard icon={TrendingUp} label="Per-capita" value={`${data.totalOnSite > 0 ? (data.totalKwh / data.totalOnSite).toFixed(2) : "0.00"}`} unit="kWh/person" hint="Compared to campus standard" tone="success" />
          <StatCard icon={Activity} label="Autonomous savings" value={data.savingsMwh} unit="MWh" hint="Virtual total calculated from logs" />
        </div>

        {/* Row: Position donut + Consumption bars + Radial per-capita */}
        <div className="mt-5 grid grid-cols-12 gap-5">
          {/* Position donut */}
          <div className="col-span-12 lg:col-span-4 panel p-5">
            <PanelHeader title="Position Distribution" subtitle={`${data.totalOnSite} people on site, by department`} />
            <div className="relative h-72 mt-2">
              <ResponsiveContainer>
                <PieChart>
                  <defs>
                    {data.positionsList.map((p, i) => (
                      <linearGradient key={i} id={`pos-${i}`} x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor={p.color} stopOpacity={1} />
                        <stop offset="100%" stopColor={p.color} stopOpacity={0.55} />
                      </linearGradient>
                    ))}
                  </defs>
                  <Pie
                    data={data.positionsList}
                    dataKey="count"
                    innerRadius={70}
                    outerRadius={110}
                    paddingAngle={3}
                    stroke="oklch(0.16 0.02 220)"
                    strokeWidth={3}
                  >
                    {data.positionsList.map((_, i) => (
                      <Cell key={i} fill={`url(#pos-${i})`} />
                    ))}
                  </Pie>
                  <Tooltip content={<DarkTip suffix="%" />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 grid place-items-center pointer-events-none">
                <div className="text-center">
                  <div className="font-display text-3xl font-semibold text-teal">{data.totalOnSite}</div>
                  <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">on site</div>
                </div>
              </div>
            </div>
            <ul className="mt-3 grid grid-cols-2 gap-2 text-xs">
              {data.positionsList.map((p) => (
                <li key={p.name} className="flex items-center gap-2 p-2 rounded-md bg-background/40 border border-border/60">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color, boxShadow: `0 0 8px ${p.color}` }} />
                  <div className="flex-1">
                    <div className="text-foreground/90">{p.name}</div>
                    <div className="font-mono text-[10px] text-muted-foreground">{p.count} people · {p.value}%</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Consumption bars */}
          <div className="col-span-12 lg:col-span-5 panel p-5">
            <PanelHeader
              title="Electricity Consumption by Department"
              subtitle="Today's power draw attributed to each department (kWh)"
            />
            <div className="h-72 mt-2">
              <ResponsiveContainer>
                <BarChart data={data.consumptionByRole} margin={{ top: 20, right: 20, left: 0, bottom: 0 }} barCategoryGap="30%">
                  <defs>
                    {data.consumptionByRole.map((r, i) => (
                      <linearGradient key={i} id={`bar-${i}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={r.color} stopOpacity={1} />
                        <stop offset="100%" stopColor={r.color} stopOpacity={0.25} />
                      </linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid stroke="oklch(0.35 0.03 215 / 0.25)" vertical={false} />
                  <XAxis dataKey="role" stroke="oklch(0.72 0.02 210)" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="oklch(0.72 0.02 210)" fontSize={11} tickLine={false} axisLine={false} unit=" kWh" />
                  <Tooltip cursor={{ fill: "oklch(0.78 0.14 195 / 0.08)" }} content={<DarkTip suffix=" kWh" />} />
                  <Bar dataKey="kwh" radius={[10, 10, 2, 2]}>
                    {data.consumptionByRole.map((_, i) => (
                      <Cell key={i} fill={`url(#bar-${i})`} stroke={data.consumptionByRole[i].color} strokeWidth={1} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 grid grid-cols-5 gap-1 text-center">
              {data.consumptionByRole.map((r) => (
                <div key={r.role} className="rounded-md border border-border/60 bg-background/40 p-2">
                  <div className="font-mono text-sm text-foreground">{r.share}%</div>
                  <div className="text-[9px] uppercase tracking-wider text-muted-foreground">{r.role.slice(0, 5)}...</div>
                </div>
              ))}
            </div>
          </div>

          {/* Radial per-capita */}
          <div className="col-span-12 lg:col-span-3 panel p-5">
            <PanelHeader title="Per-Capita Draw" subtitle="kWh per person, by department today" />
            <div className="h-72 mt-2 relative">
              <ResponsiveContainer>
                <RadialBarChart
                  data={data.perCapita}
                  innerRadius="30%"
                  outerRadius="100%"
                  startAngle={90}
                  endAngle={-270}
                >
                  <PolarAngleAxis type="number" domain={[0, Math.max(...data.perCapita.map((p) => p.perCap)) * 1.1 + 0.1]} tick={false} />
                  <RadialBar dataKey="perCap" background={{ fill: "oklch(0.25 0.025 220 / 0.6)" }} cornerRadius={12}>
                    {data.perCapita.map((p, i) => (
                      <Cell key={i} fill={p.color} />
                    ))}
                  </RadialBar>
                  <Tooltip content={<DarkTip suffix=" kWh/p" nameKey="role" valueKey="perCap" />} />
                </RadialBarChart>
              </ResponsiveContainer>
            </div>
            <ul className="mt-2 space-y-1.5">
              {data.perCapita.map((p) => (
                <li key={p.role} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
                    <span className="text-foreground/90">{p.role}</span>
                  </span>
                  <span className="font-mono text-teal">{p.perCap} kWh/p</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Load Trend & Ledger */}
        <div className="mt-5 grid grid-cols-12 gap-5">
          <div className="col-span-12 lg:col-span-8 panel p-5">
            <PanelHeader title="Load Trend by Department" subtitle="Instantaneous power draw estimate over the workday (W) calculated from zone logs" />
            <div className="h-72 mt-3">
              <ResponsiveContainer>
                <LineChart data={data.loadTrend} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                  <CartesianGrid stroke="oklch(0.35 0.03 215 / 0.25)" vertical={false} />
                  <XAxis dataKey="t" stroke="oklch(0.72 0.02 210)" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="oklch(0.72 0.02 210)" fontSize={11} tickLine={false} axisLine={false} unit=" W" />
                  <Tooltip content={<DarkTip suffix=" W" />} />
                  {data.positionsList.map((p) => (
                    <Line
                      key={p.name}
                      type="monotone"
                      dataKey={p.name}
                      stroke={p.color}
                      strokeWidth={2.5}
                      dot={{ r: 3, stroke: p.color, fill: "oklch(0.16 0.02 220)", strokeWidth: 2 }}
                      activeDot={{ r: 6, stroke: p.color, strokeWidth: 2, fill: p.color }}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap gap-4 mt-2 text-xs text-muted-foreground">
              {data.positionsList.map((p) => (
                <span key={p.name} className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full" style={{ background: p.color }} /> {p.name}
                </span>
              ))}
            </div>
          </div>

          <div className="col-span-12 lg:col-span-4 panel p-5">
            <PanelHeader title="Efficiency Ledger" subtitle="Department summary" />
            <div className="mt-3 overflow-hidden rounded-md border border-border/60">
              <table className="w-full text-sm">
                <thead className="text-[10px] uppercase tracking-wider text-muted-foreground bg-background/40">
                  <tr>
                    <th className="text-left px-3 py-2">Department</th>
                    <th className="text-right px-3 py-2">Headcount</th>
                    <th className="text-right px-3 py-2">Total kWh</th>
                    <th className="text-right px-3 py-2">Per-cap</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-xs">
                  {data.perCapita.map((p) => (
                    <tr key={p.role} className="border-t border-border/60">
                      <td className="px-3 py-2 flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ background: p.color }} /> {p.role}
                      </td>
                      <td className="text-right px-3 py-2">{p.headcount}</td>
                      <td className="text-right px-3 py-2 text-foreground">{p.kwh}</td>
                      <td className="text-right px-3 py-2 text-teal">{p.perCap}</td>
                    </tr>
                  ))}
                  <tr className="border-t border-border bg-teal/5">
                    <td className="px-3 py-2 text-foreground font-semibold">Total</td>
                    <td className="text-right px-3 py-2">{data.totalOnSite}</td>
                    <td className="text-right px-3 py-2 text-teal">{data.totalKwh}</td>
                    <td className="text-right px-3 py-2 text-teal">
                      {data.totalOnSite > 0 ? (data.totalKwh / data.totalOnSite).toFixed(2) : "0.00"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted-foreground leading-relaxed">
              BayOS attributes utility draw to occupancy zones and cross-references with badge/Wi-Fi
              presence to produce department-level consumption. Live data is streamed directly from Firebase.
            </p>
          </div>
        </div>

        {/* Dynamic Leaderboard & Search Directory panels */}
        <div className="mt-5 grid grid-cols-12 gap-5">
          {/* Energy leaderboard */}
          <div className="col-span-12 lg:col-span-5 panel p-5">
            <PanelHeader title="Campus Leaderboard" subtitle="Most energy-efficient employees of the month (June 2026)" />
            <div className="mt-3 overflow-hidden rounded-md border border-border/60">
              <table className="w-full text-sm">
                <thead className="text-[10px] uppercase tracking-wider text-muted-foreground bg-background/40">
                  <tr>
                    <th className="text-left px-3 py-2">Rank</th>
                    <th className="text-left px-3 py-2">Name</th>
                    <th className="text-left px-3 py-2">Dept</th>
                    <th className="text-right px-3 py-2">kWh</th>
                    <th className="text-right px-3 py-2">Score</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-xs">
                  {leaderboardList.map((item) => (
                    <tr key={item.id} className="border-t border-border/60 hover:bg-background/20 transition-all">
                      <td className="px-3 py-2 text-foreground font-semibold">
                        {item.rank === 1 ? "🥇 1" : item.rank === 2 ? "🥈 2" : item.rank === 3 ? "🥉 3" : item.rank}
                      </td>
                      <td className="px-3 py-2 text-foreground font-sans">{item.name}</td>
                      <td className="px-3 py-2 text-muted-foreground uppercase text-[10px]">{item.dept}</td>
                      <td className="text-right px-3 py-2 text-foreground">{item.kwhAttributed}</td>
                      <td className="text-right px-3 py-2 text-teal font-semibold">{item.score} pts</td>
                    </tr>
                  ))}
                  {leaderboardList.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-3 py-6 text-center text-muted-foreground font-mono">No leaderboard data found</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Searchable Staff Presence Directory */}
          <div className="col-span-12 lg:col-span-7 panel p-5">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <PanelHeader title="Workforce Seating & Presence Directory" subtitle="Live occupancy status of the 50 employees" />
              <div className="relative w-full sm:w-60">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search name, desk, dept..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-background border border-border/80 rounded px-8 py-1.5 text-xs text-foreground focus:outline-none focus:border-teal"
                />
              </div>
            </div>

            <div className="mt-3 rounded-md border border-border/60 max-h-[300px] overflow-y-auto pr-1">
              <table className="w-full text-sm">
                <thead className="text-[10px] uppercase tracking-wider text-muted-foreground bg-background/40 sticky top-0">
                  <tr>
                    <th className="text-left px-3 py-2">Name</th>
                    <th className="text-left px-3 py-2">Desk ID</th>
                    <th className="text-left px-3 py-2">Dept</th>
                    <th className="text-center px-3 py-2">Status</th>
                    <th className="text-right px-3 py-2">Last Seen</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-xs">
                  {filteredStaff.map((s) => (
                    <tr key={s.id} className="border-t border-border/60 hover:bg-background/20 transition-all">
                      <td className="px-3 py-2 text-foreground font-sans font-medium">{s.name}</td>
                      <td className="px-3 py-2 text-muted-foreground">{s.deskId}</td>
                      <td className="px-3 py-2 text-muted-foreground uppercase text-[10px]">{s.dept}</td>
                      <td className="px-3 py-2 text-center">
                        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-mono text-[9px] uppercase tracking-wide border ${
                          s.present ? "bg-teal/15 text-teal border-teal/40 animate-pulse" : "bg-zinc-800/60 text-zinc-500 border-zinc-700/60"
                        }`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${s.present ? "bg-teal" : "bg-zinc-600"}`} />
                          {s.present ? "Present" : "Away"}
                        </span>
                      </td>
                      <td className="text-right px-3 py-2 text-muted-foreground">{s.lastSeen}</td>
                    </tr>
                  ))}
                  {filteredStaff.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-3 py-6 text-center text-muted-foreground font-mono">No matching employees found</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function StatCard({
  icon: Icon, label, value, unit, hint, tone,
}: { icon: any; label: string; value: string; unit: string; hint?: string; tone?: "success" }) {
  return (
    <div className="col-span-12 sm:col-span-4 lg:col-span-3 panel p-5">
      <div className="flex items-center justify-between">
        <div className="text-xs font-mono text-muted-foreground uppercase tracking-widest">{label}</div>
        <Icon className="h-4 w-4 text-teal" />
      </div>
      <div className="mt-4 flex items-baseline gap-1">
        <div className={`font-display text-4xl font-semibold ${tone === "success" ? "text-success" : "text-foreground"}`}>{value}</div>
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

function DarkTip({
  active, payload, label, suffix = "", nameKey, valueKey,
}: any) {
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
