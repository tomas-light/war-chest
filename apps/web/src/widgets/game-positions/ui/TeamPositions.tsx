import type { LobbyGamePlayer } from '@war-chest/api-contracts';
import type { GameView } from '@war-chest/game-engine';
import { useTranslation } from '#/shared/i18n/useTranslation';
import { PlayerPosition } from './PlayerPosition';
import classes from './TeamPositions.module.scss';

interface Props {
  canJoin: boolean;
  gameId: string;
  onJoined(this: void, view: GameView): void;
  profiles: readonly LobbyGamePlayer[];
  team: 'black' | 'white';
  userId: string;
  view: GameView;
}

export function TeamPositions(props: Props) {
  const { canJoin, gameId, onJoined, profiles, team, userId, view } = props;
  const { t } = useTranslation('widgets/game-positions', {
    keyPrefix: 'TeamPositions',
  });
  const seatNumbers = view.settings.format === 'duel' ? [1] : [1, 2];
  const isTeam = view.settings.format === 'team';

  return (
    <section className={classes.teamPositions}>
      {isTeam ? (
        <h2>{team === 'white' ? t('whiteTeam') : t('blackTeam')}</h2>
      ) : null}
      {seatNumbers.map((seat) => (
        <PlayerPosition
          canJoin={canJoin}
          gameId={gameId}
          key={seat}
          onJoined={onJoined}
          player={view.players.find(
            (player) => player.team === team && player.seat === seat
          )}
          profile={profiles.find(
            (player) => player.team === team && player.seat === seat
          )}
          seat={seat}
          team={team}
          userId={userId}
          view={view}
        />
      ))}
    </section>
  );
}
