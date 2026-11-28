---
name: ddd-hexagonal-spring
description: >-
  Domain-Driven Design (DDD) and Hexagonal Architecture rules and conventions for the QueZap Java backend.
---

# DDD & Hexagonal Architecture Guide for QueZap

## Architecture Layers & Dependency Rules

1. **`modules:domain` (Pure Domain)**:
   - Zero Spring / Framework dependencies (only `@Nullable` from JSpecify and Java standard library).
   - Invariants must be enforced inside constructor and state mutation methods using `Domain.checkDomain(...)`.
   - Aggregates extend `AggregateRoot<EntityId>` and handle their own lifecycle.
   - Ports (Repository and Directory interfaces) are defined here as Java interfaces.

2. **`modules:application` (Use Cases)**:
   - Contains ports (Input/Output records) and Handlers annotated with `@Usecase`.
   - Coordinates domain operations inside a `UnitOfWorkEvents`.
   - No HTTP or REST dependencies.

3. **`modules:infrastructure` (Adapters)**:
   - Technical implementations of repositories (JPA/Hibernate, InMemory).
   - Flyway SQL database migrations in `src/main/resources/db/migration/` (`V1__init_schema.sql`, `V2__<description>.sql`, …).
     - **Production rule**: QueZap is live in production with `spring.jpa.hibernate.ddl-auto=validate`. Never edit an already-released migration; always create a new non-destructive `V<N>__<snake_case>.sql` migration alongside any JPA entity change, compatible with PostgreSQL 17 and H2 (`MODE=PostgreSQL`), and verified by `FlywayMigrationTest`.
   - External services (AWS S3, Argon2 password hasher, JWT service).
   - Spring domain event publishers.

4. **`quezap-api` (Driving REST Adapter)**:
   - Controllers handle HTTP requests, convert DTOs to Application Inputs, invoke Handlers, and map Outputs to HTTP responses.
   - Global exception handler maps domain and application exceptions to standard HTTP error codes.

