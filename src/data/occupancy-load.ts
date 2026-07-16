export const OCC_LOAD = Array.from({ length: 24 }, (_, i) => {
  const hour = 7 + i * 0.5;
  const base = Math.sin((i - 4) / 3.5) * 60 + 110;
  const load = base + Math.sin(i / 2) * 25;
  return {
    t: `${Math.floor(hour)}:${hour % 1 ? "30" : "00"}`,
    occupancy: Math.max(30, Math.round(base + (Math.random() * 20 - 10))),
    load: Math.max(40, Math.round(load + (Math.random() * 20 - 10))),
  };
});
