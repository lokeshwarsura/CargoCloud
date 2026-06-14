import React, { useState, useEffect } from 'react';
import { useMockData } from './context/MockDataContext';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { Dashboard } from './views/Dashboard';
import { Map } from './components/Map';
import { VehiclesView } from './views/VehiclesView';
import { DriversView } from './views/DriversView';
import { DeliveriesView } from './views/DeliveriesView';
import { FuelView } from './views/FuelView';
import { MaintenanceView } from './views/MaintenanceView';
import { ReportsView } from './views/ReportsView';
import { DriverPortal } from './views/DriverPortal';
import { AIChatAssistant } from './views/AIChatAssistant';
import { Brain, Lock, Mail, KeyRound, ShieldAlert } from 'lucide-react';

export const AppContent: React.FC = () => {
  const { currentUser, login } = useMockData();
  const [currentView, setCurrentView] = useState('dashboard');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showAIChatFloat, setShowAIChatFloat] = useState(false);

  // Login states
  const [email, setEmail] = useState('manager@cargocloud.com');
  const [password, setPassword] = useState('••••••••');
  const [role, setRole] = useState<'ADMIN' | 'FLEET_MANAGER' | 'DRIVER'>('FLEET_MANAGER');
  const [loginError, setLoginError] = useState('');

  // Synchronize initial views for Driver
  useEffect(() => {
    if (currentUser) {
      if (currentUser.role === 'DRIVER') {
        setCurrentView('driver-portal');
      } else {
        setCurrentView('dashboard');
      }
    }
  }, [currentUser?.role]);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setLoginError('Email address is required');
      return;
    }
    
    const success = login(email, role);
    if (!success) {
      setLoginError('Authentication failed. Check credentials.');
    }
  };

  // -------------------------------------------------------------
  // Render Login Screen if not authenticated
  // -------------------------------------------------------------
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 select-none relative overflow-hidden font-sans">
        
        {/* Decorative Grid BG */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#080b16_1px,transparent_1px),linear-gradient(to_bottom,#080b16_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] opacity-85" />
        
        {/* Glow Spheres */}
        <div className="absolute top-1/4 left-1/4 w-80 h-80 bg-brand-500/10 rounded-full blur-[100px]" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-purple-500/10 rounded-full blur-[100px]" />

        <div className="w-full max-w-md bg-slate-900/40 backdrop-blur-xl border border-slate-800 rounded-3xl p-8 shadow-2xl relative z-10 animate-scale-up">
          
          {/* Logo Header */}
          <div className="text-center space-y-2 mb-8">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-brand-600 flex items-center justify-center text-white shadow-xl shadow-brand-600/20">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M2 10h20M9 22l3-6 3 6M12 2v14"/>
                <path d="M12 10a4 4 0 0 0-4-4H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h4a4 4 0 0 0 4-4Z"/>
              </svg>
            </div>
            <h2 className="text-2xl font-black tracking-tight text-white uppercase font-sans">
              Cargo<span className="text-brand-400">Cloud</span>
            </h2>
            <p className="text-xs text-slate-400">Logistics & Telemetry Platform Login</p>
          </div>

          {/* Form */}
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            
            {/* Email */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Email Address</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-950/60 border border-slate-800 rounded-xl pl-11 pr-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-brand-500 text-white"
                />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Secure Token / Password</label>
              <div className="relative">
                <KeyRound size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-950/60 border border-slate-800 rounded-xl pl-11 pr-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-brand-500 text-white"
                />
              </div>
            </div>

            {/* Portal Role */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Portal Role Access</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as any)}
                className="w-full bg-slate-950/60 border border-slate-800 text-slate-200 text-sm rounded-xl py-2.5 px-3.5 focus:outline-none cursor-pointer"
              >
                <option value="ADMIN">Administrator (Full Access)</option>
                <option value="FLEET_MANAGER">Fleet Manager (Operations)</option>
                <option value="DRIVER">Delivery Operator (Driver Portal)</option>
              </select>
            </div>

            {loginError && (
              <div className="p-2.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-semibold rounded-xl flex items-center gap-2">
                <ShieldAlert size={14} />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold py-3.5 rounded-xl transition-all shadow-lg shadow-brand-600/15 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Lock size={14} />
              <span>Verify & Sign In</span>
            </button>
          </form>
          
          <div className="mt-6 border-t border-slate-800/60 pt-4 text-center">
            <span className="text-[10px] text-slate-500">Secure AES-256 JWT Encryption active</span>
          </div>

        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // Render Authenticated Main Shell Layout
  // -------------------------------------------------------------
  const renderView = () => {
    switch (currentView) {
      case 'dashboard': return <Dashboard />;
      case 'map-tracking': return <Map />;
      case 'vehicles': return <VehiclesView />;
      case 'drivers': return <DriversView />;
      case 'deliveries': return <DeliveriesView />;
      case 'fuel': return <FuelView />;
      case 'maintenance': return <MaintenanceView />;
      case 'reports': return <ReportsView />;
      case 'driver-portal': return <DriverPortal />;
      default: return <Dashboard />;
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar navigation */}
      <Sidebar
        currentView={currentView}
        setCurrentView={setCurrentView}
        mobileOpen={mobileSidebarOpen}
        setMobileOpen={setMobileSidebarOpen}
      />

      {/* Main content frame */}
      <div className="flex-1 flex flex-col min-w-0 relative pt-14 md:pt-0">
        <Header currentView={currentView} />
        
        {/* View body */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 bg-slate-50 dark:bg-[#02040a] transition-colors">
          {renderView()}
        </main>
      </div>

      {/* Floating AI Chat Assistant Drawer */}
      <div className="fixed bottom-4 right-4 z-40 select-none">
        {showAIChatFloat ? (
          <div className="w-[320px] sm:w-[380px] shadow-2xl relative animate-scale-up mb-2 border border-border/80 rounded-2xl overflow-hidden">
            {/* Close trigger overlay */}
            <div className="absolute top-4 right-4 z-50">
              <button 
                onClick={() => setShowAIChatFloat(false)}
                className="text-muted-foreground hover:text-foreground text-xs font-bold p-1 bg-muted/40 hover:bg-muted rounded-full w-5 h-5 flex items-center justify-center"
              >
                ✕
              </button>
            </div>
            <AIChatAssistant />
          </div>
        ) : (
          <button
            onClick={() => setShowAIChatFloat(true)}
            title="Open AI Fleet Assistant"
            className="w-12 h-12 bg-brand-600 hover:bg-brand-700 text-white rounded-full flex items-center justify-center shadow-2xl shadow-brand-500/25 transition-all transform hover:scale-110 cursor-pointer"
          >
            <Brain size={22} className="animate-pulse-slow" />
          </button>
        )}
      </div>

    </div>
  );
};

export default function App() {
  return (
    <div className="dark">
      <AppContent />
    </div>
  );
}
