package com.quezap.domain.models.valueobjects.pictures;

import org.jspecify.annotations.NullMarked;

@NullMarked
public enum PictureUsage {
  QUESTION(1600, 1600, 82),
  ANSWER(800, 800, 82),
  BACKGROUND(1920, 1080, 80);

  private final int maxWidth;
  private final int maxHeight;
  private final int quality;

  PictureUsage(int maxWidth, int maxHeight, int quality) {
    this.maxWidth = maxWidth;
    this.maxHeight = maxHeight;
    this.quality = quality;
  }

  public int maxWidth() {
    return maxWidth;
  }

  public int maxHeight() {
    return maxHeight;
  }

  public int quality() {
    return quality;
  }
}
