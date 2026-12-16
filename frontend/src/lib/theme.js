/**
 * Shared visual tokens, zone colors, and formatting helpers for ENERLYTICS.
 */

export const ZONE_COLORS = {
  ZONE_01: '#10b981', // Emerald
  ZONE_02: '#06b6d4', // Cyan
  ZONE_03: '#3b82f6', // Cobalt Blue
  ZONE_04: '#f59e0b', // Amber
  ZONE_05: '#8b5cf6', // Violet
};

export const ZONE_LABELS = {
  ZONE_01: 'ZONE_01',
  ZONE_02: 'ZONE_02',
  ZONE_03: 'ZONE_03',
  ZONE_04: 'ZONE_04',
  ZONE_05: 'ZONE_05',
};

export function getZoneColor(zoneId) {
  return ZONE_COLORS[zoneId] || '#10b981';
}

export function formatKwh(value, decimals = 2) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }
  return `${Number(value).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} kWh`;
}

export function formatNumber(value, decimals = 2) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }
  return Number(value).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function getChartThemeTokens(isDark) {
  return {
    textColor: isDark ? '#cbd5e1' : '#334155',
    mutedText: isDark ? '#94a3b8' : '#64748b',
    gridLine: isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(15, 23, 42, 0.08)',
    axisLine: isDark ? 'rgba(148, 163, 184, 0.25)' : 'rgba(15, 23, 42, 0.16)',
    tooltipBg: isDark ? '#0f172a' : '#ffffff',
    tooltipBorder: isDark ? '#1e293b' : '#e2e8f0',
    tooltipText: isDark ? '#f1f5f9' : '#0f172a',
    cardBg: isDark ? '#0f172a' : '#ffffff',
  };
}
