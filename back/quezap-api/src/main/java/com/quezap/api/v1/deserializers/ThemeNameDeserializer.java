package com.quezap.api.v1.deserializers;

import com.quezap.domain.models.valueobjects.ThemeName;

import org.jspecify.annotations.Nullable;
import tools.jackson.core.JacksonException;
import tools.jackson.core.JsonParser;
import tools.jackson.databind.DeserializationContext;
import tools.jackson.databind.ValueDeserializer;

public class ThemeNameDeserializer extends ValueDeserializer<ThemeName> {

  @Override
  public ThemeName deserialize(@Nullable JsonParser p, @Nullable DeserializationContext ctxt)
      throws JacksonException {

    if (p == null) {
      throw new IllegalArgumentException("JsonParser is null");
    }

    final var nameValue = p.getString();

    return new ThemeName(nameValue);
  }
}
