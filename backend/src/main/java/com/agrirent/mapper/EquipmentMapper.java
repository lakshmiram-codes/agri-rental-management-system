package com.agrirent.mapper;

import com.agrirent.common.util.MoneyUtils;
import com.agrirent.dto.response.equipment.EquipmentResponse;
import com.agrirent.entity.Equipment;
import org.springframework.stereotype.Component;

@Component
public class EquipmentMapper {

    public EquipmentResponse toResponse(Equipment equipment) {
        return EquipmentResponse.builder()
                .id(equipment.getId())
                .ownerBusinessId(equipment.getOwnerBusiness().getId())
                .ownerBusinessName(equipment.getOwnerBusiness().getBusinessName())
                .businessLocationId(equipment.getBusinessLocation() != null
                        ? equipment.getBusinessLocation().getId() : null)
                .name(equipment.getEquipmentName())
                .category(equipment.getCategory())
                .categoryDisplayName(equipment.getCategory().getDisplayName())
                .model(equipment.getModel())
                .description(equipment.getDescription())
                .rentalPrice(MoneyUtils.normalize(equipment.getRentalPrice()))
                .pricingUnit(equipment.getPricingUnit())
                .rentalPricePerHour(equipment.getRentalPricePerHour() != null
                        ? MoneyUtils.normalize(equipment.getRentalPricePerHour()) : null)
                .rentalPricePerAcre(equipment.getRentalPricePerAcre() != null
                        ? MoneyUtils.normalize(equipment.getRentalPricePerAcre()) : null)
                .location(equipment.getLocationDescription())
                .quantityTotal(equipment.getQuantityTotal())
                .quantityAvailable(equipment.getQuantityAvailable())
                .availability(equipment.getAvailabilityStatus())
                .maintenanceStatus(equipment.getMaintenanceStatus())
                .imageUrl(equipment.getImageUrl())
                .horsepower(equipment.getHorsepower())
                .yearOfManufacture(equipment.getYearOfManufacture())
                .fuelType(equipment.getFuelType())
                .active(equipment.getActive())
                .gpsConfigured(false)
                .locationMode("TEXT_ONLY")
                .createdAt(equipment.getCreatedAt())
                .updatedAt(equipment.getUpdatedAt())
                .build();
    }
}
