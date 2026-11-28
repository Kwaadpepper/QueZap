package com.quezap.infrastructure.adapter.persistence.jpa.entities;

import java.time.Instant;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import org.jspecify.annotations.Nullable;

@Entity
@Table(
    name = "blocked_nicknames",
    indexes = {@Index(name = "idx_blocked_nicknames_compact_key", columnList = "compact_key")})
public class BlockedNicknameJpaEntity {

  @Id
  @Column(name = "normalized_key", nullable = false, updatable = false, length = 120)
  private String normalizedKey;

  @Column(name = "compact_key", length = 120)
  private @Nullable String compactKey;

  @Column(name = "sample_input", nullable = false, length = 100)
  private String sampleInput;

  @Column(name = "source", nullable = false, length = 32)
  private String source;

  @Column(name = "category", nullable = false, length = 64)
  private String category;

  @Column(name = "created_at", nullable = false)
  private Instant createdAt;

  @SuppressWarnings("NullAway.Init")
  protected BlockedNicknameJpaEntity() {
    // For JPA
  }

  public BlockedNicknameJpaEntity(
      String normalizedKey,
      @Nullable String compactKey,
      String sampleInput,
      String source,
      String category,
      Instant createdAt) {
    this.normalizedKey = normalizedKey;
    this.compactKey = compactKey;
    this.sampleInput = sampleInput;
    this.source = source;
    this.category = category;
    this.createdAt = createdAt;
  }

  public String getNormalizedKey() {
    return normalizedKey;
  }

  public void setNormalizedKey(String normalizedKey) {
    this.normalizedKey = normalizedKey;
  }

  public @Nullable String getCompactKey() {
    return compactKey;
  }

  public void setCompactKey(@Nullable String compactKey) {
    this.compactKey = compactKey;
  }

  public String getSampleInput() {
    return sampleInput;
  }

  public void setSampleInput(String sampleInput) {
    this.sampleInput = sampleInput;
  }

  public String getSource() {
    return source;
  }

  public void setSource(String source) {
    this.source = source;
  }

  public String getCategory() {
    return category;
  }

  public void setCategory(String category) {
    this.category = category;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }

  public void setCreatedAt(Instant createdAt) {
    this.createdAt = createdAt;
  }

  @Override
  public boolean equals(@Nullable Object o) {
    if (this == o) {
      return true;
    }
    if (!(o instanceof BlockedNicknameJpaEntity that)) {
      return false;
    }
    return Objects.equals(normalizedKey, that.normalizedKey);
  }

  @Override
  public int hashCode() {
    return Objects.hashCode(normalizedKey);
  }
}
