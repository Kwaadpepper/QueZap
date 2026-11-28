package com.quezap.api.v1;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.DriverManager;
import java.util.List;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationState;
import org.junit.jupiter.api.Test;

@SpringBootTest(properties = {"spring.main.banner-mode=off"})
@ActiveProfiles("test")
class FlywayMigrationTest {

  private static final List<String> EXPECTED_TABLES =
      List.of(
          "credentials",
          "users",
          "revoked_refresh_tokens",
          "themes",
          "questions",
          "answers",
          "quezaps",
          "quezap_questions",
          "sessions",
          "session_participants",
          "session_answers",
          "staged_pictures");

  @Autowired private Flyway flyway;

  @Autowired private JdbcTemplate jdbcTemplate;

  @Test
  void shouldApplyInitialSchemaAndPassHibernateValidation() {
    final var applied = flyway.info().applied();
    assertThat(applied).isNotEmpty();
    assertThat(applied[0].getVersion().getVersion()).isEqualTo("1");
    assertThat(applied[0].getState()).isEqualTo(MigrationState.SUCCESS);
    assertThat(flyway.validateWithResult().validationSuccessful).isTrue();

    for (final var table : EXPECTED_TABLES) {
      final var rowCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM " + table, Long.class);
      assertThat(rowCount).as("Table %s should exist and be queryable", table).isNotNull();
    }
  }

  @Test
  void shouldBaselineExistingPreFlywayProductionDatabaseWithoutDataLoss() throws Exception {
    final var dbName = "pre_flyway_prod_" + UUID.randomUUID().toString().replace("-", "");
    final var jdbcUrl = "jdbc:h2:mem:" + dbName + ";DB_CLOSE_DELAY=-1;MODE=PostgreSQL";
    final var existingThemeId = UUID.randomUUID();

    // Simulate an already-deployed v2.0.0 production database created by Hibernate ddl-auto=update
    // with live data and NO flyway_schema_history table yet.
    try (var connection = DriverManager.getConnection(jdbcUrl, "sa", "");
        var stmt = connection.createStatement()) {
      stmt.execute(
          "CREATE TABLE themes ("
              + "id UUID NOT NULL PRIMARY KEY, "
              + "name VARCHAR(100) NOT NULL, "
              + "created_by UUID, "
              + "created_at TIMESTAMP(6) WITH TIME ZONE NOT NULL)");
      stmt.execute(
          "INSERT INTO themes (id, name, created_at) VALUES ('"
              + existingThemeId
              + "', 'Existing Prod Theme', CURRENT_TIMESTAMP)");
    }

    final var prodFlyway =
        Flyway.configure()
            .dataSource(jdbcUrl, "sa", "")
            .locations("classpath:db/migration")
            .baselineOnMigrate(true)
            .baselineVersion("1")
            .baselineDescription("Initial v2.0.0 schema baseline")
            .validateOnMigrate(true)
            .load();

    // First startup after upgrade: baselines at V1 without re-running V1__init_schema.sql
    final var firstResult = prodFlyway.migrate();
    assertThat(firstResult.success).isTrue();
    assertThat(firstResult.migrationsExecuted).isZero();

    final var appliedAfterBaseline = prodFlyway.info().applied();
    assertThat(appliedAfterBaseline).hasSize(1);
    assertThat(appliedAfterBaseline[0].getVersion().getVersion()).isEqualTo("1");
    assertThat(appliedAfterBaseline[0].getState()).isEqualTo(MigrationState.BASELINE);

    // Existing production data must remain completely intact
    try (var connection = DriverManager.getConnection(jdbcUrl, "sa", "");
        var stmt = connection.createStatement();
        var rs =
            stmt.executeQuery("SELECT name FROM themes WHERE id = '" + existingThemeId + "'")) {
      assertThat(rs.next()).isTrue();
      assertThat(rs.getString("name")).isEqualTo("Existing Prod Theme");
    }

    // Subsequent restarts must be idempotent and pass checksum validation
    final var secondResult = prodFlyway.migrate();
    assertThat(secondResult.success).isTrue();
    assertThat(secondResult.migrationsExecuted).isZero();
    assertThat(prodFlyway.validateWithResult().validationSuccessful).isTrue();
  }
}
