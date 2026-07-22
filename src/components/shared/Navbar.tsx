import React, { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Radio, Calendar as CalendarIcon, ChevronDown } from "lucide-react";
import { BUILDINGS } from "../../data/buildings";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";

const parseDs = (ds: string) => {
  if (!ds) return new Date();
  const [yyyy, mm, dd] = ds.split("-").map(Number);
  return new Date(yyyy, mm - 1, dd);
};

const formatToDs = (date: Date | undefined) => {
  if (!date) return "";
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
};

interface NavbarProps {
  currentHhmm: string;
  isLive: boolean;
  effectiveDs: string;
  availableDates: string[];
  setSelectedDate: (d: string) => void;
  activeBuilding?: string;
  setActiveBuilding?: (id: string) => void;
}

export function Navbar({
  currentHhmm,
  isLive,
  effectiveDs,
  availableDates,
  setSelectedDate,
  activeBuilding,
  setActiveBuilding,
}: NavbarProps) {
  const [calendarOpen, setCalendarOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 backdrop-blur bg-background/60 border-b border-border/60">
      <div className="mx-auto max-w-[1600px] px-6 h-14 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link to="/" className="flex items-center gap-3 hover:opacity-90 transition-opacity">
            <div className="relative h-8 w-8 rounded-md bg-teal/20 border border-teal/40 grid place-items-center">
              <div className="h-3 w-3 rounded-sm bg-teal shadow-[0_0_12px_var(--teal)]" />
            </div>
            <div className="font-display font-semibold tracking-tight text-foreground">
              Bay<span className="text-teal">OS</span>
            </div>
          </Link>
          <span className="ml-3 text-xs text-muted-foreground font-mono hidden lg:block">
            v4.0 · {isLive ? "live mode" : "cached simulation"} · {currentHhmm}
          </span>
        </div>

        {/* Building pill switcher (only shown on dashboard overview if activeBuilding props are supplied) */}
        {activeBuilding && setActiveBuilding ? (
          <div className="hidden md:flex items-center gap-1 rounded-lg bg-background/40 border border-border/50 p-1">
            {BUILDINGS.map((b) => (
              <button
                key={b.id}
                onClick={() => setActiveBuilding(b.id)}
                className={`px-3 py-1 rounded-md text-xs font-mono font-medium transition-all ${
                  activeBuilding === b.id
                    ? "bg-teal/15 text-teal border border-teal/40"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {b.shortName.replace("Tower ", "")}
              </button>
            ))}
          </div>
        ) : (
          <div className="hidden md:block w-10" /> // layout spacer
        )}

        <div className="flex items-center gap-6">
          <nav className="hidden md:flex items-center gap-6 text-sm">
            <Link
              to="/"
              activeOptions={{ exact: true }}
              className="text-muted-foreground hover:text-foreground [&.active]:text-teal [&.active]:font-semibold transition-all"
            >
              Overview
            </Link>
            <Link
              to="/workforce"
              className="text-muted-foreground hover:text-foreground [&.active]:text-teal [&.active]:font-semibold transition-all"
            >
              Workforce
            </Link>
          </nav>

          <span className="h-4 w-px bg-border/60 hidden md:block" />

          <div className="flex items-center gap-3">
            <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="h-8 bg-background/80 border border-border/60 hover:bg-accent/50 hover:text-teal rounded px-2.5 py-1 text-xs font-mono text-teal focus:outline-none flex items-center gap-2 cursor-pointer shadow-none"
                >
                  <CalendarIcon className="h-3.5 w-3.5" />
                  <span>{effectiveDs}</span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0 border border-border/60 bg-background/95 backdrop-blur-md" align="end">
                <Calendar
                  mode="single"
                  selected={parseDs(effectiveDs)}
                  onSelect={(date) => {
                    if (date) {
                      setSelectedDate(formatToDs(date));
                      setCalendarOpen(false);
                    }
                  }}
                  disabled={(date) => !availableDates.includes(formatToDs(date))}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
            <div className={`hidden sm:flex items-center gap-2 text-xs font-mono ${isLive ? "text-teal" : "text-amber-500"}`}>
              <Radio className="h-3.5 w-3.5 pulse-dot" /> {isLive ? "LIVE" : "SIM"} · Realtime
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
