import { Filter, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { getZoneColor } from '@/lib/theme';

export function Filters({
  zones = ['ZONE_01', 'ZONE_02', 'ZONE_03', 'ZONE_04', 'ZONE_05'],
  selectedZone = 'ALL',
  onZoneChange,
  multiSelectZones,
  selectedZones,
  onToggleZone,
  startMonth,
  endMonth,
  onStartMonthChange,
  onEndMonthChange,
  months = [],
  onReset,
  extraControls,
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <Filter className="h-3.5 w-3.5 text-emerald-500" />
          <span>Interactive Filters</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {extraControls}
          {onReset && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onReset}
              className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {onZoneChange && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">Zone</span>
            <Select value={selectedZone} onValueChange={onZoneChange}>
              <SelectTrigger className="h-9 w-40 rounded-lg text-xs">
                <SelectValue placeholder="All Zones" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Zones (City-wide)</SelectItem>
                {zones.map((zone) => (
                  <SelectItem key={zone} value={zone}>
                    {zone}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {multiSelectZones && selectedZones && onToggleZone && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-medium text-muted-foreground">
              Zones:
            </span>
            {zones.map((zone) => {
              const active = selectedZones.includes(zone);
              const color = getZoneColor(zone);
              return (
                <button
                  key={zone}
                  type="button"
                  onClick={() => onToggleZone(zone)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all ${
                    active
                      ? 'border-emerald-500/40 bg-emerald-500/12 text-foreground shadow-2xs'
                      : 'border-border bg-muted/40 text-muted-foreground hover:bg-muted'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: active ? color : '#94a3b8' }}
                  />
                  {zone}
                </button>
              );
            })}
            <Badge variant="outline" className="ml-1 text-[11px] text-muted-foreground">
              {selectedZones.length}/{zones.length}
            </Badge>
          </div>
        )}

        {months.length > 0 && onStartMonthChange && onEndMonthChange && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">Period</span>
            <Select value={startMonth} onValueChange={onStartMonthChange}>
              <SelectTrigger className="h-9 w-32 rounded-lg text-xs">
                <SelectValue placeholder="From" />
              </SelectTrigger>
              <SelectContent>
                {months.map((m) => (
                  <SelectItem key={`start-${m.value}`} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="text-xs text-muted-foreground">to</span>
            <Select value={endMonth} onValueChange={onEndMonthChange}>
              <SelectTrigger className="h-9 w-32 rounded-lg text-xs">
                <SelectValue placeholder="To" />
              </SelectTrigger>
              <SelectContent>
                {months.map((m) => (
                  <SelectItem key={`end-${m.value}`} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
    </div>
  );
}

export default Filters;
