import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import type {
  Vehicle,
  Driver,
  Delivery,
  FuelRecord,
  MaintenanceRecord,
  Notification,
  User
} from '../data/mockData';
import {
  mockVehicles,
  mockDrivers,
  mockDeliveries,
  mockFuelRecords,
  mockMaintenanceRecords,
  mockNotifications,
  defaultUsers,
  ROUTE_GURGAON_DELHI,
  ROUTE_NOIDA_DELHI,
  ROUTE_FARIDABAD_DELHI
} from '../data/mockData';


export interface ActivityLog {
  id: string;
  timestamp: string;
  userEmail: string;
  action: string;
}

interface MockDataContextType {
  currentUser: User | null;
  users: User[];
  vehicles: Vehicle[];
  drivers: Driver[];
  deliveries: Delivery[];
  fuelRecords: FuelRecord[];
  maintenanceRecords: MaintenanceRecord[];
  notifications: Notification[];
  activityLogs: ActivityLog[];
  
  // Auth CRUD
  login: (email: string, role: 'ADMIN' | 'FLEET_MANAGER' | 'DRIVER') => boolean;
  logout: () => void;
  switchUserRole: (role: 'ADMIN' | 'FLEET_MANAGER' | 'DRIVER') => void;
  
  // Vehicle CRUD
  addVehicle: (vehicle: Omit<Vehicle, 'id'>) => void;
  editVehicle: (id: string, vehicle: Partial<Vehicle>) => void;
  deleteVehicle: (id: string) => void;
  
  // Driver CRUD
  addDriver: (driver: Omit<Driver, 'id' | 'performanceScore' | 'status'>) => void;
  editDriver: (id: string, driver: Partial<Driver>) => void;
  deleteDriver: (id: string) => void;
  assignVehicleToDriver: (driverId: string, vehicleId: string | null) => void;
  
  // Delivery CRUD
  createDelivery: (delivery: Omit<Delivery, 'id' | 'status' | 'currentRouteIndex' | 'speedKmh' | 'etaMinutes'>) => void;
  assignDelivery: (deliveryId: string, driverId: string, vehicleId: string) => void;
  updateDeliveryStatus: (deliveryId: string, status: Delivery['status']) => void;
  deleteDelivery: (deliveryId: string) => void;
  
  // Fuel CRUD
  addFuelRecord: (record: Omit<FuelRecord, 'id'>) => void;
  
  // Maintenance CRUD
  scheduleMaintenance: (record: Omit<MaintenanceRecord, 'id' | 'status'>) => void;
  completeMaintenance: (maintenanceId: string, cost: number) => void;
  
  // Notification CRUD
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
  
  // WebSocket Simulator subscription
  subscribeToLocationUpdates: (callback: (data: { vehicleId: string; lat: number; lng: number; speed: number }) => void) => () => void;
}

const MockDataContext = createContext<MockDataContextType | undefined>(undefined);

export const MockDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Load initial states from localStorage or use mockData defaults
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('cc_current_user');
    return saved ? JSON.parse(saved) : defaultUsers[1]; // default to Fleet Manager
  });
  
  const [vehicles, setVehicles] = useState<Vehicle[]>(() => {
    const saved = localStorage.getItem('cc_vehicles');
    return saved ? JSON.parse(saved) : mockVehicles;
  });
  
  const [drivers, setDrivers] = useState<Driver[]>(() => {
    const saved = localStorage.getItem('cc_drivers');
    return saved ? JSON.parse(saved) : mockDrivers;
  });
  
  const [deliveries, setDeliveries] = useState<Delivery[]>(() => {
    const saved = localStorage.getItem('cc_deliveries');
    return saved ? JSON.parse(saved) : mockDeliveries;
  });
  
  const [fuelRecords, setFuelRecords] = useState<FuelRecord[]>(() => {
    const saved = localStorage.getItem('cc_fuel_records');
    return saved ? JSON.parse(saved) : mockFuelRecords;
  });
  
  const [maintenanceRecords, setMaintenanceRecords] = useState<MaintenanceRecord[]>(() => {
    const saved = localStorage.getItem('cc_maintenance_records');
    return saved ? JSON.parse(saved) : mockMaintenanceRecords;
  });
  
  const [notifications, setNotifications] = useState<Notification[]>(() => {
    const saved = localStorage.getItem('cc_notifications');
    return saved ? JSON.parse(saved) : mockNotifications;
  });

  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>(() => {
    const saved = localStorage.getItem('cc_activity_logs');
    return saved ? JSON.parse(saved) : [
      { id: "log-1", timestamp: new Date(Date.now() - 3600000).toISOString(), userEmail: "manager@cargocloud.com", action: "User login successful" },
      { id: "log-2", timestamp: new Date(Date.now() - 1800000).toISOString(), userEmail: "manager@cargocloud.com", action: "Dispatched delivery DEL-301" }
    ];
  });

  const wsListeners = useRef<Array<(data: { vehicleId: string; lat: number; lng: number; speed: number }) => void>>([]);

  // Sync with localStorage on changes
  useEffect(() => {
    localStorage.setItem('cc_current_user', JSON.stringify(currentUser));
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem('cc_vehicles', JSON.stringify(vehicles));
  }, [vehicles]);

  useEffect(() => {
    localStorage.setItem('cc_drivers', JSON.stringify(drivers));
  }, [drivers]);

  useEffect(() => {
    localStorage.setItem('cc_deliveries', JSON.stringify(deliveries));
  }, [deliveries]);

  useEffect(() => {
    localStorage.setItem('cc_fuel_records', JSON.stringify(fuelRecords));
  }, [fuelRecords]);

  useEffect(() => {
    localStorage.setItem('cc_maintenance_records', JSON.stringify(maintenanceRecords));
  }, [maintenanceRecords]);

  useEffect(() => {
    localStorage.setItem('cc_notifications', JSON.stringify(notifications));
  }, [notifications]);

  useEffect(() => {
    localStorage.setItem('cc_activity_logs', JSON.stringify(activityLogs));
  }, [activityLogs]);

  // Log action helper
  const logActivity = (action: string) => {
    const newLog: ActivityLog = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userEmail: currentUser?.email || 'System',
      action
    };
    setActivityLogs(prev => [newLog, ...prev.slice(0, 49)]); // Keep last 50 logs
  };

  // WebSocket location update subscription helper
  const subscribeToLocationUpdates = (callback: (data: { vehicleId: string; lat: number; lng: number; speed: number }) => void) => {
    wsListeners.current.push(callback);
    return () => {
      wsListeners.current = wsListeners.current.filter(cb => cb !== callback);
    };
  };

  // Trigger WebSocket listener event simulation
  const broadcastLocation = (vehicleId: string, lat: number, lng: number, speed: number) => {
    wsListeners.current.forEach(listener => {
      try {
        listener({ vehicleId, lat, lng, speed });
      } catch (e) {
        console.error("WebSocket broadcast error", e);
      }
    });
  };

  // Auth Operations
  const login = (email: string, role: 'ADMIN' | 'FLEET_MANAGER' | 'DRIVER'): boolean => {
    const foundUser = defaultUsers.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (foundUser) {
      setCurrentUser({ ...foundUser, role });
      logActivity(`User login via JWT context [Role: ${role}]`);
      return true;
    }
    // Create new custom session user if not found
    const newUser: User = {
      id: `U-${Date.now()}`,
      email,
      name: email.split('@')[0].toUpperCase(),
      role
    };
    setCurrentUser(newUser);
    logActivity(`Registered and logged in user [Role: ${role}]`);
    return true;
  };

  const logout = () => {
    logActivity("User logged out");
    setCurrentUser(null);
  };

  const switchUserRole = (role: 'ADMIN' | 'FLEET_MANAGER' | 'DRIVER') => {
    if (!currentUser) return;
    let name = currentUser.name;
    let driverId = currentUser.driverId;
    if (role === 'DRIVER' && !driverId) {
      driverId = 'D-201'; // Fallback link
    }
    setCurrentUser({ ...currentUser, role, name, driverId });
    logActivity(`Switched role to ${role}`);
  };

  // Vehicle CRUD
  const addVehicle = (vehicleData: Omit<Vehicle, 'id'>) => {
    const id = `V-${100 + vehicles.length + 1}`;
    const newVehicle: Vehicle = {
      ...vehicleData,
      id
    };
    setVehicles(prev => [...prev, newVehicle]);
    logActivity(`Added new vehicle: ${newVehicle.registrationNumber} (${newVehicle.id})`);
  };

  const editVehicle = (id: string, updatedFields: Partial<Vehicle>) => {
    setVehicles(prev => prev.map(v => v.id === id ? { ...v, ...updatedFields } : v));
    logActivity(`Updated vehicle profile: ${id}`);
  };

  const deleteVehicle = (id: string) => {
    setVehicles(prev => prev.filter(v => v.id !== id));
    logActivity(`Deleted vehicle from database: ${id}`);
  };

  // Driver CRUD
  const addDriver = (driverData: Omit<Driver, 'id' | 'performanceScore' | 'status'>) => {
    const id = `D-${200 + drivers.length + 1}`;
    const newDriver: Driver = {
      ...driverData,
      id,
      performanceScore: 85, // Default baseline performance
      status: 'Idle'
    };
    setDrivers(prev => [...prev, newDriver]);
    logActivity(`Added driver: ${newDriver.name} (${newDriver.id})`);
  };

  const editDriver = (id: string, updatedFields: Partial<Driver>) => {
    setDrivers(prev => prev.map(d => d.id === id ? { ...d, ...updatedFields } : d));
    logActivity(`Modified driver records: ${id}`);
  };

  const deleteDriver = (id: string) => {
    // Unassign driver from vehicles first
    const driver = drivers.find(d => d.id === id);
    if (driver?.assignedVehicleId) {
      editVehicle(driver.assignedVehicleId, { status: 'Available' });
    }
    setDrivers(prev => prev.filter(d => d.id !== id));
    logActivity(`Terminated driver record: ${id}`);
  };

  const assignVehicleToDriver = (driverId: string, vehicleId: string | null) => {
    // 1. Reset driver's current vehicle status if any
    const driver = drivers.find(d => d.id === driverId);
    if (!driver) return;
    
    const oldVehicleId = driver.assignedVehicleId;
    if (oldVehicleId) {
      editVehicle(oldVehicleId, { status: 'Available' });
    }

    // 2. Map new vehicle
    setDrivers(prev => prev.map(d => d.id === driverId ? { ...d, assignedVehicleId: vehicleId } : d));

    if (vehicleId) {
      editVehicle(vehicleId, { status: 'Active' });
      setDrivers(prev => prev.map(d => d.id === driverId ? { ...d, status: 'Active' } : d));
      logActivity(`Assigned vehicle ${vehicleId} to driver ${driver.name}`);
    } else {
      setDrivers(prev => prev.map(d => d.id === driverId ? { ...d, status: 'Idle' } : d));
      logActivity(`Unassigned vehicle from driver ${driver.name}`);
    }
  };

  // Delivery CRUD
  const createDelivery = (deliveryData: Omit<Delivery, 'id' | 'status' | 'currentRouteIndex' | 'speedKmh' | 'etaMinutes'>) => {
    const id = `DEL-${300 + deliveries.length + 1}`;
    
    // Choose coordinate route path based on locations if available
    let coords = ROUTE_GURGAON_DELHI;
    if (deliveryData.pickupLocation.toLowerCase().includes('noida')) {
      coords = ROUTE_NOIDA_DELHI;
    } else if (deliveryData.pickupLocation.toLowerCase().includes('faridabad')) {
      coords = ROUTE_FARIDABAD_DELHI;
    }

    const newDelivery: Delivery = {
      ...deliveryData,
      id,
      status: 'Pending',
      routeCoordinates: coords,
      currentRouteIndex: 0,
      speedKmh: 0,
      etaMinutes: Math.round(deliveryData.distanceKm * 1.5) // basic heuristic
    };

    setDeliveries(prev => [...prev, newDelivery]);
    
    const newNotif: Notification = {
      id: `N-${Date.now()}`,
      message: `New Delivery ${newDelivery.id} has been registered (${newDelivery.pickupLocation} to ${newDelivery.destination})`,
      timestamp: new Date().toISOString(),
      status: 'Unread',
      type: 'delivery'
    };
    setNotifications(prev => [newNotif, ...prev]);

    logActivity(`Created order delivery dispatch: ${newDelivery.id}`);
  };

  const assignDelivery = (deliveryId: string, driverId: string, vehicleId: string) => {
    setDeliveries(prev => prev.map(d => {
      if (d.id === deliveryId) {
        return {
          ...d,
          assignedDriverId: driverId,
          assignedVehicleId: vehicleId,
          status: 'Assigned',
          speedKmh: 0
        };
      }
      return d;
    }));

    // Update driver & vehicle states
    setDrivers(prev => prev.map(dr => dr.id === driverId ? { ...dr, assignedVehicleId: vehicleId, status: 'Active' } : dr));
    setVehicles(prev => prev.map(vh => vh.id === vehicleId ? { ...vh, status: 'Active' } : vh));

    const driver = drivers.find(dr => dr.id === driverId);
    const vehicle = vehicles.find(v => v.id === vehicleId);

    const newNotif: Notification = {
      id: `N-${Date.now()}`,
      message: `Delivery ${deliveryId} assigned to driver ${driver?.name || driverId} using ${vehicle?.registrationNumber || vehicleId}`,
      timestamp: new Date().toISOString(),
      status: 'Unread',
      type: 'delivery'
    };
    setNotifications(prev => [newNotif, ...prev]);

    logActivity(`Assigned Delivery ${deliveryId} to Driver ${driverId} (Vehicle: ${vehicleId})`);
  };

  const updateDeliveryStatus = (deliveryId: string, status: Delivery['status']) => {
    setDeliveries(prev => prev.map(d => {
      if (d.id === deliveryId) {
        // If transitioning to In Transit, set start location index
        const updatedIdx = status === 'In Transit' ? 0 : d.currentRouteIndex;
        const speed = status === 'In Transit' ? 50 : 0;
        return {
          ...d,
          status,
          currentRouteIndex: updatedIdx,
          speedKmh: speed,
          etaMinutes: status === 'In Transit' ? d.etaMinutes : (status === 'Delivered' ? 0 : d.etaMinutes)
        };
      }
      return d;
    }));

    // Alert driver notifications
    const targetDelivery = deliveries.find(d => d.id === deliveryId);
    if (!targetDelivery) return;

    if (status === 'Delivered') {
      // Re-release driver & vehicle
      const driverId = targetDelivery.assignedDriverId;
      const vehicleId = targetDelivery.assignedVehicleId;

      if (driverId) {
        setDrivers(prev => prev.map(dr => dr.id === driverId ? { ...dr, status: 'Idle' } : dr));
        // Recalculate driver score slightly upwards on successful delivery
        setDrivers(prev => prev.map(dr => {
          if (dr.id === driverId) {
            const currentScore = dr.performanceScore;
            const newScore = Math.min(100, currentScore + 1);
            return { ...dr, performanceScore: newScore };
          }
          return dr;
        }));
      }

      if (vehicleId) {
        setVehicles(prev => prev.map(v => {
          if (v.id === vehicleId) {
            // Update location to delivery destination
            return {
              ...v,
              status: 'Available',
              currentLocation: {
                lat: targetDelivery.routeCoordinates[targetDelivery.routeCoordinates.length - 1]?.lat || v.currentLocation.lat,
                lng: targetDelivery.routeCoordinates[targetDelivery.routeCoordinates.length - 1]?.lng || v.currentLocation.lng,
                address: targetDelivery.destination
              }
            };
          }
          return v;
        }));
      }

      const newNotif: Notification = {
        id: `N-${Date.now()}`,
        message: `Delivery ${deliveryId} has been successfully completed!`,
        timestamp: new Date().toISOString(),
        status: 'Unread',
        type: 'delivery'
      };
      setNotifications(prev => [newNotif, ...prev]);
    }

    logActivity(`Status of ${deliveryId} changed to: ${status}`);
  };

  const deleteDelivery = (deliveryId: string) => {
    setDeliveries(prev => prev.filter(d => d.id !== deliveryId));
    logActivity(`Cancelled and deleted delivery entry: ${deliveryId}`);
  };

  // Fuel Operations
  const addFuelRecord = (fuelData: Omit<FuelRecord, 'id'>) => {
    const id = `F-${400 + fuelRecords.length + 1}`;
    const newRecord: FuelRecord = {
      ...fuelData,
      id
    };
    setFuelRecords(prev => [...prev, newRecord]);
    logActivity(`Recorded fuel purchase of INR ${newRecord.totalCost} for ${newRecord.vehicleId}`);
  };

  // Maintenance Operations
  const scheduleMaintenance = (maintenanceData: Omit<MaintenanceRecord, 'id' | 'status'>) => {
    const id = `M-${500 + maintenanceRecords.length + 1}`;
    const newRecord: MaintenanceRecord = {
      ...maintenanceData,
      id,
      status: 'Scheduled'
    };
    setMaintenanceRecords(prev => [...prev, newRecord]);
    
    // Set vehicle status to Maintenance
    editVehicle(maintenanceData.vehicleId, { status: 'Maintenance' });
    
    const newNotif: Notification = {
      id: `N-${Date.now()}`,
      message: `Vehicle ${maintenanceData.vehicleId} scheduled for service on ${maintenanceData.serviceDate}`,
      timestamp: new Date().toISOString(),
      status: 'Unread',
      type: 'service'
    };
    setNotifications(prev => [newNotif, ...prev]);
    
    logActivity(`Scheduled maintenance service for ${maintenanceData.vehicleId}`);
  };

  const completeMaintenance = (maintenanceId: string, cost: number) => {
    let targetVehicleId = '';
    
    setMaintenanceRecords(prev => prev.map(m => {
      if (m.id === maintenanceId) {
        targetVehicleId = m.vehicleId;
        return {
          ...m,
          status: 'Completed',
          cost
        };
      }
      return m;
    }));

    if (targetVehicleId) {
      editVehicle(targetVehicleId, { status: 'Available' });
    }

    logActivity(`Service job ${maintenanceId} marked complete. (Total Cost: INR ${cost})`);
  };

  // Notification Operations
  const markNotificationRead = (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, status: 'Read' } : n));
  };

  const markAllNotificationsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, status: 'Read' })));
  };

  const clearNotifications = () => {
    setNotifications([]);
  };

  // -------------------------------------------------------------
  // Live Vehicle Tracking Location Simulation Engine
  // -------------------------------------------------------------
  useEffect(() => {
    const interval = setInterval(() => {
      setDeliveries(prevDeliveries => {
        let isChanged = false;
        const updated = prevDeliveries.map(delivery => {
          if (delivery.status === 'In Transit') {
            const coords = delivery.routeCoordinates;
            if (coords && coords.length > 0) {
              const currentIdx = delivery.currentRouteIndex;
              const nextIdx = currentIdx + 1;
              
              if (nextIdx < coords.length) {
                isChanged = true;
                const nextCoord = coords[nextIdx];
                
                // Update vehicle's location state
                setVehicles(prevVehicles => 
                  prevVehicles.map(v => 
                    v.id === delivery.assignedVehicleId
                      ? {
                          ...v,
                          currentLocation: {
                            lat: nextCoord.lat,
                            lng: nextCoord.lng,
                            address: `Route Segment Point ${nextIdx + 1}`
                          }
                        }
                      : v
                  )
                );

                // Broadcast custom websocket notification
                if (delivery.assignedVehicleId) {
                  broadcastLocation(
                    delivery.assignedVehicleId,
                    nextCoord.lat,
                    nextCoord.lng,
                    delivery.speedKmh
                  );
                }

                // Decrement ETA minutes, update speed with minor variance
                const remainingSteps = coords.length - nextIdx;
                const updatedEta = Math.max(1, remainingSteps * 4); // ~4 mins per step
                const speedVariation = 35 + Math.floor(Math.random() * 20); // 35-55 km/h

                return {
                  ...delivery,
                  currentRouteIndex: nextIdx,
                  speedKmh: speedVariation,
                  etaMinutes: updatedEta
                };
              } else {
                // Route complete -> Mark as Delivered
                isChanged = true;
                
                // Need to delay status updates for React hooks synchronicity
                setTimeout(() => {
                  updateDeliveryStatus(delivery.id, 'Delivered');
                }, 100);

                return {
                  ...delivery,
                  currentRouteIndex: currentIdx,
                  speedKmh: 0,
                  etaMinutes: 0
                };
              }
            }
          }
          return delivery;
        });

        return isChanged ? updated : prevDeliveries;
      });
    }, 8000); // Trigger coordinates change every 8 seconds

    return () => clearInterval(interval);
  }, [deliveries]);

  return (
    <MockDataContext.Provider value={{
      currentUser,
      users: defaultUsers,
      vehicles,
      drivers,
      deliveries,
      fuelRecords,
      maintenanceRecords,
      notifications,
      activityLogs,
      
      login,
      logout,
      switchUserRole,
      
      addVehicle,
      editVehicle,
      deleteVehicle,
      
      addDriver,
      editDriver,
      deleteDriver,
      assignVehicleToDriver,
      
      createDelivery,
      assignDelivery,
      updateDeliveryStatus,
      deleteDelivery,
      
      addFuelRecord,
      
      scheduleMaintenance,
      completeMaintenance,
      
      markNotificationRead,
      markAllNotificationsRead,
      clearNotifications,
      
      subscribeToLocationUpdates
    }}>
      {children}
    </MockDataContext.Provider>
  );
};

export const useMockData = () => {
  const context = useContext(MockDataContext);
  if (context === undefined) {
    throw new Error('useMockData must be used within a MockDataProvider');
  }
  return context;
};
