import ReactECharts from 'echarts-for-react';
import { getChartThemeTokens } from '@/lib/theme';

export function EventComparisonChart({
  data,
  isDark = false,
  height = 360,
  chartRef,
}) {
  const tokens = getChartThemeTokens(isDark);
  const byZone = data?.by_zone || [];
  const zones = byZone.map((z) => z.zone_id);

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
        const row = byZone[idx];
        if (!row) return '';
        const sign = row.pct_diff >= 0 ? '+' : '';
        return `
          <div style="font-weight:700;margin-bottom:6px;">${row.zone_id}</div>
          <div>Normal Days (${row.normal_count}d): <strong>${row.normal_avg_kwh.toLocaleString('en-US', { minimumFractionDigits: 2 })} kWh</strong></div>
          <div>Event Days (${row.event_count}d): <strong>${row.event_avg_kwh.toLocaleString('en-US', { minimumFractionDigits: 2 })} kWh</strong></div>
          <div style="margin-top:6px;padding-top:6px;border-top:1px solid ${tokens.tooltipBorder};color:#10b981;font-weight:600;">
            Event Uplift: ${sign}${row.diff_kwh.toFixed(2)} kWh (${sign}${row.pct_diff.toFixed(2)}%)
          </div>
        `;
      },
    },
    legend: {
      top: 4,
      textStyle: { color: tokens.textColor, fontSize: 12 },
    },
    grid: {
      top: 44,
      left: 16,
      right: 16,
      bottom: 16,
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: zones,
      axisLine: { lineStyle: { color: tokens.axisLine } },
      axisLabel: { color: tokens.textColor, fontSize: 11, fontWeight: 600 },
    },
    yAxis: {
      type: 'value',
      name: 'Avg Daily (kWh)',
      nameTextStyle: { color: tokens.mutedText, fontSize: 11 },
      splitLine: { lineStyle: { color: tokens.gridLine, type: 'dashed' } },
      axisLabel: { color: tokens.mutedText, fontSize: 11 },
    },
    series: [
      {
        name: 'Normal Day',
        type: 'bar',
        barMaxWidth: 28,
        itemStyle: {
          color: '#06b6d4',
          borderRadius: [6, 6, 0, 0],
        },
        data: byZone.map((z) => z.normal_avg_kwh),
      },
      {
        name: 'Special Event Day',
        type: 'bar',
        barMaxWidth: 28,
        itemStyle: {
          color: '#10b981',
          borderRadius: [6, 6, 0, 0],
        },
        label: {
          show: true,
          position: 'top',
          formatter: (params) => {
            const row = byZone[params.dataIndex];
            if (!row) return '';
            const sign = row.pct_diff >= 0 ? '+' : '';
            return `${sign}${row.pct_diff.toFixed(1)}%`;
          },
          color: isDark ? '#6ee7b7' : '#047857',
          fontWeight: 700,
          fontSize: 11,
        },
        data: byZone.map((z) => z.event_avg_kwh),
      },
    ],
  };

  return (
    <ReactECharts
      ref={chartRef}
      option={option}
      notMerge={true}
      style={{ height: `${height}px`, width: '100%' }}
    />
  );
}

export default EventComparisonChart;
