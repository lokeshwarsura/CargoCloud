import React, { useState } from 'react';
import { useMockData } from '../context/MockDataContext';
import type { Delivery } from '../data/mockData';

import { Search, Plus, Trash2, Calendar, MapPin, Weight, AlertOctagon, Send, CheckCircle2, Play } from 'lucide-react';

export const DeliveriesView: React.FC = () => {
  const {
    deliveries,
    drivers,
    vehicles,
    createDelivery,
    assignDelivery,
    updateDeliveryStatus,
    deleteDelivery
  } = useMockData();

  const [activeTab, setActiveTab] = useState<Delivery['status'] | 'All'>('All');
  const [searchTerm, setSearchTerm] = useState('');
  
  // Modal forms
  const [showAddModal, setShowAddModal] = useState(false);
  const [showAssignPanel, setShowAssignPanel] = useState<string | null>(null); // holds deliveryId

  // Delivery Form Fields
  const [pickup, setPickup] = useState('');
  const [dest, setDest] = useState('');
  const [weight, setWeight] = useState(100);
  const [priority, setPriority] = useState<Delivery['priority']>('Medium');
  const [date, setDate] = useState('');
  const [distance, setDistance] = useState(15.0);

  // Assign Panel Fields
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [selectedVehicleId, setSelectedVehicleId] = useState('');

  // -------------------------------------------------------------
  // Filter logic
  // -------------------------------------------------------------
  const filteredDeliveries = deliveries.filter(d => {
    const matchesSearch = d.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          d.pickupLocation.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          d.destination.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesTab = activeTab === 'All' || d.status === activeTab;
    return matchesSearch && matchesTab;
  });

  const getPriorityColor = (prio: Delivery['priority']) => {
    switch (prio) {
      case 'Critical': return 'bg-rose-500/10 text-rose-500 border-rose-500/20';
      case 'High': return 'bg-orange-500/10 text-orange-500 border-orange-500/20';
      case 'Medium': return 'bg-brand-500/10 text-brand-500 border-brand-500/20';
      default: return 'bg-slate-500/10 text-slate-500 border-slate-500/20';
    }
  };

  // -------------------------------------------------------------
  // Actions
  // -------------------------------------------------------------
  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createDelivery({
      pickupLocation: pickup,
      destination: dest,
      packageWeight: Number(weight),
      priority,
      deliveryDate: date || new Date().toISOString().split('T')[0],
      assignedDriverId: null,
      assignedVehicleId: null,
      distanceKm: Number(distance),
      routeCoordinates: []
    });

    
    // reset form
    setPickup('');
    setDest('');
    setWeight(500);
    setPriority('Medium');
    setDate('');
    setDistance(25);
    setShowAddModal(false);
  };

  const openAssignPanel = (delivery: Delivery) => {
    // Find eligible idle drivers
    const idleD = drivers.filter(dr => dr.status === 'Idle');
    // Find eligible available vehicles
    const availV = vehicles.filter(v => v.status === 'Available');

    setSelectedDriverId(idleD[0]?.id || '');
    setSelectedVehicleId(availV[0]?.id || '');
    setShowAssignPanel(delivery.id);
  };

  const handleAssignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!showAssignPanel || !selectedDriverId || !selectedVehicleId) return;
    
    assignDelivery(showAssignPanel, selectedDriverId, selectedVehicleId);
    setShowAssignPanel(null);
  };

  const handleStartTransit = (id: string) => {
    updateDeliveryStatus(id, 'In Transit');
  };

  const handleSimulateComplete = (id: string) => {
    updateDeliveryStatus(id, 'Delivered');
  };

  const handleDelete = (id: string) => {
    if (confirm(`Are you sure you want to cancel delivery ${id}?`)) {
      deleteDelivery(id);
    }
  };

  return (
    <div className="space-y-6 animate-accordion-down">
      
      {/* Search & Actions Header */}
      <div className="bg-card border border-border p-4 rounded-2xl shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        
        {/* Search */}
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" size={17} />
          <input
            type="text"
            placeholder="Search by ID, pickup, or destination..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-muted/50 border border-border rounded-xl pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand-500 text-foreground"
          />
        </div>

        {/* Action Button */}
        <button
          onClick={() => setShowAddModal(true)}
          className="w-full sm:w-auto bg-brand-600 hover:bg-brand-700 text-white font-semibold text-xs px-4.5 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md shadow-brand-600/10 cursor-pointer"
        >
          <Plus size={15} />
          <span>Register Shipment</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border overflow-x-auto whitespace-nowrap">
        {['All', 'Pending', 'Assigned', 'In Transit', 'Delivered', 'Cancelled'].map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab as any)}
            className={`px-4.5 py-2.5 text-xs font-semibold border-b-2 transition-all relative ${
              activeTab === tab
                ? 'border-brand-500 text-brand-600 dark:text-brand-400 font-bold'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab}
            {tab !== 'All' && (
              <span className="ml-1.5 bg-muted text-muted-foreground font-mono text-[9px] px-1.5 py-0.2 rounded-full border border-border/60">
                {deliveries.filter(d => d.status === tab).length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Grid of Deliveries */}
      {filteredDeliveries.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-12 text-center text-muted-foreground shadow-sm">
          <AlertOctagon className="mx-auto text-muted-foreground/30 mb-4" size={40} />
          <p className="text-sm">No shipments logged in the "{activeTab}" status list.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredDeliveries.map(delivery => {
            const driver = drivers.find(dr => dr.id === delivery.assignedDriverId);
            const vehicle = vehicles.find(vh => vh.id === delivery.assignedVehicleId);

            return (
              <div key={delivery.id} className="bg-card border border-border rounded-2xl p-5 shadow-sm hover:shadow-md hover:border-brand-500/20 transition-all flex flex-col justify-between group">
                <div>
                  {/* Card Header */}
                  <div className="flex items-center justify-between border-b border-border pb-3 mb-3.5">
                    <div>
                      <span className="text-[10px] text-muted-foreground font-mono block uppercase">ID: {delivery.id}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getPriorityColor(delivery.priority)}`}>
                        {delivery.priority} Priority
                      </span>
                    </div>

                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                      delivery.status === 'Pending' ? 'bg-slate-500/10 text-slate-500 border-slate-500/20' :
                      delivery.status === 'Assigned' ? 'bg-amber-500/10 text-amber-600 border-amber-500/20' :
                      delivery.status === 'In Transit' ? 'bg-brand-500/10 text-brand-600 border-brand-500/20 animate-pulse' :
                      delivery.status === 'Delivered' ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' :
                      'bg-rose-500/10 text-rose-600 border-rose-500/20'
                    }`}>
                      {delivery.status}
                    </span>
                  </div>

                  {/* Route Paths */}
                  <div className="space-y-3 relative mb-4">
                    <div className="flex gap-2.5 items-start">
                      <div className="w-4 h-4 rounded-full bg-brand-500/10 text-brand-600 dark:text-brand-400 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <MapPin size={11} />
                      </div>
                      <div className="min-w-0 text-xs font-semibold">
                        <span className="text-muted-foreground block text-[9px] uppercase">Pickup From</span>
                        <span className="text-foreground leading-normal truncate block">{delivery.pickupLocation}</span>
                      </div>
                    </div>

                    <div className="flex gap-2.5 items-start">
                      <div className="w-4 h-4 rounded-full bg-rose-500/10 text-rose-500 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <MapPin size={11} />
                      </div>
                      <div className="min-w-0 text-xs font-semibold">
                        <span className="text-muted-foreground block text-[9px] uppercase">Destination</span>
                        <span className="text-foreground leading-normal truncate block">{delivery.destination}</span>
                      </div>
                    </div>
                  </div>

                  {/* Metrics */}
                  <div className="grid grid-cols-2 gap-2 text-xs border-t border-border pt-3.5 mb-3.5 text-muted-foreground font-medium">
                    <div className="flex items-center gap-1.5">
                      <Weight size={13} className="text-slate-400" />
                      <span>{delivery.packageWeight.toLocaleString()} kg</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Calendar size={13} className="text-slate-400" />
                      <span>{delivery.deliveryDate}</span>
                    </div>
                  </div>

                  {/* Transit updates */}
                  {delivery.status === 'In Transit' && (
                    <div className="bg-brand-500/[0.03] border border-brand-500/10 p-2.5 rounded-xl text-xs space-y-1.5 mb-3">
                      <div className="flex justify-between font-semibold">
                        <span className="text-muted-foreground">Speed Telemetry:</span>
                        <span className="text-brand-600 dark:text-brand-400">{delivery.speedKmh} km/h</span>
                      </div>
                      <div className="flex justify-between font-semibold">
                        <span className="text-muted-foreground">Estimated Arrival:</span>
                        <span className="text-amber-500 font-bold">{delivery.etaMinutes} mins</span>
                      </div>
                    </div>
                  )}

                  {/* Assigned Drivers / Vehicles */}
                  {(driver || vehicle) && (
                    <div className="border-t border-border pt-3.5 space-y-1 text-xs">
                      {driver && (
                        <div className="flex justify-between font-medium">
                          <span className="text-muted-foreground">Driver:</span>
                          <span className="text-foreground">{driver.name} ({driver.id})</span>
                        </div>
                      )}
                      {vehicle && (
                        <div className="flex justify-between font-medium">
                          <span className="text-muted-foreground">Vehicle Reg:</span>
                          <span className="text-foreground">{vehicle.registrationNumber}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Operations footer */}
                <div className="border-t border-border mt-5 pt-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    {/* Pending assignment flow */}
                    {delivery.status === 'Pending' && (
                      <button
                        onClick={() => openAssignPanel(delivery)}
                        className="bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs py-1.5 px-3 rounded-lg flex items-center gap-1 cursor-pointer"
                      >
                        <Send size={12} />
                        <span>Dispatch Assignment</span>
                      </button>
                    )}

                    {/* Assigned start transit */}
                    {delivery.status === 'Assigned' && (
                      <button
                        onClick={() => handleStartTransit(delivery.id)}
                        className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs py-1.5 px-3 rounded-lg flex items-center gap-1 cursor-pointer"
                      >
                        <Play size={12} />
                        <span>Start Transit</span>
                      </button>
                    )}

                    {/* In Transit Simulation end */}
                    {delivery.status === 'In Transit' && (
                      <button
                        onClick={() => handleSimulateComplete(delivery.id)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-1.5 px-3 rounded-lg flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 size={12} />
                        <span>Mark Delivered</span>
                      </button>
                    )}
                  </div>

                  <button
                    onClick={() => handleDelete(delivery.id)}
                    title="Cancel dispatch shipment"
                    className="p-1.5 border border-border rounded-lg text-muted-foreground hover:text-rose-500 hover:bg-rose-100/50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* -------------------------------------------------------------
          ADD DELIVERY MODAL
         ------------------------------------------------------------- */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="bg-card border border-border w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-scale-up">
            <div className="px-6 py-4.5 bg-muted/40 border-b border-border flex items-center justify-between">
              <h3 className="font-bold text-sm text-foreground uppercase">Register Logistics Shipment</h3>
              <button 
                onClick={() => setShowAddModal(false)}
                className="text-muted-foreground hover:text-foreground text-sm font-semibold p-1 hover:bg-muted rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Pickup Location Depot *</label>
                <input
                  type="text"
                  required
                  value={pickup}
                  onChange={(e) => setPickup(e.target.value)}
                  placeholder="e.g. Noida Sector 62 Office"
                  className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand-500 text-foreground"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Destination Delivery Point *</label>
                <input
                  type="text"
                  required
                  value={dest}
                  onChange={(e) => setDest(e.target.value)}
                  placeholder="e.g. Connaught Place Hub, Delhi"
                  className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand-500 text-foreground"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Package Weight (kg) *</label>
                  <input
                    type="number"
                    required
                    value={weight}
                    onChange={(e) => setWeight(Number(e.target.value))}
                    className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none text-foreground"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Cargo Route Distance (km) *</label>
                  <input
                    type="number"
                    required
                    value={distance}
                    onChange={(e) => setDistance(Number(e.target.value))}
                    className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none text-foreground"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Delivery Date *</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none text-foreground"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Shipment Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as Delivery['priority'])}
                    className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none text-foreground"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
              </div>

              <div className="border-t border-border pt-4 flex justify-end gap-3.5">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4.5 py-2 border border-border text-xs font-semibold rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold rounded-xl transition-all shadow-md shadow-brand-600/10 cursor-pointer"
                >
                  Register Shipment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* -------------------------------------------------------------
          DISPATCH / DRIVER & VEHICLE ASSIGNMENT MODAL
         ------------------------------------------------------------- */}
      {showAssignPanel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="bg-card border border-border w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-scale-up">
            <div className="px-6 py-4.5 bg-muted/40 border-b border-border flex items-center justify-between">
              <h3 className="font-bold text-sm text-foreground uppercase">Assign Resources: {showAssignPanel}</h3>
              <button 
                onClick={() => setShowAssignPanel(null)}
                className="text-muted-foreground hover:text-foreground text-sm font-semibold p-1 hover:bg-muted rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="p-6 space-y-4">
              
              {/* Select Driver */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Select Idle Driver *</label>
                {drivers.filter(d => d.status === 'Idle').length === 0 ? (
                  <div className="text-xs text-rose-500 font-semibold p-2 bg-rose-500/10 rounded-xl border border-rose-500/20">
                    Warning: No idle drivers available! Register or release drivers.
                  </div>
                ) : (
                  <select
                    value={selectedDriverId}
                    onChange={(e) => setSelectedDriverId(e.target.value)}
                    required
                    className="w-full bg-muted/30 border border-border text-foreground text-xs rounded-xl py-2 px-3 focus:outline-none cursor-pointer"
                  >
                    <option value="">-- Choose Driver --</option>
                    {drivers.filter(d => d.status === 'Idle').map(dr => (
                      <option key={dr.id} value={dr.id}>
                        {dr.name} (Score: {dr.performanceScore}/100)
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Select Vehicle */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Select Available Fleet Vehicle *</label>
                {vehicles.filter(v => v.status === 'Available').length === 0 ? (
                  <div className="text-xs text-rose-500 font-semibold p-2 bg-rose-500/10 rounded-xl border border-rose-500/20">
                    Warning: No available vehicles in depot! Complete maintenance or release vehicles.
                  </div>
                ) : (
                  <select
                    value={selectedVehicleId}
                    onChange={(e) => setSelectedVehicleId(e.target.value)}
                    required
                    className="w-full bg-muted/30 border border-border text-foreground text-xs rounded-xl py-2 px-3 focus:outline-none cursor-pointer"
                  >
                    <option value="">-- Choose Vehicle --</option>
                    {vehicles.filter(v => v.status === 'Available').map(vh => (
                      <option key={vh.id} value={vh.id}>
                        {vh.registrationNumber} ({vh.type} - Cap: {vh.capacity}T)
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="border-t border-border pt-4 flex justify-end gap-3.5">
                <button
                  type="button"
                  onClick={() => setShowAssignPanel(null)}
                  className="px-4.5 py-2 border border-border text-xs font-semibold rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!selectedDriverId || !selectedVehicleId}
                  className="px-5 py-2 bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold rounded-xl transition-all shadow-md shadow-brand-600/10 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  Dispatch Cargo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
