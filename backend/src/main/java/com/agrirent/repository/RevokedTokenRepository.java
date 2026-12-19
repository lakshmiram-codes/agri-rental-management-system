package com.agrirent.repository;

import com.agrirent.entity.RevokedToken;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.UUID;

public interface RevokedTokenRepository extends JpaRepository<RevokedToken, UUID> {
    boolean existsByJti(String jti);
    void deleteByExpiresAtBefore(Instant cutoff);
}
