interface StatsCardProps {
  label: string;
  value: string;
  className?: string;
}

/** One label/value pair; rendered inside the popup's stats `<dl>`. */
export function StatsCard({ label, value, className }: StatsCardProps) {
  return (
    <div class="stat-card">
      <dt class="label">{label}</dt>
      <dd class={`value ${className || ""}`}>{value}</dd>
    </div>
  );
}
