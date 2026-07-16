export interface FloorConfig {
  id: number;
  name: string;
  zones: string[];
  status: string;
  temp: number;
  occ: number;
  color: string;
  capacity: number;
}

export const FLOORS: FloorConfig[] = [
  { id: 3, name: "Floor 3", zones: ["zoneD"], status: "Optimal", temp: 22.5, occ: 0, color: "oklch(0.75 0.18 320)", capacity: 8 },
  { id: 2, name: "Floor 2", zones: ["zoneA"], status: "Optimal", temp: 21.5, occ: 0, color: "oklch(0.82 0.14 90)", capacity: 15 },
  { id: 1, name: "Floor 1", zones: ["zoneB", "zoneC", "zoneE"], status: "Optimal", temp: 22.2, occ: 0, color: "oklch(0.88 0.15 190)", capacity: 27 },
];
