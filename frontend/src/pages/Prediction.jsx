import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Calendar,
  Cpu,
  Droplets,
  Sparkles,
  Thermometer,
  TrendingDown,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { energyApi } from '@/services/energyApi';
import { ChartCard, exportEChartAsPng } from '@/components/ChartCard';
import { PredictionChart } from '@/charts/PredictionChart';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatKwh, formatNumber, getZoneColor } from '@/lib/theme';

const ZONES = ['ZONE_01', 'ZONE_02', 'ZONE_03', 'ZONE_04', 'ZONE_05'];

function getTomorrowIso() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function Prediction({ isDark }) {
  const [zoneId, setZoneId] = useState('ZONE_03');
  const [temperature, setTemperature] = useState(28.5);
  const [humidity, setHumidity] = useState(64);
  const [specialEvent, setSpecialEvent] = useState(0);
  const [forecastDate, setForecastDate] = useState(getTomorrowIso);

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [validationError, setValidationError] = useState(null);

  const sensitivityChartRef = useRef(null);
  const zonesChartRef = useRef(null);

  const runPrediction = useCallback(async (inputs) => {
    const tempVal = Number(inputs.temperature);
    const humVal = Number(inputs.humidity);

    if (Number.isNaN(tempVal) || tempVal < -20 || tempVal > 60) {
      setValidationError('Temperature must be between -20°C and 60°C.');
      return;
    }
    if (Number.isNaN(humVal) || humVal < 0 || humVal > 100) {
      setValidationError('Humidity must be between 0% and 100%.');
      return;
    }

    setValidationError(null);
    setLoading(true);
    setError(null);
    try {
      const response = await energyApi.predictDemand({
        zone_id: inputs.zoneId,
        temperature: tempVal,
        humidity: humVal,
        special_event: Number(inputs.specialEvent),
        forecast_date: inputs.forecastDate || undefined,
      });
      setResult(response);
    } catch (err) {
      setError(err.message || 'Prediction request failed.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    runPrediction({
      zoneId: 'ZONE_03',
      temperature: 28.5,
      humidity: 64,
      specialEvent: 0,
      forecastDate: getTomorrowIso(),
    });
  }, [runPrediction]);

  const handleSubmit = (e) => {
    e.preventDefault();
    runPrediction({ zoneId, temperature, humidity, specialEvent, forecastDate });
  };

  const pred = result?.prediction;
  const ctx = result?.context;
  const deltaPositive = (ctx?.delta_vs_zone_avg_kwh ?? 0) >= 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Input Form Panel */}
        <Card className="rounded-2xl border-border/80 bg-card shadow-sm xl:col-span-5">
          <CardHeader className="border-b border-border/60 pb-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                  <Cpu className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="font-heading text-base font-bold">
                    Forecast Parameters
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Connected to saved RandomForestRegressor pipeline
                  </CardDescription>
                </div>
              </div>
              <Badge
                variant="outline"
                className="border-emerald-500/30 bg-emerald-500/10 text-[11px] text-emerald-700 dark:text-emerald-300"
              >
                Live ML
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="p-5">
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Zone Selection */}
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Zone ID
                </label>
                <Select value={zoneId} onValueChange={setZoneId}>
                  <SelectTrigger className="h-10 w-full rounded-xl font-mono text-sm">
                    <SelectValue placeholder="Select Zone" />
                  </SelectTrigger>
                  <SelectContent>
                    {ZONES.map((z) => (
                      <SelectItem key={z} value={z}>
                        <span className="inline-flex items-center gap-2 font-mono">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: getZoneColor(z) }}
                          />
                          {z}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Temperature */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    <Thermometer className="h-3.5 w-3.5 text-amber-500" />
                    Temperature (°C)
                  </label>
                  <Input
                    type="number"
                    step="0.5"
                    min={-20}
                    max={60}
                    value={temperature}
                    onChange={(e) => setTemperature(e.target.value)}
                    className="h-8 w-24 rounded-lg text-right font-mono text-xs"
                  />
                </div>
                <input
                  type="range"
                  min={-20}
                  max={60}
                  step={0.5}
                  value={Number(temperature) || 0}
                  onChange={(e) => setTemperature(Number(e.target.value))}
                  className="h-2 w-full cursor-pointer accent-emerald-500"
                />
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>-20°C</span>
                  <span>20°C</span>
                  <span>60°C</span>
                </div>
              </div>

              {/* Humidity */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    <Droplets className="h-3.5 w-3.5 text-cyan-500" />
                    Humidity (%)
                  </label>
                  <Input
                    type="number"
                    step="1"
                    min={0}
                    max={100}
                    value={humidity}
                    onChange={(e) => setHumidity(e.target.value)}
                    className="h-8 w-24 rounded-lg text-right font-mono text-xs"
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={Number(humidity) || 0}
                  onChange={(e) => setHumidity(Number(e.target.value))}
                  className="h-2 w-full cursor-pointer accent-cyan-500"
                />
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>0%</span>
                  <span>50%</span>
                  <span>100%</span>
                </div>
              </div>

              {/* Special Event */}
              <div className="space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
                  Special Event (0 or 1)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSpecialEvent(0)}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all ${
                      specialEvent === 0
                        ? 'border-cyan-500/50 bg-cyan-500/12 text-cyan-700 dark:text-cyan-300 shadow-2xs'
                        : 'border-border bg-muted/40 text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    0 · Normal Day
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpecialEvent(1)}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all ${
                      specialEvent === 1
                        ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                        : 'border-border bg-muted/40 text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    1 · Special Event
                  </button>
                </div>
              </div>

              {/* Forecast Date */}
              <div className="space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                  Forecast Date
                </label>
                <Input
                  type="date"
                  value={forecastDate}
                  onChange={(e) => setForecastDate(e.target.value)}
                  className="h-10 rounded-xl font-mono text-xs"
                />
              </div>

              {(validationError || error) && (
                <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{validationError || error}</span>
                </div>
              )}

              <Button
                type="submit"
                disabled={loading}
                className="h-11 w-full rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 text-sm font-semibold text-white shadow-md shadow-emerald-500/15 hover:from-emerald-700 hover:to-cyan-700"
              >
                {loading ? 'Running Random Forest Inference...' : 'Predict Next-Day Demand'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Prediction Result & Context */}
        <div className="space-y-5 xl:col-span-7">
          <motion.div
            key={pred ? `${pred.zone_id}-${pred.predicted_kwh}` : 'init'}
            initial={{ opacity: 0.7, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
          >
            <Card className="relative overflow-hidden rounded-2xl border-emerald-500/30 bg-card shadow-sm">
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-emerald-500/10 via-cyan-500/5 to-transparent" />
              <CardContent className="relative p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge className="border-emerald-500/30 bg-emerald-500/15 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        {pred?.zone_id || zoneId}
                      </Badge>
                      {pred && (
                        <span className="font-mono text-xs text-muted-foreground">
                          {pred.forecast_date} ({pred.day_of_week})
                        </span>
                      )}
                    </div>
                    <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Predicted Electricity Consumption
                    </p>
                    <div className="mt-1 flex items-baseline gap-2.5">
                      <span className="font-heading text-4xl font-extrabold tracking-tight text-foreground tabular-nums sm:text-5xl">
                        {pred ? formatNumber(pred.predicted_kwh, 2) : '—'}
                      </span>
                      <span className="text-lg font-semibold text-emerald-600 dark:text-emerald-400">
                        kWh
                      </span>
                    </div>
                  </div>

                  {ctx && (
                    <div className="rounded-xl border border-border/80 bg-background/80 p-3.5 text-right backdrop-blur-xs">
                      <div className="text-[11px] font-medium text-muted-foreground">
                        vs {pred?.zone_id} Historical Avg
                      </div>
                      <div
                        className={`mt-1 flex items-center justify-end gap-1 font-mono text-sm font-bold ${
                          deltaPositive
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {deltaPositive ? (
                          <TrendingUp className="h-4 w-4" />
                        ) : (
                          <TrendingDown className="h-4 w-4" />
                        )}
                        {deltaPositive ? '+' : ''}
                        {ctx.delta_vs_zone_avg_kwh.toFixed(1)} kWh (
                        {deltaPositive ? '+' : ''}
                        {ctx.delta_vs_zone_avg_pct.toFixed(1)}%)
                      </div>
                      <div className="mt-1 text-[11px] text-muted-foreground">
                        Baseline: {formatKwh(ctx.zone_historical_avg_kwh, 1)}
                      </div>
                    </div>
                  )}
                </div>

                {/* Input Summary Strip */}
                {result?.inputs && (
                  <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-border/60 pt-4 sm:grid-cols-4">
                    <div className="rounded-xl bg-muted/50 px-3 py-2">
                      <div className="text-[11px] text-muted-foreground">Selected Zone</div>
                      <div className="mt-0.5 font-mono text-xs font-bold text-foreground">
                        {result.inputs.zone_id}
                      </div>
                    </div>
                    <div className="rounded-xl bg-muted/50 px-3 py-2">
                      <div className="text-[11px] text-muted-foreground">Temperature</div>
                      <div className="mt-0.5 font-mono text-xs font-bold text-foreground">
                        {Number(result.inputs.temperature).toFixed(1)}°C
                      </div>
                    </div>
                    <div className="rounded-xl bg-muted/50 px-3 py-2">
                      <div className="text-[11px] text-muted-foreground">Humidity</div>
                      <div className="mt-0.5 font-mono text-xs font-bold text-foreground">
                        {Number(result.inputs.humidity).toFixed(0)}%
                      </div>
                    </div>
                    <div className="rounded-xl bg-muted/50 px-3 py-2">
                      <div className="text-[11px] text-muted-foreground">Event Flag</div>
                      <div className="mt-0.5 font-mono text-xs font-bold text-foreground">
                        {result.inputs.special_event === 1 ? '1 (Special Event)' : '0 (Normal)'}
                      </div>
                    </div>
                  </div>
                )}

                {ctx && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <Zap className="h-3.5 w-3.5 text-emerald-500" />
                      Event Impact (same weather):{' '}
                      <strong className="font-mono text-foreground">
                        {ctx.event_impact_kwh >= 0 ? '+' : ''}
                        {ctx.event_impact_kwh.toFixed(1)} kWh
                      </strong>{' '}
                      (Normal {formatNumber(ctx.normal_day_estimate_kwh, 0)} vs Event{' '}
                      {formatNumber(ctx.event_day_estimate_kwh, 0)} kWh)
                    </span>
                    {result?.model && (
                      <span className="font-mono text-[11px]">
                        {result.model.model_name} · MAE ±{result.model.mae_kwh} kWh
                      </span>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* Prediction Result Visualizations */}
          <Tabs defaultValue="sensitivity" className="w-full">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <TabsList className="rounded-xl">
                <TabsTrigger value="sensitivity" className="rounded-lg text-xs">
                  Temperature Sensitivity
                </TabsTrigger>
                <TabsTrigger value="zones" className="rounded-lg text-xs">
                  All-Zones Forecast
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="sensitivity" className="mt-3">
              <ChartCard
                title="Model Temperature Sensitivity Curve"
                description="Random Forest predictions across nearby temperatures holding zone, humidity, and event constant"
                loading={loading && !result}
                error={error}
                empty={!loading && !result?.sensitivity_curve?.length}
                onExportChart={() =>
                  exportEChartAsPng(
                    sensitivityChartRef,
                    `enerlytics-prediction-sensitivity-${zoneId}.png`
                  )
                }
              >
                <PredictionChart
                  chartRef={sensitivityChartRef}
                  mode="sensitivity"
                  data={result?.sensitivity_curve || []}
                  zoneHistoricalAvg={ctx?.zone_historical_avg_kwh}
                  isDark={isDark}
                  height={300}
                />
              </ChartCard>
            </TabsContent>

            <TabsContent value="zones" className="mt-3">
              <ChartCard
                title="Cross-Zone Demand Forecast (Identical Conditions)"
                description={`Predicted load across all 5 zones at ${temperature}°C, ${humidity}% RH, SpecialEvent=${specialEvent}`}
                loading={loading && !result}
                error={error}
                empty={!loading && !result?.zone_comparison?.length}
                onExportChart={() =>
                  exportEChartAsPng(zonesChartRef, 'enerlytics-prediction-all-zones.png')
                }
              >
                <PredictionChart
                  chartRef={zonesChartRef}
                  mode="zones"
                  data={result?.zone_comparison || []}
                  isDark={isDark}
                  height={300}
                />
              </ChartCard>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}

export default Prediction;
