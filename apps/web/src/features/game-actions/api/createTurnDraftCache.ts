import type { QueryClient } from '@tanstack/react-query';
import type {
  GameTurnDraft,
  GameTurnDraftResponse,
} from '@war-chest/api-contracts';

interface Options {
  gameId: string;
  queryClient: QueryClient;
  userId: string;
  version: number;
}

export function createTurnDraftCache(options: Options) {
  const { gameId, queryClient, userId, version } = options;
  const scope = { queryKey: ['turnDraft', gameId, userId] };
  const queryKey = [...scope.queryKey, version];

  return { clear, queryKey, refresh, save };

  async function save(response: GameTurnDraftResponse): Promise<void> {
    // A save belongs to the version that started it, even after a socket update.
    await queryClient.cancelQueries({ queryKey, exact: true });

    queryClient.setQueryData<GameTurnDraftResponse>(queryKey, (current) => {
      const previous = current?.draft;
      const saved = response.draft;

      if (
        previous &&
        saved &&
        previous.id === saved.id &&
        previous.revision > saved.revision
      ) {
        return current;
      }

      return response;
    });
  }

  async function clear(draft: GameTurnDraft): Promise<void> {
    // Presence events can move this same draft to a newer game version.
    const wasFetching = queryClient.isFetching(scope) > 0;
    await queryClient.cancelQueries(scope);

    queryClient.setQueriesData<GameTurnDraftResponse>(scope, (current) => {
      if (
        current?.draft?.id === draft.id &&
        current.draft.revision === draft.revision
      ) {
        return { draft: null };
      }

      return current;
    });

    if (wasFetching) {
      await queryClient.invalidateQueries(scope);
    }
  }

  async function refresh(): Promise<void> {
    await queryClient.cancelQueries(scope);
    await queryClient.invalidateQueries(scope);
  }
}
