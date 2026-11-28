package com.quezap.domain.models.valueobjects.questions;

import java.util.Set;

public final class QuestionPointsScale {

  public static final int STANDARD_POINTS = 1000;
  public static final int DOUBLE_POINTS = 2000;
  public static final int TRIPLE_POINTS = 3000;

  public static final Set<Integer> ALLOWED_VALUES =
      Set.of(STANDARD_POINTS, DOUBLE_POINTS, TRIPLE_POINTS);

  private QuestionPointsScale() {}

  public static boolean isValid(int points) {
    return ALLOWED_VALUES.contains(points);
  }
}
