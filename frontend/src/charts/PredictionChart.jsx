import ReactECharts from 'echarts-for-react';
import { getChartThemeTokens, getZoneColor } from '@/lib/theme';

/**
 * Supports three real-data visualizations:
 * - mode="sensitivity": Temperature sensitivity curve computed by the Random Forest model
 * - mode="zones": Predicted demand across all 5 zones for identical weather & event inputs
 * - mode="actual-vs-predicted": Chronological test-set Actual vs Predicted kWh from the saved model
 */
export function PredictionChart({
  mode = 'sensitivity',
  data,
  zoneHistoricalAvg,
  isDark = false,
  height = 330,
  chartRef,
}) {
  const tokens = getChartThemeTokens(isDark);

  if (mode === 'actual-vs-predicted') {
    const rows = data || [];
    const dates = rows.map((r) => r.date);
    const option = {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: tokens.tooltipBg,
        borderColor: tokens.tooltipBorder,
        borderWidth: 1,
        textStyle: { color: tokens.tooltipText, fontSize: 12 },
        valueFormatter: (v) =>
          `${Number(v).toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })} kWh`,
      },
      legend: {
        top: 4,
        textStyle: { color: tokens.textColor, fontSize: 12 },
      },
      grid: {
        top: 44,
        left: 16,
        right: 16,
        bottom: 48,
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        data: dates,
        axisLine: { lineStyle: { color: tokens.axisLine } },
        axisLabel: { color: tokens.mutedText, fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        name: 'Consumption (kWh)',
        nameTextStyle: { color: tokens.mutedText, fontSize: 11 },
        splitLine: { lineStyle: { color: tokens.gridLine, type: 'dashed' } },
        axisLabel: { color: tokens.mutedText, fontSize: 11 },
      },
      dataZoom: [
        { type: 'inside', start: 0, end: 100 },
        {
          type: 'slider',
          height: 18,
          bottom: 8,
          borderColor: tokens.gridLine,
          fillerColor: 'rgba(6, 182, 212, 0.16)',
          handleStyle: { color: '#06b6d4' },
          textStyle: { color: tokens.mutedText, fontSize: 10 },
        },
      ],
      series: [
        {
          name: 'Actual Consumption',
          type: 'line',
          smooth: 0.25,
          symbol: 'none',
          lineStyle: { width: 2.5, color: '#06b6d4' },
          itemStyle: { color: '#06b6d4' },
          data: rows.map((r) => r.actual_kwh),
        },
        {
          name: 'RF Model Predicted',
          type: 'line',
          smooth: 0.25,
          symbol: 'none',
          lineStyle: { width: 2.5, type: 'dashed', color: '#10b981' },
          itemStyle: { color: '#10b981' },
          data: rows.map((r) => r.predicted_kwh),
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

  if (mode === 'zones') {
    const rows = data || [];
    const option = {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: tokens.tooltipBg,
        borderColor: tokens.tooltipBorder,
        borderWidth: 1,
        textStyle: { color: tokens.tooltipText, fontSize: 12 },
        valueFormatter: (v) => `${Number(v).toFixed(2)} kWh`,
      },
      grid: {
        top: 28,
        left: 16,
        right: 16,
        bottom: 16,
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        data: rows.map((r) => r.zone_id),
        axisLine: { lineStyle: { color: tokens.axisLine } },
        axisLabel: { color: tokens.textColor, fontSize: 11, fontWeight: 600 },
      },
      yAxis: {
        type: 'value',
        name: 'Predicted (kWh)',
        nameTextStyle: { color: tokens.mutedText, fontSize: 11 },
        splitLine: { lineStyle: { color: tokens.gridLine, type: 'dashed' } },
        axisLabel: { color: tokens.mutedText, fontSize: 11 },
      },
      series: [
        {
          name: 'Predicted Demand',
          type: 'bar',
          barMaxWidth: 42,
          label: {
            show: true,
            position: 'top',
            formatter: (p) => `${Number(p.value).toFixed(0)}`,
            color: tokens.textColor,
            fontSize: 11,
            fontWeight: 600,
          },
          data: rows.map((r) => ({
            value: r.predicted_kwh,
            itemStyle: {
              color: getZoneColor(r.zone_id),
              opacity: r.is_selected ? 1 : 0.45,
              borderRadius: [8, 8, 0, 0],
              borderWidth: r.is_selected ? 2 : 0,
              borderColor: isDark ? '#ffffff' : '#0f172a',
            },
          })),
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

  // Default: temperature sensitivity curve
  const points = data || [];
  const option = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: tokens.tooltipBg,
      borderColor: tokens.tooltipBorder,
      borderWidth: 1,
      textStyle: { color: tokens.tooltipText, fontSize: 12 },
      formatter: (params) => {
        const item = params?.[0];
        if (!item) return '';
        const pt = points[item.dataIndex];
        return `
          <div style="font-weight:700;margin-bottom:4px;">Temp: ${pt.temperature}°C ${pt.is_selected ? '(Selected)' : ''}</div>
          <div>Predicted Demand: <strong>${pt.predicted_kwh.toLocaleString('en-US', { minimumFractionDigits: 2 })} kWh</strong></div>
        `;
      },
    },
    grid: {
      top: 32,
      left: 16,
      right: 22,
      bottom: 18,
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: points.map((p) => `${p.temperature}°C`),
      axisLine: { lineStyle: { color: tokens.axisLine } },
      axisLabel: { color: tokens.mutedText, fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      name: 'Predicted (kWh)',
      nameTextStyle: { color: tokens.mutedText, fontSize: 11 },
      splitLine: { lineStyle: { color: tokens.gridLine, type: 'dashed' } },
      axisLabel: { color: tokens.mutedText, fontSize: 11 },
      scale: true,
    },
    series: [
      {
        name: 'Model Sensitivity',
        type: 'line',
        smooth: 0.3,
        lineStyle: { width: 3, color: '#10b981' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(16, 185, 129, 0.28)' },
              { offset: 1, color: 'rgba(6, 182, 212, 0.02)' },
            ],
          },
        },
        data: points.map((p) => ({
          value: p.predicted_kwh,
          symbol: 'circle',
          symbolSize: p.is_selected ? 12 : 7,
          itemStyle: {
            color: p.is_selected ? '#06b6d4' : '#10b981',
            borderColor: '#ffffff',
            borderWidth: 2,
          },
        })),
        markLine: zoneHistoricalAvg
          ? {
              silent: true,
              lineStyle: { color: '#f59e0b', type: 'dashed', width: 1.5 },
              label: {
                formatter: `Zone Hist Avg: ${Number(zoneHistoricalAvg).toFixed(0)} kWh`,
                color: '#f59e0b',
                fontSize: 11,
                position: 'insideEndTop',
              },
              data: [{ yAxis: zoneHistoricalAvg }],
            }
          : undefined,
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

export default PredictionChart;
