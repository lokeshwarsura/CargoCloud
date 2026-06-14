import React, { useState } from 'react';
import { useMockData } from '../context/MockDataContext';
import { Search, Plus, Calendar, Wrench, ShieldAlert, CheckSquare } from 'lucide-react';

export const MaintenanceView: React.FC = () => {
  const {
    maintenanceRecords,
    vehicles,
    notifications,
    scheduleMaintenance,
    completeMaintenance
  } = useMockData();

  const [searchTerm, setSearchTerm] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showCompleteFormId, setShowCompleteFormId] = useState<string | null>(null);

  // Form Fields
  const [selectedVehicleId, setSelectedVehicleId] = useState(vehicles[0]?.id || '');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [sType, setSType] = useState<any>('Routine Service');
  const [desc, setDesc] = useState('');

  // Complete Form Field
  const [finalCost, setFinalCost] = useState(5000);

  // Filter maintenance records
  const filteredRecords = maintenanceRecords.filter(r => {
    const v = vehicles.find(vh => vh.id === r.vehicleId);
    const reg = v ? v.registrationNumber.toLowerCase() : '';
    return r.vehicleId.toLowerCase().includes(searchTerm.toLowerCase()) ||
           reg.includes(searchTerm.toLowerCase()) ||
           r.serviceType.toLowerCase().includes(searchTerm.toLowerCase());
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    scheduleMaintenance({
      vehicleId: selectedVehicleId,
      serviceDate: date,
      serviceType: sType,
      cost: 0, // 0 until complete
      description: desc
    });

    // Reset Form
    setDate(new Date().toISOString().split('T')[0]);
    setSType('Routine Service');
    setDesc('');
    setShowAddForm(false);
  };

  const handleCompleteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!showCompleteFormId) return;
    
    completeMaintenance(showCompleteFormId, Number(finalCost));
    setShowCompleteFormId(null);
  };

  // Expiry alerts
  const expiryAlerts = notifications.filter(n => n.type === 'alert' || n.type === 'service');

  return (
    <div className="space-y-6 animate-accordion-down">
      
      {/* Alert Notices Board */}
      {expiryAlerts.length > 0 && (
        <div className="bg-amber-500/[0.02] border border-amber-500/20 dark:border-amber-950 p-4.5 rounded-2xl space-y-2.5">
          <h4 className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase flex items-center gap-1.5">
            <ShieldAlert size={14} />
            <span>Active Compliance Reminders ({expiryAlerts.length})</span>
          </h4>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {expiryAlerts.map(alert => (
              <div key={alert.id} className="p-3 bg-card border border-border/80 rounded-xl text-xs flex gap-2.5 items-start">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 flex-shrink-0 mt-1.5" />
                <div className="min-w-0">
                  <p className="font-semibold text-foreground leading-normal">{alert.message}</p>
                  <span className="text-[9px] text-muted-foreground mt-0.5 block font-mono">
                    {new Date(alert.timestamp).toLocaleDateString()} at {new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Control bar */}
      <div className="bg-card border border-border p-4 rounded-2xl shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        
        {/* Search */}
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" size={17} />
          <input
            type="text"
            placeholder="Search by vehicle ID, registration or type..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-muted/50 border border-border rounded-xl pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand-500 text-foreground"
          />
        </div>

        {/* Action button */}
        <button
          onClick={() => setShowAddForm(true)}
          className="w-full sm:w-auto bg-brand-600 hover:bg-brand-700 text-white font-semibold text-xs px-4.5 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md shadow-brand-600/10 cursor-pointer"
        >
          <Plus size={15} />
          <span>Schedule Service</span>
        </button>
      </div>

      {/* List Grid */}
      {filteredRecords.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-12 text-center text-muted-foreground shadow-sm">
          <Wrench className="mx-auto text-muted-foreground/30 mb-4" size={40} />
          <p className="text-sm">No maintenance entries scheduled.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredRecords.map(record => {
            const v = vehicles.find(vh => vh.id === record.vehicleId);
            const regNum = v ? v.registrationNumber : record.vehicleId;

            return (
              <div key={record.id} className="bg-card border border-border rounded-2xl p-5 shadow-sm flex flex-col justify-between group">
                <div>
                  {/* Header */}
                  <div className="flex items-center justify-between border-b border-border pb-3 mb-3.5">
                    <div>
                      <span className="text-[10px] text-muted-foreground font-mono block uppercase">JOB: {record.id}</span>
                      <h4 className="font-bold text-sm text-foreground">{regNum}</h4>
                    </div>

                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                      record.status === 'Completed' ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' :
                      record.status === 'Scheduled' ? 'bg-amber-500/10 text-amber-600 border-amber-500/20 animate-pulse' :
                      'bg-slate-500/10 text-slate-600 border-slate-500/20'
                    }`}>
                      {record.status}
                    </span>
                  </div>

                  {/* Details */}
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between font-semibold">
                      <span className="text-muted-foreground">Service Class:</span>
                      <span className="text-foreground">{record.serviceType}</span>
                    </div>
                    <div className="flex justify-between font-semibold">
                      <span className="text-muted-foreground">Scheduled Date:</span>
                      <span className="text-foreground flex items-center gap-1"><Calendar size={12} />{record.serviceDate}</span>
                    </div>
                    <p className="text-muted-foreground font-medium bg-muted/30 p-2.5 rounded-xl border border-border/40 mt-3 text-xs leading-normal">
                      {record.description}
                    </p>
                  </div>
                </div>

                {/* Footer Operations */}
                <div className="border-t border-border mt-5 pt-3.5 flex justify-between items-center text-xs">
                  {record.status === 'Completed' ? (
                    <div className="font-bold text-foreground">
                      Service Invoiced: <span className="text-emerald-500">₹{record.cost.toLocaleString('en-IN')}</span>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        setFinalCost(5000);
                        setShowCompleteFormId(record.id);
                      }}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-1.5 px-3 rounded-lg flex items-center gap-1 cursor-pointer"
                    >
                      <CheckSquare size={13} />
                      <span>Mark Work Complete</span>
                    </button>
                  )}

                  <span className="text-[10px] text-muted-foreground font-mono uppercase">{record.vehicleId}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* -------------------------------------------------------------
          SCHEDULE SERVICE MODAL
         ------------------------------------------------------------- */}
      {showAddForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="bg-card border border-border w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-scale-up">
            <div className="px-6 py-4.5 bg-muted/40 border-b border-border flex items-center justify-between">
              <h3 className="font-bold text-sm text-foreground uppercase">Schedule Maintenance Service</h3>
              <button 
                onClick={() => setShowAddForm(false)}
                className="text-muted-foreground hover:text-foreground text-sm font-semibold p-1 hover:bg-muted rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Select Fleet Vehicle *</label>
                <select
                  value={selectedVehicleId}
                  onChange={(e) => setSelectedVehicleId(e.target.value)}
                  className="w-full bg-muted/30 border border-border text-foreground text-xs rounded-xl py-2 px-3 focus:outline-none cursor-pointer"
                >
                  {vehicles.map(vh => (
                    <option key={vh.id} value={vh.id}>
                      [{vh.id}] {vh.registrationNumber} ({vh.type} - {vh.status})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Scheduled Date *</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full bg-muted/30 border border-border text-foreground text-xs rounded-xl py-2 px-3 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Service Type Category</label>
                <select
                  value={sType}
                  onChange={(e) => setSType(e.target.value)}
                  className="w-full bg-muted/30 border border-border text-foreground text-xs rounded-xl py-2 px-3 focus:outline-none cursor-pointer"
                >
                  <option value="Routine Service">Routine Service</option>
                  <option value="Engine Repair">Engine Repair</option>
                  <option value="Brake Replacement">Brake Replacement</option>
                  <option value="Tire Rotation">Tire Rotation</option>
                  <option value="Pollution/Insurance Inspection">Pollution/Insurance Inspection</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Description of Service Job *</label>
                <textarea
                  required
                  rows={3}
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  placeholder="e.g. Engine oil replacement and coolant top-up..."
                  className="w-full bg-muted/30 border border-border text-foreground text-xs rounded-xl py-2 px-3 focus:outline-none resize-none"
                />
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
                  Schedule Work
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* -------------------------------------------------------------
          MARK WORK COMPLETE MODAL FORM
         ------------------------------------------------------------- */}
      {showCompleteFormId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="bg-card border border-border w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden animate-scale-up">
            <div className="px-6 py-4.5 bg-muted/40 border-b border-border flex items-center justify-between">
              <h3 className="font-bold text-sm text-foreground uppercase">Enter Final Service Cost</h3>
              <button 
                onClick={() => setShowCompleteFormId(null)}
                className="text-muted-foreground hover:text-foreground text-sm font-semibold p-1 hover:bg-muted rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCompleteSubmit} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Final Invoiced Cost (INR) *</label>
                <input
                  type="number"
                  required
                  value={finalCost}
                  onChange={(e) => setFinalCost(Number(e.target.value))}
                  className="w-full bg-muted/30 border border-border text-foreground text-xs rounded-xl py-2 px-3 focus:outline-none"
                />
              </div>

              <div className="border-t border-border pt-4 flex justify-end gap-3.5">
                <button
                  type="button"
                  onClick={() => setShowCompleteFormId(null)}
                  className="px-4.5 py-2 border border-border text-xs font-semibold rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl transition-all shadow-md cursor-pointer"
                >
                  Complete Job
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
