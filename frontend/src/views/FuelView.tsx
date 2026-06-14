import React, { useState } from 'react';
import { useMockData } from '../context/MockDataContext';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Fuel, Plus, Search, Calendar, CreditCard, Droplet } from 'lucide-react';

export const FuelView: React.FC = () => {
  const { fuelRecords, vehicles, addFuelRecord } = useMockData();
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  // Form Fields
  const [selectedVehicleId, setSelectedVehicleId] = useState(vehicles[0]?.id || '');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [qty, setQty] = useState(50);
  const [costPerUnit, setCostPerUnit] = useState(96.5);
  const [odometer, setOdometer] = useState(12000);

  const totalFuelCost = fuelRecords.reduce((sum, r) => sum + r.totalCost, 0);

  // Filter fuel logs
  const filteredRecords = fuelRecords.filter(r => {
    const v = vehicles.find(vh => vh.id === r.vehicleId);
    const reg = v ? v.registrationNumber.toLowerCase() : '';
    return r.vehicleId.toLowerCase().includes(searchTerm.toLowerCase()) || 
           reg.includes(searchTerm.toLowerCase()) ||
           r.date.includes(searchTerm);
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addFuelRecord({
      vehicleId: selectedVehicleId,
      date,
      fuelQuantity: Number(qty),
      costPerUnit: Number(costPerUnit),
      totalCost: Math.round(Number(qty) * Number(costPerUnit) * 100) / 100,
      odometerReading: Number(odometer)
    });

    // Reset Form
    setDate(new Date().toISOString().split('T')[0]);
    setQty(60);
    setCostPerUnit(96.5);
    setShowAddForm(false);
  };

  // -------------------------------------------------------------
  // Chart Data Calculations
  // -------------------------------------------------------------
  // 1. Monthly Trends Chart data
  const fuelByMonth = fuelRecords.reduce((acc: Record<string, number>, r) => {
    const formatted = new Date(r.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    acc[formatted] = (acc[formatted] || 0) + r.totalCost;
    return acc;
  }, {});

  const monthlyTrendData = Object.keys(fuelByMonth).map(month => ({
    name: month,
    "Expenses (INR)": fuelByMonth[month]
  })).sort((a, b) => new Date(a.name).getTime() - new Date(b.name).getTime());

  // 2. Vehicle Comparison Chart data
  const fuelByVehicle = fuelRecords.reduce((acc: Record<string, number>, r) => {
    const v = vehicles.find(vh => vh.id === r.vehicleId);
    const label = v ? `${v.registrationNumber}` : r.vehicleId;
    acc[label] = (acc[label] || 0) + r.totalCost;
    return acc;
  }, {});

  const vehicleCompareData = Object.keys(fuelByVehicle).map(vehicle => ({
    Vehicle: vehicle,
    "Total Fuel Expense": fuelByVehicle[vehicle]
  }));

  return (
    <div className="space-y-6 animate-accordion-down">
      
      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Total Cost */}
        <div className="bg-card border border-border p-5 rounded-2xl flex flex-col justify-between shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total Fuel Expenses</span>
            <div className="p-2 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-xl">
              <Fuel size={18} />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-2xl font-black text-foreground">₹{totalFuelCost.toLocaleString('en-IN')}</span>
            <p className="text-[10px] text-muted-foreground mt-1">Sum of all diesel, petrol, electric and CNG inputs</p>
          </div>
        </div>

        {/* Refuel Logs */}
        <div className="bg-card border border-border p-5 rounded-2xl flex flex-col justify-between shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total Refuels</span>
            <div className="p-2 bg-brand-500/10 text-brand-600 dark:text-brand-400 rounded-xl">
              <Droplet size={18} />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-2xl font-black text-foreground">{fuelRecords.length} Refuels</span>
            <p className="text-[10px] text-muted-foreground mt-1">Average invoice: ₹{Math.round(totalFuelCost / (fuelRecords.length || 1)).toLocaleString('en-IN')}</p>
          </div>
        </div>

        {/* Action Quick Link */}
        <div className="bg-card border border-border p-5 rounded-2xl flex flex-col justify-between shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Fuel Entry Registry</span>
            <div className="p-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
              <CreditCard size={18} />
            </div>
          </div>
          <div className="mt-4">
            <button
              onClick={() => setShowAddForm(true)}
              className="bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold py-2 px-4 rounded-xl flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
            >
              <Plus size={14} />
              <span>Log Refuel Entry</span>
            </button>
          </div>
        </div>
      </div>

      {/* Analytics Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Monthly Fuel Expense Trend */}
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
          <h3 className="font-bold text-sm text-foreground uppercase mb-4">Monthly Fuel Expense Trends</h3>
          <div className="h-64 w-full">
            {monthlyTrendData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">No fuel records.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyTrendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="fuelGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px', fontSize: '11px' }} />
                  <Area type="monotone" dataKey="Expenses (INR)" stroke="#f59e0b" strokeWidth={2.5} fillOpacity={1} fill="url(#fuelGradient)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Vehicle Fuel Expenses comparison */}
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
          <h3 className="font-bold text-sm text-foreground uppercase mb-4">Vehicle Fuel Expenses Comparison</h3>
          <div className="h-64 w-full">
            {vehicleCompareData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">No comparisons available.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={vehicleCompareData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="Vehicle" stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px', fontSize: '11px' }} />
                  <Bar dataKey="Total Fuel Expense" fill="#3b5ef6" radius={[4, 4, 0, 0]} barSize={35} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

      </div>

      {/* Fuel Entries Log */}
      <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-3 mb-4">
          <h3 className="font-bold text-sm text-foreground uppercase">Fuel Purchase Audit Registry</h3>
          
          <div className="relative w-full sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
            <input
              type="text"
              placeholder="Search by vehicle ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-muted/40 border border-border text-foreground text-xs rounded-xl pl-9 pr-3 py-1.5 focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-border text-muted-foreground font-semibold">
                <th className="py-2.5">Record ID</th>
                <th className="py-2.5">Vehicle</th>
                <th className="py-2.5">Refuel Date</th>
                <th className="py-2.5 text-right">Quantity</th>
                <th className="py-2.5 text-right">Cost Per Unit</th>
                <th className="py-2.5 text-right">Total Invoice Cost</th>
                <th className="py-2.5 text-right">Odometer Reading</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-foreground font-medium">
              {filteredRecords.map(record => {
                const v = vehicles.find(vh => vh.id === record.vehicleId);
                const fuelType = v ? v.fuelType : 'Diesel';
                
                return (
                  <tr key={record.id} className="hover:bg-muted/10 transition-colors">
                    <td className="py-3 font-mono text-[10px] uppercase text-muted-foreground">{record.id}</td>
                    <td className="py-3">
                      <span className="font-bold text-foreground block">{v ? v.registrationNumber : record.vehicleId}</span>
                      <span className="text-[10px] text-muted-foreground block font-mono">{record.vehicleId}</span>
                    </td>
                    <td className="py-3 flex items-center gap-1.5"><Calendar size={13} className="text-muted-foreground" />{record.date}</td>
                    <td className="py-3 text-right">{record.fuelQuantity} {fuelType === 'Electric' ? 'kWh' : 'L'}</td>
                    <td className="py-3 text-right">₹{record.costPerUnit}</td>
                    <td className="py-3 text-right font-bold text-foreground">₹{record.totalCost.toLocaleString('en-IN')}</td>
                    <td className="py-3 text-right text-muted-foreground">{record.odometerReading.toLocaleString()} km</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* -------------------------------------------------------------
          LOG REFUEL MODAL FORM
         ------------------------------------------------------------- */}
      {showAddForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="bg-card border border-border w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-scale-up">
            <div className="px-6 py-4.5 bg-muted/40 border-b border-border flex items-center justify-between">
              <h3 className="font-bold text-sm text-foreground uppercase">Log Refuel Entry</h3>
              <button 
                onClick={() => setShowAddForm(false)}
                className="text-muted-foreground hover:text-foreground text-sm font-semibold p-1 hover:bg-muted rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Select Vehicle *</label>
                <select
                  value={selectedVehicleId}
                  onChange={(e) => setSelectedVehicleId(e.target.value)}
                  className="w-full bg-muted/30 border border-border text-foreground text-xs rounded-xl py-2 px-3 focus:outline-none cursor-pointer"
                >
                  {vehicles.map(vh => (
                    <option key={vh.id} value={vh.id}>
                      [{vh.id}] {vh.registrationNumber} ({vh.type})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Refuel Date *</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full bg-muted/30 border border-border text-foreground text-xs rounded-xl py-2 px-3 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Fuel Quantity (Liters/kWh) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={qty}
                    onChange={(e) => setQty(Number(e.target.value))}
                    className="w-full bg-muted/30 border border-border text-foreground text-xs rounded-xl py-2 px-3 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Cost per Unit *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={costPerUnit}
                    onChange={(e) => setCostPerUnit(Number(e.target.value))}
                    className="w-full bg-muted/30 border border-border text-foreground text-xs rounded-xl py-2 px-3 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Odometer Reading (km) *</label>
                <input
                  type="number"
                  required
                  value={odometer}
                  onChange={(e) => setOdometer(Number(e.target.value))}
                  className="w-full bg-muted/30 border border-border text-foreground text-xs rounded-xl py-2 px-3 focus:outline-none"
                />
              </div>

              {/* Auto calculated cost indicator */}
              <div className="bg-brand-500/[0.03] border border-brand-500/10 p-3 rounded-xl flex justify-between items-center text-xs">
                <span className="font-semibold text-muted-foreground">Total Invoiced Amount:</span>
                <span className="font-bold text-brand-600 dark:text-brand-400 text-sm">₹{(qty * costPerUnit).toFixed(2)}</span>
              </div>

              <div className="border-t border-border pt-4 flex justify-end gap-3.5">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-4.5 py-2 border border-border text-xs font-semibold rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold rounded-xl transition-all shadow-md shadow-brand-600/10 cursor-pointer"
                >
                  Log Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
