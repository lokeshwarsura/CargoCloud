import React, { useState } from 'react';
import { useMockData } from '../context/MockDataContext';
import type { Vehicle } from '../data/mockData';
import { Search, Plus, Filter, Edit, Trash2, Calendar, ShieldCheck, AlertCircle, FileText, Truck } from 'lucide-react';


export const VehiclesView: React.FC = () => {
  const { vehicles, addVehicle, editVehicle, deleteVehicle, fuelRecords, maintenanceRecords } = useMockData();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  
  // Modal forms states
  const [showFormModal, setShowFormModal] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  
  // Form fields
  const [regNum, setRegNum] = useState('');
  const [vType, setVType] = useState<Vehicle['type']>('Medium Truck');
  const [capacity, setCapacity] = useState(5.0);
  const [fuelType, setFuelType] = useState<Vehicle['fuelType']>('Diesel');
  const [status, setStatus] = useState<Vehicle['status']>('Available');
  const [insurance, setInsurance] = useState('');
  const [pollution, setPollution] = useState('');
  const [mileage, setMileage] = useState(10.0);
  const [address, setAddress] = useState('Central Depot, Delhi');
  const [lat, setLat] = useState(28.6139);
  const [lng, setLng] = useState(77.2090);

  // History states
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [historyVehicle, setHistoryVehicle] = useState<Vehicle | null>(null);

  // -------------------------------------------------------------
  // Filter & Search Logic
  // -------------------------------------------------------------
  const filteredVehicles = vehicles.filter(v => {
    const matchesSearch = v.registrationNumber.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          v.currentLocation.address.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === '' || v.status === statusFilter;
    const matchesType = typeFilter === '' || v.type === typeFilter;
    
    return matchesSearch && matchesStatus && matchesType;
  });

  // -------------------------------------------------------------
  // Form Actions
  // -------------------------------------------------------------
  const openAddModal = () => {
    setSelectedVehicle(null);
    setRegNum('');
    setVType('Medium Truck');
    setCapacity(8.0);
    setFuelType('Diesel');
    setStatus('Available');
    setInsurance(new Date(Date.now() + 31536000000).toISOString().split('T')[0]); // 1 year out
    setPollution(new Date(Date.now() + 15552000000).toISOString().split('T')[0]); // 6 months out
    setMileage(8.5);
    setAddress('Okhla Depot A, New Delhi');
    setLat(28.5200);
    setLng(77.2700);
    setShowFormModal(true);
  };

  const openEditModal = (v: Vehicle) => {
    setSelectedVehicle(v);
    setRegNum(v.registrationNumber);
    setVType(v.type);
    setCapacity(v.capacity);
    setFuelType(v.fuelType);
    setStatus(v.status);
    setInsurance(v.insuranceExpiry);
    setPollution(v.pollutionCertificateExpiry);
    setMileage(v.mileage);
    setAddress(v.currentLocation.address);
    setLat(v.currentLocation.lat);
    setLng(v.currentLocation.lng);
    setShowFormModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      registrationNumber: regNum,
      type: vType,
      capacity: Number(capacity),
      fuelType,
      status,
      insuranceExpiry: insurance,
      pollutionCertificateExpiry: pollution,
      currentLocation: {
        lat: Number(lat),
        lng: Number(lng),
        address
      },
      mileage: Number(mileage)
    };

    if (selectedVehicle) {
      editVehicle(selectedVehicle.id, payload);
    } else {
      addVehicle(payload);
    }
    setShowFormModal(false);
  };

  const handleDelete = (id: string) => {
    if (confirm(`Are you sure you want to delete vehicle ${id}?`)) {
      deleteVehicle(id);
    }
  };

  const viewHistory = (v: Vehicle) => {
    setHistoryVehicle(v);
    setShowHistoryModal(true);
  };

  // -------------------------------------------------------------
  // Date Helpers for Alerts
  // -------------------------------------------------------------
  const isExpired = (dateStr: string) => {
    return new Date(dateStr) < new Date();
  };

  const isExpiringSoon = (dateStr: string) => {
    const diffTime = new Date(dateStr).getTime() - new Date().getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 15; // due within 15 days
  };

  const getExpiryBadge = (dateStr: string) => {
    if (isExpired(dateStr)) {
      return <span className="bg-rose-500/10 text-rose-500 text-[10px] font-bold px-2 py-0.5 rounded-full border border-rose-500/20 inline-flex items-center gap-1"><AlertCircle size={10} />Expired</span>;
    }
    if (isExpiringSoon(dateStr)) {
      return <span className="bg-amber-500/10 text-amber-500 text-[10px] font-bold px-2 py-0.5 rounded-full border border-amber-500/20 inline-flex items-center gap-1"><AlertCircle size={10} />Due Soon</span>;
    }
    return <span className="bg-emerald-500/10 text-emerald-500 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-500/20 inline-flex items-center gap-1"><ShieldCheck size={10} />Valid</span>;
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
            placeholder="Search by reg number or location..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-muted/50 border border-border rounded-xl pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand-500 focus:border-brand-500 transition-all text-foreground"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 text-xs font-semibold text-muted-foreground uppercase">
            <Filter size={13} />
            <span>Filters</span>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-card border border-border text-foreground text-xs rounded-xl px-3 py-2 focus:ring-1 focus:ring-brand-500 focus:outline-none cursor-pointer"
          >
            <option value="">All Statuses</option>
            <option value="Available">Available</option>
            <option value="Active">Active</option>
            <option value="Maintenance">Maintenance</option>
            <option value="Out of Service">Out of Service</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="bg-card border border-border text-foreground text-xs rounded-xl px-3 py-2 focus:ring-1 focus:ring-brand-500 focus:outline-none cursor-pointer"
          >
            <option value="">All Types</option>
            <option value="Heavy Truck">Heavy Truck</option>
            <option value="Medium Truck">Medium Truck</option>
            <option value="Light Cargo Van">Light Cargo Van</option>
            <option value="Electric Delivery Van">Electric Delivery Van</option>
          </select>

          {/* Add Vehicle Button */}
          <button
            onClick={openAddModal}
            className="bg-brand-600 hover:bg-brand-700 text-white font-semibold text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 transition-all shadow-md shadow-brand-600/10 cursor-pointer"
          >
            <Plus size={15} />
            <span>Add Vehicle</span>
          </button>
        </div>
      </div>

      {/* Grid of Vehicles */}
      {filteredVehicles.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-12 text-center text-muted-foreground shadow-sm">
          <Truck className="mx-auto text-muted-foreground/30 mb-4" size={40} />
          <p className="text-sm">No vehicles found matching the search criteria.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredVehicles.map(vehicle => (
            <div key={vehicle.id} className="bg-card border border-border rounded-2xl p-5 shadow-sm hover:shadow-md hover:border-brand-500/20 transition-all flex flex-col justify-between group">
              {/* Header */}
              <div>
                <div className="flex items-center justify-between border-b border-border pb-3.5 mb-3.5">
                  <div className="min-w-0">
                    <span className="text-[10px] text-muted-foreground font-mono block uppercase">ID: {vehicle.id}</span>
                    <h3 className="font-bold text-sm tracking-tight text-foreground">{vehicle.registrationNumber}</h3>
                  </div>
                  <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                    vehicle.status === 'Available' ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' :
                    vehicle.status === 'Active' ? 'bg-brand-500/10 text-brand-600 border-brand-500/20' :
                    vehicle.status === 'Maintenance' ? 'bg-amber-500/10 text-amber-600 border-amber-500/20' :
                    'bg-rose-500/10 text-rose-600 border-rose-500/20'
                  }`}>
                    {vehicle.status}
                  </span>
                </div>

                {/* Specs */}
                <div className="space-y-2 text-xs text-muted-foreground font-medium">
                  <div className="flex justify-between">
                    <span>Type:</span>
                    <span className="text-foreground">{vehicle.type}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Capacity:</span>
                    <span className="text-foreground">{vehicle.capacity} Tons</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Fuel Config:</span>
                    <span className="text-foreground">{vehicle.fuelType} (avg {vehicle.mileage} {vehicle.fuelType === 'Electric' ? 'km/charge' : 'km/l'})</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Current Location:</span>
                    <span className="text-foreground truncate max-w-[180px]" title={vehicle.currentLocation.address}>
                      {vehicle.currentLocation.address}
                    </span>
                  </div>
                </div>

                {/* Compliances */}
                <div className="border-t border-border mt-4.5 pt-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-muted-foreground flex items-center gap-1.5"><Calendar size={13} />Insurance Policy:</span>
                    {getExpiryBadge(vehicle.insuranceExpiry)}
                  </div>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-muted-foreground flex items-center gap-1.5"><Calendar size={13} />Pollution Cert:</span>
                    {getExpiryBadge(vehicle.pollutionCertificateExpiry)}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="border-t border-border mt-5 pt-3.5 flex items-center justify-between">
                <button
                  onClick={() => viewHistory(vehicle)}
                  className="text-xs font-semibold text-brand-500 hover:text-brand-600 inline-flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <FileText size={14} />
                  <span>View Log History</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openEditModal(vehicle)}
                    title="Edit vehicle details"
                    className="p-2 border border-border rounded-xl text-muted-foreground hover:text-brand-500 hover:bg-muted transition-colors cursor-pointer"
                  >
                    <Edit size={14} />
                  </button>
                  <button
                    onClick={() => handleDelete(vehicle.id)}
                    title="Delete vehicle record"
                    className="p-2 border border-border rounded-xl text-muted-foreground hover:text-rose-500 hover:bg-rose-100/50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* -------------------------------------------------------------
          ADD / EDIT MODAL FORM
         ------------------------------------------------------------- */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-card border border-border w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden animate-scale-up">
            <div className="px-6 py-4.5 bg-muted/40 border-b border-border flex items-center justify-between">
              <h3 className="font-bold text-sm text-foreground uppercase">
                {selectedVehicle ? `Modify Vehicle Details [${selectedVehicle.id}]` : 'Add New Fleet Vehicle'}
              </h3>
              <button 
                onClick={() => setShowFormModal(false)}
                className="text-muted-foreground hover:text-foreground text-sm font-semibold p-1 hover:bg-muted rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5 col-span-2">
                  <label className="text-xs font-semibold text-muted-foreground">Registration Number *</label>
                  <input
                    type="text"
                    required
                    value={regNum}
                    onChange={(e) => setRegNum(e.target.value)}
                    placeholder="e.g. DL 1CA 1234"
                    className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand-500 text-foreground"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Vehicle Type</label>
                  <select
                    value={vType}
                    onChange={(e) => setVType(e.target.value as Vehicle['type'])}
                    className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none text-foreground"
                  >
                    <option value="Heavy Truck">Heavy Truck</option>
                    <option value="Medium Truck">Medium Truck</option>
                    <option value="Light Cargo Van">Light Cargo Van</option>
                    <option value="Electric Delivery Van">Electric Delivery Van</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Capacity (Tons)</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={capacity}
                    onChange={(e) => setCapacity(Number(e.target.value))}
                    className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none text-foreground"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Fuel Type</label>
                  <select
                    value={fuelType}
                    onChange={(e) => setFuelType(e.target.value as Vehicle['fuelType'])}
                    className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none text-foreground"
                  >
                    <option value="Diesel">Diesel</option>
                    <option value="Petrol">Petrol</option>
                    <option value="CNG">CNG</option>
                    <option value="Electric">Electric</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Average Odo Efficiency</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={mileage}
                    onChange={(e) => setMileage(Number(e.target.value))}
                    className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none text-foreground"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Current Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as Vehicle['status'])}
                    className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none text-foreground"
                  >
                    <option value="Available">Available</option>
                    <option value="Active">Active</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Out of Service">Out of Service</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Insurance Expiry Date</label>
                  <input
                    type="date"
                    required
                    value={insurance}
                    onChange={(e) => setInsurance(e.target.value)}
                    className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none text-foreground"
                  />
                </div>

                <div className="space-y-1.5 col-span-2">
                  <label className="text-xs font-semibold text-muted-foreground">Pollution Certificate Expiry Date</label>
                  <input
                    type="date"
                    required
                    value={pollution}
                    onChange={(e) => setPollution(e.target.value)}
                    className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none text-foreground"
                  />
                </div>

                <div className="space-y-1.5 col-span-2">
                  <label className="text-xs font-semibold text-muted-foreground">Initial Registry Yard Address</label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none text-foreground"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Latitude Coords</label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={lat}
                    onChange={(e) => setLat(Number(e.target.value))}
                    className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none text-foreground"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Longitude Coords</label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={lng}
                    onChange={(e) => setLng(Number(e.target.value))}
                    className="w-full bg-muted/30 border border-border rounded-xl px-3.5 py-2 text-sm focus:outline-none text-foreground"
                  />
                </div>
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
                  {selectedVehicle ? 'Save Changes' : 'Register Vehicle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* -------------------------------------------------------------
          HISTORY LOG MODAL
         ------------------------------------------------------------- */}
      {showHistoryModal && historyVehicle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="bg-card border border-border w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden animate-scale-up">
            <div className="px-6 py-4.5 bg-muted/40 border-b border-border flex items-center justify-between">
              <h3 className="font-bold text-sm text-foreground uppercase">
                Operation Logs & History: {historyVehicle.registrationNumber}
              </h3>
              <button 
                onClick={() => setShowHistoryModal(false)}
                className="text-muted-foreground hover:text-foreground text-sm font-semibold p-1 hover:bg-muted rounded-lg"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
              
              {/* Refuel Logs */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground border-b border-border pb-1.5 mb-3 flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-brand-500" />
                  <span>Fuel Purchase History</span>
                </h4>
                
                {fuelRecords.filter(r => r.vehicleId === historyVehicle.id).length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">No fuel purchases logged for this vehicle.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="border-b border-border text-muted-foreground font-semibold">
                          <th className="py-2">Date</th>
                          <th className="py-2">Quantity</th>
                          <th className="py-2">Total Cost</th>
                          <th className="py-2">Odometer</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {fuelRecords.filter(r => r.vehicleId === historyVehicle.id).map(log => (
                          <tr key={log.id} className="text-foreground">
                            <td className="py-2 font-medium">{log.date}</td>
                            <td className="py-2">{log.fuelQuantity} {historyVehicle.fuelType === 'Electric' ? 'kWh' : 'L'}</td>
                            <td className="py-2 font-semibold">₹{log.totalCost.toLocaleString('en-IN')}</td>
                            <td className="py-2">{log.odometerReading.toLocaleString()} km</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Maintenance Logs */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground border-b border-border pb-1.5 mb-3 flex items-center gap-1.5">
                  <FileText size={14} className="text-amber-500" />
                  <span>Service & Maintenance History</span>
                </h4>
                
                {maintenanceRecords.filter(r => r.vehicleId === historyVehicle.id).length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">No service/maintenance entries found.</p>
                ) : (
                  <div className="space-y-3">
                    {maintenanceRecords.filter(r => r.vehicleId === historyVehicle.id).map(serv => (
                      <div key={serv.id} className="p-3 bg-muted/30 border border-border rounded-xl">
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="text-[10px] text-muted-foreground font-mono">{serv.id} • {serv.serviceDate}</span>
                            <h5 className="text-xs font-bold text-foreground mt-0.5">{serv.serviceType}</h5>
                          </div>
                          <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                            serv.status === 'Completed' ? 'bg-emerald-500/10 text-emerald-600' :
                            serv.status === 'Scheduled' ? 'bg-amber-500/10 text-amber-600' :
                            'bg-slate-500/10 text-slate-500'
                          }`}>
                            {serv.status}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1.5">{serv.description}</p>
                        <div className="text-right mt-2 pt-2 border-t border-border/40 text-xs font-bold text-foreground">
                          Job Cost: ₹{serv.cost.toLocaleString('en-IN')}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>

            <div className="px-6 py-3.5 bg-muted/30 border-t border-border flex justify-end">
              <button
                onClick={() => setShowHistoryModal(false)}
                className="px-5 py-2 bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer"
              >
                Close History Window
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
