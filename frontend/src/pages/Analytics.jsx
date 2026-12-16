import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { energyApi } from '@/services/energyApi';
import { Filters } from '@/components/Filters';
import { ChartCard, exportEChartAsPng } from '@/components/ChartCard';
import { MonthlyTrendChart } from '@/charts/MonthlyTrendChart';
import { CorrelationHeatmap } from '@/charts/CorrelationHeatmap';
import { EventComparisonChart } from '@/charts/EventComparisonChart';
import { ZoneComparisonChart } from '@/charts/ZoneComparisonChart';
import { PredictionChart } from '@/charts/PredictionChart';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatNumber } from '@/lib/theme';

const ALL_ZONES = ['ZONE_01', 'ZONE_02', 'ZONE_03', 'ZONE_04', 'ZONE_05'];

function getLastDayOfMonth(ym) {
  const [yearStr, monthStr] = String(ym || '2025-12').split('-');
  const year = Number(yearStr) || 2025;
  const month = Number(monthStr) || 12;
  const lastDay = new Date(year, month, 0).getDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
}

export function Analytics({ isDark }) {
  const [selectedZones, setSelectedZones] = useState(ALL_ZONES);
  const [startMonth, setStartMonth] = useState('2025-01');
  const [endMonth, setEndMonth] = useState('2025-12');
  const [monthlyMetric, setMonthlyMetric] = useState('avg_kwh');
  const [correlationZone, setCorrelationZone] = useState('ALL');
  const [perfZone, setPerfZone] = useState('ALL');

  const [allMonths, setAllMonths] = useState([]);
  const [monthlyData, setMonthlyData] = useState(null);
  const [correlationData, setCorrelationData] = useState(null);
  const [eventData, setEventData] = useState(null);
  const [zonesData, setZonesData] = useState(null);
  const [modelPerfData, setModelPerfData] = useState(null);

  const [loadingMain, setLoadingMain] = useState(true);
  const [loadingCorr, setLoadingCorr] = useState(true);
  const [loadingPerf, setLoadingPerf] = useState(true);

  const [monthlyError, setMonthlyError] = useState(null);
  const [eventsError, setEventsError] = useState(null);
  const [zonesError, setZonesError] = useState(null);
  const [corrError, setCorrError] = useState(null);
  const [perfError, setPerfError] = useState(null);

  const monthlyRef = useRef(null);
  const corrRef = useRef(null);
  const eventRef = useRef(null);
  const zoneRef = useRef(null);
  const perfRef = useRef(null);

  const zoneQueryParam = useMemo(() => {
    if (selectedZones.length === 0) return 'NONE';
    if (selectedZones.length === ALL_ZONES.length) return undefined;
    return selectedZones.join(',');
  }, [selectedZones]);

  const loadAnalytics = useCallback(async () => {
    setLoadingMain(true);
    setMonthlyError(null);
    setEventsError(null);
    setZonesError(null);

    if (zoneQueryParam === 'NONE') {
      setMonthlyData({ months: [], month_labels: [], zones: [], series: {} });
      setEventData({ overall: [], by_zone: [], uplift_pct: 0, uplift_kwh: 0 });
      setZonesData({ zones: [] });
      setLoadingMain(false);
      return;
    }

    const [monthlyOutcome, eventsOutcome, zonesOutcome] = await Promise.allSettled([
      energyApi.getMonthlyAnalytics({
        zone_id: zoneQueryParam,
        start_month: startMonth,
        end_month: endMonth,
      }),
      energyApi.getEventAnalytics({ zone_id: zoneQueryParam }),
      energyApi.getZones({
        start_date: `${startMonth}-01`,
        end_date: getLastDayOfMonth(endMonth),
      }),
    ]);

    if (monthlyOutcome.status === 'fulfilled') {
      const monthlyRes = monthlyOutcome.value;
      setMonthlyData(monthlyRes);
      if (monthlyRes.months?.length) {
        setAllMonths((prev) =>
          prev.length > 0
            ? prev
            : monthlyRes.months.map((m, idx) => ({
                value: m,
                label: monthlyRes.month_labels[idx] || m,
              }))
        );
      }
    } else {
      setMonthlyError(monthlyOutcome.reason?.message || 'Failed to load monthly trends.');
    }

    if (eventsOutcome.status === 'fulfilled') {
      setEventData(eventsOutcome.value);
    } else {
      setEventsError(eventsOutcome.reason?.message || 'Failed to load event comparison.');
    }

    if (zonesOutcome.status === 'fulfilled') {
      const zonesRes = zonesOutcome.value;
      const filteredZoneList = (zonesRes.zones || []).filter((z) =>
        selectedZones.includes(z.zone_id)
      );
      setZonesData({ ...zonesRes, zones: filteredZoneList });
    } else {
      setZonesError(zonesOutcome.reason?.message || 'Failed to load zone comparison.');
    }

    setLoadingMain(false);
  }, [zoneQueryParam, startMonth, endMonth, selectedZones]);

  const loadCorrelation = useCallback(async () => {
    setLoadingCorr(true);
    setCorrError(null);
    try {
      const res = await energyApi.getCorrelationAnalytics({
        zone_id: correlationZone === 'ALL' ? undefined : correlationZone,
      });
      setCorrelationData(res);
    } catch (err) {
      setCorrError(err.message || 'Failed to load correlation matrix.');
    } finally {
      setLoadingCorr(false);
    }
  }, [correlationZone]);

  const loadModelPerf = useCallback(async () => {
    setLoadingPerf(true);
    setPerfError(null);
    try {
      const res = await energyApi.getModelPerformance({
        zone_id: perfZone === 'ALL' ? undefined : perfZone,
      });
      setModelPerfData(res);
    } catch (err) {
      setPerfError(err.message || 'Failed to load model evaluation series.');
    } finally {
      setLoadingPerf(false);
    }
  }, [perfZone]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useEffect(() => {
    loadCorrelation();
  }, [loadCorrelation]);

  useEffect(() => {
    loadModelPerf();
  }, [loadModelPerf]);

  const handleToggleZone = (zoneId) => {
    setSelectedZones((prev) =>
      prev.includes(zoneId) ? prev.filter((z) => z !== zoneId) : [...prev, zoneId].sort()
    );
  };

  const handleStartMonthChange = (val) => {
    setStartMonth(val);
    if (val > endMonth) setEndMonth(val);
  };

  const handleEndMonthChange = (val) => {
    setEndMonth(val);
    if (val < startMonth) setStartMonth(val);
  };

  const handleReset = () => {
    setSelectedZones(ALL_ZONES);
    setStartMonth('2025-01');
    setEndMonth('2025-12');
    setMonthlyMetric('avg_kwh');
    setCorrelationZone('ALL');
    setPerfZone('ALL');
  };

  const normalOverall = eventData?.overall?.find((x) => x.special_event === 0);
  const eventOverall = eventData?.overall?.find((x) => x.special_event === 1);

  return (
    <div className="space-y-6">
      <Filters
        zones={ALL_ZONES}
        multiSelectZones={true}
        selectedZones={selectedZones}
        onToggleZone={handleToggleZone}
        months={
          allMonths.length > 0
            ? allMonths
            : [
                { value: '2025-01', label: 'Jan 2025' },
                { value: '2025-12', label: 'Dec 2025' },
              ]
        }
        startMonth={startMonth}
        endMonth={endMonth}
        onStartMonthChange={handleStartMonthChange}
        onEndMonthChange={handleEndMonthChange}
        onReset={handleReset}
        extraControls={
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
              Avg Daily (kWh)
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
              Monthly Total (kWh)
            </button>
          </div>
        }
      />

      {/* A. Monthly Energy Consumption Trends */}
      <ChartCard
        title="Monthly Energy Consumption Trends"
        description="Interactive multi-zone time series with zoom slider, hover tooltips, and toggleable legends"
        loading={loadingMain}
        error={monthlyError}
        empty={!loadingMain && !monthlyError && (!monthlyData?.months?.length || selectedZones.length === 0)}
        emptyMessage="Select at least one zone to display monthly trends."
        onRetry={loadAnalytics}
        onExportChart={() =>
          exportEChartAsPng(monthlyRef, 'enerlytics-monthly-trends.png')
        }
      >
        <MonthlyTrendChart
          chartRef={monthlyRef}
          data={monthlyData}
          selectedZones={selectedZones}
          metric={monthlyMetric}
          isDark={isDark}
          height={380}
          enableZoom={true}
        />
      </ChartCard>

      {/* B. Correlation Heatmap & C. Event vs Non-Event Consumption */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <ChartCard
          title="Weather & Event Correlation Heatmap"
          description="Pearson correlation across AvgTemperature, Humidity, SpecialEvent, and EnergyConsumption (ZoneID excluded as categorical)"
          loading={loadingCorr}
          error={corrError}
          empty={!loadingCorr && !corrError && !correlationData?.cells?.length}
          onRetry={loadCorrelation}
          onExportChart={() =>
            exportEChartAsPng(corrRef, 'enerlytics-correlation-heatmap.png')
          }
          actions={
            <Select value={correlationZone} onValueChange={setCorrelationZone}>
              <SelectTrigger className="h-8 w-36 rounded-lg text-xs">
                <SelectValue placeholder="Scope" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Zones</SelectItem>
                {ALL_ZONES.map((z) => (
                  <SelectItem key={z} value={z}>
                    {z}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          }
        >
          <CorrelationHeatmap
            chartRef={corrRef}
            data={correlationData}
            isDark={isDark}
            height={340}
          />
        </ChartCard>

        <ChartCard
          title="Event vs Non-Event Consumption"
          description="Zone-wise average daily load comparison on special event vs normal days"
          loading={loadingMain}
          error={eventsError}
          empty={!loadingMain && !eventsError && !eventData?.by_zone?.length}
          onRetry={loadAnalytics}
          onExportChart={() =>
            exportEChartAsPng(eventRef, 'enerlytics-event-comparison.png')
          }
          actions={
            eventData?.by_zone?.length > 0 && (
              <Badge className="border-emerald-500/30 bg-emerald-500/12 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                Overall Uplift: +{eventData.uplift_pct.toFixed(1)}%
              </Badge>
            )
          }
        >
          <EventComparisonChart
            chartRef={eventRef}
            data={eventData}
            isDark={isDark}
            height={300}
          />
          {normalOverall && eventOverall && (
            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border/60 pt-3 text-center text-xs">
              <div className="rounded-xl bg-muted/50 p-2">
                <div className="text-muted-foreground">Normal Day Avg</div>
                <div className="mt-0.5 font-mono font-bold text-foreground">
                  {formatNumber(normalOverall.avg_kwh, 1)} kWh
                </div>
              </div>
              <div className="rounded-xl bg-muted/50 p-2">
                <div className="text-muted-foreground">Event Day Avg</div>
                <div className="mt-0.5 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {formatNumber(eventOverall.avg_kwh, 1)} kWh
                </div>
              </div>
              <div className="rounded-xl bg-muted/50 p-2">
                <div className="text-muted-foreground">Delta</div>
                <div className="mt-0.5 font-mono font-bold text-cyan-600 dark:text-cyan-400">
                  +{formatNumber(eventData.uplift_kwh, 1)} kWh
                </div>
              </div>
            </div>
          )}
        </ChartCard>
      </div>

      {/* Additional Charts: Zone Comparison & Actual vs Predicted */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-5">
          <ChartCard
            title="Zone-Wise Electricity Comparison"
            description="Selected period comparison across active zones"
            loading={loadingMain}
            error={zonesError}
            empty={!loadingMain && !zonesError && !zonesData?.zones?.length}
            onRetry={loadAnalytics}
            onExportChart={() =>
              exportEChartAsPng(zoneRef, 'enerlytics-zones-bar.png')
            }
          >
            <ZoneComparisonChart
              chartRef={zoneRef}
              zones={zonesData?.zones || []}
              metric={monthlyMetric === 'total_kwh' ? 'total_kwh' : 'avg_daily_kwh'}
              isDark={isDark}
              height={340}
            />
          </ChartCard>
        </div>

        <div className="xl:col-span-7">
          <ChartCard
            title="Actual vs Predicted Consumption (Test Split)"
            description={
              modelPerfData?.model_info
                ? `Holdout evaluation from ${modelPerfData.model_info.test_start_date} · MAE ${modelPerfData.model_info.metrics.mae_kwh.toFixed(2)} kWh · R² ${modelPerfData.model_info.metrics.r2.toFixed(3)}`
                : 'Chronological holdout evaluation from saved RandomForestRegressor'
            }
            loading={loadingPerf}
            error={perfError}
            empty={!loadingPerf && !perfError && !modelPerfData?.daily_city_series?.length}
            onRetry={loadModelPerf}
            onExportChart={() =>
              exportEChartAsPng(perfRef, 'enerlytics-actual-vs-predicted.png')
            }
            actions={
              <Select value={perfZone} onValueChange={setPerfZone}>
                <SelectTrigger className="h-8 w-36 rounded-lg text-xs">
                  <SelectValue placeholder="Zone" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Zones (Mean)</SelectItem>
                  {ALL_ZONES.map((z) => (
                    <SelectItem key={z} value={z}>
                      {z}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
          >
            <PredictionChart
              chartRef={perfRef}
              mode="actual-vs-predicted"
              data={
                perfZone === 'ALL'
                  ? modelPerfData?.daily_city_series || []
                  : modelPerfData?.series || []
              }
              isDark={isDark}
              height={340}
            />
          </ChartCard>
        </div>
      </div>
    </div>
  );
}

export default Analytics;
