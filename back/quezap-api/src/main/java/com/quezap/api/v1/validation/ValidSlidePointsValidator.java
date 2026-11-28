package com.quezap.api.v1.validation;

import com.quezap.domain.models.valueobjects.questions.QuestionPointsScale;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import org.jspecify.annotations.Nullable;

public class ValidSlidePointsValidator implements ConstraintValidator<ValidSlidePoints, Integer> {

  @Override
  public boolean isValid(@Nullable Integer value, ConstraintValidatorContext context) {
    return value == null || QuestionPointsScale.isValid(value);
  }
}
