import type { LobbyGamePlayer } from '@war-chest/api-contracts';
import type {
  GameTeam,
  GameView,
  GameViewPlayer,
} from '@war-chest/game-engine';
import clsx from 'clsx';
import { Ore } from '#/entities/game-assets';
import { UserAvatar } from '#/entities/user';
import { useTranslation } from '#/shared/i18n/useTranslation';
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

  const currentPlayer = view.players.find((player) => player.id === userId);
  const leftTeam = currentPlayer?.team ?? 'black';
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
        <div className={classes.players}>{players.map(renderPlayer)}</div>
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

  function renderPlayer(player: GameViewPlayer) {
    const profile = playerProfiles.find(
      (profile) => profile.id === player.id
    ) ?? {
      avatarVersion: null,
      displayName: t('playerFallback', { seat: player.seat }),
      id: player.id,
    };

    return (
      <div
        className={classes.identity}
        key={player.id}
        title={profile.displayName}
      >
        {view.settings.format === 'duel' ? (
          <span className={classes.name}>{profile.displayName}</span>
        ) : null}
        <UserAvatar className={classes.avatar} user={profile} />
      </div>
    );
  }
}
