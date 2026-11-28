package com.quezap.domain.models.valueobjects.questions;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class QuestionPointsScaleTest {

  @ParameterizedTest
  @ValueSource(ints = {1000, 2000, 3000})
  void shouldAcceptAllowedPointsScaleValues(int points) {
    assertThat(QuestionPointsScale.isValid(points)).isTrue();
  }

  @ParameterizedTest
  @ValueSource(ints = {-1000, 0, 100, 500, 1500, 2500, 4000})
  void shouldRejectDisallowedPointsScaleValues(int points) {
    assertThat(QuestionPointsScale.isValid(points)).isFalse();
  }

  @Test
  void shouldExposeExactlyThreeAllowedValues() {
    assertThat(QuestionPointsScale.ALLOWED_VALUES).containsExactlyInAnyOrder(1000, 2000, 3000);
  }
}
