import type { LobbyGamePlayer } from '@war-chest/api-contracts';
import type {
  CellId,
  GameTeam,
  GameView,
  GameViewPlayer,
  UnitId,
} from '@war-chest/game-engine';
import { type ReactNode } from 'react';
import { useTranslation } from '#/shared/i18n/useTranslation';
import type { HandCoinClickInput } from '../model/HandCoinClickInput';
import type { UnitSelection } from '../model/UnitSelection';
import { BattlefieldBoard } from './BattlefieldBoard';
import { PlayerHand } from './PlayerHand';
import { PlayerPanel } from './PlayerPanel';
import classes from './ActiveGameTable.module.scss';

interface Props {
  actionPanel?: ReactNode;
  deployCells?: readonly CellId[];
  moveCells?: readonly CellId[];
  unitSelection?: UnitSelection;
  onCancelRecruitSelection?(this: void): void;
  onDeployCellClick?(this: void, cellId: CellId): void;
  onMoveCellClick?(this: void, cellId: CellId): void;
  onUnitClick?(
    this: void,
    battlefieldUnitId: string,
    anchorElement: HTMLButtonElement
  ): void;
  onHandCoinClick(this: void, input: HandCoinClickInput): void;
  onRecruitUnitClick?(this: void, unitId: UnitId): void;
  playerProfiles: readonly LobbyGamePlayer[];
  recruitUnits?: readonly UnitId[];
  readOnly?: boolean;
  selectedCoinIndex: number | null;
  selectedUnitId?: string | null;
  turnQueue?: ReactNode;
  userId: string;
  view: GameView;
}

export function ActiveGameTable(props: Props) {
  const {
    actionPanel,
    deployCells,
    moveCells,
    unitSelection,
    onCancelRecruitSelection,
    onDeployCellClick,
    onMoveCellClick,
    onUnitClick,
    onHandCoinClick,
    onRecruitUnitClick,
    playerProfiles,
    recruitUnits,
    readOnly = false,
    selectedCoinIndex,
    selectedUnitId,
    turnQueue,
    userId,
    view,
  } = props;

  const { t } = useTranslation('widgets/game-table', {
    keyPrefix: 'ActiveGameTable',
  });

  const { battlefield, settings } = view;
  const currentPlayer = view.players.find((player) => player.id === userId);
  const perspective = currentPlayer?.team ?? 'black';
  const topTeam = perspective === 'white' ? 'black' : 'white';
  const canInteract = !readOnly && view.status === 'active';

  if (battlefield === null) {
    return (
      <section aria-label={t('tableArea')} className={classes.emptyTable}>
        {t('preparing')}
      </section>
    );
  }

  const ownResources = getResources(userId);
  const showTray =
    currentPlayer !== undefined &&
    view.status === 'active' &&
    ownResources?.hand !== null &&
    ownResources?.hand !== undefined;
  const handleHandCoinClick = canInteract ? onHandCoinClick : undefined;

  return (
    <section
      aria-label={t('tableArea')}
      className={classes.tableArea}
      data-format={settings.format}
      data-status={view.status}
    >
      <div className={classes.scrollArea}>
        <div className={classes.playArea}>
          {renderTeamPanels(topTeam, 'top')}
          <div className={classes.board}>
            <BattlefieldBoard
              battlefield={battlefield}
              deployCells={deployCells}
              format={settings.format}
              moveCells={moveCells}
              unitSelection={unitSelection}
              onDeployCellClick={onDeployCellClick}
              onMoveCellClick={onMoveCellClick}
              onUnitClick={onUnitClick}
              perspective={perspective}
              players={view.players}
              selectedUnitId={selectedUnitId}
            />
          </div>
          {renderTeamPanels(perspective, 'bottom')}
        </div>
      </div>

      <div className={classes.dock}>
        {actionPanel}
        {showTray && (
          <PlayerHand
            hasInitiative={userId === view.initiativePlayerId}
            isTray
            onHandCoinClick={handleHandCoinClick}
            player={currentPlayer}
            profile={getProfile(userId)}
            resources={ownResources}
            selectedCoinIndex={selectedCoinIndex}
          />
        )}
        {turnQueue}
      </div>
    </section>
  );

  function renderTeamPanels(team: GameTeam, position: 'bottom' | 'top') {
    const players = view.players
      .filter((player) => player.team === team)
      .sort((first, second) => {
        if (first.id === userId) {
          return 1;
        }

        if (second.id === userId) {
          return -1;
        }

        return first.seat - second.seat;
      });

    return (
      <div className={classes.teamPanels} data-position={position}>
        {players.map((player) => {
          const isCurrent = player.id === userId;
          const canRecruit = isCurrent && canInteract;
          const selection = canRecruit ? recruitUnits : undefined;

          return (
            <PlayerPanel
              hasInitiative={player.id === view.initiativePlayerId}
              isCurrent={isCurrent}
              key={player.id}
              label={getPlayerLabel(player, position)}
              onCancelRecruitSelection={onCancelRecruitSelection}
              onRecruitUnitClick={onRecruitUnitClick}
              player={player}
              profile={getProfile(player.id)}
              resources={getResources(player.id)}
              recruitUnits={selection}
              showHand={!isCurrent || !showTray}
            />
          );
        })}
      </div>
    );
  }

  function getResources(playerId: string) {
    return view.battlefield?.playerResources.find(
      (item) => item.playerId === playerId
    );
  }

  function getProfile(playerId: string) {
    return playerProfiles.find((profile) => profile.id === playerId);
  }

  function getPlayerLabel(
    player: GameViewPlayer,
    position: 'bottom' | 'top'
  ): string {
    if (currentPlayer === undefined) {
      return position === 'top' ? t('playerTop') : t('playerBottom');
    }

    if (player.id === userId) {
      return t('you');
    }

    return player.team === currentPlayer.team ? t('ally') : t('opponent');
  }
}
