import { Outlet } from 'react-router';
import { GameRuntimeContext } from './GameRuntimeContext';
import { useGameRuntimeState } from './useGameRuntime';

interface Props {
  gameId: string;
  userId: string;
}

export function GameRuntimeSession(props: Props) {
  const { gameId, userId } = props;

  const runtime = useGameRuntimeState({ gameId, userId });

  return (
    <GameRuntimeContext.Provider value={{ ...runtime, gameId, userId }}>
      <Outlet />
    </GameRuntimeContext.Provider>
  );
}
