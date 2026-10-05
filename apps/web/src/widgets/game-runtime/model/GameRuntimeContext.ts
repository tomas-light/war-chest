import { createContext, useContext } from 'react';
import type { useGameRuntimeState } from './useGameRuntime';

type GameRuntimeState = ReturnType<typeof useGameRuntimeState>;

interface GameRuntime extends GameRuntimeState {
  gameId: string;
  userId: string;
}

export const GameRuntimeContext = createContext<GameRuntime | null>(null);

export function useGameRuntime(): GameRuntime {
  const runtime = useContext(GameRuntimeContext);

  if (runtime === null) {
    throw new Error('useGameRuntime must be used inside GameRuntimeProvider.');
  }

  return runtime;
}
