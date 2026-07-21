import React from "react";

interface PanelHeaderProps {
  title: string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  accentColor?: string;
}

export function PanelHeader({
  title,
  subtitle,
  icon: Icon,
  accentColor,
}: PanelHeaderProps) {
  return (
    <div className="flex items-start gap-3">
      {Icon && (
        <div
          className="h-8 w-8 rounded-md border grid place-items-center flex-shrink-0"
          style={{
            borderColor: accentColor ? `${accentColor}60` : "oklch(0.78 0.14 195 / 0.3)",
            background: accentColor ? `${accentColor}18` : "oklch(0.78 0.14 195 / 0.1)",
          }}
        >
          <Icon className="h-4 w-4" style={{ color: accentColor ?? "oklch(0.78 0.14 195)" }} />
        </div>
      )}
      <div>
        <div className="font-display text-sm font-semibold tracking-tight">{title}</div>
        {subtitle && <div className="text-xs text-muted-foreground">{subtitle}</div>}
      </div>
    </div>
  );
}
