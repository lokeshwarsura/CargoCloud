package com.cargocloud.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "deliveries")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Delivery {

    @Id
    @Column(name = "id", length = 50)
    private String id;

    @NotBlank
    @Column(name = "pickup_location")
    private String pickupLocation;

    @NotBlank
    @Column(name = "destination")
    private String destination;

    @NotNull
    @Column(name = "package_weight", precision = 8, scale = 2)
    private Double packageWeight;

    @NotBlank
    @Column(name = "priority", length = 20)
    private String priority; // Low, Medium, High, Critical

    @Column(name = "assigned_driver_id", length = 50)
    private String assignedDriverId;

    @Column(name = "assigned_vehicle_id", length = 50)
    private String assignedVehicleId;

    @NotBlank
    @Column(name = "delivery_date")
    private String deliveryDate;

    @NotBlank
    @Column(name = "status", length = 20)
    private String status; // Pending, Assigned, In Transit, Delivered, Cancelled

    @NotNull
    @Column(name = "distance_km", precision = 6, scale = 2)
    private Double distanceKm;

    @Column(name = "current_route_index")
    private Integer currentRouteIndex = 0;

    @Column(name = "speed_kmh")
    private Integer speedKmh = 0;

    @Column(name = "eta_minutes")
    private Integer etaMinutes = 0;
}
