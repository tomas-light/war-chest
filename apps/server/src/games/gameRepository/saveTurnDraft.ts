import {
  type Database,
  type NewGameTurnDraft,
  games,
  gameTurnDrafts,
} from '@war-chest/database';
import { eq } from 'drizzle-orm';

type Input = Omit<NewGameTurnDraft, 'id' | 'revision'>;

export function saveTurnDraft(database: Database, input: Input) {
  return database.transaction(async (transaction) => {
    // Presence and turn events lock this row before advancing the game version.
    const [game] = await transaction
      .select({ currentVersion: games.currentVersion })
      .from(games)
      .where(eq(games.id, input.gameId))
      .for('update');

    if (game?.currentVersion !== input.baseVersion) {
      return null;
    }

    const [previousDraft] = await transaction
      .select()
      .from(gameTurnDrafts)
      .where(eq(gameTurnDrafts.gameId, input.gameId))
      .for('update');

    const reusableDraft =
      previousDraft?.playerId === input.playerId &&
      previousDraft.baseVersion === input.baseVersion
        ? previousDraft
        : undefined;
    const id = reusableDraft?.id ?? crypto.randomUUID();
    const revision = (reusableDraft?.revision ?? 0) + 1;
    const draft = { ...input, id, revision };

    await transaction
      .insert(gameTurnDrafts)
      .values(draft)
      .onConflictDoUpdate({ target: gameTurnDrafts.gameId, set: draft });

    return { id, revision };
  });
}
