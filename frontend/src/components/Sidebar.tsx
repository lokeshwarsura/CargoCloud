import React, { useState } from 'react';
import { useMockData } from '../context/MockDataContext';
import {
  LayoutDashboard,
  MapPin,
  Truck,
  Users,
  Package,
  Fuel,
  Wrench,
  FileSpreadsheet,
  LogOut,
  ChevronLeft,
  ChevronRight,
  User,
  ShieldCheck,
  UserCheck,
  Bell,
  HardHat,
  Menu,
  X
} from 'lucide-react';

interface SidebarProps {
  currentView: string;
  setCurrentView: (view: string) => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  setCurrentView,
  mobileOpen,
  setMobileOpen
}) => {
  const { currentUser, switchUserRole, notifications, logout } = useMockData();
  const [isCollapsed, setIsCollapsed] = useState(false);

  const unreadNotifsCount = notifications.filter(n => n.status === 'Unread').length;

  // Navigation configurations based on user role
  const getNavItems = () => {
    const role = currentUser?.role;
    
    if (role === 'DRIVER') {
      return [
        { id: 'driver-portal', label: 'My Deliveries', icon: HardHat },
        { id: 'map-tracking', label: 'Route Map', icon: MapPin },
      ];
    }

    const commonItems = [
      { id: 'dashboard', label: 'Analytics Dashboard', icon: LayoutDashboard },
      { id: 'map-tracking', label: 'Live Tracking', icon: MapPin },
      { id: 'vehicles', label: 'Vehicles', icon: Truck },
      { id: 'drivers', label: 'Drivers', icon: Users },
      { id: 'deliveries', label: 'Deliveries', icon: Package },
      { id: 'fuel', label: 'Fuel Logs', icon: Fuel },
      { id: 'maintenance', label: 'Maintenance', icon: Wrench },
      { id: 'reports', label: 'Export Reports', icon: FileSpreadsheet },
    ];

    return commonItems;
  };

  const navItems = getNavItems();

  const handleRoleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    switchUserRole(e.target.value as 'ADMIN' | 'FLEET_MANAGER' | 'DRIVER');
    
    // Auto switch to default views per role
    const newRole = e.target.value;
    if (newRole === 'DRIVER') {
      setCurrentView('driver-portal');
    } else {
      setCurrentView('dashboard');
    }
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-slate-900 border-r border-slate-800 text-slate-100">
      {/* Brand Header */}
      <div className="flex items-center justify-between p-4 border-b border-slate-800">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="bg-brand-600 p-2.5 rounded-xl shadow-lg shadow-brand-500/20 text-white flex-shrink-0 animate-pulse-slow">
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 10h20"/>
              <path d="m9 22 3-6 3 6"/>
              <path d="M12 2v14"/>
              <path d="M12 10a4 4 0 0 0-4-4H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h4a4 4 0 0 0 4-4Z"/>
              <path d="M12 10a4 4 0 0 1 4-4h4a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-4a4 4 0 0 1-4-4Z"/>
            </svg>
          </div>
          {!isCollapsed && (
            <span className="font-bold text-lg tracking-wider bg-gradient-to-r from-white via-slate-100 to-brand-300 bg-clip-text text-transparent uppercase font-sans">
              Cargo<span className="text-brand-400">Cloud</span>
            </span>
          )}
        </div>
        
        {/* Toggle Collapse on Desktop */}
        <button 
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="hidden md:flex p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
        >
          {isCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>

      {/* User Session Details */}
      <div className="p-4 border-b border-slate-800 bg-slate-950/40">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-brand-400 flex-shrink-0 font-bold">
            {currentUser?.name ? currentUser.name.charAt(0) : 'U'}
          </div>
          {!isCollapsed && (
            <div className="overflow-hidden">
              <h4 className="font-semibold text-sm truncate text-slate-200">{currentUser?.name}</h4>
              <p className="text-xs text-slate-400 truncate flex items-center gap-1.5 mt-0.5">
                {currentUser?.role === 'ADMIN' && <ShieldCheck size={12} className="text-emerald-500" />}
                {currentUser?.role === 'FLEET_MANAGER' && <UserCheck size={12} className="text-brand-400" />}
                {currentUser?.role === 'DRIVER' && <HardHat size={12} className="text-amber-500" />}
                {currentUser?.role}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Navigation Menu Links */}
      <div className="flex-1 py-4 space-y-1 overflow-y-auto px-3">
        {navItems.map(item => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          
          return (
            <button
              key={item.id}
              onClick={() => {
                setCurrentView(item.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group relative ${
                isActive 
                  ? 'bg-brand-600 text-white shadow-md shadow-brand-600/15' 
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
              }`}
            >
              <Icon size={19} className={`flex-shrink-0 transition-transform group-hover:scale-110 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'}`} />
              {!isCollapsed && <span className="truncate">{item.label}</span>}
              
              {/* Special Badge for Deliveries (Active Count) or Map */}
              {item.id === 'map-tracking' && unreadNotifsCount > 0 && !isCollapsed && (
                <span className="ml-auto bg-amber-500 text-slate-950 font-bold text-[10px] px-1.5 py-0.5 rounded-full flex items-center justify-center animate-pulse">
                  {unreadNotifsCount}
                </span>
              )}

              {/* Tooltip for Collapsed Sidebar */}
              {isCollapsed && (
                <div className="absolute left-14 hidden group-hover:block bg-slate-950 text-slate-100 text-xs px-2.5 py-1.5 rounded-md whitespace-nowrap shadow-lg border border-slate-800 z-50">
                  {item.label}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Role Switcher & Logout Footer */}
      <div className="p-4 border-t border-slate-800 bg-slate-950/20 space-y-3">
        {/* Role Switcher Select */}
        {!isCollapsed ? (
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase font-sans">Switch Portal Role</label>
            <select
              value={currentUser?.role}
              onChange={handleRoleChange}
              className="w-full bg-slate-950 text-slate-200 border border-slate-800 rounded-lg py-1.5 px-2.5 text-xs focus:ring-1 focus:ring-brand-500 focus:border-brand-500 transition-all cursor-pointer"
            >
              <option value="ADMIN">Administrator</option>
              <option value="FLEET_MANAGER">Fleet Manager</option>
              <option value="DRIVER">Delivery Driver</option>
            </select>
          </div>
        ) : (
          <div className="flex justify-center text-slate-500 relative group">
            <User size={18} className="cursor-pointer hover:text-white" />
            <div className="absolute bottom-6 left-2 hidden group-hover:block bg-slate-950 text-slate-100 text-xs p-2 rounded-md shadow-lg border border-slate-800 z-50">
              Role: {currentUser?.role}
            </div>
          </div>
        )}

        {/* Logout Button */}
        <button
          onClick={logout}
          className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold border border-rose-950/40 text-rose-400 hover:text-white hover:bg-rose-900/20 transition-all ${
            isCollapsed ? 'p-2' : ''
          }`}
        >
          <LogOut size={14} className="flex-shrink-0" />
          {!isCollapsed && <span>Logout Session</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Drawer Trigger Bar */}
      <div className="md:hidden flex items-center justify-between p-4 bg-slate-900 border-b border-slate-800 text-slate-100 fixed top-0 left-0 w-full z-40">
        <div className="flex items-center gap-2.5">
          <div className="bg-brand-600 p-1.5 rounded-lg text-white">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M2 10h20M9 22l3-6 3 6M12 2v14"/>
              <path d="M12 10a4 4 0 0 0-4-4H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h4a4 4 0 0 0 4-4Z"/>
            </svg>
          </div>
          <span className="font-bold text-sm tracking-wider uppercase font-sans">
            Cargo<span className="text-brand-400">Cloud</span>
          </span>
        </div>
        
        <div className="flex items-center gap-2">
          {unreadNotifsCount > 0 && (
            <div className="relative">
              <Bell size={18} className="text-amber-400" />
              <span className="absolute -top-1 -right-1.5 bg-rose-500 text-white font-bold text-[8px] w-4 h-4 rounded-full flex items-center justify-center">
                {unreadNotifsCount}
              </span>
            </div>
          )}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-1.5 hover:bg-slate-800 rounded-lg transition-colors"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Desktop Sidebar Layout */}
      <aside className={`hidden md:block h-screen flex-shrink-0 transition-all duration-300 ${isCollapsed ? 'w-16' : 'w-64'}`}>
        <SidebarContent />
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div 
          className="md:hidden fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-40"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Drawer */}
      <div className={`md:hidden fixed inset-y-0 left-0 w-64 z-50 transform transition-transform duration-300 ease-in-out ${
        mobileOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <SidebarContent />
      </div>
    </>
  );
};
