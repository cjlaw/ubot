import { InteractionContextType, Routes } from "discord.js";
import type { REST, SlashCommandBuilder } from "discord.js";

type CommandBody = ReturnType<SlashCommandBuilder["toJSON"]>;

export async function registerCommands(
  rest: Pick<REST, "post" | "put">,
  clientId: string,
  guildId: string,
  commands: CommandBody[],
): Promise<void> {
  const guildCommands: CommandBody[] = [];
  for (const command of commands) {
    if (command.contexts?.includes(InteractionContextType.BotDM)) {
      // Only global commands support bot DMs. Upsert by name to preserve other global commands.
      await rest.post(Routes.applicationCommands(clientId), { body: command });
    } else {
      guildCommands.push(command);
    }
  }

  // Replace the guild list only after the global registration succeeds, removing the old guild copy.
  await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: guildCommands });
}
