import React, { useState } from 'react';
import { useMockData } from '../context/MockDataContext';
import { Bell, CheckCheck, Clock, Shield, Calendar, Trash2 } from 'lucide-react';

interface HeaderProps {
  currentView: string;
}

export const Header: React.FC<HeaderProps> = ({ currentView }) => {
  const { notifications, markNotificationRead, markAllNotificationsRead, clearNotifications, currentUser } = useMockData();
  const [showNotifs, setShowNotifs] = useState(false);

  const unreadNotifs = notifications.filter(n => n.status === 'Unread');
  
  const getViewName = () => {
    switch (currentView) {
      case 'dashboard': return 'Analytics Dashboard';
      case 'map-tracking': return 'Live Vehicle Map';
      case 'vehicles': return 'Vehicle Fleet List';
      case 'drivers': return 'Personnel / Drivers';
      case 'deliveries': return 'Logistics Deliveries';
      case 'fuel': return 'Fuel Expenses';
      case 'maintenance': return 'Maintenance Scheduler';
      case 'reports': return 'Report Generation';
      case 'driver-portal': return 'Driver Portal';
      default: return 'CargoCloud';
    }
  };

  const getNotifColor = (type: string) => {
    switch (type) {
      case 'alert': return 'text-rose-500 bg-rose-500/10 border-rose-500/20';
      case 'service': return 'text-amber-500 bg-amber-500/10 border-amber-500/20';
      case 'delivery': return 'text-brand-500 bg-brand-500/10 border-brand-500/20';
      default: return 'text-slate-400 bg-slate-500/10 border-slate-500/20';
    }
  };

  return (
    <header className="bg-card text-foreground border-b border-border h-16 px-6 flex items-center justify-between sticky top-0 z-30 transition-colors shadow-sm">
      {/* Title / Breadcrumb */}
      <div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground font-medium font-sans">
          <span>CargoCloud Enterprise</span>
          <span>/</span>
          <span className="capitalize">{currentUser?.role.toLowerCase().replace('_', ' ')}</span>
        </div>
        <h1 className="text-lg font-bold tracking-tight mt-0.5 font-sans select-none">{getViewName()}</h1>
      </div>

      {/* Right-Side Operations */}
      <div className="flex items-center gap-4">
        {/* Status indicator */}
        <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
          <span className="ping-dot w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          System Online
        </div>

        {/* Live Date display */}
        <div className="hidden sm:flex items-center gap-1.5 text-xs font-medium text-muted-foreground select-none">
          <Calendar size={13} />
          {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
        </div>

        {/* Notifications Bell */}
        <div className="relative">
          <button
            onClick={() => setShowNotifs(!showNotifs)}
            className={`p-2 rounded-xl border border-border hover:bg-muted transition-all text-muted-foreground hover:text-foreground relative ${
              showNotifs ? 'bg-muted text-foreground' : ''
            }`}
          >
            <Bell size={18} />
            {unreadNotifs.length > 0 && (
              <span className="absolute top-1 right-1 w-4 h-4 bg-rose-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center border border-card shadow-sm animate-bounce">
                {unreadNotifs.length}
              </span>
            )}
          </button>

          {/* Notifications Panel Dropdown */}
          {showNotifs && (
            <>
              <div 
                className="fixed inset-0 z-40" 
                onClick={() => setShowNotifs(false)} 
              />
              <div className="absolute right-0 mt-2.5 w-80 sm:w-96 bg-card border border-border rounded-xl shadow-2xl z-50 overflow-hidden animate-accordion-down">
                {/* Panel Header */}
                <div className="px-4 py-3 bg-muted/50 border-b border-border flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">Notifications Center</span>
                    {unreadNotifs.length > 0 && (
                      <span className="bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 font-bold text-[10px] px-1.5 py-0.5 rounded">
                        {unreadNotifs.length} New
                      </span>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-1.5">
                    {unreadNotifs.length > 0 && (
                      <button
                        onClick={() => markAllNotificationsRead()}
                        title="Mark all as read"
                        className="p-1 rounded text-muted-foreground hover:text-brand-500 hover:bg-muted transition-colors"
                      >
                        <CheckCheck size={14} />
                      </button>
                    )}
                    {notifications.length > 0 && (
                      <button
                        onClick={() => clearNotifications()}
                        title="Clear notifications"
                        className="p-1 rounded text-muted-foreground hover:text-rose-500 hover:bg-rose-100/50 dark:hover:bg-rose-950/40 transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Notification List Content */}
                <div className="max-h-80 overflow-y-auto divide-y divide-border">
                  {notifications.length === 0 ? (
                    <div className="p-8 text-center text-xs text-muted-foreground">
                      No notifications recorded.
                    </div>
                  ) : (
                    notifications.map(notif => (
                      <div
                        key={notif.id}
                        onClick={() => {
                          markNotificationRead(notif.id);
                        }}
                        className={`p-3.5 flex gap-3 transition-colors cursor-pointer hover:bg-muted/30 ${
                          notif.status === 'Unread' ? 'bg-brand-500/[0.02] border-l-2 border-brand-500' : ''
                        }`}
                      >
                        {/* Icon Indicator */}
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 border ${getNotifColor(notif.type)}`}>
                          {notif.type === 'delivery' && (
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                            </svg>
                          )}
                          {notif.type === 'service' && <Clock size={14} />}
                          {notif.type === 'alert' && <Shield size={14} />}
                          {notif.type === 'performance' && (
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          )}
                        </div>

                        {/* Details */}
                        <div className="flex-1 min-w-0">
                          <p className={`text-xs leading-normal ${notif.status === 'Unread' ? 'font-medium text-foreground' : 'text-muted-foreground'}`}>
                            {notif.message}
                          </p>
                          <span className="text-[10px] text-muted-foreground mt-1 block">
                            {new Date(notif.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
