import { create } from "zustand";

interface BayOSStore {
  activeBuilding: string;
  activeFloor: number;
  hovered: { building: string; floor: number } | null;
  setActiveBuilding: (id: string) => void;
  setActiveFloor: (floor: number) => void;
  setHovered: (hovered: { building: string; floor: number } | null) => void;
}

export const useBayOSStore = create<BayOSStore>((set) => ({
  activeBuilding: "bldg-a",
  activeFloor: 1,
  hovered: null,
  setActiveBuilding: (id) => set((state) => {
    // Reset floor to 1 if switching building, unless it exists in that building
    return { activeBuilding: id, activeFloor: 1 };
  }),
  setActiveFloor: (floor) => set({ activeFloor: floor }),
  setHovered: (hovered) => set({ hovered }),
}));
