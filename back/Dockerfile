# syntax=docker/dockerfile:1
# Multi-stage Dockerfile for QueZap Backend (Spring Boot 4.2.1 on Java 25 >= 25.0.5.1 for CVE-2026-114938)
FROM eclipse-temurin:25-jdk AS builder

WORKDIR /workspace

# Copy gradle wrapper and dependency descriptors
COPY gradlew gradlew
COPY gradle gradle
COPY build.gradle settings.gradle ./
COPY checkstyle checkstyle

# Copy all source modules
COPY modules modules
COPY quezap-api quezap-api
COPY quezap-cli quezap-cli

# Build the executable Spring Boot jar
RUN --mount=type=cache,target=/root/.gradle/caches \
    --mount=type=cache,target=/root/.gradle/wrapper \
    chmod +x gradlew && ./gradlew :quezap-api:bootJar -x test --no-daemon

# Runtime Stage
FROM eclipse-temurin:25-jre

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends webp \
    && rm -rf /var/lib/apt/lists/* \
    && cwebp -version

RUN addgroup --system spring && adduser --system --ingroup spring spring
COPY --from=builder --chown=spring:spring /workspace/quezap-api/build/libs/quezap-api.jar app.jar
USER spring:spring

ENV SPRING_PROFILES_ACTIVE=prod
EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]
