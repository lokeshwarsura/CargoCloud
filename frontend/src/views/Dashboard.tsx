import React from 'react';
import { useMockData } from '../context/MockDataContext';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, PieChart, Pie, Cell
} from 'recharts';
import {
  Truck, Users, Package, Fuel, Wallet, BarChart3, AlertTriangle, ArrowUpRight
} from 'lucide-react';

export const Dashboard: React.FC = () => {
  const { vehicles, drivers, deliveries, fuelRecords, maintenanceRecords, notifications, activityLogs } = useMockData();

  // -------------------------------------------------------------
  // KPI Calculations
  // -------------------------------------------------------------
  const totalVehicles = vehicles.length;
  const activeVehicles = vehicles.filter(v => v.status === 'Active').length;
  const activeDeliveries = deliveries.filter(d => d.status === 'In Transit' || d.status === 'Assigned').length;
  
  // Fuel Expenses
  const totalFuelCost = fuelRecords.reduce((sum, r) => sum + r.totalCost, 0);
  
  // Maintenance Costs
  const totalMaintenanceCost = maintenanceRecords.reduce((sum, r) => sum + r.cost, 0);
  
  // Dynamic Revenue: Delivered cargo charge based on weight and distance, plus base revenue
  const baseRevenue = 285400;
  const calculatedRevenue = deliveries
    .filter(d => d.status === 'Delivered')
    .reduce((sum, d) => sum + (d.packageWeight * 0.85 + d.distanceKm * 12), 0);
  const totalRevenue = Math.round(baseRevenue + calculatedRevenue);
  
  // Fleet Utilization (%)
  const fleetUtilization = totalVehicles > 0 ? Math.round((activeVehicles / totalVehicles) * 100) : 0;
  
  // On-time percentage (constant baseline adjusted by active performance score average)
  const averageDriverScore = drivers.reduce((sum, d) => sum + d.performanceScore, 0) / (drivers.length || 1);
  const onTimePercentage = Math.round(75 + (averageDriverScore / 100) * 23); // maps to ~93-98%

  // -------------------------------------------------------------
  // Chart Data Mapping
  // -------------------------------------------------------------
  // 1. Vehicle status distribution
  const statusCounts = vehicles.reduce((acc: Record<string, number>, v) => {
    acc[v.status] = (acc[v.status] || 0) + 1;
    return acc;
  }, {});
  
  const vehicleStatusData = Object.keys(statusCounts).map(status => ({
    name: status,
    value: statusCounts[status]
  }));

  const COLORS = ['#3b5ef6', '#10b981', '#f59e0b', '#ef4444'];

  // 2. Deliveries by Status
  const deliveryStatusCounts = deliveries.reduce((acc: Record<string, number>, d) => {
    acc[d.status] = (acc[d.status] || 0) + 1;
    return acc;
  }, {});

  const deliveryStatusData = Object.keys(deliveryStatusCounts).map(status => ({
    name: status,
    Count: deliveryStatusCounts[status]
  }));

  // 3. Weekly Fuel Expenses Trend
  // Aggregate fuel records by date
  const fuelByDate = fuelRecords.reduce((acc: Record<string, number>, record) => {
    // Basic date parsing to show simple format
    const formattedDate = new Date(record.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    acc[formattedDate] = (acc[formattedDate] || 0) + record.totalCost;
    return acc;
  }, {});

  const fuelTrendData = Object.keys(fuelByDate).map(date => ({
    date,
    Amount: fuelByDate[date]
  })).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // 5. Driver Rankings
  const topDrivers = [...drivers]
    .sort((a, b) => b.performanceScore - a.performanceScore)
    .slice(0, 4);

  // Expiry notifications list
  const activeAlerts = notifications.filter(n => n.type === 'alert' || n.type === 'service').slice(0, 3);

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto p-1 animate-accordion-down">
      
      {/* Welcome Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-brand-950 to-slate-900 text-white border border-slate-800 shadow-lg">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight md:text-2xl font-sans">Fleet Operations Overview</h2>
          <p className="text-xs md:text-sm text-slate-300 mt-1">
            Real-time telemetry, driver safety scoring, and predictive analytics summary.
          </p>
        </div>
        <div className="flex gap-2">
          <div className="bg-white/10 backdrop-blur-md px-4 py-2 rounded-xl border border-white/5 text-center">
            <span className="text-[10px] text-slate-400 block font-medium uppercase tracking-wider">Utilization</span>
            <span className="font-bold text-lg text-emerald-400">{fleetUtilization}%</span>
          </div>
          <div className="bg-white/10 backdrop-blur-md px-4 py-2 rounded-xl border border-white/5 text-center">
            <span className="text-[10px] text-slate-400 block font-medium uppercase tracking-wider">On-Time Rate</span>
            <span className="font-bold text-lg text-brand-400">{onTimePercentage}%</span>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Vehicles */}
        <div className="bg-card border border-border p-4.5 rounded-2xl flex flex-col justify-between shadow-sm relative overflow-hidden transition-all hover:shadow-md hover:border-brand-500/20 group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Vehicles Fleet</span>
            <div className="p-2 bg-brand-500/10 text-brand-600 dark:text-brand-400 rounded-xl">
              <Truck size={18} />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-2xl md:text-3xl font-extrabold tracking-tight">{totalVehicles}</span>
            <div className="flex items-center gap-1.5 mt-1 text-[11px] text-muted-foreground font-medium">
              <span className="text-emerald-500 font-bold flex items-center">{activeVehicles} active</span>
              <span>•</span>
              <span>{totalVehicles - activeVehicles} available</span>
            </div>
          </div>
        </div>

        {/* KPI 2: Deliveries */}
        <div className="bg-card border border-border p-4.5 rounded-2xl flex flex-col justify-between shadow-sm relative overflow-hidden transition-all hover:shadow-md hover:border-emerald-500/20 group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Active Deliveries</span>
            <div className="p-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
              <Package size={18} />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-2xl md:text-3xl font-extrabold tracking-tight">{activeDeliveries}</span>
            <div className="flex items-center gap-1.5 mt-1 text-[11px] text-muted-foreground font-medium">
              <span className="text-emerald-500 font-bold flex items-center gap-0.5">
                <ArrowUpRight size={12} />
                {(deliveries.filter(d => d.status === 'In Transit').length)} in transit
              </span>
              <span>•</span>
              <span>{deliveries.filter(d => d.status === 'Pending').length} pending</span>
            </div>
          </div>
        </div>

        {/* KPI 3: Fuel Costs */}
        <div className="bg-card border border-border p-4.5 rounded-2xl flex flex-col justify-between shadow-sm relative overflow-hidden transition-all hover:shadow-md hover:border-amber-500/20 group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Fuel Expenses</span>
            <div className="p-2 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-xl">
              <Fuel size={18} />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-xl md:text-2xl font-extrabold tracking-tight">₹{totalFuelCost.toLocaleString('en-IN')}</span>
            <div className="flex items-center gap-1 mt-1 text-[11px] text-muted-foreground font-medium">
              <span className="text-amber-500 font-semibold">{fuelRecords.length} Refuels</span>
              <span>• This Month</span>
            </div>
          </div>
        </div>

        {/* KPI 4: Financials */}
        <div className="bg-card border border-border p-4.5 rounded-2xl flex flex-col justify-between shadow-sm relative overflow-hidden transition-all hover:shadow-md hover:border-purple-500/20 group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Revenue Summary</span>
            <div className="p-2 bg-purple-500/10 text-purple-600 dark:text-purple-400 rounded-xl">
              <Wallet size={18} />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-xl md:text-2xl font-extrabold tracking-tight">₹{totalRevenue.toLocaleString('en-IN')}</span>
            <div className="flex items-center gap-1 mt-1 text-[11px] text-muted-foreground font-medium">
              <span className="text-rose-500 font-semibold">₹{totalMaintenanceCost.toLocaleString('en-IN')} maintenance</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Weekly Refuel expense trends */}
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-sm tracking-tight text-foreground uppercase">Fuel Expenses Trend</h3>
              <p className="text-[11px] text-muted-foreground">Historical refuel cost aggregations for fleet</p>
            </div>
            <div className="p-2 bg-muted rounded-xl">
              <Fuel size={16} className="text-muted-foreground" />
            </div>
          </div>
          <div className="h-64 w-full">
            {fuelTrendData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">No fuel records logs.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={fuelTrendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorFuel" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))', 
                      borderColor: 'hsl(var(--border))',
                      borderRadius: '8px',
                      fontSize: '11px'
                    }} 
                  />
                  <Area type="monotone" dataKey="Amount" stroke="#f59e0b" strokeWidth={2.5} fillOpacity={1} fill="url(#colorFuel)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Vehicle Status Pie chart */}
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-sm tracking-tight text-foreground uppercase">Fleet Allocation</h3>
              <p className="text-[11px] text-muted-foreground">Active vehicle status deployment metrics</p>
            </div>
            <div className="p-2 bg-muted rounded-xl">
              <BarChart3 size={16} className="text-muted-foreground" />
            </div>
          </div>
          <div className="h-60 w-full relative flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={vehicleStatusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={75}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {vehicleStatusData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: 'hsl(var(--card))', 
                    borderColor: 'hsl(var(--border))',
                    borderRadius: '8px',
                    fontSize: '11px'
                  }} 
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Total Indicator in Middle of Pie */}
            <div className="absolute flex flex-col items-center justify-center">
              <span className="text-[10px] text-muted-foreground uppercase font-semibold">Total</span>
              <span className="text-2xl font-black">{totalVehicles}</span>
            </div>
          </div>
          
          {/* Status Legends */}
          <div className="grid grid-cols-2 gap-2 mt-2">
            {vehicleStatusData.map((item, idx) => (
              <div key={item.name} className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
                <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                <span className="truncate">{item.name}: {item.value}</span>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* Secondary Graphs Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Deliveries Bar Chart */}
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-sm tracking-tight text-foreground uppercase">Deliveries Distribution</h3>
              <p className="text-[11px] text-muted-foreground">Volume count categorized by logistics status</p>
            </div>
            <div className="p-2 bg-muted rounded-xl">
              <Package size={16} className="text-muted-foreground" />
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deliveryStatusData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ 
                    backgroundColor: 'hsl(var(--card))', 
                    borderColor: 'hsl(var(--border))',
                    borderRadius: '8px',
                    fontSize: '11px'
                  }} 
                />
                <Bar dataKey="Count" fill="#3b5ef6" radius={[4, 4, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Alerts & Critical Notices */}
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-sm tracking-tight text-foreground uppercase">Critical Alerts</h3>
                <p className="text-[11px] text-muted-foreground">Urgent compliance and safety reminders</p>
              </div>
              <div className="p-2 bg-rose-500/10 rounded-xl text-rose-500">
                <AlertTriangle size={16} />
              </div>
            </div>

            <div className="space-y-3">
              {activeAlerts.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
                  No critical compliance alerts.
                </div>
              ) : (
                activeAlerts.map(alert => (
                  <div key={alert.id} className="p-3 bg-rose-500/[0.02] border border-rose-500/10 dark:border-rose-950 rounded-xl flex gap-3 items-start">
                    <div className="p-1.5 rounded-lg bg-rose-500/10 text-rose-500 flex-shrink-0 mt-0.5">
                      <AlertTriangle size={13} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground leading-normal">{alert.message}</p>
                      <span className="text-[9px] text-muted-foreground mt-1 block">
                        {new Date(alert.timestamp).toLocaleDateString()} at {new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-border mt-4 flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Insurance / Pollution Checks</span>
            <span className="text-emerald-500">System updated</span>
          </div>
        </div>

      </div>

      {/* Driver Rankings & Activity Logs Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Driver Leaderboard */}
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-sm tracking-tight text-foreground uppercase">Driver Leaderboard</h3>
              <p className="text-[11px] text-muted-foreground">Top-performing operators this month</p>
            </div>
            <div className="p-2 bg-muted rounded-xl">
              <Users size={16} className="text-muted-foreground" />
            </div>
          </div>

          <div className="space-y-3.5">
            {topDrivers.map((driver, idx) => (
              <div key={driver.id} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className={`w-6 h-6 rounded-full font-bold text-xs flex items-center justify-center ${
                    idx === 0 ? 'bg-amber-100 text-amber-800' :
                    idx === 1 ? 'bg-slate-200 text-slate-800' :
                    idx === 2 ? 'bg-orange-100 text-orange-800' :
                    'bg-slate-100 dark:bg-slate-800 text-slate-500'
                  }`}>
                    {idx + 1}
                  </span>
                  <div>
                    <h4 className="text-xs font-semibold text-foreground">{driver.name}</h4>
                    <p className="text-[10px] text-muted-foreground">ID: {driver.id}</p>
                  </div>
                </div>

                <div className="text-right">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                    driver.performanceScore >= 90 ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' :
                    driver.performanceScore >= 80 ? 'bg-brand-500/10 text-brand-600 dark:text-brand-400' :
                    'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                  }`}>
                    {driver.performanceScore}/100
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Activity Logs */}
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-sm tracking-tight text-foreground uppercase">Recent Activity Logs</h3>
              <p className="text-[11px] text-muted-foreground">Cryptographic and JWT operational logs</p>
            </div>
            <span className="text-[10px] bg-muted px-2 py-1 rounded font-semibold text-muted-foreground">Live Stream</span>
          </div>

          <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
            {activityLogs.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">No recent actions recorded.</div>
            ) : (
              activityLogs.slice(0, 5).map(log => (
                <div key={log.id} className="flex gap-4.5 text-xs py-1 border-b border-border last:border-none">
                  <span className="text-muted-foreground w-16 text-[10px] font-mono flex-shrink-0 mt-0.5">
                    {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium text-foreground">{log.action}</p>
                    <span className="text-[10px] text-muted-foreground block font-mono">{log.userEmail}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

    </div>
  );
};
