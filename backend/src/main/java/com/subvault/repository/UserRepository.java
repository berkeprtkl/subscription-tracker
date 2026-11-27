package com.subvault.repository;

import com.subvault.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

/**
 * User tablosu için veritabanı işlemlerini sağlar.
 */
@Repository
public interface UserRepository extends JpaRepository<User, UUID> {

    /**
     * E-posta ile kullanıcı bulur. Login ve kayıt kontrolünde kullanılır.
     */
    Optional<User> findByEmail(String email);

    /**
     * Verilen e-posta ile kayıtlı kullanıcı var mı kontrolü.
     */
    boolean existsByEmail(String email);

    /**
     * Admin paneli için: e-posta veya isimle arama.
     */
    Page<User> findByEmailContainingIgnoreCaseOrNameContainingIgnoreCase(
            String email, String name, Pageable pageable);

    /**
     * Belirli tarihten sonra kayıt olan kullanıcı sayısı (admin istatistikleri için).
     */
    long countByCreatedAtAfter(LocalDateTime after);
}
