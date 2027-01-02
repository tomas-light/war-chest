import { QueryClient, QueryObserver } from '@tanstack/react-query';
import type {
  GameTurnDraft,
  GameTurnDraftResponse,
} from '@war-chest/api-contracts';
import { expect, test, vi } from 'vitest';
import { createTurnDraftCache } from './createTurnDraftCache';

const DRAFT: GameTurnDraft = {
  action: { battlefieldUnitId: 'unit-one', cellId: 'D2', type: 'capture' },
  baseVersion: 6,
  coinIndex: 0,
  id: 'draft-one',
  projectedBattlefield: {
    controlPoints: [],
    playerResources: [],
    round: 1,
    units: [],
  },
  revision: 1,
};

test('a read started before cancellation cannot restore a draft after a presence update', async () => {
  const { current, next, queryClient } = createCaches();
  const pending = createPendingRead();
  const observer = new QueryObserver(queryClient, {
    queryFn: vi
      .fn()
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValue({ draft: null }),
    queryKey: next.queryKey,
  });
  const unsubscribe = observer.subscribe(() => undefined);

  try {
    await current.clear(DRAFT);
    pending.resolve({ draft: { ...DRAFT, baseVersion: 7 } });
    await pending.promise;

    expect(queryClient.getQueryData(next.queryKey)).toEqual({ draft: null });
  } finally {
    unsubscribe();
  }
});

test('a pending background read cannot revert a saved revision', async () => {
  const { current, queryClient } = createCaches();
  const pending = createPendingRead();
  queryClient.setQueryData(current.queryKey, { draft: DRAFT });
  const read = queryClient.prefetchQuery({
    queryFn: () => pending.promise,
    queryKey: current.queryKey,
  });
  const saved = { draft: { ...DRAFT, revision: 2 } };

  await current.save(saved);
  pending.resolve({ draft: DRAFT });
  await read;

  expect(queryClient.getQueryData(current.queryKey)).toEqual(saved);
});

test('a late save cannot replace the draft of a newer game version', async () => {
  const { current, next, queryClient } = createCaches();
  const updated = { draft: { ...DRAFT, baseVersion: 7 } };
  queryClient.setQueryData(next.queryKey, updated);

  await current.save({ draft: DRAFT });

  expect(queryClient.getQueryData(next.queryKey)).toEqual(updated);
});

test('a late save keeps a higher revision of the same draft', async () => {
  const { current, queryClient } = createCaches();
  const updated = { draft: { ...DRAFT, revision: 2 } };
  queryClient.setQueryData(current.queryKey, updated);

  await current.save({ draft: DRAFT });

  expect(queryClient.getQueryData(current.queryKey)).toEqual(updated);
});

function createCaches() {
  const queryClient = new QueryClient();
  const options = { gameId: 'game-one', queryClient, userId: 'player-one' };

  return {
    current: createTurnDraftCache({ ...options, version: 6 }),
    next: createTurnDraftCache({ ...options, version: 7 }),
    queryClient,
  };
}

function createPendingRead() {
  let resolve: (value: GameTurnDraftResponse) => void = vi.fn();
  const promise = new Promise<GameTurnDraftResponse>((complete) => {
    resolve = complete;
  });

  return { promise, resolve };
}
