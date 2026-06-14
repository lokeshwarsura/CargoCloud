package com.cargocloud.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "vehicles")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Vehicle {

    @Id
    @Column(name = "id", length = 50)
    private String id;

    @NotBlank
    @Column(name = "registration_number", unique = true, length = 20)
    private String registrationNumber;

    @NotBlank
    @Column(name = "type", length = 50)
    private String type;

    @NotNull
    @Column(name = "capacity", precision = 5, scale = 2)
    private Double capacity;

    @NotBlank
    @Column(name = "fuel_type", length = 20)
    private String fuelType;

    @NotBlank
    @Column(name = "status", length = 20)
    private String status; // Available, Active, Maintenance, Out of Service

    @NotBlank
    @Column(name = "insurance_expiry")
    private String insuranceExpiry;

    @NotBlank
    @Column(name = "pollution_certificate_expiry")
    private String pollutionCertificateExpiry;

    @NotNull
    @Column(name = "current_lat", precision = 9, scale = 6)
    private Double currentLat;

    @NotNull
    @Column(name = "current_lng", precision = 9, scale = 6)
    private Double currentLng;

    @NotBlank
    @Column(name = "current_address")
    private String currentAddress;

    @NotNull
    @Column(name = "mileage", precision = 5, scale = 2)
    private Double mileage;
}
