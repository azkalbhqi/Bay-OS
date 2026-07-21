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

const COMPANIES = [
  "Bay Engineering Ltd", "Sales & Ops Co.", "Design Studio Inc", "Logistics Corp",
  "FinTech Partners", "MedData Systems", "CloudScale AI", "Quantum Labs",
  "BioData Research", "Material Science Inc", "Apex Consulting", "Vertex Solutions",
  "Alpha Capital", "Nirvana Technologies", "Helix Informatics", "Sentinel Security",
  "Meridian Legal", "Oasis Creative", "Stratum Analytics", "Nexus Media"
];

const COLORS = [
  "oklch(0.82 0.16 195)", "oklch(0.82 0.14 90)", "oklch(0.75 0.18 320)",
  "oklch(0.84 0.18 60)", "oklch(0.80 0.16 50)", "oklch(0.76 0.15 45)",
  "oklch(0.72 0.13 40)", "oklch(0.80 0.20 315)", "oklch(0.76 0.19 325)",
  "oklch(0.72 0.17 335)"
];

function generateFloors(buildingId: string, count: number, existing: FloorConfig[]): FloorConfig[] {
  const list: FloorConfig[] = [...existing];
  for (let i = existing.length + 1; i <= count; i++) {
    const company = COMPANIES[i % COMPANIES.length];
    const color = COLORS[i % COLORS.length];
    list.push({
      id: i,
      floorKey: `${buildingId}-f${i}`,
      name: `Floor ${i}`,
      company: company,
      zones: [`${buildingId}-f${i}-main`],
      status: "Optimal",
      temp: 22.0 + (Math.sin(i) * 0.8),
      occ: Math.floor(Math.abs(Math.sin(i * 1.5)) * 15),
      capacity: 20 + (i % 10),
      color: color,
    });
  }
  return list;
}

export const BUILDINGS: BuildingConfig[] = [
  {
    id: "bldg-a",
    name: "Tower 1 — MBFC A",
    shortName: "Tower 1",
    address: "8 Marina Blvd, Marina Bay",
    accentColor: "oklch(0.78 0.14 195)",
    floors: generateFloors("bldg-a", 33, [
      { id: 1, floorKey: "bldg-a-f1", name: "Floor 1", company: "Bay Engineering Ltd",  zones: ["bldg-a-f1-main", "bldg-a-f1-lounge"], status: "Optimal", temp: 22.0, occ: 0, capacity: 20, color: "oklch(0.82 0.16 195)" },
      { id: 2, floorKey: "bldg-a-f2", name: "Floor 2", company: "Sales & Ops Co.",       zones: ["bldg-a-f2-main", "bldg-a-f2-ctrl"],   status: "Optimal", temp: 21.5, occ: 0, capacity: 23, color: "oklch(0.82 0.14 90)"  },
      { id: 3, floorKey: "bldg-a-f3", name: "Floor 3", company: "Design Studio Inc",     zones: ["bldg-a-f3-main"],                      status: "Optimal", temp: 22.5, occ: 0, capacity: 8,  color: "oklch(0.75 0.18 320)" },
    ]),
  },
  {
    id: "bldg-b",
    name: "Tower 2 — MBFC B",
    shortName: "Tower 2",
    address: "10 Marina Blvd, Marina Bay",
    accentColor: "oklch(0.80 0.16 55)",
    floors: generateFloors("bldg-b", 50, [
      { id: 1, floorKey: "bldg-b-f1", name: "Floor 1", company: "Logistics Corp",        zones: ["bldg-b-f1-main"],                      status: "Optimal", temp: 23.0, occ: 0, capacity: 25, color: "oklch(0.84 0.18 60)"  },
      { id: 2, floorKey: "bldg-b-f2", name: "Floor 2", company: "FinTech Partners",      zones: ["bldg-b-f2-main", "bldg-b-f2-conf"],   status: "Optimal", temp: 21.8, occ: 0, capacity: 30, color: "oklch(0.80 0.16 50)"  },
      { id: 3, floorKey: "bldg-b-f3", name: "Floor 3", company: "MedData Systems",       zones: ["bldg-b-f3-main"],                      status: "Optimal", temp: 22.1, occ: 0, capacity: 15, color: "oklch(0.76 0.15 45)"  },
      { id: 4, floorKey: "bldg-b-f4", name: "Floor 4", company: "CloudScale AI",         zones: ["bldg-b-f4-main", "bldg-b-f4-server"], status: "Optimal", temp: 20.5, occ: 0, capacity: 18, color: "oklch(0.72 0.13 40)"  },
    ]),
  },
  {
    id: "bldg-c",
    name: "Tower 3 — MBFC C",
    shortName: "Tower 3",
    address: "12 Marina Blvd, Marina Bay",
    accentColor: "oklch(0.75 0.18 320)",
    floors: generateFloors("bldg-c", 46, [
      { id: 1, floorKey: "bldg-c-f1", name: "Floor 1", company: "Quantum Labs",          zones: ["bldg-c-f1-main"],                      status: "Optimal", temp: 21.0, occ: 0, capacity: 12, color: "oklch(0.80 0.20 315)" },
      { id: 2, floorKey: "bldg-c-f2", name: "Floor 2", company: "BioData Research",      zones: ["bldg-c-f2-main"],                      status: "Optimal", temp: 22.3, occ: 0, capacity: 14, color: "oklch(0.76 0.19 325)" },
      { id: 3, floorKey: "bldg-c-f3", name: "Floor 3", company: "Material Science Inc",  zones: ["bldg-c-f3-main"],                      status: "Optimal", temp: 22.8, occ: 0, capacity: 10, color: "oklch(0.72 0.17 335)" },
    ]),
  },
];

export const ALL_ZONES: string[] = BUILDINGS.flatMap((b) =>
  b.floors.flatMap((f) => f.zones)
);
