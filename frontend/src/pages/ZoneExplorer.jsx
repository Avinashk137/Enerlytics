import { useCallback, useEffect, useRef, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { Calendar, Droplets, Flame, MapPin, Thermometer, Zap } from 'lucide-react';
import { energyApi } from '@/services/energyApi';
import { KPICard } from '@/components/KPICard';
import { ChartCard, exportEChartAsPng } from '@/components/ChartCard';
import { ZoneComparisonChart } from '@/charts/ZoneComparisonChart';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  formatKwh,
  formatNumber,
  getChartThemeTokens,
  getZoneColor,
} from '@/lib/theme';

const DEFAULT_ZONES = ['ZONE_01', 'ZONE_02', 'ZONE_03', 'ZONE_04', 'ZONE_05'];

export function ZoneExplorer({ isDark, initialZone = 'ZONE_01', onZoneChange }) {
  const [selectedZone, setSelectedZone] = useState(
    DEFAULT_ZONES.includes(initialZone) ? initialZone : 'ZONE_01'
  );
  const [zonePayload, setZonePayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const dailyChartRef = useRef(null);
  const monthlyChartRef = useRef(null);
  const compareChartRef = useRef(null);

  useEffect(() => {
    if (initialZone && DEFAULT_ZONES.includes(initialZone)) {
      setSelectedZone(initialZone);
    }
  }, [initialZone]);

  const loadZone = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await energyApi.getZones({ zone_id: selectedZone });
      setZonePayload(res);
    } catch (err) {
      setError(err.message || 'Unable to load zone telemetry.');
    } finally {
      setLoading(false);
    }
  }, [selectedZone]);

  useEffect(() => {
    loadZone();
  }, [loadZone]);

  const handleSelectZone = (z) => {
    setSelectedZone(z);
    onZoneChange?.(z);
  };

  const zonesList = zonePayload?.zones || [];
  const activeZoneStats = zonesList.find((z) => z.zone_id === selectedZone);
  const dailySeries = zonePayload?.daily_series || [];
  const monthlyBreakdown = zonePayload?.monthly_breakdown || [];
  const tokens = getChartThemeTokens(isDark);
  const zoneColor = getZoneColor(selectedZone);

  const dailyChartOption = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: tokens.tooltipBg,
      borderColor: tokens.tooltipBorder,
      borderWidth: 1,
      textStyle: { color: tokens.tooltipText, fontSize: 12 },
      formatter: (params) => {
        const idx = params?.[0]?.dataIndex ?? 0;
        const row = dailySeries[idx];
        if (!row) return '';
        return `
          <div style="font-weight:700;margin-bottom:4px;">${row.date} · ${row.zone_id}</div>
          <div>Consumption: <strong>${formatNumber(row.energy_consumption_kwh, 2)} kWh</strong></div>
          <div>Temp: ${row.avg_temperature.toFixed(1)}°C · Humidity: ${row.humidity.toFixed(1)}%</div>
          <div>Day Type: <strong>${row.special_event === 1 ? 'Special Event' : 'Normal'}</strong></div>
        `;
      },
    },
    grid: { top: 28, left: 16, right: 16, bottom: 52, containLabel: true },
    xAxis: {
      type: 'category',
      data: dailySeries.map((d) => d.date),
      axisLine: { lineStyle: { color: tokens.axisLine } },
      axisLabel: { color: tokens.mutedText, fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      name: 'Daily (kWh)',
      nameTextStyle: { color: tokens.mutedText, fontSize: 11 },
      splitLine: { lineStyle: { color: tokens.gridLine, type: 'dashed' } },
      axisLabel: { color: tokens.mutedText, fontSize: 11 },
      scale: true,
    },
    dataZoom: [
      { type: 'inside', start: 0, end: 100 },
      {
        type: 'slider',
        height: 20,
        bottom: 8,
        borderColor: tokens.gridLine,
        fillerColor: 'rgba(16, 185, 129, 0.16)',
        handleStyle: { color: zoneColor },
        textStyle: { color: tokens.mutedText, fontSize: 10 },
      },
    ],
    series: [
      {
        name: selectedZone,
        type: 'line',
        smooth: 0.2,
        lineStyle: { width: 2, color: zoneColor },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: `${zoneColor}44` },
              { offset: 1, color: `${zoneColor}05` },
            ],
          },
        },
        data: dailySeries.map((d) => ({
          value: d.energy_consumption_kwh,
          symbol: d.special_event === 1 ? 'diamond' : 'none',
          symbolSize: d.special_event === 1 ? 10 : 4,
          itemStyle: {
            color: d.special_event === 1 ? '#f59e0b' : zoneColor,
          },
        })),
      },
    ],
  };

  const monthlyChartOption = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: tokens.tooltipBg,
      borderColor: tokens.tooltipBorder,
      borderWidth: 1,
      textStyle: { color: tokens.tooltipText, fontSize: 12 },
    },
    legend: {
      top: 4,
      textStyle: { color: tokens.textColor, fontSize: 12 },
    },
    grid: { top: 44, left: 16, right: 20, bottom: 16, containLabel: true },
    xAxis: {
      type: 'category',
      data: monthlyBreakdown.map((m) => m.label),
      axisLine: { lineStyle: { color: tokens.axisLine } },
      axisLabel: { color: tokens.mutedText, fontSize: 11 },
    },
    yAxis: [
      {
        type: 'value',
        name: 'Avg kWh',
        nameTextStyle: { color: tokens.mutedText, fontSize: 11 },
        splitLine: { lineStyle: { color: tokens.gridLine, type: 'dashed' } },
        axisLabel: { color: tokens.mutedText, fontSize: 11 },
      },
      {
        type: 'value',
        name: 'Avg Temp (°C)',
        nameTextStyle: { color: tokens.mutedText, fontSize: 11 },
        splitLine: { show: false },
        axisLabel: { color: tokens.mutedText, fontSize: 11, formatter: '{value}°C' },
      },
    ],
    series: [
      {
        name: 'Monthly Avg (kWh)',
        type: 'bar',
        barMaxWidth: 28,
        itemStyle: { color: zoneColor, borderRadius: [6, 6, 0, 0] },
        data: monthlyBreakdown.map((m) => m.avg_kwh),
      },
      {
        name: 'Avg Temperature (°C)',
        type: 'line',
        yAxisIndex: 1,
        smooth: 0.3,
        lineStyle: { width: 2.5, color: '#f59e0b' },
        itemStyle: { color: '#f59e0b' },
        data: monthlyBreakdown.map((m) => m.avg_temp),
      },
    ],
  };

  return (
    <div className="space-y-6">
      {/* Zone Selector Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-emerald-500" />
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Select City Zone
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(zonePayload?.known_zones || DEFAULT_ZONES).map((zone) => {
            const active = selectedZone === zone;
            const color = getZoneColor(zone);
            return (
              <Button
                key={zone}
                type="button"
                variant={active ? 'default' : 'outline'}
                size="sm"
                onClick={() => handleSelectZone(zone)}
                className={`h-9 gap-2 rounded-xl font-mono text-xs font-semibold ${
                  active
                    ? 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700'
                    : ''
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: color }}
                />
                {zone}
              </Button>
            );
          })}
        </div>
      </div>

      {/* Zone KPI Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KPICard
          index={0}
          loading={loading}
          title={`${selectedZone} Avg Daily`}
          value={activeZoneStats ? formatKwh(activeZoneStats.avg_daily_kwh) : '—'}
          badgeText={activeZoneStats ? `${activeZoneStats.share_pct}% share` : null}
          subtitle={
            activeZoneStats
              ? `Total: ${formatNumber(activeZoneStats.total_kwh, 0)} kWh across ${activeZoneStats.record_count} days`
              : 'Loading zone statistics...'
          }
          icon={Zap}
          accent="emerald"
        />

        <KPICard
          index={1}
          loading={loading}
          title="Peak vs Minimum Load"
          value={
            activeZoneStats ? `${formatNumber(activeZoneStats.max_kwh, 0)} kWh` : '—'
          }
          badgeText={
            activeZoneStats
              ? `Min ${formatNumber(activeZoneStats.min_kwh, 0)}`
              : null
          }
          subtitle={
            activeZoneStats
              ? `Daily std dev: ${formatNumber(activeZoneStats.std_kwh, 1)} kWh`
              : 'Observed range'
          }
          icon={Flame}
          accent="amber"
        />

        <KPICard
          index={2}
          loading={loading}
          title="Mean Weather Profile"
          value={
            activeZoneStats ? `${activeZoneStats.avg_temp.toFixed(1)}°C` : '—'
          }
          badgeText={
            activeZoneStats
              ? `${activeZoneStats.avg_humidity.toFixed(1)}% RH`
              : null
          }
          subtitle="Annual mean temperature & relative humidity"
          icon={Thermometer}
          accent="cyan"
        />

        <KPICard
          index={3}
          loading={loading}
          title="Special Event Days"
          value={activeZoneStats ? `${activeZoneStats.event_days} days` : '—'}
          badgeText={
            activeZoneStats
              ? `${((activeZoneStats.event_days / Math.max(1, activeZoneStats.record_count)) * 100).toFixed(1)}%`
              : null
          }
          subtitle="Highlighted with amber markers on daily chart"
          icon={Calendar}
          accent="blue"
        />
      </div>

      {/* Daily Consumption + Monthly Trend */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <ChartCard
            title={`${selectedZone} Daily Consumption Trajectory`}
            description="365-day synthetic electricity profile (amber diamonds mark Special Event days)"
            loading={loading}
            error={error}
            empty={!loading && dailySeries.length === 0}
            onRetry={loadZone}
            onExportChart={() =>
              exportEChartAsPng(dailyChartRef, `enerlytics-${selectedZone}-daily.png`)
            }
          >
            <ReactECharts
              ref={dailyChartRef}
              option={dailyChartOption}
              notMerge={true}
              style={{ height: '350px', width: '100%' }}
            />
          </ChartCard>
        </div>

        <div className="xl:col-span-5">
          <ChartCard
            title={`${selectedZone} Monthly Trend & Temperature`}
            description="Monthly average kWh compared against ambient temperature"
            loading={loading}
            error={error}
            empty={!loading && monthlyBreakdown.length === 0}
            onRetry={loadZone}
            onExportChart={() =>
              exportEChartAsPng(monthlyChartRef, `enerlytics-${selectedZone}-monthly.png`)
            }
          >
            <ReactECharts
              ref={monthlyChartRef}
              option={monthlyChartOption}
              notMerge={true}
              style={{ height: '350px', width: '100%' }}
            />
          </ChartCard>
        </div>
      </div>

      {/* Cross-Zone Comparison */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <ChartCard
            title="Compare All Zones"
            description={`Highlighting ${selectedZone} against peer zones (click any bar to switch)`}
            loading={loading}
            error={error}
            empty={!loading && zonesList.length === 0}
            onRetry={loadZone}
            onExportChart={() =>
              exportEChartAsPng(compareChartRef, 'enerlytics-zone-ranking.png')
            }
          >
            <ZoneComparisonChart
              chartRef={compareChartRef}
              zones={zonesList}
              selectedZone={selectedZone}
              onSelectZone={handleSelectZone}
              isDark={isDark}
              height={320}
            />
          </ChartCard>
        </div>

        <div className="xl:col-span-5">
          <ChartCard
            title="Zone Telemetry Ranking"
            description="Annual synthetic summary across all 5 zones"
            loading={loading}
            error={error}
            empty={!loading && zonesList.length === 0}
          >
            <div className="space-y-2.5">
              {zonesList.map((z, rank) => {
                const isSelected = z.zone_id === selectedZone;
                return (
                  <button
                    key={z.zone_id}
                    type="button"
                    onClick={() => handleSelectZone(z.zone_id)}
                    className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition-all ${
                      isSelected
                        ? 'border-emerald-500/40 bg-emerald-500/10 shadow-xs'
                        : 'border-border/70 bg-muted/30 hover:bg-muted/60'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-background font-mono text-xs font-bold text-muted-foreground">
                        #{rank + 1}
                      </span>
                      <div>
                        <div className="flex items-center gap-2 font-mono text-xs font-bold text-foreground">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: getZoneColor(z.zone_id) }}
                          />
                          {z.zone_id}
                          {isSelected && (
                            <Badge className="bg-emerald-500/20 text-[10px] text-emerald-700 dark:text-emerald-300">
                              Active
                            </Badge>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                          <span>{z.avg_temp.toFixed(1)}°C</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5">
                            <Droplets className="h-3 w-3" />
                            {z.avg_humidity.toFixed(0)}%
                          </span>
                          <span>·</span>
                          <span>{z.event_days} events</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="font-mono text-sm font-bold text-foreground tabular-nums">
                        {formatNumber(z.avg_daily_kwh, 1)} kWh/d
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {z.share_pct}% city share
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </ChartCard>
        </div>
      </div>
    </div>
  );
}

export default ZoneExplorer;
