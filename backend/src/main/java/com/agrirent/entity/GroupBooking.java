package com.agrirent.entity;

import com.agrirent.common.enums.GroupBookingStatus;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "group_bookings")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GroupBooking {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "group_reference", nullable = false, unique = true, length = 40)
    private String groupReference;

    @Column(name = "group_name", nullable = false, length = 200)
    private String groupName;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "leader_farmer_id", nullable = false)
    private FarmerProfile leaderFarmer;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "equipment_id", nullable = false)
    private Equipment equipment;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_business_id", nullable = false)
    private RentalBusiness ownerBusiness;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "primary_booking_id", unique = true)
    private Booking primaryBooking;

    @Column(name = "scheduled_start_date_time", nullable = false)
    private Instant scheduledStartDateTime;

    @Column(name = "scheduled_end_date_time", nullable = false)
    private Instant scheduledEndDateTime;

    @Column(name = "total_land_area", nullable = false, precision = 12, scale = 2)
    @Builder.Default
    private BigDecimal totalLandArea = BigDecimal.ZERO;

    @Column(name = "estimated_total_cost", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal estimatedTotalCost = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "group_status", nullable = false, length = 30)
    @Builder.Default
    private GroupBookingStatus groupStatus = GroupBookingStatus.FORMING;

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
        if (this.totalLandArea == null) this.totalLandArea = BigDecimal.ZERO;
        if (this.estimatedTotalCost == null) this.estimatedTotalCost = BigDecimal.ZERO;
        if (this.groupStatus == null) this.groupStatus = GroupBookingStatus.FORMING;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }
}
