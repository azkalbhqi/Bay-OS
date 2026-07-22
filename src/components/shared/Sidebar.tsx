import React from "react";
import { Link } from "@tanstack/react-router";
import { Cpu, LayoutDashboard, Users, Settings, HelpCircle } from "lucide-react";

interface SidebarProps {
  activeTab: "dashboard" | "workforce";
}

export function Sidebar({ activeTab }: SidebarProps) {
  return (
    <aside className="w-64 bg-white border-r border-[#e2e8f0] flex flex-col justify-between p-6 shrink-0 relative z-20 h-full">
      <div className="space-y-8">
        {/* Logo & App Name */}
        <div className="flex items-center gap-2.5 px-2">
          <div className="w-9 h-9 rounded-xl bg-[#0d9488] flex items-center justify-center text-white shadow-sm shadow-[#0d9488]/30">
            <Cpu className="w-5 h-5" />
          </div>
          <span className="font-display text-xl font-bold tracking-tight text-slate-900">
            BayOS<span className="text-[#0d9488]">.</span>
          </span>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-6">
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2.5">
              Menu
            </div>

            {/* Active Dashboard Link */}
            <Link
              to="/"
              className={`w-full flex items-center justify-between py-2.5 px-3.5 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                activeTab === "dashboard"
                  ? "bg-[#f1f5f9] text-[#0d9488]"
                  : "text-slate-600 hover:bg-[#f8fafc] hover:text-slate-900"
              }`}
            >
              <div className="flex items-center gap-3">
                <LayoutDashboard className="w-4 h-4" />
                <span>Dashboard</span>
              </div>
              {activeTab === "dashboard" && <span className="w-1.5 h-1.5 rounded-full bg-[#0d9488]" />}
            </Link>

            {/* Workforce Logs Link */}
            <Link
              to="/workforce"
              className={`w-full flex items-center justify-between py-2.5 px-3.5 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                activeTab === "workforce"
                  ? "bg-[#f1f5f9] text-[#0d9488]"
                  : "text-slate-600 hover:bg-[#f8fafc] hover:text-slate-900"
              }`}
            >
              <div className="flex items-center gap-3">
                <Users className="w-4 h-4" />
                <span>Workforce Logs</span>
              </div>
              {activeTab === "workforce" && <span className="w-1.5 h-1.5 rounded-full bg-[#0d9488]" />}
            </Link>
          </div>

          <div className="space-y-1.5">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2.5">
              General
            </div>
            <button className="w-full flex items-center gap-3 py-2.5 px-3.5 rounded-xl text-xs font-semibold tracking-wide text-slate-600 hover:bg-[#f8fafc] hover:text-slate-900 transition-all">
              <Settings className="w-4 h-4" />
              <span>Settings</span>
            </button>
            <button className="w-full flex items-center gap-3 py-2.5 px-3.5 rounded-xl text-xs font-semibold tracking-wide text-slate-600 hover:bg-[#f8fafc] hover:text-slate-900 transition-all">
              <HelpCircle className="w-4 h-4" />
              <span>Help Support</span>
            </button>
          </div>
        </nav>
      </div>

      {/* Download Companion App Promo Card */}
      <div className="p-4.5 rounded-2xl bg-gradient-to-br from-[#0f172a] to-[#1e293b] text-white space-y-3 relative overflow-hidden shadow-md mt-6">
        <div className="absolute top-0 right-0 w-24 h-24 bg-[#0d9488]/10 rounded-full blur-xl pointer-events-none" />
        <div className="w-7 h-7 rounded-lg bg-teal-500/20 text-[#2dd4bf] flex items-center justify-center">
          <Cpu className="w-4 h-4" />
        </div>
        <div>
          <div className="text-xs font-bold font-display">Download App</div>
          <div className="text-[10px] text-slate-400 mt-1 leading-normal font-medium">
            Control HVAC, lighting & hot-desks from your phone.
          </div>
        </div>
        <a
          href="#"
          className="block text-center py-2 px-3 rounded-xl bg-[#0d9488] hover:bg-[#0f766e] text-white text-[11px] font-bold tracking-wide transition-all shadow-sm"
        >
          Get Mobile App
        </a>
      </div>
    </aside>
  );
}
