import ReactECharts from 'echarts-for-react';
import { getChartThemeTokens } from '@/lib/theme';

export function CorrelationHeatmap({
  data,
  isDark = false,
  height = 360,
  chartRef,
}) {
  const tokens = getChartThemeTokens(isDark);
  const labels = data?.labels || [];
  const cells = (data?.cells || []).map((cell) => [cell.x, cell.y, cell.value]);

  const option = {
    backgroundColor: 'transparent',
    tooltip: {
      position: 'top',
      backgroundColor: tokens.tooltipBg,
      borderColor: tokens.tooltipBorder,
      borderWidth: 1,
      textStyle: { color: tokens.tooltipText, fontSize: 12 },
      formatter: (params) => {
        const [xIdx, yIdx, val] = params.value;
        const xName = labels[xIdx] || '';
        const yName = labels[yIdx] || '';
        const strength =
          Math.abs(val) >= 0.7
            ? 'Strong'
            : Math.abs(val) >= 0.35
              ? 'Moderate'
              : 'Weak';
        const direction = val > 0 ? 'Positive' : val < 0 ? 'Negative' : 'Neutral';
        return `
          <div style="font-weight:600;margin-bottom:4px;">${yName} × ${xName}</div>
          <div>Pearson r: <strong>${Number(val).toFixed(3)}</strong></div>
          <div style="opacity:0.75;font-size:11px;">${strength} ${direction} Correlation</div>
        `;
      },
    },
    grid: {
      top: 18,
      left: 16,
      right: 72,
      bottom: 24,
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: labels,
      splitArea: { show: true },
      axisLine: { lineStyle: { color: tokens.axisLine } },
      axisLabel: {
        color: tokens.textColor,
        fontSize: 11,
        interval: 0,
        rotate: 15,
      },
    },
    yAxis: {
      type: 'category',
      data: labels,
      splitArea: { show: true },
      axisLine: { lineStyle: { color: tokens.axisLine } },
      axisLabel: {
        color: tokens.textColor,
        fontSize: 11,
        interval: 0,
      },
    },
    visualMap: {
      min: -1,
      max: 1,
      calculable: true,
      orient: 'vertical',
      right: 6,
      top: 'center',
      inRange: {
        color: ['#e11d48', '#fb7185', isDark ? '#1e293b' : '#f1f5f9', '#22d3ee', '#059669'],
      },
      textStyle: {
        color: tokens.mutedText,
        fontSize: 11,
      },
    },
    series: [
      {
        name: 'Correlation',
        type: 'heatmap',
        data: cells,
        label: {
          show: true,
          formatter: (params) => Number(params.value[2]).toFixed(2),
          color: isDark ? '#f8fafc' : '#0f172a',
          fontWeight: 600,
          fontSize: 12,
        },
        itemStyle: {
          borderColor: tokens.cardBg,
          borderWidth: 3,
          borderRadius: 6,
        },
        emphasis: {
          itemStyle: {
            shadowBlur: 10,
            shadowColor: 'rgba(16, 185, 129, 0.35)',
          },
        },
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

export default CorrelationHeatmap;
