import { Moon, Sun, Wifi, WifiOff } from 'lucide-react';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export function Header({
  title,
  subtitle,
  isDark,
  onToggleTheme,
  apiStatus = 'connected',
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-border/80 bg-background/85 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <SidebarTrigger className="h-9 w-9 rounded-lg border border-border bg-card text-foreground shadow-xs hover:bg-muted" />
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-heading text-lg font-bold tracking-tight text-foreground sm:text-xl">
                {title}
              </h1>
              <Badge
                variant="outline"
                className="hidden border-emerald-500/30 bg-emerald-500/10 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 sm:inline-flex"
              >
                ENERLYTICS
              </Badge>
            </div>
            {subtitle && (
              <p className="text-xs text-muted-foreground sm:text-sm">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Badge
            variant="outline"
            className={`gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
              apiStatus === 'connected'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
            }`}
          >
            {apiStatus === 'connected' ? (
              <>
                <Wifi className="h-3 w-3" />
                <span className="hidden sm:inline">API Live</span>
              </>
            ) : (
              <>
                <WifiOff className="h-3 w-3" />
                <span className="hidden sm:inline">API Offline</span>
              </>
            )}
          </Badge>

          <Button
            variant="outline"
            size="icon"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="h-9 w-9 rounded-lg border-border bg-card shadow-xs"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700" />
            )}
          </Button>
        </div>
      </div>
    </header>
  );
}

export default Header;
