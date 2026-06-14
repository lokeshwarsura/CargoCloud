import React, { useState } from 'react';
import { useMockData } from '../context/MockDataContext';
import type { Driver } from '../data/mockData';
import { Search, Plus, Filter, Edit, Trash2, ShieldCheck, AlertCircle, Award, Users } from 'lucide-react';


export const DriversView: React.FC = () => {
  const { drivers, vehicles, addDriver, editDriver, deleteDriver, assignVehicleToDriver } = useMockData();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  
  // Modal states
  const [showFormModal, setShowFormModal] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState<Driver | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [license, setLicense] = useState('');
  const [expiry, setExpiry] = useState('');

  // Filtering
  const filteredDrivers = drivers.filter(d => {
    const matchesSearch = d.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          d.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          d.licenseNumber.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === '' || d.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  // Available vehicles for assignment dropdown (Available status or currently assigned to this driver)
  const getAvailableVehicles = (driver: Driver) => {
    return vehicles.filter(v => v.status === 'Available' || v.id === driver.assignedVehicleId);
  };

  // Actions
  const openAddModal = () => {
    setSelectedDriver(null);
    setName('');
    setPhone('');
    setEmail('');
    setLicense('');
    setExpiry(new Date(Date.now() + 94608000000).toISOString().split('T')[0]); // 3 years out
    setShowFormModal(true);
  };

  const openEditModal = (d: Driver) => {
    setSelectedDriver(d);
    setName(d.name);
    setPhone(d.phone);
    setEmail(d.email);
    setLicense(d.licenseNumber);
    setExpiry(d.licenseExpiry);
    setShowFormModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name,
      phone,
      email,
      licenseNumber: license,
      licenseExpiry: expiry,
      assignedVehicleId: selectedDriver ? selectedDriver.assignedVehicleId : null
    };

    if (selectedDriver) {
      editDriver(selectedDriver.id, payload);
    } else {
      addDriver(payload);
    }
    setShowFormModal(false);
  };

  const handleDelete = (id: string) => {
    if (confirm(`Are you sure you want to terminate driver record for ${id}?`)) {
      deleteDriver(id);
    }
  };

  const handleVehicleChange = (driverId: string, vehicleId: string) => {
    assignVehicleToDriver(driverId, vehicleId === 'NONE' ? null : vehicleId);
  };

  // Expiry check helpers
  const isExpired = (dateStr: string) => new Date(dateStr) < new Date();
  const isExpiringSoon = (dateStr: string) => {
    const diffTime = new Date(dateStr).getTime() - new Date().getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 30; // 30 days buffer for licenses
  };

  const getLicenseBadge = (dateStr: string) => {
    if (isExpired(dateStr)) {
      return <span className="bg-rose-500/10 text-rose-500 text-[10px] font-bold px-2 py-0.5 rounded-full border border-rose-500/20 inline-flex items-center gap-1"><AlertCircle size={10} />Expired License</span>;
    }
    if (isExpiringSoon(dateStr)) {
      return <span className="bg-amber-500/10 text-amber-500 text-[10px] font-bold px-2 py-0.5 rounded-full border border-amber-500/20 inline-flex items-center gap-1"><AlertCircle size={10} />Expires Soon</span>;
    }
    return <span className="bg-emerald-500/10 text-emerald-500 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-500/20 inline-flex items-center gap-1"><ShieldCheck size={10} />Active License</span>;
  };

  // Performance Rating Color
  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20';
    if (score >= 80) return 'text-brand-500 bg-brand-500/10 border-brand-500/20';
    return 'text-amber-500 bg-amber-500/10 border-amber-500/20';
  };

  return (
    <div className="space-y-6 animate-accordion-down">
      
      {/* Control Bar */}
      <div className="bg-card border border-border p-4 rounded-2xl shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" size={17} />
          <input
            type="text"
            placeholder="Search by name, email, license..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-muted/50 border border-border rounded-xl pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand-500 focus:border-brand-500 transition-all text-foreground"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 self-end md:self-auto">
          <div className="flex items-center gap-1 text-xs font-semibold text-muted-foreground uppercase">
            <Filter size={13} />
            <span>Duty</span>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-card border border-border text-foreground text-xs rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-brand-500 focus:outline-none cursor-pointer"
          >
            <option value="">All Drivers</option>
            <option value="Active">Active Duty</option>
            <option value="Idle">Idle (No Load)</option>
            <option value="On Leave">On Leave</option>
          </select>

          {/* Add Driver */}
          <button
            onClick={openAddModal}
            className="bg-brand-600 hover:bg-brand-700 text-white font-semibold text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 transition-all shadow-md shadow-brand-600/10 cursor-pointer"
          >
            <Plus size={15} />
            <span>Register Driver</span>
          </button>
        </div>
      </div>

      {/* Grid List */}
      {filteredDrivers.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-12 text-center text-muted-foreground shadow-sm">
          <Users className="mx-auto text-muted-foreground/30 mb-4" size={40} />
          <p className="text-sm">No drivers logged matching the filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredDrivers.map(driver => (
            <div key={driver.id} className="bg-card border border-border rounded-2xl p-5 shadow-sm hover:shadow-md hover:border-brand-500/20 transition-all flex flex-col justify-between group">
              <div>
                {/* Header */}
                <div className="flex items-start justify-between border-b border-border pb-3.5 mb-3.5">
                  <div className="min-w-0">
                    <span className="text-[10px] text-muted-foreground font-mono block uppercase">ID: {driver.id}</span>
                    <h3 className="font-bold text-sm tracking-tight text-foreground truncate">{driver.name}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">{driver.email}</p>
                  </div>
                  
                  {/* Status Indicator */}
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    driver.status === 'Active' ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' :
                    driver.status === 'Idle' ? 'bg-amber-500/10 text-amber-600 border-amber-500/20' :
                    'bg-slate-500/10 text-slate-600 border-slate-500/20'
                  }`}>
                    {driver.status}
                  </span>
                </div>

                {/* Score & Contact Details */}
                <div className="flex items-center justify-between mb-4 bg-muted/30 p-2.5 rounded-xl border border-border/40">
                  <div className="flex items-center gap-1.5">
                    <Award size={16} className="text-brand-500" />
                    <span className="text-xs font-semibold text-muted-foreground">Performance Score:</span>
                  </div>
                  <span className={`text-xs font-bold px-2.5 py-0.5 rounded-lg border ${getScoreColor(driver.performanceScore)}`}>
                    {driver.performanceScore}/100
                  </span>
                </div>

                <div className="space-y-2 text-xs text-muted-foreground font-medium">
                  <div className="flex justify-between">
                    <span>Contact Phone:</span>
                    <span className="text-foreground">{driver.phone}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>License Code:</span>
                    <span className="text-foreground font-mono">{driver.licenseNumber}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Licensing Expiry:</span>
                    {getLicenseBadge(driver.licenseExpiry)}
                  </div>
                </div>

                {/* Vehicle Assignment Section */}
                <div className="border-t border-border mt-4.5 pt-4 space-y-2">
                  <label className="text-[11px] font-bold text-muted-foreground uppercase block">Assigned Logistics Vehicle</label>
                  <select
                    value={driver.assignedVehicleId || 'NONE'}
                    onChange={(e) => handleVehicleChange(driver.id, e.target.value)}
                    className="w-full bg-muted/40 border border-border text-foreground text-xs rounded-xl py-1.5 px-3 focus:outline-none cursor-pointer"
                  >
                    <option value="NONE">-- No Vehicle Assigned --</option>
                    {getAvailableVehicles(driver).map(v => (
                      <option key={v.id} value={v.id}>
                        [{v.id}] {v.registrationNumber} ({v.type})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="border-t border-border mt-5 pt-3.5 flex justify-end gap-1.5">
                <button
                  onClick={() => openEditModal(driver)}
                  title="Modify driver details"
                  className="p-2 border border-border rounded-xl text-muted-foreground hover:text-brand-500 hover:bg-muted transition-colors cursor-pointer"
                >
                  <Edit size={14} />
                </button>
                <button
                  onClick={() => handleDelete(driver.id)}
                  title="Terminate driver record"
                  className="p-2 border border-border rounded-xl text-muted-foreground hover:text-rose-500 hover:bg-rose-100/50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* -------------------------------------------------------------
          ADD / EDIT MODAL FORM
         ------------------------------------------------------------- */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="bg-card border border-border w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-scale-up">
            <div className="px-6 py-4.5 bg-muted/40 border-b border-border flex items-center justify-between">
              <h3 className="font-bold text-sm text-foreground uppercase">
                {selectedDriver ? `Edit Driver [${selectedDriver.id}]` : 'Register New Fleet Driver'}
              </h3>
              <button 
                onClick={() => setShowFormModal(false)}
                className="text-muted-foreground hover:text-foreground text-sm font-semibold p-1 hover:bg-muted rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Full Driver Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ramesh Singh"
                  className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand-500 text-foreground"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Email Address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@cargocloud.com"
                  className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand-500 text-foreground"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 XXXXX"
                  className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand-500 text-foreground"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Commercial License Number *</label>
                <input
                  type="text"
                  required
                  value={license}
                  onChange={(e) => setLicense(e.target.value)}
                  placeholder="e.g. DL-14XXXXXX"
                  className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand-500 text-foreground"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">License Expiry Date *</label>
                <input
                  type="date"
                  required
                  value={expiry}
                  onChange={(e) => setExpiry(e.target.value)}
                  className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none text-foreground"
                />
              </div>

              <div className="border-t border-border pt-4 flex justify-end gap-3.5">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4.5 py-2 border border-border text-xs font-semibold rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold rounded-xl transition-all shadow-md shadow-brand-600/10 cursor-pointer"
                >
                  {selectedDriver ? 'Save Details' : 'Register Operator'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
