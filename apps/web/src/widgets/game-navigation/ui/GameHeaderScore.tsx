import type { LobbyGamePlayer } from '@war-chest/api-contracts';
import type {
  GameTeam,
  GameView,
  GameViewPlayer,
} from '@war-chest/game-engine';
import clsx from 'clsx';
import { useState } from 'react';
import { InitiativeToken, Ore } from '#/entities/game-assets';
import { UserAvatar } from '#/entities/user';
import { useTranslation } from '#/shared/i18n/useTranslation';
import { SwapPositionsButton } from '#/shared/ui/swap-positions-button';
import TEAM_PLAYER_SWITCH from '../assets/teamPlayerSwitch.svg';
import classes from './GameHeaderScore.module.scss';

interface Props {
  playerProfiles: readonly LobbyGamePlayer[];
  userId: string;
  view: GameView;
}

export function GameHeaderScore(props: Props) {
  const { playerProfiles, userId, view } = props;

  const { t } = useTranslation('widgets/game-navigation', {
    keyPrefix: 'GameHeaderScore',
  });

  const [selectedPlayers, setSelectedPlayers] = useState<
    Partial<Record<GameTeam, string>>
  >({});

  const currentPlayer = view.players.find((player) => player.id === userId);
  const leftTeam = currentPlayer?.team ?? 'white';
  const rightTeam = leftTeam === 'white' ? 'black' : 'white';
  const counts = { black: 0, white: 0 };

  for (const point of view.battlefield?.controlPoints ?? []) {
    if (point.ownerTeam !== null) {
      counts[point.ownerTeam] += 1;
    }
  }

  return (
    <div aria-label={t('score')} className={classes.score}>
      {renderTeam(leftTeam)}
      <span aria-hidden="true" className={classes.separator}>
        /
      </span>
      {renderTeam(rightTeam)}
    </div>
  );

  function renderTeam(team: GameTeam) {
    const players = view.players
      .filter((player) => player.team === team)
      .sort((first, second) => first.seat - second.seat);
    const selectedPlayer = players.find(
      (player) => player.id === selectedPlayers[team]
    );
    const defaultPlayer = players.find((player) => player.id === userId);
    const [firstPlayer] = players;
    const player = selectedPlayer ?? defaultPlayer ?? firstPlayer;
    const teamLabel = t(team);
    const isRight = team === rightTeam;
    let oreColor: 'cyan' | 'red' = 'cyan';

    if (isRight) {
      oreColor = 'red';
    }

    return (
      <div
        className={clsx(classes.team, {
          [classes.rightTeam]: isRight,
        })}
        data-team={team}
        key={team}
      >
        {player === undefined ? null : renderPlayer(player, isRight)}
        {view.settings.format === 'team' && players.length > 1 ? (
          <SwapPositionsButton
            aria-label={t('switchPlayer', { team: teamLabel })}
            className={classes.switchButton}
            icon={<img alt="" src={TEAM_PLAYER_SWITCH} />}
            onClick={() => switchPlayer(team, players, player)}
          />
        ) : null}
        <Ore
          className={classes.ore}
          color={oreColor}
          fortified={false}
          size="compact"
          underUnit={false}
        />
        <span
          aria-label={t('controlledPoints', {
            count: counts[team],
            team: teamLabel,
          })}
          className={classes.count}
          role="status"
        >
          {counts[team]}
        </span>
      </div>
    );
  }

  function renderPlayer(player: GameViewPlayer, isRight: boolean) {
    const profile = playerProfiles.find(
      (profile) => profile.id === player.id
    ) ?? {
      avatarVersion: null,
      displayName: t('playerFallback', { seat: player.seat }),
      id: player.id,
    };

    return (
      <div
        className={clsx(classes.identity, {
          [classes.rightIdentity]: isRight,
        })}
      >
        <span className={classes.name} title={profile.displayName}>
          {profile.displayName}
        </span>
        <span className={classes.avatarAndInitiative}>
          <UserAvatar className={classes.avatar} user={profile} />
          {player.id === view.initiativePlayerId ? (
            <InitiativeToken
              alt={t('initiative')}
              className={classes.initiative}
              size="small"
            />
          ) : null}
        </span>
      </div>
    );
  }

  function switchPlayer(
    team: GameTeam,
    players: readonly GameViewPlayer[],
    player: GameViewPlayer | undefined
  ): void {
    const currentIndex = players.findIndex((item) => item.id === player?.id);
    const nextPlayer = players[(currentIndex + 1) % players.length];

    if (nextPlayer !== undefined) {
      setSelectedPlayers((previous) => ({
        ...previous,
        [team]: nextPlayer.id,
      }));
    }
  }
}
