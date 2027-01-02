import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { GameTurnDraft } from '@war-chest/api-contracts';
import type { GameView, TurnAction } from '@war-chest/game-engine';
import { setCachedGame } from '#/entities/game';
import { createSelectedGameApi } from '#/shared/api';
import { createTurnDraftCache } from './createTurnDraftCache';

interface Options {
  gameId: string;
  onConfirmed(this: void, view: GameView): void;
  userId: string;
  view: GameView | null;
}

interface SaveDraftInput {
  action: TurnAction;
  coinIndex: number;
}

export function useTurnDraft(options: Options) {
  const { gameId, onConfirmed, userId, view } = options;
  const queryClient = useQueryClient();
  const draftCache = createTurnDraftCache({
    gameId,
    queryClient,
    userId,
    version: view?.lastEventSequence ?? 0,
  });
  const canAct = view?.status === 'active' && view.currentPlayerId === userId;

  const draftQuery = useQuery({
    enabled: canAct,
    queryFn: async () => {
      const gameApi = await createSelectedGameApi();
      return gameApi.getTurnDraft(gameId);
    },
    queryKey: draftCache.queryKey,
    retry: false,
  });

  const saveMutation = useMutation({
    onError: draftCache.refresh,
    mutationFn: async (input: SaveDraftInput) => {
      if (view === null) {
        throw new Error('Game view is unavailable.');
      }

      const gameApi = await createSelectedGameApi();
      const response = await gameApi.saveTurnDraft(gameId, {
        ...input,
        expectedVersion: view.lastEventSequence,
      });

      await draftCache.save(response);
    },
  });

  const cancelMutation = useMutation({
    onError: draftCache.refresh,
    mutationFn: async (draft: GameTurnDraft) => {
      const gameApi = await createSelectedGameApi();
      await gameApi.cancelTurnDraft(gameId, {
        draftId: draft.id,
        revision: draft.revision,
      });

      await draftCache.clear(draft);
    },
  });

  const confirmMutation = useMutation({
    onError: draftCache.refresh,
    mutationFn: async (draft: GameTurnDraft) => {
      const gameApi = await createSelectedGameApi();
      return gameApi.confirmTurnDraft(gameId, {
        commandId: crypto.randomUUID(),
        draftId: draft.id,
        expectedVersion: draft.baseVersion,
        revision: draft.revision,
      });
    },
    onSuccess(game, draft) {
      setCachedGame(queryClient, game);
      onConfirmed(game.view);
      return draftCache.clear(draft);
    },
  });

  const draft = draftQuery.data?.draft ?? null;
  const error =
    saveMutation.error ??
    cancelMutation.error ??
    confirmMutation.error ??
    draftQuery.error;
  const isPending =
    saveMutation.isPending ||
    cancelMutation.isPending ||
    confirmMutation.isPending;

  return {
    cancelDraft: cancelMutation.mutate,
    confirmDraft: confirmMutation.mutate,
    draft,
    error,
    isLoading: draftQuery.isLoading,
    isPending,
    saveDraft: saveMutation.mutate,
  };
}
