package com.quezap.infrastructure.adapter.persistence.jpa.repositories;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.quezap.infrastructure.adapter.persistence.jpa.entities.BlockedNicknameJpaEntity;

@Repository
public interface BlockedNicknameJpaRepository
    extends JpaRepository<BlockedNicknameJpaEntity, String> {

  boolean existsByNormalizedKey(String normalizedKey);

  boolean existsByCompactKey(String compactKey);

  List<BlockedNicknameJpaEntity> findAllByOrderByCreatedAtDesc();
}
