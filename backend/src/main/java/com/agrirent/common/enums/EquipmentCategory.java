package com.agrirent.common.enums;

import java.util.Arrays;
import java.util.Optional;

public enum EquipmentCategory {
    TRACTOR("Tractor"),
    HARVESTER("Harvester"),
    ROTAVATOR("Rotavator"),
    SEED_DRILL("Seed Drill"),
    SPRAYER("Sprayer"),
    PLOUGH("Plough"),
    THRESHER("Thresher"),
    CULTIVATOR("Cultivator"),
    OTHER("Other");

    private final String displayName;

    EquipmentCategory(String displayName) {
        this.displayName = displayName;
    }

    public String getDisplayName() {
        return displayName;
    }

    public static Optional<EquipmentCategory> fromValue(String value) {
        if (value == null || value.isBlank()) {
            return Optional.empty();
        }
        String normalized = value.trim();
        return Arrays.stream(values())
                .filter(c -> c.name().equalsIgnoreCase(normalized)
                        || c.displayName.equalsIgnoreCase(normalized))
                .findFirst();
    }
}
