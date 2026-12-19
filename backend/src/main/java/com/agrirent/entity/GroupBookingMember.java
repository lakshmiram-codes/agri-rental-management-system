package com.agrirent.entity;

import com.agrirent.common.enums.GroupMemberStatus;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "group_booking_members")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GroupBookingMember {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "group_booking_id", nullable = false)
    private GroupBooking groupBooking;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "farmer_id")
    private FarmerProfile farmer;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "field_id")
    private FarmerField field;

    @Column(name = "member_name", nullable = false, length = 150)
    private String memberName;

    @Column(name = "phone", nullable = false, length = 25)
    private String phone;

    @Column(name = "village", nullable = false, length = 120)
    private String village;

    @Column(name = "district", length = 120)
    private String district;

    @Column(name = "land_area", nullable = false, precision = 12, scale = 2)
    private BigDecimal landArea;

    @Column(name = "allocated_cost_share", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal allocatedCostShare = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "participation_status", nullable = false, length = 20)
    @Builder.Default
    private GroupMemberStatus participationStatus = GroupMemberStatus.INVITED;

    @Column(name = "confirmed_at")
    private Instant confirmedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) this.createdAt = Instant.now();
        if (this.allocatedCostShare == null) this.allocatedCostShare = BigDecimal.ZERO;
        if (this.participationStatus == null) this.participationStatus = GroupMemberStatus.INVITED;
    }
}
