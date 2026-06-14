package com.cargocloud.controller;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.stereotype.Controller;

@Controller
public class WebSocketLocationController {

    // Incoming telemetry coordinates request model
    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TelemetryUpdate {
        private String vehicleId;
        private Double lat;
        private Double lng;
        private Integer speedKmh;
    }

    @MessageMapping("/track-vehicle")
    @SendTo("/topic/telemetry")
    public TelemetryUpdate broadcastTelemetry(TelemetryUpdate update) {
        // Logs and broadcasts location changes to active tracking panels
        return update;
    }
}
