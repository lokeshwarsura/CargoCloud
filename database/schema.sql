-- CargoCloud Logistics & Fleet Management Database Schema
-- Database: PostgreSQL

-- 1. Users Table (Admin, Fleet Managers, Drivers)
CREATE TABLE users (
    id VARCHAR(50) PRIMARY KEY,
    email VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('ADMIN', 'FLEET_MANAGER', 'DRIVER')),
    phone VARCHAR(20),
    driver_id VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Vehicles Table
CREATE TABLE vehicles (
    id VARCHAR(50) PRIMARY KEY,
    registration_number VARCHAR(20) UNIQUE NOT NULL,
    type VARCHAR(50) NOT NULL CHECK (type IN ('Heavy Truck', 'Medium Truck', 'Light Cargo Van', 'Electric Delivery Van')),
    capacity NUMERIC(5, 2) NOT NULL, -- in metric tons
    fuel_type VARCHAR(20) NOT NULL CHECK (fuel_type IN ('Diesel', 'Petrol', 'CNG', 'Electric')),
    status VARCHAR(20) NOT NULL CHECK (status IN ('Available', 'Active', 'Maintenance', 'Out of Service')),
    insurance_expiry DATE NOT NULL,
    pollution_certificate_expiry DATE NOT NULL,
    current_lat NUMERIC(9, 6) NOT NULL,
    current_lng NUMERIC(9, 6) NOT NULL,
    current_address VARCHAR(255) NOT NULL,
    mileage NUMERIC(5, 2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Drivers Table
CREATE TABLE drivers (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    license_number VARCHAR(50) UNIQUE NOT NULL,
    license_expiry DATE NOT NULL,
    assigned_vehicle_id VARCHAR(50) REFERENCES vehicles(id) ON DELETE SET NULL,
    performance_score INTEGER DEFAULT 85 CHECK (performance_score BETWEEN 0 AND 100),
    status VARCHAR(20) NOT NULL CHECK (status IN ('Active', 'Idle', 'On Leave')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Deliveries Table
CREATE TABLE deliveries (
    id VARCHAR(50) PRIMARY KEY,
    pickup_location VARCHAR(255) NOT NULL,
    destination VARCHAR(255) NOT NULL,
    package_weight NUMERIC(8, 2) NOT NULL, -- in kg
    priority VARCHAR(20) NOT NULL CHECK (priority IN ('Low', 'Medium', 'High', 'Critical')),
    assigned_driver_id VARCHAR(50) REFERENCES drivers(id) ON DELETE SET NULL,
    assigned_vehicle_id VARCHAR(50) REFERENCES vehicles(id) ON DELETE SET NULL,
    delivery_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('Pending', 'Assigned', 'In Transit', 'Delivered', 'Cancelled')),
    distance_km NUMERIC(6, 2) NOT NULL,
    current_route_index INTEGER DEFAULT 0,
    speed_kmh INTEGER DEFAULT 0,
    eta_minutes INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Link drivers back to users if role is DRIVER
ALTER TABLE users ADD CONSTRAINT fk_user_driver FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE SET NULL;

-- 5. Optimized Routes Waypoint Coordinates (Geospatial coordinates mapping)
CREATE TABLE routes (
    id SERIAL PRIMARY KEY,
    delivery_id VARCHAR(50) REFERENCES deliveries(id) ON DELETE CASCADE,
    step_number INTEGER NOT NULL,
    lat NUMERIC(9, 6) NOT NULL,
    lng NUMERIC(9, 6) NOT NULL,
    CONSTRAINT unique_route_step UNIQUE (delivery_id, step_number)
);

-- 6. Fuel Records Table
CREATE TABLE fuel_records (
    id VARCHAR(50) PRIMARY KEY,
    vehicle_id VARCHAR(50) NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    fuel_quantity NUMERIC(6, 2) NOT NULL, -- Liters or kWh
    cost_per_unit NUMERIC(6, 2) NOT NULL, -- Cost per L/kWh
    total_cost NUMERIC(8, 2) NOT NULL,
    odometer_reading NUMERIC(8, 2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. Maintenance Records Table
CREATE TABLE maintenance_records (
    id VARCHAR(50) PRIMARY KEY,
    vehicle_id VARCHAR(50) NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    service_date DATE NOT NULL,
    service_type VARCHAR(50) NOT NULL CHECK (service_type IN ('Routine Service', 'Engine Repair', 'Brake Replacement', 'Tire Rotation', 'Pollution/Insurance Inspection')),
    cost NUMERIC(8, 2) NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('Scheduled', 'Completed', 'Cancelled')),
    description TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. Notifications Table (Audits and real-time triggers)
CREATE TABLE notifications (
    id VARCHAR(50) PRIMARY KEY,
    message VARCHAR(255) NOT NULL,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(20) NOT NULL CHECK (status IN ('Read', 'Unread')),
    type VARCHAR(20) NOT NULL CHECK (type IN ('delivery', 'service', 'alert', 'performance'))
);

-- 9. Driver Performance Scores Audit Table
CREATE TABLE driver_scores (
    id SERIAL PRIMARY KEY,
    driver_id VARCHAR(50) NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
    delivery_id VARCHAR(50) REFERENCES deliveries(id) ON DELETE SET NULL,
    score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 100),
    recorded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance queries
CREATE INDEX idx_vehicles_status ON vehicles(status);
CREATE INDEX idx_drivers_status ON drivers(status);
CREATE INDEX idx_deliveries_status ON deliveries(status);
CREATE INDEX idx_deliveries_driver ON deliveries(assigned_driver_id);
CREATE INDEX idx_fuel_vehicle ON fuel_records(vehicle_id);
CREATE INDEX idx_maintenance_vehicle ON maintenance_records(vehicle_id);
CREATE INDEX idx_routes_delivery ON routes(delivery_id);
