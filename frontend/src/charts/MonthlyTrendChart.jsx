import ReactECharts from 'echarts-for-react';
import { getChartThemeTokens, getZoneColor } from '@/lib/theme';

export function MonthlyTrendChart({
  data,
  selectedZones,
  metric = 'avg_kwh',
  isDark = false,
  height = 360,
  enableZoom = true,
  chartRef,
}) {
  const tokens = getChartThemeTokens(isDark);
  const months = data?.month_labels || [];
  const zonesToRender = (data?.zones || []).filter(
    (z) => !selectedZones || selectedZones.includes(z)
  );

  const series = zonesToRender.map((zone) => {
    const color = getZoneColor(zone);
    const points = (data?.series?.[zone] || []).map((item) =>
      metric === 'total_kwh' ? item.total_kwh : item.avg_kwh
    );

    return {
      name: zone,
      type: 'line',
      smooth: 0.3,
      symbol: 'circle',
      symbolSize: 7,
      showSymbol: true,
      lineStyle: {
        width: 2.5,
        color,
      },
      itemStyle: {
        color,
        borderWidth: 2,
        borderColor: tokens.cardBg,
      },
      emphasis: {
        focus: 'series',
      },
      data: points,
    };
  });

  const option = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: tokens.tooltipBg,
      borderColor: tokens.tooltipBorder,
      borderWidth: 1,
      textStyle: {
        color: tokens.tooltipText,
        fontSize: 12,
      },
      axisPointer: {
        type: 'cross',
        label: {
          backgroundColor: '#0f172a',
        },
      },
      valueFormatter: (value) =>
        value === null || value === undefined
          ? '—'
          : `${Number(value).toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })} kWh`,
    },
    legend: {
      top: 4,
      type: 'scroll',
      icon: 'roundRect',
      itemWidth: 12,
      itemHeight: 8,
      textStyle: {
        color: tokens.textColor,
        fontSize: 12,
      },
    },
    grid: {
      top: 46,
      left: 16,
      right: 18,
      bottom: enableZoom ? 56 : 16,
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: months,
      axisLine: { lineStyle: { color: tokens.axisLine } },
      axisLabel: { color: tokens.mutedText, fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      name: metric === 'total_kwh' ? 'Total (kWh)' : 'Avg Daily (kWh)',
      nameTextStyle: { color: tokens.mutedText, fontSize: 11 },
      splitLine: { lineStyle: { color: tokens.gridLine, type: 'dashed' } },
      axisLabel: {
        color: tokens.mutedText,
        fontSize: 11,
        formatter: (val) => `${Number(val).toLocaleString('en-US')}`,
      },
    },
    dataZoom: enableZoom
      ? [
          {
            type: 'inside',
            start: 0,
            end: 100,
          },
          {
            type: 'slider',
            height: 20,
            bottom: 8,
            borderColor: tokens.gridLine,
            fillerColor: 'rgba(16, 185, 129, 0.16)',
            handleStyle: { color: '#10b981' },
            textStyle: { color: tokens.mutedText, fontSize: 10 },
          },
        ]
      : [],
    series,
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

export default MonthlyTrendChart;
