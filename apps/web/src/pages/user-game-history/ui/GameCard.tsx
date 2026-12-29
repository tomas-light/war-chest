import type { UserFinishedGame } from '@war-chest/api-contracts';
import { Link } from 'react-router';
import { appRoutes } from '#/shared/config';
import { useTranslation } from '#/shared/i18n/useTranslation';
import {
  type GameSummaryTeam,
  GameSummaryCard,
} from '#/shared/ui/game-summary-card';
import { HistoryPlayer } from './HistoryPlayer';
import classes from './GameCard.module.scss';

interface Props {
  dateFormatter: Intl.DateTimeFormat;
  game: UserFinishedGame;
}

export function GameCard(props: Props) {
  const { dateFormatter, game } = props;
  const { t } = useTranslation('pages/user-game-history', {
    keyPrefix: 'GameCard',
  });
  const { t: tTeam } = useTranslation('pages/user-game-history', {
    keyPrefix: 'Team',
  });
  const whitePlayers = game.participants.filter(
    (participant) => participant.team === 'white'
  );
  const blackPlayers = game.participants.filter(
    (participant) => participant.team === 'black'
  );
  const teams: readonly [GameSummaryTeam, GameSummaryTeam] = [
    {
      isWinner: game.winnerTeam === 'white',
      members: whitePlayers.map((player) => ({
        content: <HistoryPlayer player={player} />,
        id: player.id,
      })),
      name: t('whiteTeam'),
    },
    {
      isWinner: game.winnerTeam === 'black',
      members: blackPlayers.map((player) => ({
        content: <HistoryPlayer player={player} />,
        id: player.id,
      })),
      name: t('blackTeam'),
    },
  ];

  return (
    <GameSummaryCard
      action={
        <Link
          className={classes.primaryAction}
          to={appRoutes.history.gameId(game.id).url()}
        >
          {t('viewGame')}
        </Link>
      }
      dateLabel={dateFormatter.format(new Date(game.finishedAt))}
      dateTime={game.finishedAt}
      description={
        <p>
          {t('yourTeam', {
            team: game.team === 'white' ? t('whiteTeam') : t('blackTeam'),
          })}
          {' · '}
          {t('configuration', {
            format: t(`format.${game.settings.format}`),
            selection: t(`selection.${game.settings.cardSelectionMode}`),
          })}
        </p>
      }
      heading={game.result === 'victory' ? t('victory') : t('defeat')}
      headingTone={game.result}
      teams={teams}
      versusLabel="VS"
      winnerLabel={tTeam('winner')}
    />
  );
}
