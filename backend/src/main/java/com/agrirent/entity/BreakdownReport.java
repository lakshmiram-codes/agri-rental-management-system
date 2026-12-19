package com.agrirent.entity;

import com.agrirent.common.enums.BreakdownSeverity;
import com.agrirent.common.enums.BreakdownStatus;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "breakdown_reports")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BreakdownReport {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "equipment_id", nullable = false)
    private Equipment equipment;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_business_id", nullable = false)
    private RentalBusiness ownerBusiness;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "reported_by_operator_id", nullable = false)
    private OperatorProfile reportedByOperator;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "related_job_id")
    private Job relatedJob;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "affected_booking_id")
    private Booking affectedBooking;

    @Column(name = "breakdown_date", nullable = false)
    private LocalDate breakdownDate;

    @Column(name = "issue_title", nullable = false, length = 200)
    private String issueTitle;

    @Column(name = "description", nullable = false, columnDefinition = "TEXT")
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(name = "severity", nullable = false, length = 20)
    private BreakdownSeverity severity;

    @Enumerated(EnumType.STRING)
    @Column(name = "breakdown_status", nullable = false, length = 30)
    @Builder.Default
    private BreakdownStatus breakdownStatus = BreakdownStatus.REPORTED;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "replacement_equipment_id")
    private Equipment replacementEquipment;

    @Column(name = "expected_availability_date")
    private LocalDate expectedAvailabilityDate;

    @Column(name = "resolution_notes", columnDefinition = "TEXT")
    private String resolutionNotes;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reviewed_by_user_id")
    private User reviewedByUser;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        if (this.createdAt == null) this.createdAt = now;
        this.updatedAt = now;
        if (this.breakdownStatus == null) this.breakdownStatus = BreakdownStatus.REPORTED;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }
}
