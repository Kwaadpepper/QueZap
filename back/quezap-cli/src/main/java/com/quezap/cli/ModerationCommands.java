package com.quezap.cli;

import org.springframework.shell.command.CommandRegistration;
import org.springframework.shell.command.annotation.Command;
import org.springframework.shell.command.annotation.Option;

import com.quezap.infrastructure.adapter.services.moderation.BlockedNicknameStore;
import com.quezap.infrastructure.adapter.services.moderation.NicknameNormalizer;

@Command(command = "moderation", description = "Nickname moderation blocklist management")
public class ModerationCommands {
  private static final String SOURCE_MANUAL_ADMIN = "MANUAL_ADMIN";
  private static final String DEFAULT_CATEGORY = "manual";

  private final BlockedNicknameStore blockedNicknameStore;
  private final NicknameNormalizer normalizer;

  public ModerationCommands(BlockedNicknameStore blockedNicknameStore) {
    this.blockedNicknameStore = blockedNicknameStore;
    this.normalizer = new NicknameNormalizer();
  }

  @Command(command = "list", description = "List permanently blocked nicknames stored in DB")
  public String listBlocked() {
    final var entries = blockedNicknameStore.listAll();
    if (entries.isEmpty()) {
      return "No permanently blocked nicknames recorded in database.";
    }
    final var sb = new StringBuilder("Permanently blocked nicknames:\n");
    for (final var entry : entries) {
      sb.append(
              String.format(
                  "- %s (compact=%s, source=%s, category=%s, sample=\"%s\", at=%s)",
                  entry.normalizedKey(),
                  entry.compactKey() != null ? entry.compactKey() : "-",
                  entry.source(),
                  entry.category(),
                  entry.sampleInput(),
                  entry.createdAt()))
          .append('\n');
    }
    return sb.toString();
  }

  @Command(command = "block", description = "Permanently block a nickname or term")
  public String blockNickname(
      @Option(
              longNames = {"word", "nickname"},
              shortNames = 'w',
              required = true,
              arity = CommandRegistration.OptionArity.EXACTLY_ONE)
          String word,
      @Option(
              longNames = "category",
              shortNames = 'c',
              required = false,
              defaultValue = DEFAULT_CATEGORY,
              arity = CommandRegistration.OptionArity.EXACTLY_ONE)
          String category) {
    final var analyzed = normalizer.analyze(word);
    if (analyzed.normalizedKey().isBlank()) {
      return "Error: unable to normalize empty word";
    }
    blockedNicknameStore.recordBlocked(
        analyzed.normalizedKey(),
        analyzed.compactKey(),
        analyzed.displayName(),
        SOURCE_MANUAL_ADMIN,
        category);
    return String.format(
        "Blocked '%s' (normalizedKey='%s', compactKey='%s')",
        analyzed.displayName(),
        analyzed.normalizedKey(),
        analyzed.compactKey() != null ? analyzed.compactKey() : "-");
  }

  @Command(command = "unblock", description = "Remove a nickname from the permanent DB blocklist")
  public String unblockNickname(
      @Option(
              longNames = {"word", "nickname"},
              shortNames = 'w',
              required = true,
              arity = CommandRegistration.OptionArity.EXACTLY_ONE)
          String word) {
    final var analyzed = normalizer.analyze(word);
    final var removed = blockedNicknameStore.removeBlocked(analyzed.normalizedKey());
    if (!removed) {
      return String.format("Entry not found for normalizedKey='%s'", analyzed.normalizedKey());
    }
    return String.format("Removed '%s' from permanent blocklist", analyzed.normalizedKey());
  }
}
