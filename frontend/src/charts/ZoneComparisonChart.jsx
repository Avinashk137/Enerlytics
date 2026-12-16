import ReactECharts from 'echarts-for-react';
import { getChartThemeTokens, getZoneColor } from '@/lib/theme';

export function ZoneComparisonChart({
  zones = [],
  metric = 'avg_daily_kwh',
  selectedZone,
  onSelectZone,
  isDark = false,
  height = 340,
  chartRef,
}) {
  const tokens = getChartThemeTokens(isDark);

  const labels = zones.map((z) => z.zone_id);
  const values = zones.map((z) => {
    const val = metric === 'total_kwh' ? z.total_kwh : z.avg_daily_kwh;
    const isSelected = !selectedZone || selectedZone === 'ALL' || selectedZone === z.zone_id;
    return {
      value: val,
      itemStyle: {
        color: getZoneColor(z.zone_id),
        opacity: isSelected ? 1 : 0.35,
        borderRadius: [8, 8, 0, 0],
      },
    };
  });

  const option = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      backgroundColor: tokens.tooltipBg,
      borderColor: tokens.tooltipBorder,
      borderWidth: 1,
      textStyle: { color: tokens.tooltipText, fontSize: 12 },
      formatter: (params) => {
        const idx = params?.[0]?.dataIndex ?? 0;
        const z = zones[idx];
        if (!z) return '';
        return `
          <div style="font-weight:700;margin-bottom:6px;">${z.zone_id} (${z.share_pct}% city share)</div>
          <div>Avg Daily: <strong>${z.avg_daily_kwh.toLocaleString('en-US', { minimumFractionDigits: 2 })} kWh</strong></div>
          <div>Total: <strong>${z.total_kwh.toLocaleString('en-US', { minimumFractionDigits: 2 })} kWh</strong></div>
          <div>Range: ${z.min_kwh.toFixed(0)} – ${z.max_kwh.toFixed(0)} kWh</div>
          <div>Avg Temp: ${z.avg_temp.toFixed(1)}°C · Event Days: ${z.event_days}</div>
        `;
      },
    },
    grid: {
      top: 32,
      left: 16,
      right: 16,
      bottom: 16,
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: labels,
      axisLine: { lineStyle: { color: tokens.axisLine } },
      axisLabel: { color: tokens.textColor, fontSize: 11, fontWeight: 600 },
    },
    yAxis: {
      type: 'value',
      name: metric === 'total_kwh' ? 'Total (kWh)' : 'Avg Daily (kWh)',
      nameTextStyle: { color: tokens.mutedText, fontSize: 11 },
      splitLine: { lineStyle: { color: tokens.gridLine, type: 'dashed' } },
      axisLabel: {
        color: tokens.mutedText,
        fontSize: 11,
        formatter: (val) => Number(val).toLocaleString('en-US'),
      },
    },
    series: [
      {
        name: metric === 'total_kwh' ? 'Total Consumption' : 'Avg Daily Consumption',
        type: 'bar',
        barMaxWidth: 44,
        label: {
          show: true,
          position: 'top',
          formatter: (p) =>
            metric === 'total_kwh'
              ? `${(p.value / 1000).toFixed(0)}k`
              : `${Number(p.value).toFixed(0)}`,
          color: tokens.mutedText,
          fontSize: 11,
          fontWeight: 600,
        },
        data: values,
      },
    ],
  };

  const onEvents = onSelectZone
    ? {
        click: (params) => {
          if (params?.name) {
            onSelectZone(params.name);
          }
        },
      }
    : undefined;

  return (
    <ReactECharts
      ref={chartRef}
      option={option}
      onEvents={onEvents}
      notMerge={true}
      style={{ height: `${height}px`, width: '100%' }}
    />
  );
}

export default ZoneComparisonChart;
