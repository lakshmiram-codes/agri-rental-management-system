package com.agrirent.repository;

import com.agrirent.common.enums.AccountStatus;
import com.agrirent.common.enums.UserRole;
import com.agrirent.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByEmailIgnoreCase(String email);
    Optional<User> findByPhone(String phone);
    Optional<User> findByEmailIgnoreCaseOrPhone(String email, String phone);
    boolean existsByEmailIgnoreCase(String email);
    boolean existsByPhone(String phone);
    List<User> findByRole(UserRole role);
    Page<User> findByRole(UserRole role, Pageable pageable);
    Page<User> findByAccountStatus(AccountStatus status, Pageable pageable);
    Page<User> findByRoleAndAccountStatus(UserRole role, AccountStatus status, Pageable pageable);
    long countByRole(UserRole role);
    long countByAccountStatus(AccountStatus status);
    long countByRoleAndAccountStatus(UserRole role, AccountStatus status);
}
