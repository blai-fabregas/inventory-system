import { useState } from 'react';
import type { ReactNode } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  History,
  AlertTriangle,
  Gavel,
  Menu,
  X,
  Boxes,
  LogOut,
  Monitor
} from 'lucide-react';
import { useLowStockItems, useRooms } from '../../hooks/useInventory';
import { useAuth } from '../../context/AuthContext';
import RoomSidebarPanel from '../rooms/RoomSidebarPanel';

const NAV = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/items', icon: Package, label: 'Inventory' },
  { to: '/history', icon: History, label: 'History' },
  { to: '/low-stock', icon: AlertTriangle, label: 'Alerts' },
  { to: '/penalties', icon: Gavel, label: 'Penalties' },
];

export default function Layout() {
  const [open, setOpen] = useState(false);
  const [roomsOpen, setRoomsOpen] = useState(false);
  const { data: alerts = [] } = useLowStockItems();
  const { data: rooms = [] } = useRooms();
  const { user, logout } = useAuth();

  const occupiedRoomsCount = rooms.filter((room) => room.is_occupied).length;

  const initials = user?.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'U';

  return (
    <div className="flex h-screen overflow-hidden bg-gradient-to-br from-orange-50 via-white to-orange-100/70 transition-colors duration-300 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900">
      {open && (
        <div
          className="fixed inset-0 z-20 bg-slate-950/60 backdrop-blur-sm lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        className={`
          fixed inset-y-0 left-0 z-30 flex w-20 flex-col items-center border-r border-orange-100 bg-white/95 px-3 py-4 text-slate-900
          shadow-2xl shadow-orange-200/70 backdrop-blur transition-transform duration-300 dark:border-slate-800 dark:bg-slate-950/95 dark:text-white dark:shadow-black/40 lg:static
          ${open ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0
        `}
      >
        <div className="relative flex w-full flex-col items-center gap-4">
          <div className="group relative">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-orange-500 text-white shadow-lg shadow-orange-500/25">
              <Boxes size={23} />
            </div>
            <Tooltip>Laboratory Inventory System</Tooltip>
          </div>

          <button
            onClick={() => setOpen(false)}
            className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 hover:bg-orange-50 hover:text-orange-600 dark:text-slate-500 dark:hover:bg-white/10 dark:hover:text-white lg:hidden"
            title="Close menu"
          >
            <X size={19} />
          </button>
        </div>

        <nav className="mt-10 flex w-full flex-1 flex-col items-center gap-3">
          {NAV.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setOpen(false)}
              title={label}
              className={({ isActive }) => `
                group relative grid h-12 w-12 place-items-center rounded-2xl transition-all
                ${
                  isActive
                    ? 'bg-orange-500 text-white shadow-lg shadow-orange-200 dark:shadow-orange-950/30'
                    : 'text-slate-500 hover:bg-orange-50 hover:text-orange-700 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white'
                }
              `}
            >
              <Icon size={21} />

              {label === 'Alerts' && alerts.length > 0 && (
                <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-orange-100 px-1 text-[10px] font-black text-orange-700 ring-2 ring-white dark:bg-orange-400 dark:text-slate-950 dark:ring-slate-950">
                  {alerts.length}
                </span>
              )}

              <Tooltip>{label}</Tooltip>
            </NavLink>
          ))}
        </nav>

        <div className="flex w-full flex-col items-center gap-3 border-t border-orange-100 pt-4 dark:border-slate-800">
          <div className="group relative grid h-11 w-11 place-items-center rounded-2xl bg-orange-50 text-sm font-black text-orange-700 ring-1 ring-orange-100 dark:bg-slate-900 dark:text-orange-300 dark:ring-slate-800">
            {initials}
            <Tooltip>
              <span className="block font-bold">{user?.fullName}</span>
              <span className="block text-xs font-normal opacity-75">{user?.role}</span>
            </Tooltip>
          </div>

          <button
            onClick={logout}
            title="Logout"
            className="group relative grid h-11 w-11 place-items-center rounded-2xl text-slate-500 transition hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-500/15 dark:hover:text-red-300"
          >
            <LogOut size={20} />
            <Tooltip>Logout</Tooltip>
          </button>
        </div>
      </aside>

      <RoomSidebarPanel mobileOpen={roomsOpen} onMobileClose={() => setRoomsOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex items-center justify-between gap-3 border-b border-orange-100 bg-white/90 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-950/85 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setOpen(true)}
              className="grid h-10 w-10 place-items-center rounded-2xl border border-orange-100 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 lg:hidden"
            >
              <Menu size={20} />
            </button>

            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-orange-600 dark:text-orange-300">
                Room 301
              </p>
              <p className="truncate text-sm font-semibold text-slate-700 dark:text-slate-300">
                Computer Laboratory Asset Manager
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setRoomsOpen(true)}
              className="inline-flex items-center gap-2 rounded-2xl border border-orange-200 bg-orange-50 px-3 py-2 text-xs font-bold text-orange-700 transition hover:bg-orange-100 dark:border-slate-700 dark:bg-slate-900 dark:text-orange-300 dark:hover:bg-slate-800 xl:hidden"
            >
              <Monitor size={16} />
              <span>Rooms</span>
              <span className="rounded-full bg-orange-500 px-1.5 py-0.5 text-[10px] font-black text-white">
                {occupiedRoomsCount}/{rooms.length || 8}
              </span>
            </button>

            <div className="hidden items-center gap-2 rounded-2xl border border-orange-100 bg-white px-3 py-2 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 sm:flex">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Active Session
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function Tooltip({ children }: { children: ReactNode }) {
  return (
    <span className="pointer-events-none absolute left-[calc(100%+0.75rem)] top-1/2 z-50 min-w-max -translate-y-1/2 rounded-xl bg-slate-950 px-3 py-2 text-xs font-semibold text-white opacity-0 shadow-xl shadow-slate-950/20 transition group-hover:translate-x-1 group-hover:opacity-100 dark:bg-white dark:text-slate-950">
      {children}
    </span>
  );
}