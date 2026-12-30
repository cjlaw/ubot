import { expect } from "chai";
import { ApplicationIntegrationType, InteractionContextType, Routes } from "discord.js";
import { rejects } from "node:assert/strict";
import { join } from "node:path";
import { data as featureRequest } from "../commands/featurerequest.js";
import { registerCommands } from "../helpers/command_registration.js";
import type { Command } from "../types.js";
import { checkCommands, loadCommands } from "./support/command_rules.js";

describe("#guard: command registration", () => {
  it("every command in commands/ has a registrable definition and a handler", async () => {
    const entries = await loadCommands(join(import.meta.dirname, "..", "commands"));
    expect(entries.length, "no command files found; is the path wrong?").to.be.greaterThan(0);
    const findings = checkCommands(entries);
    expect(findings, `command definition problems:\n${findings.join("\n")}`).to.deep.equal([]);
  });

  it("registers only featurerequest globally and keeps every other command guild-only", async () => {
    const entries = await loadCommands(join(import.meta.dirname, "..", "commands"));
    const commands = entries.map((entry) => (entry.module as Command).data.toJSON());
    const feature = featureRequest.toJSON();
    expect(feature.contexts).to.deep.equal([InteractionContextType.Guild, InteractionContextType.BotDM]);
    expect(feature.integration_types).to.deep.equal([ApplicationIntegrationType.GuildInstall]);

    const requests: unknown[] = [];
    await registerCommands({
      post: async (route, options) => { requests.push({ method: "POST", route, body: options?.body }); },
      put: async (route, options) => { requests.push({ method: "PUT", route, body: options?.body }); },
    }, "app", "guild", commands);

    expect(requests).to.deep.equal([
      { method: "POST", route: Routes.applicationCommands("app"), body: feature },
      {
        method: "PUT",
        route: Routes.applicationGuildCommands("app", "guild"),
        body: commands.filter((command) => command.name !== "featurerequest"),
      },
    ]);
  });

  it("keeps the old guild registration if the global upsert fails", async () => {
    let updatedGuild = false;
    await rejects(registerCommands({
      post: async () => { throw new Error("global registration failed"); },
      put: async () => { updatedGuild = true; },
    }, "app", "guild", [featureRequest.toJSON()]), /global registration failed/);
    expect(updatedGuild).to.equal(false);
  });
});
