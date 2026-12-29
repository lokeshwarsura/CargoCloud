import type { FleetState } from '../domain/fleet';
import { routeBetween } from '../domain/geo';
import type { Delivery } from './types';
import { place } from './places';

const pin = (id: string) => { const { name, lat, lng } = place(id); return { name, lat, lng }; };
const run = (id: string, from: string, to: string, extra: Partial<Delivery>): Delivery => ({
  id, from: pin(from), to: pin(to), path: routeBetween(from, to).path, km: routeBetween(from, to).km,
  packageWeight: 0, priority: 'Medium', deliveryDate: '2026-12-30', status: 'Pending', assignedDriverId: null, assignedVehicleId: null,
  travelledKm: 0, departedAt: null, gps: null, log: null, trackToken: 'demo-' + id, receivedBy: null, deliveredAt: null, ...extra,
});

/** Sample fleet. Two trucks are already on the road as of `now`. */
export const seed = (now: number): FleetState => ({
  pace: 10,
  vehicles: [
    {"id":"V-101","registrationNumber":"DL 1CA 4582","type":"Heavy Truck","capacity":15,"fuelType":"Diesel","status":"Active","insuranceExpiry":"2027-08-15","pollutionCertificateExpiry":"2027-07-22","mileage":4.5,"location":pin("gsec45")},
    {"id":"V-102","registrationNumber":"DL 3CB 8952","type":"Medium Truck","capacity":8.5,"fuelType":"Diesel","status":"Active","insuranceExpiry":"2027-11-30","pollutionCertificateExpiry":"2027-06-25","mileage":6.2,"location":pin("noida62")},
    {"id":"V-103","registrationNumber":"DL 12CE 2241","type":"Electric Delivery Van","capacity":2.2,"fuelType":"Electric","status":"Available","insuranceExpiry":"2026-12-10","pollutionCertificateExpiry":"2027-12-15","mileage":180,"location":pin("cp")},
    {"id":"V-104","registrationNumber":"HR 26DF 3099","type":"Light Cargo Van","capacity":3.5,"fuelType":"CNG","status":"Maintenance","insuranceExpiry":"2027-09-01","pollutionCertificateExpiry":"2027-10-10","mileage":12.5,"location":pin("cyber")},
    {"id":"V-105","registrationNumber":"MH 02EZ 8812","type":"Heavy Truck","capacity":18,"fuelType":"Diesel","status":"Available","insuranceExpiry":"2027-10-25","pollutionCertificateExpiry":"2027-09-30","mileage":4.2,"location":pin("fbd")}
  ],
  drivers: [
    {"id":"D-201","name":"Rajesh Kumar","phone":"+91 98765 43210","email":"rajesh.kumar@cargocloud.com","licenseNumber":"DL-1420180045231","licenseExpiry":"2028-12-10","assignedVehicleId":"V-101","performanceScore":94,"status":"Active"},
    {"id":"D-202","name":"Amit Sharma","phone":"+91 99988 77665","email":"amit.sharma@cargocloud.com","licenseNumber":"UP-1620150098412","licenseExpiry":"2027-07-05","assignedVehicleId":"V-102","performanceScore":88,"status":"Active"},
    {"id":"D-203","name":"Vikram Singh","phone":"+91 88877 66554","email":"vikram.singh@cargocloud.com","licenseNumber":"HR-2620200014782","licenseExpiry":"2030-01-15","assignedVehicleId":null,"performanceScore":79,"status":"Idle"},
    {"id":"D-204","name":"Gurpreet Singh","phone":"+91 77766 55443","email":"gurpreet.singh@cargocloud.com","licenseNumber":"PB-6520120036254","licenseExpiry":"2026-11-20","assignedVehicleId":null,"performanceScore":91,"status":"Idle"},
    {"id":"D-205","name":"Sanjay Dutt","phone":"+91 91234 56789","email":"sanjay.dutt@cargocloud.com","licenseNumber":"MH-0220170085462","licenseExpiry":"2029-04-18","assignedVehicleId":null,"performanceScore":82,"status":"On Leave"}
  ],
  deliveries: [
    run('DEL-301', 'gsec45', 'cp', { packageWeight: 4500, priority: 'High', deliveryDate: '2026-12-29', status: 'In Transit', assignedDriverId: 'D-201', assignedVehicleId: 'V-101', travelledKm: 6, departedAt: now }),
    run('DEL-302', 'noida62', 'cp', { packageWeight: 2200, deliveryDate: '2026-12-29', status: 'In Transit', assignedDriverId: 'D-202', assignedVehicleId: 'V-102', travelledKm: 3, departedAt: now }),
    run('DEL-303', 'fbd', 'cp', { packageWeight: 7500, priority: 'Critical' }),
    run('DEL-304', 'okhla', 'dwarka', { packageWeight: 1200, priority: 'Low' }),
  ],
  fuelRecords: [
    {"id":"F-408","vehicleId":"V-101","date":"2026-09-12","fuelQuantity":118,"costPerUnit":95.9,"totalCost":11316.2,"odometerReading":30000},
    {"id":"F-409","vehicleId":"V-102","date":"2026-09-24","fuelQuantity":76,"costPerUnit":95.9,"totalCost":7288.4,"odometerReading":30400},
    {"id":"F-410","vehicleId":"V-101","date":"2026-10-06","fuelQuantity":131,"costPerUnit":96.2,"totalCost":12602.2,"odometerReading":30800},
    {"id":"F-411","vehicleId":"V-105","date":"2026-10-18","fuelQuantity":140,"costPerUnit":96.2,"totalCost":13468,"odometerReading":31200},
    {"id":"F-412","vehicleId":"V-104","date":"2026-10-21","fuelQuantity":34,"costPerUnit":87.5,"totalCost":2975,"odometerReading":31600},
    {"id":"F-413","vehicleId":"V-102","date":"2026-11-04","fuelQuantity":82,"costPerUnit":96.4,"totalCost":7904.8,"odometerReading":32000},
    {"id":"F-414","vehicleId":"V-101","date":"2026-11-15","fuelQuantity":126,"costPerUnit":96.5,"totalCost":12159,"odometerReading":32400},
    {"id":"F-415","vehicleId":"V-105","date":"2026-11-27","fuelQuantity":115,"costPerUnit":96.5,"totalCost":11097.5,"odometerReading":32800},
    {"id":"F-401","vehicleId":"V-101","date":"2026-12-01","fuelQuantity":120,"costPerUnit":96.5,"totalCost":11580,"odometerReading":45200},
    {"id":"F-402","vehicleId":"V-101","date":"2026-12-08","fuelQuantity":135,"costPerUnit":96.8,"totalCost":13068,"odometerReading":45850},
    {"id":"F-403","vehicleId":"V-102","date":"2026-12-03","fuelQuantity":80,"costPerUnit":96.5,"totalCost":7720,"odometerReading":28400},
    {"id":"F-404","vehicleId":"V-102","date":"2026-12-10","fuelQuantity":85,"costPerUnit":97.2,"totalCost":8262,"odometerReading":28920},
    {"id":"F-405","vehicleId":"V-103","date":"2026-12-05","fuelQuantity":45,"costPerUnit":8.5,"totalCost":382.5,"odometerReading":1250},
    {"id":"F-406","vehicleId":"V-103","date":"2026-12-12","fuelQuantity":50,"costPerUnit":8.5,"totalCost":425,"odometerReading":1430},
    {"id":"F-407","vehicleId":"V-104","date":"2026-12-04","fuelQuantity":30,"costPerUnit":88,"totalCost":2640,"odometerReading":34100}
  ],
  serviceRecords: [
    {"id":"M-505","vehicleId":"V-105","serviceDate":"2026-09-19","serviceType":"Tire Rotation","cost":6200,"status":"Completed","description":"Rotated and balanced all wheels."},
    {"id":"M-506","vehicleId":"V-102","serviceDate":"2026-10-08","serviceType":"Engine Repair","cost":15800,"status":"Completed","description":"Radiator and coolant hose replacement."},
    {"id":"M-501","vehicleId":"V-104","serviceDate":"2026-12-28","serviceType":"Engine Repair","cost":18500,"status":"Scheduled","description":"Engine fuel injector replacement and system cleaning."},
    {"id":"M-502","vehicleId":"V-101","serviceDate":"2026-11-18","serviceType":"Routine Service","cost":8500,"status":"Completed","description":"Mobil engine oil replacement, air filter change, alignment checking."},
    {"id":"M-503","vehicleId":"V-102","serviceDate":"2026-11-25","serviceType":"Brake Replacement","cost":12400,"status":"Completed","description":"Replacement of front brake pads and fluid bleeding."},
    {"id":"M-504","vehicleId":"V-103","serviceDate":"2027-01-08","serviceType":"Routine Service","cost":3500,"status":"Scheduled","description":"Battery diagnostic test and electrical safety check."}
  ],
  notifications: [],
});
