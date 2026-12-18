package com.quezap.infrastructure.adapter.persistence.jpa.repositories;

import java.util.Collection;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.quezap.infrastructure.adapter.persistence.jpa.entities.QuezapJpaEntity;

@Repository
public interface QuezapJpaRepository extends JpaRepository<QuezapJpaEntity, UUID> {

  Page<QuezapJpaEntity> findByAuthorId(UUID authorId, Pageable pageable);

  Page<QuezapJpaEntity> findByAuthorIdAndIsPublicTrue(UUID authorId, Pageable pageable);

  Page<QuezapJpaEntity> findByIsPublicTrue(Pageable pageable);

  Page<QuezapJpaEntity> findByTitleContainingIgnoreCase(String title, Pageable pageable);

  Page<QuezapJpaEntity> findByTitleContainingIgnoreCaseAndIsPublicTrue(
      String title, Pageable pageable);

  Page<QuezapJpaEntity> findByTitleContainingIgnoreCaseAndAuthorId(
      String title, UUID authorId, Pageable pageable);

  boolean existsByBackgroundPictureFilenameIn(Collection<String> backgroundPictureFilenames);

  @Modifying(flushAutomatically = true)
  @Query("UPDATE SessionJpaEntity s SET s.quezap = null WHERE s.quezap.id = :quezapId")
  int detachSessions(@Param("quezapId") UUID quezapId);
}
