export interface FloorConfig {
  id: number;
  floorKey: string;
  name: string;
  company: string;
  zones: string[];
  status: "Optimal" | "Warning" | "Critical";
  temp: number;
  occ: number;
  capacity: number;
  color: string;
}

export interface BuildingConfig {
  id: string;
  name: string;
  shortName: string;
  address: string;
  accentColor: string;
  floors: FloorConfig[];
}

const COLORS = [
  "oklch(0.82 0.16 195)", "oklch(0.82 0.14 90)", "oklch(0.75 0.18 320)",
  "oklch(0.84 0.18 60)", "oklch(0.80 0.16 50)", "oklch(0.76 0.15 45)",
  "oklch(0.72 0.13 40)", "oklch(0.80 0.20 315)", "oklch(0.76 0.19 325)",
  "oklch(0.72 0.17 335)"
];

export const BASE_BUILDINGS = [
  { id: "bldg-a", name: "Tower 1 — MBFC A", shortName: "Tower 1", address: "8 Marina Blvd, Marina Bay", accentColor: "oklch(0.78 0.14 195)", totalFloors: 33 },
  { id: "bldg-b", name: "Tower 2 — MBFC B", shortName: "Tower 2", address: "10 Marina Blvd, Marina Bay", accentColor: "oklch(0.80 0.16 55)", totalFloors: 50 },
  { id: "bldg-c", name: "Tower 3 — MBFC C", shortName: "Tower 3", address: "12 Marina Blvd, Marina Bay", accentColor: "oklch(0.75 0.18 320)", totalFloors: 46 },
];

/**
 * Dynamically builds Building & Floor hierarchy directly from live Firebase RTDB zones node.
 * No hardcoded company names!
 */
export function buildBuildingsFromZones(zonesData: any): BuildingConfig[] {
  if (!zonesData) {
    return BASE_BUILDINGS.map((bldg) => ({
      ...bldg,
      floors: Array.from({ length: bldg.totalFloors }, (_, i) => {
        const fNum = i + 1;
        return {
          id: fNum,
          floorKey: `${bldg.id}-f${fNum}`,
          name: `Floor ${fNum}`,
          company: "Loading...",
          zones: [`${bldg.id}-f${fNum}-main`],
          status: "Optimal" as const,
          temp: 22.0,
          occ: 0,
          capacity: 20,
          color: COLORS[(fNum - 1) % COLORS.length],
        };
      }),
    }));
  }

  const zoneEntries = Object.entries(zonesData);

  return BASE_BUILDINGS.map((bldg) => {
    const bldgZones = zoneEntries.filter(([_, z]: [string, any]) => z?.meta?.buildingId === bldg.id);

    const floorsMap: Record<string, { floorNum: number; company: string; capacity: number; occ: number; temps: number[]; zoneIds: string[]; color: string }> = {};

    bldgZones.forEach(([zoneId, z]: [string, any]) => {
      const meta = z.meta || {};
      const sensors = z.liveSensors || {};
      const fNum = meta.floor || 1;
      const fKey = meta.floorKey || `${bldg.id}-f${fNum}`;
      const company = meta.company || "Available Space";
      const capacity = meta.capacity || 15;
      const occ = sensors.occupancy ?? 0;
      const temp = sensors.tempC ?? 22.0;

      if (!floorsMap[fKey]) {
        floorsMap[fKey] = {
          floorNum: fNum,
          company: company,
          capacity: 0,
          occ: 0,
          temps: [],
          zoneIds: [],
          color: COLORS[(fNum - 1) % COLORS.length],
        };
      }

      floorsMap[fKey].capacity += capacity;
      floorsMap[fKey].occ += occ;
      floorsMap[fKey].temps.push(temp);
      floorsMap[fKey].zoneIds.push(zoneId);
      if (company && company !== "Available Space") {
        floorsMap[fKey].company = company;
      }
    });

    const floors: FloorConfig[] = Array.from({ length: bldg.totalFloors }, (_, i) => {
      const fNum = i + 1;
      const fKey = `${bldg.id}-f${fNum}`;
      const fData = floorsMap[fKey];

      if (fData) {
        const avgTemp = fData.temps.length > 0
          ? +(fData.temps.reduce((a, b) => a + b, 0) / fData.temps.length).toFixed(1)
          : 22.0;
        const status: "Optimal" | "Warning" | "Critical" =
          avgTemp > 24.5 || avgTemp < 19.5 ? "Warning" : "Optimal";

        return {
          id: fNum,
          floorKey: fKey,
          name: `Floor ${fNum}`,
          company: fData.company,
          zones: fData.zoneIds,
          status,
          temp: avgTemp,
          occ: fData.occ,
          capacity: fData.capacity || 20,
          color: fData.color,
        };
      }

      return {
        id: fNum,
        floorKey: fKey,
        name: `Floor ${fNum}`,
        company: "Available Space",
        zones: [`${bldg.id}-f${fNum}-main`],
        status: "Optimal",
        temp: 22.0,
        occ: 0,
        capacity: 20,
        color: COLORS[(fNum - 1) % COLORS.length],
      };
    });

    return {
      ...bldg,
      floors,
    };
  });
}

// Default export for backward compatibility
export const BUILDINGS: BuildingConfig[] = buildBuildingsFromZones(null);

export const ALL_ZONES: string[] = BUILDINGS.flatMap((b) =>
  b.floors.flatMap((f) => f.zones)
);
