import React, { useState } from 'react';
import { useMockData } from '../context/MockDataContext';
import { Package, MapPin, ClipboardList, AlertCircle, CheckCircle, Navigation, Send } from 'lucide-react';

export const DriverPortal: React.FC = () => {
  const {
    currentUser,
    deliveries,
    updateDeliveryStatus,
    editVehicle
  } = useMockData();


  const [issueText, setIssueText] = useState('');
  const [reportedDeliveryId, setReportedDeliveryId] = useState('');
  const [isSubmittingIssue, setIsSubmittingIssue] = useState(false);
  const [issueSuccess, setIssueSuccess] = useState(false);

  // Find deliveries assigned to this driver
  const driverDeliveries = deliveries.filter(d => d.assignedDriverId === currentUser?.driverId);

  // Find active delivery (assigned or in transit)
  const activeDelivery = driverDeliveries.find(d => d.status === 'Assigned' || d.status === 'In Transit');

  const handleStatusUpdate = (deliveryId: string, nextStatus: 'In Transit' | 'Delivered') => {
    updateDeliveryStatus(deliveryId, nextStatus);
  };

  const handleReportIssue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueText.trim() || !reportedDeliveryId) return;

    setIsSubmittingIssue(true);
    
    // Simulate API request to backend
    setTimeout(() => {
      setIsSubmittingIssue(false);
      setIssueSuccess(true);
      setIssueText('');
      
      // Update vehicle status to Maintenance or add warning notification
      const d = deliveries.find(del => del.id === reportedDeliveryId);
      if (d && d.assignedVehicleId) {
        // Change vehicle status
        editVehicle(d.assignedVehicleId, { status: 'Out of Service' });
        
        // Add a critical notification to system
        const newNotif = {
          id: `N-ALERT-${Date.now()}`,
          message: `DRIVER ALERT: ${currentUser?.name} reported issue on ${d.assignedVehicleId} for ${reportedDeliveryId}: "${issueText}"`,
          timestamp: new Date().toISOString(),
          status: 'Unread' as const,
          type: 'alert' as const
        };
        // Using localStorage directly to push to contextual notifications
        const currentNotifs = JSON.parse(localStorage.getItem('cc_notifications') || '[]');
        localStorage.setItem('cc_notifications', JSON.stringify([newNotif, ...currentNotifs]));
        // Reload location page or state triggers automatically through React binding
        window.dispatchEvent(new Event('storage')); // trigger update
      }

      setTimeout(() => setIssueSuccess(false), 3000);
    }, 1000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-accordion-down">
      
      {/* Assigned Shipments List */}
      <div className="lg:col-span-2 space-y-6">
        
        {/* Active Driver Task Panel */}
        {activeDelivery ? (
          <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-border pb-3.5">
              <div>
                <span className="text-[10px] text-muted-foreground font-mono block uppercase">Active Assignment</span>
                <h3 className="font-extrabold text-sm text-foreground uppercase flex items-center gap-1.5 mt-0.5">
                  <Package className="text-brand-500" size={16} />
                  <span>Shipment Order: {activeDelivery.id}</span>
                </h3>
              </div>
              <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                activeDelivery.status === 'In Transit' ? 'bg-brand-500/10 text-brand-600 border-brand-500/20 animate-pulse' : 'bg-amber-500/10 text-amber-600 border-amber-500/20'
              }`}>
                {activeDelivery.status}
              </span>
            </div>

            {/* Path details */}
            <div className="space-y-4 relative">
              <div className="flex gap-3 items-start">
                <div className="w-5 h-5 rounded-full bg-brand-500/10 text-brand-600 dark:text-brand-400 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <MapPin size={12} />
                </div>
                <div className="min-w-0">
                  <span className="text-muted-foreground block text-[9px] uppercase font-bold tracking-wider">Pickup From</span>
                  <span className="text-foreground text-xs leading-normal font-semibold">{activeDelivery.pickupLocation}</span>
                </div>
              </div>

              <div className="flex gap-3 items-start">
                <div className="w-5 h-5 rounded-full bg-rose-500/10 text-rose-500 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <MapPin size={12} />
                </div>
                <div className="min-w-0">
                  <span className="text-muted-foreground block text-[9px] uppercase font-bold tracking-wider">Dropoff Hub</span>
                  <span className="text-foreground text-xs leading-normal font-semibold">{activeDelivery.destination}</span>
                </div>
              </div>
            </div>

            {/* Sub details */}
            <div className="grid grid-cols-2 gap-4 border-t border-border pt-4 text-xs font-semibold text-muted-foreground">
              <div>
                <span>Package Weight:</span>
                <span className="text-foreground block mt-0.5">{activeDelivery.packageWeight.toLocaleString()} kg</span>
              </div>
              <div>
                <span>Route Distance:</span>
                <span className="text-foreground block mt-0.5">{activeDelivery.distanceKm} km</span>
              </div>
            </div>

            {/* Status actions */}
            <div className="border-t border-border pt-4 flex gap-3">
              {activeDelivery.status === 'Assigned' && (
                <button
                  onClick={() => handleStatusUpdate(activeDelivery.id, 'In Transit')}
                  className="w-full bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs py-2.5 rounded-xl shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Navigation size={14} className="rotate-45" />
                  <span>Start Dispatch Route</span>
                </button>
              )}

              {activeDelivery.status === 'In Transit' && (
                <button
                  onClick={() => handleStatusUpdate(activeDelivery.id, 'Delivered')}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2.5 rounded-xl shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle size={14} />
                  <span>Confirm Cargo Delivery</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-card border border-border rounded-2xl p-12 text-center text-muted-foreground shadow-sm flex flex-col items-center justify-center h-48">
            <ClipboardList className="mx-auto text-muted-foreground/30 mb-3" size={36} />
            <p className="text-sm">No active dispatches. Enjoy the downtime!</p>
          </div>
        )}

        {/* History of Completed Deliveries */}
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
          <h3 className="font-bold text-xs tracking-tight text-foreground uppercase border-b border-border pb-2.5 mb-4">
            Completed Logistics Ledger
          </h3>

          <div className="space-y-3">
            {driverDeliveries.filter(d => d.status === 'Delivered').length === 0 ? (
              <p className="text-xs text-muted-foreground italic text-center py-4">No completed orders on record.</p>
            ) : (
              driverDeliveries.filter(d => d.status === 'Delivered').map(item => (
                <div key={item.id} className="p-3 bg-muted/30 border border-border/80 rounded-xl flex items-center justify-between text-xs font-semibold">
                  <div>
                    <span className="font-mono text-[9px] text-muted-foreground">{item.id}</span>
                    <h5 className="text-foreground leading-normal mt-0.5">{item.destination}</h5>
                  </div>
                  <span className="text-emerald-500 font-bold bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full">
                    Completed
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

      {/* Driver Incident Reporting Form */}
      <div className="bg-card border border-border rounded-2xl p-5 shadow-sm h-fit">
        <div className="flex items-center gap-2 mb-4 border-b border-border pb-3">
          <AlertCircle size={18} className="text-rose-500" />
          <h3 className="font-bold text-xs tracking-tight text-foreground uppercase">
            Report Transit Incident
          </h3>
        </div>

        <form onSubmit={handleReportIssue} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground">Select Active Dispatch *</label>
            <select
              value={reportedDeliveryId}
              onChange={(e) => setReportedDeliveryId(e.target.value)}
              required
              className="w-full bg-muted/40 border border-border text-foreground text-xs rounded-xl py-2 px-3 focus:outline-none cursor-pointer"
            >
              <option value="">-- Choose Order --</option>
              {driverDeliveries.filter(d => d.status === 'In Transit').map(d => (
                <option key={d.id} value={d.id}>
                  {d.id} ({d.destination})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground">Describe Incident Details *</label>
            <textarea
              required
              rows={4}
              value={issueText}
              onChange={(e) => setIssueText(e.target.value)}
              placeholder="e.g. Engine heat indicator active. Stopped near highway toll plaza..."
              className="w-full bg-muted/30 border border-border text-foreground text-xs rounded-xl py-2 px-3 focus:outline-none resize-none"
            />
          </div>

          {issueSuccess && (
            <div className="text-xs text-emerald-600 bg-emerald-500/10 p-2.5 rounded-xl border border-emerald-500/20 font-semibold">
              Warning issue logged and reported to fleet dispatch.
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmittingIssue || !reportedDeliveryId}
            className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs py-2.5 rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <Send size={13} className={isSubmittingIssue ? 'animate-spin' : ''} />
            <span>{isSubmittingIssue ? 'Transmitting Alert...' : 'Transmit Emergency Alert'}</span>
          </button>
        </form>
      </div>

    </div>
  );
};
