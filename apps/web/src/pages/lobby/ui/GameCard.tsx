import type { LobbyGame } from '@war-chest/api-contracts';
import { useMemo } from 'react';
import { useTranslation } from '#/shared/i18n/useTranslation';
import { Button } from '#/shared/ui/button';
import {
  type GameSummaryTeam,
  GameSummaryCard,
} from '#/shared/ui/game-summary-card';
import { LobbyPlayer } from './LobbyPlayer';
import classes from './GameCard.module.scss';

interface Props {
  game: LobbyGame;
  onOpen(this: void): void;
}

export function GameCard(props: Props) {
  const { game, onOpen } = props;
  const { i18n, t } = useTranslation('pages/lobby', {
    keyPrefix: 'GameCard',
  });
  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(i18n.resolvedLanguage, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    [i18n.resolvedLanguage]
  );
  const seatNumbers = game.settings.format === 'duel' ? [1] : [1, 2];
  const teams: readonly [GameSummaryTeam, GameSummaryTeam] = [
    {
      members: seatNumbers.map((seat) => {
        const player = game.players.find(
          (item) => item.team === 'white' && item.seat === seat
        );

        return {
          content: <LobbyPlayer player={player} />,
          id: player?.id ?? `white-${seat}-available`,
        };
      }),
      name: t('whiteTeam'),
    },
    {
      members: seatNumbers.map((seat) => {
        const player = game.players.find(
          (item) => item.team === 'black' && item.seat === seat
        );

        return {
          content: <LobbyPlayer player={player} />,
          id: player?.id ?? `black-${seat}-available`,
        };
      }),
      name: t('blackTeam'),
    },
  ];

  return (
    <GameSummaryCard
      action={
        <Button
          aria-label={t('openGame')}
          className={classes.openGameButton}
          onClick={onOpen}
          title={t('openGame')}
          variant="secondary"
        >
          <svg
            aria-hidden="true"
            className={classes.openGameIcon}
            viewBox="0 0 24 24"
          >
            <path d="M14 5h5v5M19 5l-9 9M18 13v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
          </svg>
        </Button>
      }
      actionPlacement="header"
      dateLabel={dateFormatter.format(new Date(game.createdAt))}
      dateTime={game.createdAt}
      description={
        <p>
          {t('configuration', {
            format: t(`format.${game.settings.format}`),
            selection: t(`selection.${game.settings.cardSelectionMode}`),
          })}
        </p>
      }
      heading={
        game.status === 'waiting' ? t('statusWaiting') : t('statusActive')
      }
      headingTone={game.status}
      teams={teams}
      versusLabel="VS"
    />
  );
}
