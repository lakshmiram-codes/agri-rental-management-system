package com.agrirent.repository;

import com.agrirent.entity.Payment;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PaymentRepository extends JpaRepository<Payment, UUID> {
    Optional<Payment> findByPaymentReference(String paymentReference);
    List<Payment> findByInvoiceIdOrderByCreatedAtDesc(UUID invoiceId);
    List<Payment> findByOwnerBusinessIdOrderByCreatedAtDesc(UUID ownerBusinessId);
    List<Payment> findByOwnerBusinessIdAndCreatedAtBetweenOrderByCreatedAtAsc(
            UUID ownerBusinessId, Instant fromInstant, Instant toInstant);
    List<Payment> findByFarmerIdOrderByCreatedAtDesc(UUID farmerId);
    Page<Payment> findByFarmerIdOrderByCreatedAtDesc(UUID farmerId, Pageable pageable);
    Optional<Payment> findByIdAndOwnerBusinessId(UUID id, UUID ownerBusinessId);
    Optional<Payment> findByIdAndFarmerId(UUID id, UUID farmerId);
    boolean existsByPaymentReference(String paymentReference);
    boolean existsByInvoiceIdAndExternalReference(UUID invoiceId, String externalReference);
}
