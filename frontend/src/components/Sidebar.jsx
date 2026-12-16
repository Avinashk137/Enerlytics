import {
  Activity,
  BarChart3,
  Cpu,
  Database,
  LayoutDashboard,
  MapPin,
  Zap,
} from 'lucide-react';
import {
  Sidebar as ShadcnSidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar';
import { Badge } from '@/components/ui/badge';

export const NAV_ITEMS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    subtitle: 'Executive overview & KPIs',
    icon: LayoutDashboard,
  },
  {
    id: 'analytics',
    label: 'Energy Analytics',
    subtitle: 'Trends, correlations & events',
    icon: BarChart3,
  },
  {
    id: 'zones',
    label: 'Zone Explorer',
    subtitle: 'Zone-level telemetry & comparison',
    icon: MapPin,
  },
  {
    id: 'prediction',
    label: 'Demand Prediction',
    subtitle: 'Random Forest demand forecast',
    icon: Cpu,
  },
  {
    id: 'dataset',
    label: 'Dataset Explorer',
    subtitle: 'Search, filter & CSV export',
    icon: Database,
  },
];

export function Sidebar({ activePage, onNavigate, modelInfo }) {
  return (
    <ShadcnSidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader className="border-b border-sidebar-border px-3 py-4">
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="flex items-center gap-3 text-left focus:outline-none group"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950 shadow-lg shadow-emerald-500/20 transition-transform group-hover:scale-105">
            <Zap className="h-5 w-5 fill-slate-950/15 stroke-[2.4]" />
          </div>
          <div className="flex flex-col overflow-hidden group-data-[collapsible=icon]:hidden">
            <span className="font-heading text-sm font-extrabold tracking-wider text-white">
              ENERLYTICS
            </span>
            <span className="truncate text-[10px] font-medium uppercase tracking-widest text-emerald-400/90">
              Intelligent Analytics
            </span>
          </div>
        </button>
      </SidebarHeader>

      <SidebarContent className="px-2 py-4">
        <SidebarGroup>
          <SidebarGroupLabel className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Platform Modules
          </SidebarGroupLabel>
          <SidebarGroupContent className="mt-1.5">
            <SidebarMenu className="gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      isActive={isActive}
                      tooltip={item.label}
                      onClick={() => onNavigate(item.id)}
                      className={`h-10 rounded-lg px-3 transition-all ${
                        isActive
                          ? 'bg-gradient-to-r from-emerald-500/20 to-cyan-500/10 text-emerald-300 border border-emerald-500/30 shadow-sm'
                          : 'text-slate-300 hover:bg-sidebar-accent hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-emerald-400' : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate font-medium">{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-3 group-data-[collapsible=icon]:hidden">
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-semibold text-slate-200">
              <Activity className="h-3.5 w-3.5 text-emerald-400" />
              ML Model Ready
            </span>
            <Badge className="border-emerald-500/30 bg-emerald-500/15 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/20">
              RF
            </Badge>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
            {modelInfo?.metrics?.r2
              ? `R² ${modelInfo.metrics.r2.toFixed(3)} · MAE ${modelInfo.metrics.mae_kwh.toFixed(1)} kWh`
              : 'RandomForestRegressor (300 trees)'}
          </p>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </ShadcnSidebar>
  );
}

export default Sidebar;
