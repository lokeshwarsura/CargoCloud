export type VehicleType = 'Heavy Truck' | 'Medium Truck' | 'Light Cargo Van' | 'Electric Delivery Van';
export interface Point { lat: number; lng: number }
export interface Pin extends Point { name: string }
export interface Vehicle {
  id: string; registrationNumber: string; type: VehicleType; capacity: number; // tonnes
  fuelType: 'Diesel' | 'Petrol' | 'CNG' | 'Electric';
  status: 'Available' | 'Active' | 'Maintenance' | 'Out of Service';
  insuranceExpiry: string; pollutionCertificateExpiry: string; location: Pin; mileage: number;
}
export interface Driver {
  id: string; name: string; phone: string; email: string; licenseNumber: string; licenseExpiry: string;
  assignedVehicleId: string | null; performanceScore: number; status: 'Active' | 'Idle' | 'On Leave';
}
/** What really happened on a trip, in milliseconds. `atPickup` and `arrivedAt` need the driver's phone to be there. */
export interface TripLog { startedAt: number; vehicleType: VehicleType; plannedMinutes?: number | null; // learned from past trips when it left
  atPickup: boolean; arrivedAt: number | null; stoppedAt: number | null; stoppedMs: number }
export interface Delivery {
  id: string; from: Pin; to: Pin; path: [number, number][]; km: number; packageWeight: number; // kg
  priority: 'Low' | 'Medium' | 'High' | 'Critical'; deliveryDate: string;
  status: 'Pending' | 'Assigned' | 'In Transit' | 'Delivered';
  assignedDriverId: string | null; assignedVehicleId: string | null;
  travelledKm: number; departedAt: number | null; // departedAt is null while stopped
  gps: (Point & { at: number }) | null; // set while the driver's phone is sharing its location
  log: TripLog | null; // null until the trip starts
  trackToken: string; receivedBy: string | null; deliveredAt: string | null;
}
export interface FuelRecord { id: string; vehicleId: string; date: string; fuelQuantity: number; costPerUnit: number; totalCost: number; odometerReading: number; fullTank?: 0 | 1 | null }
export interface ServiceRecord { id: string; vehicleId: string; serviceDate: string; serviceType: string; cost: number; status: 'Scheduled' | 'Completed'; description: string }
export interface Notification { id: string; message: string; timestamp: string; status: 'Read' | 'Unread'; type: 'delivery' | 'service' | 'alert' }
export type Role = 'ADMIN' | 'FLEET_MANAGER' | 'DRIVER';
export interface User { id: string; email: string; name: string; role: Role; driverId: string | null }
