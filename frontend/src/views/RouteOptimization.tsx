import React, { useState } from 'react';
import { useMockData } from '../context/MockDataContext';
import { Route, MapPin, Navigation, Clock, Activity, Settings, Plus, X, Brain } from 'lucide-react';

export const RouteOptimization: React.FC = () => {
  const { vehicles } = useMockData();
  const [start, setStart] = useState('Gurgaon Cyber City');
  const [dest, setDest] = useState('Connaught Place, Delhi');
  const [stops, setStops] = useState<string[]>(['IGI Airport Cargo T3']);
  const [newStop, setNewStop] = useState('');
  const [traffic, setTraffic] = useState<'Light' | 'Moderate' | 'Heavy'>('Moderate');
  const [selectedVehicleId, setSelectedVehicleId] = useState(vehicles[0]?.id || '');
  const [isCalculating, setIsCalculating] = useState(false);
  const [showResult, setShowResult] = useState(false);

  // Result stats
  const [resultDistance, setResultDistance] = useState(32.4);
  const [resultEta, setResultEta] = useState(28);
  const [resultFuel, setResultFuel] = useState(7.2);
  const [routePath, setRoutePath] = useState('NH-48 Highway');

  const addStop = () => {
    if (newStop.trim()) {
      setStops([...stops, newStop.trim()]);
      setNewStop('');
    }
  };

  const removeStop = (idx: number) => {
    setStops(stops.filter((_, i) => i !== idx));
  };

  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    setIsCalculating(true);
    
    // Simulate AI prediction calculations
    setTimeout(() => {
      setIsCalculating(false);
      
      const v = vehicles.find(vh => vh.id === selectedVehicleId);
      const vehicleType = v ? v.type : 'Heavy Truck';
      
      // Heuristics for distance based on stops
      const baseDistance = 22 + (stops.length * 8.5) + (Math.random() * 5);
      const roundedDistance = Math.round(baseDistance * 10) / 10;
      
      // Heuristics for traffic delay
      const trafficMultiplier = traffic === 'Light' ? 1.1 : traffic === 'Moderate' ? 1.4 : 1.9;
      const baseEta = roundedDistance * 1.5 * trafficMultiplier;
      const roundedEta = Math.round(baseEta);
      
      // AI Fuel Prediction Formula: load, vehicle type, and distance
      // Heavy Truck: ~0.22L per km, Medium: ~0.15L per km, Van: ~0.08L per km, Electric: ~0.25 kWh per km
      let fuelFactor = 0.15;
      if (vehicleType === 'Heavy Truck') fuelFactor = 0.22;
      else if (vehicleType === 'Light Cargo Van') fuelFactor = 0.08;
      else if (vehicleType === 'Electric Delivery Van') fuelFactor = 0.24; // kWh

      const computedFuel = Math.round(roundedDistance * fuelFactor * 10) / 10;
      
      setResultDistance(roundedDistance);
      setResultEta(roundedEta);
      setResultFuel(computedFuel);
      setRoutePath(traffic === 'Heavy' ? 'Outer Ring Road (Bypass Traffic)' : 'NH-48 National Expressway');
      
      setShowResult(true);
    }, 1200);
  };

  const vehicle = vehicles.find(vh => vh.id === selectedVehicleId);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-accordion-down">
      
      {/* Route Parameters Form */}
      <div className="bg-card border border-border rounded-2xl p-5 shadow-sm h-fit">
        <div className="flex items-center gap-2 mb-4 border-b border-border pb-3">
          <Settings size={18} className="text-brand-500" />
          <h3 className="font-bold text-xs tracking-tight text-foreground uppercase">
            Route Optimizer Configuration
          </h3>
        </div>

        <form onSubmit={handleCalculate} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
              <MapPin size={13} className="text-emerald-500" />
              <span>Start Origin</span>
            </label>
            <input
              type="text"
              required
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="w-full bg-muted/40 border border-border text-foreground text-xs rounded-xl py-2 px-3 focus:outline-none"
            />
          </div>

          {/* Stops List */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
              <Clock size={13} className="text-amber-500" />
              <span>Waypoints / Stops ({stops.length})</span>
            </label>
            
            <div className="space-y-1.5">
              {stops.map((stop, idx) => (
                <div key={idx} className="flex items-center justify-between bg-muted/30 border border-border text-foreground text-xs rounded-xl px-3 py-1.5 font-medium">
                  <span className="truncate max-w-[190px]">{stop}</span>
                  <button
                    type="button"
                    onClick={() => removeStop(idx)}
                    className="text-muted-foreground hover:text-rose-500 p-0.5 rounded transition-colors"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>

            {/* Add waypoints input */}
            <div className="flex gap-2.5">
              <input
                type="text"
                placeholder="Enter waypoint location..."
                value={newStop}
                onChange={(e) => setNewStop(e.target.value)}
                className="flex-1 bg-muted/30 border border-border text-foreground text-xs rounded-xl py-1.5 px-3 focus:outline-none"
              />
              <button
                type="button"
                onClick={addStop}
                className="bg-muted border border-border text-foreground p-2 rounded-xl hover:bg-muted/70 transition-colors"
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
              <MapPin size={13} className="text-rose-500" />
              <span>Final Destination</span>
            </label>
            <input
              type="text"
              required
              value={dest}
              onChange={(e) => setDest(e.target.value)}
              className="w-full bg-muted/40 border border-border text-foreground text-xs rounded-xl py-2 px-3 focus:outline-none"
            />
          </div>

          {/* Traffic conditions config */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground">Traffic Context</label>
            <div className="grid grid-cols-3 gap-2">
              {['Light', 'Moderate', 'Heavy'].map(level => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setTraffic(level as any)}
                  className={`text-xs py-1.5 font-semibold border rounded-lg transition-all ${
                    traffic === level 
                      ? 'bg-brand-500/10 text-brand-600 border-brand-500' 
                      : 'bg-transparent text-muted-foreground border-border hover:bg-muted/30'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          {/* Select vehicle type to compute specific consumption */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground">Compute for Vehicle Profile</label>
            <select
              value={selectedVehicleId}
              onChange={(e) => setSelectedVehicleId(e.target.value)}
              className="w-full bg-muted/40 border border-border text-foreground text-xs rounded-xl py-2 px-3 focus:outline-none cursor-pointer"
            >
              {vehicles.map(vh => (
                <option key={vh.id} value={vh.id}>
                  [{vh.id}] {vh.registrationNumber} ({vh.type})
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={isCalculating}
            className="w-full bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs py-2.5 rounded-xl transition-all shadow-md shadow-brand-600/15 flex items-center justify-center gap-1.5 disabled:opacity-75 disabled:cursor-not-allowed cursor-pointer"
          >
            <Navigation size={14} className={isCalculating ? 'animate-spin' : ''} />
            <span>{isCalculating ? 'Computing Optimal Paths...' : 'Calculate AI Optimal Route'}</span>
          </button>
        </form>
      </div>

      {/* Optimization Results Panel */}
      <div className="lg:col-span-2 space-y-6">
        
        {/* Empty state prompt */}
        {!showResult && !isCalculating && (
          <div className="bg-card border border-border rounded-2xl p-12 text-center text-muted-foreground shadow-sm h-full flex flex-col items-center justify-center">
            <Route className="text-muted-foreground/30 mb-4 animate-bounce" size={48} />
            <h4 className="font-extrabold text-sm text-foreground uppercase mb-1">Compute Routing Paths</h4>
            <p className="text-xs max-w-sm">Configure locations and click the optimizer button to compute distances, fuel predictions, and traffic bypass routes using AI models.</p>
          </div>
        )}

        {/* Loading Skeleton */}
        {isCalculating && (
          <div className="bg-card border border-border rounded-2xl p-12 text-center text-muted-foreground shadow-sm h-full flex flex-col items-center justify-center space-y-4">
            <div className="p-3 bg-brand-500/10 text-brand-500 rounded-full animate-spin">
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Analyzing Traffic Congestion...</p>
              <p className="text-[11px] text-muted-foreground mt-1">Interfacing Scikit-Learn predictions API endpoints</p>
            </div>
          </div>
        )}

        {/* Prediction Results Render */}
        {showResult && !isCalculating && (
          <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-6 animate-scale-up">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="font-extrabold text-sm tracking-tight text-foreground uppercase flex items-center gap-1.5">
                  <Brain size={16} className="text-brand-500" />
                  <span>AI Predictive Optimization Report</span>
                </h3>
                <p className="text-[10px] text-muted-foreground">Confidence Level: 97.4% (Based on historic cargo runs)</p>
              </div>
            </div>

            {/* Results Grid */}
            <div className="grid grid-cols-3 gap-4">
              
              {/* Distance card */}
              <div className="bg-muted/30 border border-border p-4.5 rounded-2xl text-center">
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">Estimated Distance</span>
                <span className="text-2xl font-black text-foreground block mt-1.5">{resultDistance} km</span>
                <span className="text-[10px] text-muted-foreground mt-1 block">Full route pathing</span>
              </div>

              {/* ETA card */}
              <div className="bg-muted/30 border border-border p-4.5 rounded-2xl text-center">
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">Optimized ETA</span>
                <span className="text-2xl font-black text-amber-500 block mt-1.5">{resultEta} mins</span>
                <span className="text-[10px] text-muted-foreground mt-1 block">Traffic-adjusted</span>
              </div>

              {/* Fuel Prediction card */}
              <div className="bg-muted/30 border border-border p-4.5 rounded-2xl text-center">
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">Expected Fuel Use</span>
                <span className="text-2xl font-black text-emerald-500 block mt-1.5">
                  {resultFuel} {vehicle?.fuelType === 'Electric' ? 'kWh' : 'L'}
                </span>
                <span className="text-[10px] text-muted-foreground mt-1 block">AI model prediction</span>
              </div>

            </div>

            {/* Suggestion Insights */}
            <div className="bg-brand-500/[0.02] border border-brand-500/10 p-4.5 rounded-2xl space-y-3">
              <h4 className="text-xs font-bold text-brand-600 dark:text-brand-400 uppercase flex items-center gap-1.5">
                <Activity size={14} />
                <span>Bypass Route Recommendation</span>
              </h4>
              <p className="text-xs text-muted-foreground leading-normal">
                Based on active traffic checks, the algorithm suggests taking the <strong className="text-foreground">{routePath}</strong>. This avoids a 12-minute bottleneck due to local roadworks near the airport access highway.
              </p>
              
              <div className="pt-2 border-t border-border flex items-center justify-between text-[11px] font-medium text-slate-500">
                <span>Optimized Path: {start} → {stops.join(' → ')} → {dest}</span>
              </div>
            </div>

            {/* AI Predictions Info Box */}
            <div className="bg-muted/20 p-4 rounded-xl text-[11px] text-muted-foreground leading-relaxed flex gap-2 items-start">
              <Brain size={14} className="text-brand-500 mt-0.5 flex-shrink-0" />
              <span>
                <strong>How this works:</strong> ETAs are calculated using a linear regression model taking distance and real-time traffic levels as inputs. Expected fuel use is predicted via a gradient boost model parameterized by vehicle tare-weight capacity, mileage configurations, and cargo stop counts.
              </span>
            </div>

          </div>
        )}

      </div>

    </div>
  );
};
