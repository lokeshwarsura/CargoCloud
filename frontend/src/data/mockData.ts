export interface Vehicle {
  id: string;
  registrationNumber: string;
  type: 'Heavy Truck' | 'Medium Truck' | 'Light Cargo Van' | 'Electric Delivery Van';
  capacity: number; // in metric tons
  fuelType: 'Diesel' | 'Petrol' | 'CNG' | 'Electric';
  status: 'Available' | 'Active' | 'Maintenance' | 'Out of Service';
  insuranceExpiry: string;
  pollutionCertificateExpiry: string;
  currentLocation: {
    lat: number;
    lng: number;
    address: string;
  };
  mileage: number; // km per liter/charge
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
  email: string;
  licenseNumber: string;
  licenseExpiry: string;
  assignedVehicleId: string | null;
  performanceScore: number; // out of 100
  status: 'Active' | 'Idle' | 'On Leave';
}

export interface RouteCoord {
  lat: number;
  lng: number;
}

export interface Delivery {
  id: string;
  pickupLocation: string;
  destination: string;
  packageWeight: number; // kg
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  assignedDriverId: string | null;
  assignedVehicleId: string | null;
  deliveryDate: string;
  status: 'Pending' | 'Assigned' | 'In Transit' | 'Delivered' | 'Cancelled';
  routeCoordinates: RouteCoord[];
  currentRouteIndex: number;
  speedKmh: number;
  distanceKm: number;
  etaMinutes: number;
}

export interface FuelRecord {
  id: string;
  vehicleId: string;
  date: string;
  fuelQuantity: number; // Liters or kWh
  costPerUnit: number;
  totalCost: number;
  odometerReading: number;
}

export interface MaintenanceRecord {
  id: string;
  vehicleId: string;
  serviceDate: string;
  serviceType: 'Routine Service' | 'Engine Repair' | 'Brake Replacement' | 'Tire Rotation' | 'Pollution/Insurance Inspection';
  cost: number;
  status: 'Scheduled' | 'Completed' | 'Cancelled';
  description: string;
}

export interface Notification {
  id: string;
  message: string;
  timestamp: string;
  status: 'Read' | 'Unread';
  type: 'delivery' | 'service' | 'alert' | 'performance';
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'FLEET_MANAGER' | 'DRIVER';
  phone?: string;
  driverId?: string; // Reference if role is DRIVER
}

// Coordinate paths for Route Optimization and Map Tracking around Delhi NCR
export const ROUTE_GURGAON_DELHI: RouteCoord[] = [
  { lat: 28.4595, lng: 77.0266 }, // Gurgaon Cyber City
  { lat: 28.4831, lng: 77.0829 },
  { lat: 28.5147, lng: 77.0867 },
  { lat: 28.5421, lng: 77.1025 },
  { lat: 28.5562, lng: 77.1001 }, // IGI Airport T3
  { lat: 28.5750, lng: 77.1120 },
  { lat: 28.6139, lng: 77.2090 }, // Connaught Place (Destination)
];

export const ROUTE_NOIDA_DELHI: RouteCoord[] = [
  { lat: 28.5355, lng: 77.3910 }, // Noida Sector 62
  { lat: 28.5700, lng: 77.3200 }, // Sector 18 Noida
  { lat: 28.5864, lng: 77.2905 }, // Mayur Vihar
  { lat: 28.5900, lng: 77.2500 }, // Nizamuddin
  { lat: 28.6139, lng: 77.2090 }, // Connaught Place
];

export const ROUTE_FARIDABAD_DELHI: RouteCoord[] = [
  { lat: 28.4089, lng: 77.3178 }, // Faridabad
  { lat: 28.4500, lng: 77.3000 }, // Badarpur Border
  { lat: 28.5200, lng: 77.2700 }, // Okhla Phase 3
  { lat: 28.5600, lng: 77.2400 }, // Lajpat Nagar
  { lat: 28.6139, lng: 77.2090 }, // Connaught Place
];

export const mockVehicles: Vehicle[] = [
  {
    id: "V-101",
    registrationNumber: "DL 1CA 4582",
    type: "Heavy Truck",
    capacity: 15.0,
    fuelType: "Diesel",
    status: "Active",
    insuranceExpiry: "2026-08-15",
    pollutionCertificateExpiry: "2026-07-22",
    currentLocation: { lat: 28.5147, lng: 77.0867, address: "NH-48, Near Gurgaon Toll" },
    mileage: 4.5
  },
  {
    id: "V-102",
    registrationNumber: "DL 3CB 8952",
    type: "Medium Truck",
    capacity: 8.5,
    fuelType: "Diesel",
    status: "Active",
    insuranceExpiry: "2026-11-30",
    pollutionCertificateExpiry: "2026-06-25", // service due soon (11 days)
    currentLocation: { lat: 28.5700, lng: 77.3200, address: "Sector 18, Noida" },
    mileage: 6.2
  },
  {
    id: "V-103",
    registrationNumber: "DL 12CE 2241",
    type: "Electric Delivery Van",
    capacity: 2.2,
    fuelType: "Electric",
    status: "Available",
    insuranceExpiry: "2026-05-10", // ALERT: EXPIRED!
    pollutionCertificateExpiry: "2026-12-15",
    currentLocation: { lat: 28.6139, lng: 77.2090, address: "Connaught Place, New Delhi" },
    mileage: 180.0 // km per full charge
  },
  {
    id: "V-104",
    registrationNumber: "HR 26DF 3099",
    type: "Light Cargo Van",
    capacity: 3.5,
    fuelType: "CNG",
    status: "Maintenance",
    insuranceExpiry: "2026-09-01",
    pollutionCertificateExpiry: "2026-10-10",
    currentLocation: { lat: 28.4595, lng: 77.0266, address: "CargoCloud Maintenance Hub, Sector 14 Gurgaon" },
    mileage: 12.5
  },
  {
    id: "V-105",
    registrationNumber: "MH 02EZ 8812",
    type: "Heavy Truck",
    capacity: 18.0,
    fuelType: "Diesel",
    status: "Available",
    insuranceExpiry: "2026-10-25",
    pollutionCertificateExpiry: "2026-09-30",
    currentLocation: { lat: 28.4089, lng: 77.3178, address: "Faridabad Yard A" },
    mileage: 4.2
  }
];

export const mockDrivers: Driver[] = [
  {
    id: "D-201",
    name: "Rajesh Kumar",
    phone: "+91 98765 43210",
    email: "rajesh.kumar@cargocloud.com",
    licenseNumber: "DL-1420180045231",
    licenseExpiry: "2028-12-10",
    assignedVehicleId: "V-101",
    performanceScore: 94,
    status: "Active"
  },
  {
    id: "D-202",
    name: "Amit Sharma",
    phone: "+91 99988 77665",
    email: "amit.sharma@cargocloud.com",
    licenseNumber: "UP-1620150098412",
    licenseExpiry: "2026-07-05", // expires soon
    assignedVehicleId: "V-102",
    performanceScore: 88,
    status: "Active"
  },
  {
    id: "D-203",
    name: "Vikram Singh",
    phone: "+91 88877 66554",
    email: "vikram.singh@cargocloud.com",
    licenseNumber: "HR-2620200014782",
    licenseExpiry: "2030-01-15",
    assignedVehicleId: null,
    performanceScore: 79,
    status: "Idle"
  },
  {
    id: "D-204",
    name: "Gurpreet Singh",
    phone: "+91 77766 55443",
    email: "gurpreet.singh@cargocloud.com",
    licenseNumber: "PB-6520120036254",
    licenseExpiry: "2026-05-20", // EXPIRED!
    assignedVehicleId: null,
    performanceScore: 91,
    status: "Idle"
  },
  {
    id: "D-205",
    name: "Sanjay Dutt",
    phone: "+91 91234 56789",
    email: "sanjay.dutt@cargocloud.com",
    licenseNumber: "MH-0220170085462",
    licenseExpiry: "2029-04-18",
    assignedVehicleId: null,
    performanceScore: 82,
    status: "On Leave"
  }
];

export const mockDeliveries: Delivery[] = [
  {
    id: "DEL-301",
    pickupLocation: "Gurgaon Sector 45 Depot",
    destination: "Connaught Place Hub, Delhi",
    packageWeight: 4500, // 4.5 tons
    priority: "High",
    assignedDriverId: "D-201",
    assignedVehicleId: "V-101",
    deliveryDate: "2026-06-14",
    status: "In Transit",
    routeCoordinates: ROUTE_GURGAON_DELHI,
    currentRouteIndex: 2,
    speedKmh: 45,
    distanceKm: 32.4,
    etaMinutes: 28
  },
  {
    id: "DEL-302",
    pickupLocation: "Noida Sector 62 Office",
    destination: "Connaught Place Hub, Delhi",
    packageWeight: 2200,
    priority: "Medium",
    assignedDriverId: "D-202",
    assignedVehicleId: "V-102",
    deliveryDate: "2026-06-14",
    status: "In Transit",
    routeCoordinates: ROUTE_NOIDA_DELHI,
    currentRouteIndex: 1,
    speedKmh: 35,
    distanceKm: 21.2,
    etaMinutes: 18
  },
  {
    id: "DEL-303",
    pickupLocation: "Faridabad Warehouse 4",
    destination: "Connaught Place Hub, Delhi",
    packageWeight: 7500,
    priority: "Critical",
    assignedDriverId: null,
    assignedVehicleId: null,
    deliveryDate: "2026-06-15",
    status: "Pending",
    routeCoordinates: ROUTE_FARIDABAD_DELHI,
    currentRouteIndex: 0,
    speedKmh: 0,
    distanceKm: 28.5,
    etaMinutes: 45
  },
  {
    id: "DEL-304",
    pickupLocation: "Okhla Industrial Area",
    destination: "Dwarka Sector 10 Hub",
    packageWeight: 1200,
    priority: "Low",
    assignedDriverId: null,
    assignedVehicleId: null,
    deliveryDate: "2026-06-15",
    status: "Pending",
    routeCoordinates: [],
    currentRouteIndex: 0,
    speedKmh: 0,
    distanceKm: 25.0,
    etaMinutes: 40
  },
  {
    id: "DEL-305",
    pickupLocation: "Gurgaon Cyber City",
    destination: "Noida Sector 18 Hub",
    packageWeight: 950,
    priority: "Medium",
    assignedDriverId: "D-203",
    assignedVehicleId: "V-103",
    deliveryDate: "2026-06-13",
    status: "Delivered",
    routeCoordinates: [],
    currentRouteIndex: 0,
    speedKmh: 0,
    distanceKm: 42.0,
    etaMinutes: 0
  }
];

export const mockFuelRecords: FuelRecord[] = [
  { id: "F-401", vehicleId: "V-101", date: "2026-06-01", fuelQuantity: 120, costPerUnit: 96.5, totalCost: 11580, odometerReading: 45200 },
  { id: "F-402", vehicleId: "V-101", date: "2026-06-08", fuelQuantity: 135, costPerUnit: 96.8, totalCost: 13068, odometerReading: 45850 },
  { id: "F-403", vehicleId: "V-102", date: "2026-06-03", fuelQuantity: 80, costPerUnit: 96.5, totalCost: 7720, odometerReading: 28400 },
  { id: "F-404", vehicleId: "V-102", date: "2026-06-10", fuelQuantity: 85, costPerUnit: 97.2, totalCost: 8262, odometerReading: 28920 },
  { id: "F-405", vehicleId: "V-103", date: "2026-06-05", fuelQuantity: 45, costPerUnit: 8.5, totalCost: 382.5, odometerReading: 1250 }, // Electric kWh
  { id: "F-406", vehicleId: "V-103", date: "2026-06-12", fuelQuantity: 50, costPerUnit: 8.5, totalCost: 425, odometerReading: 1430 },
  { id: "F-407", vehicleId: "V-104", date: "2026-06-04", fuelQuantity: 30, costPerUnit: 88.0, totalCost: 2640, odometerReading: 34100 }, // CNG kg
];

export const mockMaintenanceRecords: MaintenanceRecord[] = [
  { id: "M-501", vehicleId: "V-104", serviceDate: "2026-06-12", serviceType: "Engine Repair", cost: 18500, status: "Scheduled", description: "Engine fuel injector replacement and system cleaning." },
  { id: "M-502", vehicleId: "V-101", serviceDate: "2026-05-18", serviceType: "Routine Service", cost: 8500, status: "Completed", description: "Mobil engine oil replacement, air filter change, alignment checking." },
  { id: "M-503", vehicleId: "V-102", serviceDate: "2026-05-25", serviceType: "Brake Replacement", cost: 12400, status: "Completed", description: "Replacement of front brake pads and fluid bleeding." },
  { id: "M-504", vehicleId: "V-103", serviceDate: "2026-06-20", serviceType: "Routine Service", cost: 3500, status: "Scheduled", description: "Battery diagnostic test and electrical safety check." }
];

export const mockNotifications: Notification[] = [
  { id: "N-601", message: "Vehicle V-103 Insurance policy expired on 2026-05-10!", timestamp: "2026-06-14T08:30:00Z", status: "Unread", type: "alert" },
  { id: "N-602", message: "Vehicle V-102 Pollution Certificate due to expire in 11 days (2026-06-25)", timestamp: "2026-06-14T09:15:00Z", status: "Unread", type: "service" },
  { id: "N-603", message: "New High-Priority Delivery DEL-303 registered from Faridabad Warehouse 4.", timestamp: "2026-06-14T10:00:00Z", status: "Read", type: "delivery" },
  { id: "N-604", message: "Driver Rajesh Kumar (D-201) performance score increased to 94/100.", timestamp: "2026-06-13T18:00:00Z", status: "Read", type: "performance" }
];

export const defaultUsers: User[] = [
  { id: "U-1", email: "admin@cargocloud.com", name: "System Admin", role: "ADMIN" },
  { id: "U-2", email: "manager@cargocloud.com", name: "Vikram Oberoi (Fleet Manager)", role: "FLEET_MANAGER" },
  { id: "U-3", email: "driver@cargocloud.com", name: "Rajesh Kumar", role: "DRIVER", driverId: "D-201" }
];
