package com.agrirent.entity;

import com.agrirent.common.enums.ConflictStatus;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "booking_conflicts",
        uniqueConstraints = @UniqueConstraint(name = "uq_booking_conflicts_pair", columnNames = {"booking_a_id", "booking_b_id"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BookingConflict {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_business_id", nullable = false)
    private RentalBusiness ownerBusiness;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "equipment_id", nullable = false)
    private Equipment equipment;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "booking_a_id", nullable = false)
    private Booking bookingA;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "booking_b_id", nullable = false)
    private Booking bookingB;

    @Column(name = "conflict_date", nullable = false)
    private LocalDate conflictDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "conflict_status", nullable = false, length = 30)
    @Builder.Default
    private ConflictStatus conflictStatus = ConflictStatus.DETECTED;

    @Column(name = "alternative_slots", columnDefinition = "TEXT")
    private String alternativeSlots;

    @Column(name = "resolution_notes", columnDefinition = "TEXT")
    private String resolutionNotes;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "resolved_by_user_id")
    private User resolvedByUser;

    @Column(name = "detected_at", nullable = false, updatable = false)
    private Instant detectedAt;

    @Column(name = "resolved_at")
    private Instant resolvedAt;

    @PrePersist
    protected void onCreate() {
        if (this.detectedAt == null) this.detectedAt = Instant.now();
        if (this.conflictStatus == null) this.conflictStatus = ConflictStatus.DETECTED;
    }
}
