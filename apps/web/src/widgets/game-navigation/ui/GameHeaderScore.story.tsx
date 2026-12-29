import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { LobbyGamePlayer } from '@war-chest/api-contracts';
import { DEFAULT_RUNTIME_FEATURE_FLAGS } from '@war-chest/feature-flags';
import {
  type GameFormat,
  type GamePlayer,
  type GameView,
  createInitialBattlefield,
  createViewFor,
  GAME_RULES_VERSION,
} from '@war-chest/game-engine';
import { useState } from 'react';
import { MemoryRouter } from 'react-router';
import {
  AuthClientProvider,
  AuthSessionProvider,
} from '#/entities/auth-session';
import { GameHeader } from './GameHeader';
import { GameHeaderAction } from './GameHeaderAction';
import { GameHeaderScore } from './GameHeaderScore';

const QUERY_CLIENT = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

const PLAYERS: readonly GamePlayer[] = [
  { id: 'white-one', team: 'white', seat: 1 },
  { id: 'white-two', team: 'white', seat: 2 },
  { id: 'black-one', team: 'black', seat: 3 },
  { id: 'black-two', team: 'black', seat: 4 },
].map((player) => ({
  ...player,
  team: player.team as GamePlayer['team'],
  cardIds: [],
  defeatReason: null,
  moveCount: 0,
  presence: 'connected',
  privateMoves: [],
  reconnectDeadline: null,
}));

const PROFILES: readonly LobbyGamePlayer[] = PLAYERS.map((player, index) => ({
  avatarVersion: null,
  displayName: ['Марина', 'Ирина', 'Алексей', 'Дмитрий'][index] ?? player.id,
  id: player.id,
  seat: player.seat,
  team: player.team,
}));

interface HeaderStoryProps {
  format: GameFormat;
  missingProfiles?: boolean;
  userId: string;
}

export function DuelWhite() {
  return <HeaderStory format="duel" userId="white-one" />;
}

export function DuelBlack() {
  return <HeaderStory format="duel" userId="black-one" />;
}

export function TeamWhite() {
  return <HeaderStory format="team" userId="white-two" />;
}

export function TeamBlack() {
  return <HeaderStory format="team" userId="black-two" />;
}

export function Spectator() {
  return <HeaderStory format="team" userId="spectator" />;
}

export function MissingProfiles() {
  return <HeaderStory format="team" missingProfiles userId="white-one" />;
}

function HeaderStory(props: HeaderStoryProps) {
  const { format, missingProfiles = false, userId } = props;
  const [initialView] = useState(() => createStoryView(format));
  const [view, setView] = useState(initialView);
  const [synchronizationState, setSynchronizationState] = useState<
    'error' | 'ready' | 'resynchronizing'
  >('ready');
  let profiles = PROFILES;

  if (missingProfiles) {
    profiles = [];
  }

  return (
    <QueryClientProvider client={QUERY_CLIENT}>
      <AuthClientProvider>
        <AuthSessionProvider>
          <MemoryRouter>
            <GameHeader
              contextAction={
                <GameHeaderAction
                  kind="surrender"
                  label="Сдаться"
                  onClick={ignoreAction}
                />
              }
              gameInfo={
                <GameHeaderScore
                  playerProfiles={profiles}
                  userId={userId}
                  view={view}
                />
              }
              onBack={ignoreAction}
              stage="Игровой стол"
              synchronizationLabel={synchronizationState}
              synchronizationState={synchronizationState}
            />
            <button onClick={capturePoint} type="button">
              Захватить точку
            </button>
            <button onClick={() => setView(initialView)} type="button">
              Показать прошлое
            </button>
            <button
              onClick={() => setSynchronizationState('resynchronizing')}
              type="button"
            >
              Переподключение
            </button>
            <button
              onClick={() => setSynchronizationState('error')}
              type="button"
            >
              Ошибка соединения
            </button>
          </MemoryRouter>
        </AuthSessionProvider>
      </AuthClientProvider>
    </QueryClientProvider>
  );

  function capturePoint(): void {
    const battlefield = initialView.battlefield;
    const neutralPoint = battlefield?.controlPoints.find(
      (point) => point.ownerTeam === null
    );

    if (battlefield === null || neutralPoint === undefined) {
      return;
    }

    setView({
      ...initialView,
      battlefield: {
        ...battlefield,
        controlPoints: battlefield.controlPoints.map((point) => {
          if (point.cellId === neutralPoint.cellId) {
            return { ...point, ownerTeam: 'white' };
          }

          return point;
        }),
      },
      lastEventSequence: initialView.lastEventSequence + 1,
    });
  }
}

function createStoryView(format: GameFormat): GameView {
  let players = PLAYERS;

  if (format === 'duel') {
    players = PLAYERS.filter((player) => player.id.endsWith('one'));
  }

  return createViewFor(
    {
      battlefield: createInitialBattlefield({ format, players }),
      cardSelection: null,
      creatorId: 'white-one',
      currentPlayerId: 'white-one',
      featureFlags: DEFAULT_RUNTIME_FEATURE_FLAGS,
      firstPlayerId: 'white-one',
      initiativePlayerId: 'black-one',
      lastEventSequence: 1,
      moveCount: 0,
      players,
      rulesVersion: GAME_RULES_VERSION,
      settings: { cardSelectionMode: 'random', expansions: [], format },
      status: 'active',
      teams: {
        black: players
          .filter((player) => player.team === 'black')
          .map((player) => player.id),
        white: players
          .filter((player) => player.team === 'white')
          .map((player) => player.id),
      },
      winnerTeam: null,
    },
    { role: 'spectator' }
  );
}

function ignoreAction(): void {}
