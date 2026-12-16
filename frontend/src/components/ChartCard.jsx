import { AlertCircle, Download, Inbox } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

export function ChartCard({
  title,
  description,
  actions,
  loading = false,
  error = null,
  empty = false,
  emptyMessage = 'No telemetry records match the active filters.',
  onRetry,
  onExportChart,
  className = '',
  contentClassName = '',
  children,
}) {
  return (
    <Card
      className={`flex flex-col rounded-2xl border-border/80 bg-card shadow-sm ${className}`}
    >
      <CardHeader className="flex flex-col gap-2 border-b border-border/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <CardTitle className="font-heading text-base font-bold text-foreground">
            {title}
          </CardTitle>
          {description && (
            <CardDescription className="text-xs text-muted-foreground">
              {description}
            </CardDescription>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {actions}
          {onExportChart && !loading && !error && !empty && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onExportChart}
              className="h-8 gap-1.5 rounded-lg text-xs"
              title="Export chart as PNG"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">PNG</span>
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className={`flex-1 p-4 sm:p-5 ${contentClassName}`}>
        {loading ? (
          <div className="flex h-72 flex-col justify-between gap-3">
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="h-52 w-full rounded-xl" />
            <div className="flex justify-between">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-3 w-16" />
            </div>
          </div>
        ) : error ? (
          <div className="flex h-72 flex-col items-center justify-center rounded-xl border border-dashed border-red-500/30 bg-red-500/5 p-6 text-center">
            <AlertCircle className="h-8 w-8 text-red-500" />
            <p className="mt-2 text-sm font-semibold text-foreground">
              Failed to load chart data
            </p>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">{error}</p>
            {onRetry && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetry}
                className="mt-4"
              >
                Retry
              </Button>
            )}
          </div>
        ) : empty ? (
          <div className="flex h-72 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center">
            <Inbox className="h-8 w-8 text-muted-foreground" />
            <p className="mt-2 text-sm font-medium text-foreground">No data available</p>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">{emptyMessage}</p>
          </div>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  );
}

export function exportEChartAsPng(chartRef, filename = 'enerlytics-chart.png') {
  const instance = chartRef?.current?.getEchartsInstance?.();
  if (!instance) return;
  const dataUrl = instance.getDataURL({
    type: 'png',
    pixelRatio: 2,
    backgroundColor: '#ffffff',
  });
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default ChartCard;
