import React from "react";
import { Zap } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip } from "recharts";
import { PanelHeader } from "../shared/PanelHeader";

interface UtilityPanelProps {
  utilityData: { name: string; value: number }[];
  accentColor: string;
}

export function UtilityPanel({ utilityData, accentColor }: UtilityPanelProps) {
  return (
    <div className="panel p-5">
      <PanelHeader title="Energy by Utility" subtitle="Active floor today (kWh)" icon={Zap} />
      <div className="mt-3 h-40">
        <ResponsiveContainer>
          <BarChart data={utilityData} layout="vertical" margin={{ top: 5, right: 20, left: 0, bottom: 0 }}>
            <XAxis type="number" stroke="oklch(0.72 0.02 210)" fontSize={10} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey="name" stroke="oklch(0.72 0.02 210)" fontSize={11} tickLine={false} axisLine={false} width={60} />
            <Tooltip
              cursor={{ fill: "oklch(0.78 0.14 195 / 0.08)" }}
              contentStyle={{
                background: "oklch(0.19 0.025 220 / 0.95)",
                border: "1px solid oklch(0.35 0.03 215)",
                borderRadius: 8,
                color: "white",
              }}
            />
            <Bar dataKey="value" fill="oklch(0.78 0.14 195)" radius={[0, 6, 6, 0]} name="Consumption (kWh)" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
