package com.agrirent.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "job_execution_records")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class JobExecutionRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "job_id", nullable = false, unique = true)
    private Job job;

    @Column(name = "start_time")
    private Instant startTime;

    @Column(name = "completion_time")
    private Instant completionTime;

    @Column(name = "working_hours", precision = 12, scale = 2)
    private BigDecimal workingHours;

    @Column(name = "start_meter_reading", precision = 12, scale = 2)
    private BigDecimal startMeterReading;

    @Column(name = "end_meter_reading", precision = 12, scale = 2)
    private BigDecimal endMeterReading;

    @Column(name = "area_covered", precision = 12, scale = 2)
    private BigDecimal areaCovered;

    @Column(name = "diesel_consumption_liters", precision = 12, scale = 2)
    private BigDecimal dieselConsumptionLiters;

    @Column(name = "work_notes", columnDefinition = "TEXT")
    private String workNotes;

    @Column(name = "submitted_at")
    private Instant submittedAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    @PreUpdate
    protected void onSave() {
        this.updatedAt = Instant.now();
    }
}
