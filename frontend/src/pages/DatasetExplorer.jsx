import { useCallback, useEffect, useState } from 'react';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  RotateCcw,
  Search,
} from 'lucide-react';
import { energyApi } from '@/services/energyApi';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatNumber, getZoneColor } from '@/lib/theme';

const ALL_ZONES = ['ZONE_01', 'ZONE_02', 'ZONE_03', 'ZONE_04', 'ZONE_05'];

export function DatasetExplorer() {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [zoneId, setZoneId] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [specialEvent, setSpecialEvent] = useState('ALL');
  const [sortBy, setSortBy] = useState('Date');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Debounce search input slightly for smooth typing
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadDataset = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await energyApi.getDataset({
        search: search || undefined,
        zone_id: zoneId === 'ALL' ? undefined : zoneId,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        special_event: specialEvent === 'ALL' ? undefined : specialEvent,
        sort_by: sortBy,
        sort_dir: sortDir,
        page,
        page_size: pageSize,
      });
      setData(res);
    } catch (err) {
      setError(err.message || 'Unable to fetch dataset records.');
    } finally {
      setLoading(false);
    }
  }, [search, zoneId, startDate, endDate, specialEvent, sortBy, sortDir, page, pageSize]);

  useEffect(() => {
    loadDataset();
  }, [loadDataset]);

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortDir('desc');
    }
    setPage(1);
  };

  const handleReset = () => {
    setSearchInput('');
    setSearch('');
    setZoneId('ALL');
    setStartDate('');
    setEndDate('');
    setSpecialEvent('ALL');
    setSortBy('Date');
    setSortDir('desc');
    setPage(1);
  };

  const handleDownloadCsv = () => {
    const url = energyApi.getDatasetExportUrl({
      search: search || undefined,
      zone_id: zoneId === 'ALL' ? undefined : zoneId,
      start_date: startDate || undefined,
      end_date: endDate || undefined,
      special_event: specialEvent === 'ALL' ? undefined : specialEvent,
    });
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const records = data?.records || [];
  const pagination = data?.pagination || {
    page: 1,
    page_size: pageSize,
    total_records: 0,
    total_pages: 1,
  };
  const summary = data?.summary;
  const bounds = data?.date_bounds;

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <Card className="rounded-2xl border-border/80 bg-card shadow-sm">
        <CardHeader className="border-b border-border/60 px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-500/12 text-cyan-600 dark:text-cyan-400">
                <Database className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="font-heading text-base font-bold">
                  Synthetic Electricity Dataset Explorer
                </CardTitle>
                <CardDescription className="text-xs">
                  Filter, sort, inspect, and export records from city_energy_consumption.csv
                </CardDescription>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleReset}
                className="h-9 gap-1.5 rounded-xl text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleDownloadCsv}
                disabled={pagination.total_records === 0}
                className="h-9 gap-1.5 rounded-xl bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Download className="h-3.5 w-3.5" />
                Download Filtered CSV
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search date, zone, temperature, kWh, or 'event'..."
                className="h-9 rounded-xl pl-9 text-xs"
              />
            </div>

            <Select
              value={zoneId}
              onValueChange={(v) => {
                setZoneId(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-9 rounded-xl text-xs">
                <SelectValue placeholder="All Zones" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Zones</SelectItem>
                {(data?.known_zones || ALL_ZONES).map((z) => (
                  <SelectItem key={z} value={z}>
                    {z}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={specialEvent}
              onValueChange={(v) => {
                setSpecialEvent(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-9 rounded-xl text-xs">
                <SelectValue placeholder="All Day Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Day Types</SelectItem>
                <SelectItem value="1">Special Event Days (1)</SelectItem>
                <SelectItem value="0">Normal Days (0)</SelectItem>
              </SelectContent>
            </Select>

            <div className="flex items-center gap-2">
              <Input
                type="date"
                value={startDate}
                min={bounds?.min}
                max={bounds?.max}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                aria-label="Start date"
                className="h-9 rounded-xl font-mono text-xs"
              />
              <Input
                type="date"
                value={endDate}
                min={bounds?.min}
                max={bounds?.max}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                aria-label="End date"
                className="h-9 rounded-xl font-mono text-xs"
              />
            </div>
          </div>

          {/* Filtered slice summary */}
          {summary && (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <Badge variant="outline" className="rounded-lg font-mono">
                Matches: {formatNumber(summary.total_records, 0)} rows
              </Badge>
              <Badge variant="outline" className="rounded-lg font-mono">
                Avg Load: {formatNumber(summary.avg_consumption_kwh, 2)} kWh
              </Badge>
              <Badge variant="outline" className="rounded-lg font-mono">
                Total Load: {formatNumber(summary.total_consumption_kwh, 0)} kWh
              </Badge>
              <Badge variant="outline" className="rounded-lg font-mono">
                Avg Temp: {summary.avg_temperature.toFixed(1)}°C
              </Badge>
              <Badge variant="outline" className="rounded-lg font-mono">
                Events: {summary.event_count}
              </Badge>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Data Table */}
      <Card className="rounded-2xl border-border/80 bg-card shadow-sm">
        <CardContent className="p-0">
          {error ? (
            <div className="flex flex-col items-center justify-center p-10 text-center">
              <p className="text-sm font-semibold text-red-600 dark:text-red-400">
                {error}
              </p>
              <Button variant="outline" size="sm" onClick={loadDataset} className="mt-3">
                Retry
              </Button>
            </div>
          ) : loading ? (
            <div className="space-y-3 p-5">
              {Array.from({ length: 8 }).map((_, idx) => (
                <Skeleton key={idx} className="h-9 w-full rounded-lg" />
              ))}
            </div>
          ) : records.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center">
              <Database className="h-8 w-8 text-muted-foreground" />
              <p className="mt-2 text-sm font-semibold text-foreground">
                No matching records found
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Try clearing your search query or widening the date range.
              </p>
              <Button variant="outline" size="sm" onClick={handleReset} className="mt-4">
                Clear Filters
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {[
                      { key: 'Date', label: 'Date', align: 'left' },
                      { key: 'ZoneID', label: 'Zone ID', align: 'left' },
                      { key: 'AvgTemperature', label: 'Avg Temp (°C)', align: 'right' },
                      { key: 'Humidity', label: 'Humidity (%)', align: 'right' },
                      { key: 'SpecialEvent', label: 'Special Event', align: 'center' },
                      {
                        key: 'EnergyConsumption (kWh)',
                        label: 'Energy Consumption (kWh)',
                        align: 'right',
                      },
                    ].map((col) => (
                      <TableHead
                        key={col.key}
                        className={`text-xs font-semibold ${
                          col.align === 'right'
                            ? 'text-right'
                            : col.align === 'center'
                              ? 'text-center'
                              : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSort(col.key)}
                          className="inline-flex items-center gap-1 hover:text-foreground"
                        >
                          {col.label}
                          <ArrowUpDown
                            className={`h-3 w-3 ${
                              sortBy === col.key
                                ? 'text-emerald-500'
                                : 'text-muted-foreground/60'
                            }`}
                          />
                        </button>
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {records.map((row) => (
                    <TableRow key={`${row.date}-${row.zone_id}`}>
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
                            1 · Event
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[11px] text-muted-foreground">
                            0 · Normal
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
          )}

          {/* Pagination Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-5 py-3.5 text-xs">
            <div className="flex items-center gap-2 text-muted-foreground">
              <span>Rows per page:</span>
              <Select
                value={String(pageSize)}
                onValueChange={(val) => {
                  setPageSize(Number(val));
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-8 w-20 rounded-lg text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[15, 25, 50, 100].map((size) => (
                    <SelectItem key={size} value={String(size)}>
                      {size}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span className="ml-2 font-mono">
                Page {pagination.page} of {pagination.total_pages} ({pagination.total_records} rows)
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 gap-1 rounded-lg text-xs"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.total_pages || loading}
                onClick={() =>
                  setPage((p) => Math.min(pagination.total_pages, p + 1))
                }
                className="h-8 gap-1 rounded-lg text-xs"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default DatasetExplorer;
