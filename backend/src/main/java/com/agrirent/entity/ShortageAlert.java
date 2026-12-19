package com.agrirent.entity;

import com.agrirent.common.enums.EquipmentCategory;
import com.agrirent.common.enums.ShortageStatus;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "shortage_alerts")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ShortageAlert {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "booking_id")
    private Booking booking;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_business_id", nullable = false)
    private RentalBusiness ownerBusiness;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "equipment_id")
    private Equipment equipment;

    @Enumerated(EnumType.STRING)
    @Column(name = "requested_category", nullable = false, length = 40)
    private EquipmentCategory requestedCategory;

    @Column(name = "required_date", nullable = false)
    private LocalDate requiredDate;

    @Column(name = "requested_quantity", nullable = false)
    @Builder.Default
    private Integer requestedQuantity = 1;

    @Column(name = "available_quantity", nullable = false)
    @Builder.Default
    private Integer availableQuantity = 0;

    @Enumerated(EnumType.STRING)
    @Column(name = "shortage_status", nullable = false, length = 30)
    @Builder.Default
    private ShortageStatus shortageStatus = ShortageStatus.OPEN;

    @Column(name = "suggested_alternatives", columnDefinition = "TEXT")
    private String suggestedAlternatives;

    @Column(name = "suggested_time_slots", columnDefinition = "TEXT")
    private String suggestedTimeSlots;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        if (this.createdAt == null) this.createdAt = now;
        this.updatedAt = now;
        if (this.requestedQuantity == null) this.requestedQuantity = 1;
        if (this.availableQuantity == null) this.availableQuantity = 0;
        if (this.shortageStatus == null) this.shortageStatus = ShortageStatus.OPEN;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }
}
