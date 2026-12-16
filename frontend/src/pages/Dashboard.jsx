import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Cpu,
  Flame,
  MapPin,
  RefreshCw,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';
import { energyApi } from '@/services/energyApi';
import { KPICard } from '@/components/KPICard';
import { ChartCard, exportEChartAsPng } from '@/components/ChartCard';
import { MonthlyTrendChart } from '@/charts/MonthlyTrendChart';
import { ZoneComparisonChart } from '@/charts/ZoneComparisonChart';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatKwh, formatNumber, getZoneColor } from '@/lib/theme';

export function Dashboard({ isDark, onNavigate, onInspectZone }) {
  const [summary, setSummary] = useState(null);
  const [monthly, setMonthly] = useState(null);
  const [zonesData, setZonesData] = useState(null);
  const [monthlyMetric, setMonthlyMetric] = useState('avg_kwh');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const monthlyChartRef = useRef(null);
  const zoneChartRef = useRef(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [summaryRes, monthlyRes, zonesRes] = await Promise.all([
        energyApi.getSummary(),
        energyApi.getMonthlyAnalytics(),
        energyApi.getZones(),
      ]);
      setSummary(summaryRes);
      setMonthly(monthlyRes);
      setZonesData(zonesRes);
    } catch (err) {
      setError(err.message || 'Unable to load dashboard telemetry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const kpis = summary?.kpis;
  const model = summary?.model;
  const recentRecords = summary?.recent_records || [];

  return (
    <div className="space-y-6">
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={loadDashboard} className="gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KPICard
          index={0}
          loading={loading}
          title="Total Energy Consumption"
          value={kpis ? `${formatNumber(kpis.total_consumption_kwh, 0)} kWh` : '—'}
          badgeText={kpis ? `${kpis.unique_dates} days` : null}
          subtitle={
            kpis
              ? `${formatNumber(kpis.total_records, 0)} records (${kpis.date_range.start} to ${kpis.date_range.end})`
              : 'Loading dataset span...'
          }
          icon={Zap}
          accent="emerald"
        />

        <KPICard
          index={1}
          loading={loading}
          title="Avg Daily Consumption"
          value={kpis ? formatKwh(kpis.avg_daily_consumption_kwh) : '—'}
          badgeText={kpis ? `${kpis.zone_count} zones` : null}
          subtitle={
            kpis
              ? `City-wide daily mean: ${formatNumber(kpis.avg_city_daily_kwh, 0)} kWh/day`
              : 'Per-zone daily average'
          }
          icon={Activity}
          accent="cyan"
        />

        <KPICard
          index={2}
          loading={loading}
          title="Highest Consumption Zone"
          value={kpis?.highest_zone?.zone_id || '—'}
          badgeText={
            kpis?.highest_zone
              ? `${formatNumber(kpis.highest_zone.avg_daily_kwh, 1)} kWh/d`
              : null
          }
          subtitle={
            kpis?.highest_zone
              ? `Cumulative: ${formatNumber(kpis.highest_zone.total_kwh, 0)} kWh`
              : 'Top-consuming city zone'
          }
          icon={Flame}
          accent="amber"
        />

        <KPICard
          index={3}
          loading={loading}
          title="Model MAE"
          value={model?.metrics ? `${model.metrics.mae_kwh.toFixed(2)} kWh` : '—'}
          badgeText={model?.metrics ? `R² ${model.metrics.r2.toFixed(3)}` : null}
          subtitle={
            model?.metrics
              ? `RandomForest · RMSE ${model.metrics.rmse_kwh.toFixed(2)} kWh`
              : 'Holdout test performance'
          }
          icon={Cpu}
          accent="blue"
        />
      </div>

      {/* Primary Charts */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <ChartCard
            title="Monthly Electricity Consumption"
            description="Month-wise trajectory across all 5 synthetic city zones"
            loading={loading}
            error={error}
            empty={!loading && (!monthly?.months || monthly.months.length === 0)}
            onRetry={loadDashboard}
            onExportChart={() =>
              exportEChartAsPng(monthlyChartRef, 'enerlytics-dashboard-monthly.png')
            }
            actions={
              <div className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setMonthlyMetric('avg_kwh')}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    monthlyMetric === 'avg_kwh'
                      ? 'bg-card text-foreground shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Daily Avg
                </button>
                <button
                  type="button"
                  onClick={() => setMonthlyMetric('total_kwh')}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    monthlyMetric === 'total_kwh'
                      ? 'bg-card text-foreground shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Monthly Sum
                </button>
              </div>
            }
          >
            <MonthlyTrendChart
              chartRef={monthlyChartRef}
              data={monthly}
              metric={monthlyMetric}
              isDark={isDark}
              height={340}
              enableZoom={false}
            />
          </ChartCard>
        </div>

        <div className="xl:col-span-5">
          <ChartCard
            title="Zone-Wise Consumption Comparison"
            description="Click any zone bar to open Zone Explorer telemetry"
            loading={loading}
            error={error}
            empty={!loading && (!zonesData?.zones || zonesData.zones.length === 0)}
            onRetry={loadDashboard}
            onExportChart={() =>
              exportEChartAsPng(zoneChartRef, 'enerlytics-zone-comparison.png')
            }
          >
            <ZoneComparisonChart
              chartRef={zoneChartRef}
              zones={zonesData?.zones || []}
              isDark={isDark}
              height={340}
              onSelectZone={(zoneId) => onInspectZone?.(zoneId)}
            />
          </ChartCard>
        </div>
      </div>

      {/* Recent Energy Statistics Table */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: 0.15 }}
      >
        <ChartCard
          title="Recent Energy Statistics"
          description="Most recent daily observations recorded in the synthetic dataset"
          loading={loading}
          error={error}
          empty={!loading && recentRecords.length === 0}
          onRetry={loadDashboard}
          actions={
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onNavigate('prediction')}
                className="h-8 gap-1.5 rounded-lg text-xs"
              >
                <Cpu className="h-3.5 w-3.5 text-emerald-500" />
                Forecast Demand
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => onNavigate('dataset')}
                className="h-8 gap-1.5 rounded-lg bg-emerald-600 text-xs text-white hover:bg-emerald-700"
              >
                Explore All Records
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          }
        >
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs font-semibold">Date</TableHead>
                  <TableHead className="text-xs font-semibold">Zone ID</TableHead>
                  <TableHead className="text-right text-xs font-semibold">
                    Avg Temp (°C)
                  </TableHead>
                  <TableHead className="text-right text-xs font-semibold">
                    Humidity (%)
                  </TableHead>
                  <TableHead className="text-center text-xs font-semibold">
                    Special Event
                  </TableHead>
                  <TableHead className="text-right text-xs font-semibold">
                    Consumption (kWh)
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentRecords.map((row) => (
                  <TableRow
                    key={`${row.date}-${row.zone_id}`}
                    className="cursor-pointer transition-colors hover:bg-muted/50"
                    onClick={() => onInspectZone?.(row.zone_id)}
                  >
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {row.date}
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-foreground">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: getZoneColor(row.zone_id) }}
                        />
                        {row.zone_id}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      {row.avg_temperature.toFixed(2)}°C
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      {row.humidity.toFixed(2)}%
                    </TableCell>
                    <TableCell className="text-center">
                      {row.special_event === 1 ? (
                        <Badge className="border-emerald-500/30 bg-emerald-500/15 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          Event Day
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[11px] text-muted-foreground">
                          Normal
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-semibold text-foreground tabular-nums">
                      {formatNumber(row.energy_consumption_kwh, 2)} kWh
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {kpis?.peak_day_date && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-cyan-500" />
                Peak city-wide day: <strong className="text-foreground">{kpis.peak_day_date}</strong> (
                {formatNumber(kpis.peak_day_city_kwh, 2)} kWh across all zones)
              </span>
              <span>Click any row to inspect zone details</span>
            </div>
          )}
        </ChartCard>
      </motion.div>
    </div>
  );
}

export default Dashboard;
