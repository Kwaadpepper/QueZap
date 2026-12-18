package com.quezap.api.v1.config.jackson;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import tools.jackson.databind.JacksonModule;

@Configuration
public class JacksonConfig {

  @Bean
  JacksonModule domainValueObjectModule() {
    return new DomainValueObjectModule();
  }
}
