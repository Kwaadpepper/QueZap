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
          "staged_pictures",
          "blocked_nicknames");

  @Autowired private Flyway flyway;

  @Autowired private JdbcTemplate jdbcTemplate;

  @Test
  void shouldApplyInitialSchemaAndPassHibernateValidation() {
    final var applied = flyway.info().applied();
    assertThat(applied).hasSizeGreaterThanOrEqualTo(6);
    assertThat(applied[0].getVersion().getVersion()).isEqualTo("1");
    assertThat(applied[0].getState()).isEqualTo(MigrationState.SUCCESS);
    assertThat(applied[1].getVersion().getVersion()).isEqualTo("2");
    assertThat(applied[1].getState()).isEqualTo(MigrationState.SUCCESS);
    assertThat(applied[2].getVersion().getVersion()).isEqualTo("3");
    assertThat(applied[2].getState()).isEqualTo(MigrationState.SUCCESS);
    assertThat(applied[3].getVersion().getVersion()).isEqualTo("4");
    assertThat(applied[3].getState()).isEqualTo(MigrationState.SUCCESS);
    assertThat(applied[4].getVersion().getVersion()).isEqualTo("5");
    assertThat(applied[4].getState()).isEqualTo(MigrationState.SUCCESS);
    assertThat(applied[5].getVersion().getVersion()).isEqualTo("6");
    assertThat(applied[5].getState()).isEqualTo(MigrationState.SUCCESS);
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
    final var existingQuestionId = UUID.randomUUID();
    final var existingQuezapId = UUID.randomUUID();
    final var existingQuezapQuestionZeroId = UUID.randomUUID();
    final var existingQuezapQuestionDoubleId = UUID.randomUUID();
    final var existingSessionId = UUID.randomUUID();
    final var existingParticipantId = UUID.randomUUID();
    final var existingAnswerId = UUID.randomUUID();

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
      stmt.execute(
          "CREATE TABLE questions ("
              + "id UUID NOT NULL PRIMARY KEY, "
              + "type VARCHAR(20) NOT NULL, "
              + "label VARCHAR(255) NOT NULL, "
              + "picture_filename VARCHAR(255), "
              + "theme_id UUID NOT NULL, "
              + "author_id UUID, "
              + "created_at TIMESTAMP(6) WITH TIME ZONE NOT NULL, "
              + "updated_at TIMESTAMP(6) WITH TIME ZONE NOT NULL)");
      stmt.execute(
          "INSERT INTO questions (id, type, label, theme_id, created_at, updated_at) VALUES ('"
              + existingQuestionId
              + "', 'QUIZZ', 'Existing Prod Question', '"
              + existingThemeId
              + "', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)");
      stmt.execute(
          "CREATE TABLE quezaps ("
              + "id UUID NOT NULL PRIMARY KEY, "
              + "title VARCHAR(100) NOT NULL, "
              + "description TEXT, "
              + "author_id UUID NOT NULL, "
              + "is_public BOOLEAN NOT NULL DEFAULT FALSE, "
              + "created_at TIMESTAMP(6) WITH TIME ZONE NOT NULL, "
              + "updated_at TIMESTAMP(6) WITH TIME ZONE NOT NULL)");
      stmt.execute(
          "INSERT INTO quezaps (id, title, author_id, is_public, created_at, updated_at) VALUES ('"
              + existingQuezapId
              + "', 'Existing Prod Quezap', '"
              + UUID.randomUUID()
              + "', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)");
      stmt.execute(
          "CREATE TABLE quezap_questions ("
              + "id UUID NOT NULL PRIMARY KEY, "
              + "quezap_id UUID NOT NULL, "
              + "question_id UUID NOT NULL, "
              + "timer_seconds INTEGER NOT NULL DEFAULT 30, "
              + "points INTEGER NOT NULL DEFAULT 100, "
              + "question_order INTEGER NOT NULL)");
      stmt.execute(
          "INSERT INTO quezap_questions (id, quezap_id, question_id, timer_seconds, points, "
              + "question_order) VALUES ('"
              + existingQuezapQuestionZeroId
              + "', '"
              + UUID.randomUUID()
              + "', '"
              + UUID.randomUUID()
              + "', 30, 0, 1)");
      stmt.execute(
          "INSERT INTO quezap_questions (id, quezap_id, question_id, timer_seconds, points, "
              + "question_order) VALUES ('"
              + existingQuezapQuestionDoubleId
              + "', '"
              + UUID.randomUUID()
              + "', '"
              + UUID.randomUUID()
              + "', 30, 2000, 2)");
      stmt.execute(
          "CREATE TABLE sessions ("
              + "id UUID NOT NULL PRIMARY KEY, "
              + "number BIGINT NOT NULL, "
              + "name VARCHAR(100) NOT NULL, "
              + "current_slide_index INTEGER NOT NULL DEFAULT 0, "
              + "author_id UUID NOT NULL, "
              + "is_paused BOOLEAN NOT NULL DEFAULT FALSE, "
              + "created_at TIMESTAMP(6) WITH TIME ZONE NOT NULL)");
      stmt.execute(
          "INSERT INTO sessions (id, number, name, current_slide_index, author_id, is_paused, "
              + "created_at) VALUES ('"
              + existingSessionId
              + "', 12345678, 'Existing Prod Session', 0, '"
              + UUID.randomUUID()
              + "', FALSE, CURRENT_TIMESTAMP)");
      stmt.execute(
          "CREATE TABLE session_participants ("
              + "id UUID NOT NULL PRIMARY KEY, "
              + "session_id UUID NOT NULL, "
              + "name VARCHAR(65) NOT NULL, "
              + "score INTEGER NOT NULL DEFAULT 0, "
              + "participation_token VARCHAR(255) NOT NULL, "
              + "is_kicked BOOLEAN NOT NULL DEFAULT FALSE, "
              + "joined_at TIMESTAMP(6) WITH TIME ZONE NOT NULL)");
      stmt.execute(
          "INSERT INTO session_participants (id, session_id, name, score, participation_token, "
              + "is_kicked, joined_at) VALUES ('"
              + existingParticipantId
              + "', '"
              + existingSessionId
              + "', 'LegacyStudent', 500, 'ptk_legacy', FALSE, CURRENT_TIMESTAMP)");
      stmt.execute(
          "CREATE TABLE session_answers ("
              + "id UUID NOT NULL PRIMARY KEY, "
              + "session_id UUID NOT NULL, "
              + "participant_name VARCHAR(65) NOT NULL, "
              + "slide_index INTEGER NOT NULL, "
              + "answer_index INTEGER NOT NULL DEFAULT 0, "
              + "text_answer VARCHAR(255), "
              + "points_awarded INTEGER NOT NULL DEFAULT 0, "
              + "is_correct BOOLEAN NOT NULL DEFAULT FALSE, "
              + "answered_at TIMESTAMP(6) WITH TIME ZONE NOT NULL)");
      stmt.execute(
          "INSERT INTO session_answers (id, session_id, participant_name, slide_index, "
              + "answer_index, points_awarded, is_correct, answered_at) VALUES ('"
              + existingAnswerId
              + "', '"
              + existingSessionId
              + "', 'LegacyStudent', 1, 0, 800, TRUE, CURRENT_TIMESTAMP)");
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

    // First startup after upgrade: baselines at V1 without re-running V1__init_schema.sql,
    // then executes V2, V3, V4, V5 and V6 cleanly.
    final var firstResult = prodFlyway.migrate();
    assertThat(firstResult.success).isTrue();
    assertThat(firstResult.migrationsExecuted).isEqualTo(5);

    final var appliedAfterBaseline = prodFlyway.info().applied();
    assertThat(appliedAfterBaseline).hasSize(6);
    assertThat(appliedAfterBaseline[0].getVersion().getVersion()).isEqualTo("1");
    assertThat(appliedAfterBaseline[0].getState()).isEqualTo(MigrationState.BASELINE);
    assertThat(appliedAfterBaseline[1].getVersion().getVersion()).isEqualTo("2");
    assertThat(appliedAfterBaseline[1].getState()).isEqualTo(MigrationState.SUCCESS);
    assertThat(appliedAfterBaseline[2].getVersion().getVersion()).isEqualTo("3");
    assertThat(appliedAfterBaseline[2].getState()).isEqualTo(MigrationState.SUCCESS);
    assertThat(appliedAfterBaseline[3].getVersion().getVersion()).isEqualTo("4");
    assertThat(appliedAfterBaseline[3].getState()).isEqualTo(MigrationState.SUCCESS);
    assertThat(appliedAfterBaseline[4].getVersion().getVersion()).isEqualTo("5");
    assertThat(appliedAfterBaseline[4].getState()).isEqualTo(MigrationState.SUCCESS);
    assertThat(appliedAfterBaseline[5].getVersion().getVersion()).isEqualTo("6");
    assertThat(appliedAfterBaseline[5].getState()).isEqualTo(MigrationState.SUCCESS);

    // Existing production data must remain intact, 0-point slides normalized to 1000,
    // and sessions.pause_show_join_code added with default FALSE.
    try (var connection = DriverManager.getConnection(jdbcUrl, "sa", "");
        var stmt = connection.createStatement()) {
      try (var rs =
          stmt.executeQuery("SELECT name FROM themes WHERE id = '" + existingThemeId + "'")) {
        assertThat(rs.next()).isTrue();
        assertThat(rs.getString("name")).isEqualTo("Existing Prod Theme");
      }
      try (var rs =
          stmt.executeQuery(
              "SELECT points FROM quezap_questions WHERE id = '"
                  + existingQuezapQuestionZeroId
                  + "'")) {
        assertThat(rs.next()).isTrue();
        assertThat(rs.getInt("points")).isEqualTo(1000);
      }
      try (var rs =
          stmt.executeQuery(
              "SELECT points FROM quezap_questions WHERE id = '"
                  + existingQuezapQuestionDoubleId
                  + "'")) {
        assertThat(rs.next()).isTrue();
        assertThat(rs.getInt("points")).isEqualTo(2000);
      }
      try (var rs =
          stmt.executeQuery(
              "SELECT pause_show_join_code, audio_preset, lobby_youtube_url "
                  + "FROM sessions WHERE id = '"
                  + existingSessionId
                  + "'")) {
        assertThat(rs.next()).isTrue();
        assertThat(rs.getBoolean("pause_show_join_code")).isFalse();
        assertThat(rs.getString("audio_preset")).isEqualTo("TV_QUIZ");
        assertThat(rs.getString("lobby_youtube_url")).isNull();
      }
      try (var rs =
          stmt.executeQuery(
              "SELECT name, avatar_id FROM session_participants WHERE id = '"
                  + existingParticipantId
                  + "'")) {
        assertThat(rs.next()).isTrue();
        assertThat(rs.getString("name")).isEqualTo("LegacyStudent");
        assertThat(rs.getString("avatar_id")).isNull();
      }
      try (var rs =
          stmt.executeQuery(
              "SELECT title, background_picture_filename FROM quezaps WHERE id = '"
                  + existingQuezapId
                  + "'")) {
        assertThat(rs.next()).isTrue();
        assertThat(rs.getString("title")).isEqualTo("Existing Prod Quezap");
        assertThat(rs.getString("background_picture_filename")).isNull();
      }
      try (var rs =
          stmt.executeQuery(
              "SELECT label, secondary_picture_filename, background_picture_filename "
                  + "FROM questions WHERE id = '"
                  + existingQuestionId
                  + "'")) {
        assertThat(rs.next()).isTrue();
        assertThat(rs.getString("label")).isEqualTo("Existing Prod Question");
        assertThat(rs.getString("secondary_picture_filename")).isNull();
        assertThat(rs.getString("background_picture_filename")).isNull();
      }
      try (var rs =
          stmt.executeQuery(
              "SELECT participant_name, response_time_ms FROM session_answers WHERE id = '"
                  + existingAnswerId
                  + "'")) {
        assertThat(rs.next()).isTrue();
        assertThat(rs.getString("participant_name")).isEqualTo("LegacyStudent");
        assertThat(rs.getObject("response_time_ms")).isNull();
      }
    }

    // Subsequent restarts must be idempotent and pass checksum validation
    final var secondResult = prodFlyway.migrate();
    assertThat(secondResult.success).isTrue();
    assertThat(secondResult.migrationsExecuted).isZero();
    assertThat(prodFlyway.validateWithResult().validationSuccessful).isTrue();
  }
}
