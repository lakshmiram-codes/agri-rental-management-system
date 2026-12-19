package com.agrirent.repository;

import com.agrirent.common.enums.CreditStatus;
import com.agrirent.entity.CreditRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CreditRecordRepository extends JpaRepository<CreditRecord, UUID> {
    Optional<CreditRecord> findByInvoiceId(UUID invoiceId);
    List<CreditRecord> findByOwnerBusinessIdOrderByCreatedAtDesc(UUID ownerBusinessId);
    List<CreditRecord> findByFarmerIdOrderByCreatedAtDesc(UUID farmerId);

    @Query("""
            SELECT COALESCE(SUM(c.outstandingAmount), 0)
            FROM CreditRecord c
            WHERE c.farmer.id = :farmerId
              AND c.creditStatus IN :activeStatuses
            """)
    BigDecimal sumOutstandingByFarmerIdAndStatuses(
            @Param("farmerId") UUID farmerId,
            @Param("activeStatuses") Collection<CreditStatus> activeStatuses
    );
}
