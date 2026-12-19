package com.agrirent.repository;

import com.agrirent.entity.Invoice;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface InvoiceRepository extends JpaRepository<Invoice, UUID> {
    Optional<Invoice> findByInvoiceNumber(String invoiceNumber);
    Optional<Invoice> findByBookingId(UUID bookingId);
    List<Invoice> findByOwnerBusinessIdOrderByCreatedAtDesc(UUID ownerBusinessId);
    List<Invoice> findByOwnerBusinessIdAndIssueDateBetweenOrderByIssueDateAsc(
            UUID ownerBusinessId, LocalDate fromDate, LocalDate toDate);
    List<Invoice> findByFarmerIdOrderByCreatedAtDesc(UUID farmerId);
    Page<Invoice> findByFarmerIdOrderByCreatedAtDesc(UUID farmerId, Pageable pageable);
    Optional<Invoice> findByIdAndOwnerBusinessId(UUID id, UUID ownerBusinessId);
    Optional<Invoice> findByIdAndFarmerId(UUID id, UUID farmerId);

    /**
     * Acquires a row-level pessimistic write lock on the invoice to prevent
     * concurrent overpayment races when recording payments.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM Invoice i WHERE i.id = :id AND i.ownerBusiness.id = :ownerBusinessId")
    Optional<Invoice> findByIdAndOwnerBusinessIdForUpdate(
            @Param("id") UUID id,
            @Param("ownerBusinessId") UUID ownerBusinessId);
}
