package com.agrirent.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "platform_settings")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PlatformSettings {

    public static final short SINGLETON_ID = 1;

    @Id
    @Column(name = "id", nullable = false)
    @Builder.Default
    private Short id = SINGLETON_ID;

    @Column(name = "platform_name", nullable = false, length = 150)
    private String platformName;

    @Column(name = "support_email", nullable = false, length = 255)
    private String supportEmail;

    @Column(name = "support_phone", nullable = false, length = 25)
    private String supportPhone;

    @Column(name = "default_currency", nullable = false, length = 10)
    private String defaultCurrency;

    @Column(name = "require_owner_approval", nullable = false)
    @Builder.Default
    private Boolean requireOwnerApproval = Boolean.TRUE;

    @Column(name = "allow_group_bookings", nullable = false)
    @Builder.Default
    private Boolean allowGroupBookings = Boolean.TRUE;

    @Column(name = "enable_conflict_warnings", nullable = false)
    @Builder.Default
    private Boolean enableConflictWarnings = Boolean.TRUE;

    @Column(name = "maintenance_mode", nullable = false)
    @Builder.Default
    private Boolean maintenanceMode = Boolean.FALSE;

    @Column(name = "max_booking_duration_hours", nullable = false)
    private Integer maxBookingDurationHours;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "updated_by_user_id")
    private User updatedByUser;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    @PreUpdate
    protected void onSave() {
        if (this.id == null) this.id = SINGLETON_ID;
        this.updatedAt = Instant.now();
    }
}
