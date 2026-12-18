package com.quezap.cli;

import org.springframework.context.annotation.Profile;
import org.springframework.shell.core.command.annotation.Command;
import org.springframework.shell.core.command.annotation.CommandGroup;

import com.quezap.application.seed.UserSeeder;

@Profile("!prod")
@CommandGroup(prefix = "seed")
public class SeedCommands {
  private final UserSeeder userSeeder;

  public SeedCommands(UserSeeder userSeeder) {
    this.userSeeder = userSeeder;
  }

  @Command(name = "users", description = "génère des utilisateurs de test")
  public String seedUsers() {
    userSeeder.seed();

    return "Done";
  }
}
