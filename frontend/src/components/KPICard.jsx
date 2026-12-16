import { motion } from 'motion/react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';

const ACCENT_STYLES = {
  emerald: {
    iconWrap: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/25',
    badge: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    glow: 'from-emerald-500/10 via-transparent to-transparent',
  },
  cyan: {
    iconWrap: 'bg-cyan-500/12 text-cyan-600 dark:text-cyan-400 ring-1 ring-cyan-500/25',
    badge: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300',
    glow: 'from-cyan-500/10 via-transparent to-transparent',
  },
  blue: {
    iconWrap: 'bg-blue-500/12 text-blue-600 dark:text-blue-400 ring-1 ring-blue-500/25',
    badge: 'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300',
    glow: 'from-blue-500/10 via-transparent to-transparent',
  },
  amber: {
    iconWrap: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 ring-1 ring-amber-500/25',
    badge: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    glow: 'from-amber-500/10 via-transparent to-transparent',
  },
};

export function KPICard({
  title,
  value,
  subtitle,
  badgeText,
  icon: Icon,
  accent = 'emerald',
  loading = false,
  index = 0,
}) {
  const style = ACCENT_STYLES[accent] || ACCENT_STYLES.emerald;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: index * 0.05 }}
    >
      <Card className="relative overflow-hidden rounded-2xl border-border/80 bg-card shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
        <div
          className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${style.glow}`}
        />
        <CardContent className="relative p-5">
          {loading ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-9 w-9 rounded-xl" />
              </div>
              <Skeleton className="h-8 w-36" />
              <Skeleton className="h-3.5 w-44" />
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {title}
                </span>
                {Icon && (
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${style.iconWrap}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                )}
              </div>

              <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-2">
                <div className="font-heading text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-[1.65rem]">
                  {value}
                </div>
                {badgeText && (
                  <Badge variant="outline" className={`text-[11px] font-semibold ${style.badge}`}>
                    {badgeText}
                  </Badge>
                )}
              </div>

              {subtitle && (
                <p className="mt-2 text-xs text-muted-foreground">{subtitle}</p>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}

export default KPICard;
