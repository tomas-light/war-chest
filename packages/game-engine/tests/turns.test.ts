import { DEFAULT_RUNTIME_FEATURE_FLAGS } from '@war-chest/feature-flags';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  type BattlefieldUnit,
  type GameCommandData,
  type GameEventData,
  type GameState,
  type GameView,
  type GameViewBattlefieldState,
  type PerformTurnActionCommandData,
  applyEvent,
  createGame,
  createViewEventFor,
  createViewFor,
  decide,
  getTurnActionOptions,
  getUnitDefinition,
  getUnitTacticOptions,
  parseGameEventData,
  previewTurnAction,
  UNIT_IDS,
} from '../src/index.js';

const STANDARD_UNIT_IDS = UNIT_IDS.filter((unitId) => unitId !== 'footman');

describe('turn passing and round replenishment', () => {
  let state: GameState;

  beforeEach(() => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    state = createActiveDuel();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('adds one Royal Coin to every starting bag', () => {
    expect(
      state.battlefield?.playerResources.map((resources) => [
        ...resources.bag,
        ...resources.hand,
      ])
    ).toEqual([
      expect.arrayContaining([{ kind: 'royal' }]),
      expect.arrayContaining([{ kind: 'royal' }]),
    ]);
    expect(
      state.battlefield?.playerResources.map(
        (resources) => resources.bag.length + resources.hand.length
      )
    ).toEqual([9, 9]);
  });

  test('discards the selected coin face down and advances the turn', () => {
    const currentPlayerId = state.currentPlayerId;
    const resources = state.battlefield?.playerResources.find(
      (item) => item.playerId === currentPlayerId
    );
    const selectedCoin = resources?.hand[1];
    const [event] = decide(state, currentPlayerId ?? '', {
      coinIndex: 1,
      type: 'PassTurn',
    });

    expect(event?.type).toBe('TurnPassed');

    if (event === undefined) {
      throw new Error('PassTurn must emit an event.');
    }

    const nextState = applyEvent(state, event);
    const nextResources = nextState.battlefield?.playerResources.find(
      (item) => item.playerId === currentPlayerId
    );

    expect(nextResources?.hand).toHaveLength(2);
    expect(nextResources?.discard).toEqual([
      { coin: selectedCoin, faceUp: false },
    ]);
    expect(nextState.currentPlayerId).not.toBe(currentPlayerId);
  });

  test('keeps the turn with the only player holding coins until the round ends', () => {
    const opponentResources = state.battlefield?.playerResources.find(
      (resources) => resources.playerId === 'player-one'
    );

    if (opponentResources === undefined) {
      throw new Error('The active duel must have resources for player one.');
    }

    opponentResources.discard = opponentResources.hand.map((coin) => ({
      coin,
      faceUp: false,
    }));
    opponentResources.hand = [];
    state.currentPlayerId = 'player-two';

    state = passCurrentCoin(state, 1);

    expect(state.currentPlayerId).toBe('player-two');
    expect(state.battlefield?.round).toBe(1);

    state = passCurrentCoin(state, 2);

    expect(state.currentPlayerId).toBe(state.initiativePlayerId);
    expect(state.battlefield?.round).toBe(2);
  });

  test('does not reveal a face-down discard to another player', () => {
    const currentPlayerId = state.currentPlayerId;
    const opponent = state.players.find(
      (player) => player.id !== currentPlayerId
    );
    const [event] = decide(state, currentPlayerId ?? '', {
      coinIndex: 0,
      type: 'PassTurn',
    });

    if (event === undefined || opponent === undefined) {
      throw new Error('The active duel must accept PassTurn.');
    }

    const ownerEvent = createViewEventFor(event, {
      playerId: currentPlayerId ?? '',
      role: 'player',
    });
    const opponentEvent = createViewEventFor(event, {
      playerId: opponent.id,
      role: 'player',
    });

    expect(JSON.stringify(ownerEvent)).toContain('"coin":{"kind"');
    expect(JSON.stringify(opponentEvent)).toContain(
      '"discard":[{"coin":null,"faceUp":false}]'
    );
  });

  test('draws from the bag before shuffling the discard', () => {
    state = passCurrentCoin(state, 6);

    expect(state.battlefield?.round).toBe(2);
    expect(
      state.battlefield?.playerResources.map((resources) => ({
        bag: resources.bag.length,
        discard: resources.discard.length,
        hand: resources.hand.length,
      }))
    ).toEqual([
      { bag: 3, discard: 3, hand: 3 },
      { bag: 3, discard: 3, hand: 3 },
    ]);

    state = passCurrentCoin(state, 12);

    expect(state.battlefield?.round).toBe(4);
    expect(
      state.battlefield?.playerResources.map((resources) => ({
        bag: resources.bag.length,
        discard: resources.discard.length,
        hand: resources.hand.length,
      }))
    ).toEqual([
      { bag: 6, discard: 0, hand: 3 },
      { bag: 6, discard: 0, hand: 3 },
    ]);
  });

  test('rejects a pass from a player who does not own the turn', () => {
    const opponent = state.players.find(
      (player) => player.id !== state.currentPlayerId
    );

    expect(
      decide(state, opponent?.id ?? '', { coinIndex: 0, type: 'PassTurn' })
    ).toEqual([]);
  });

  test('accepts passing in an active team game', () => {
    const teamState = createActiveTeam();

    expect(
      decide(teamState, teamState.currentPlayerId ?? '', {
        coinIndex: 0,
        type: 'PassTurn',
      })
    ).toEqual([expect.objectContaining({ type: 'TurnPassed' })]);
  });
});

describe.each(STANDARD_UNIT_IDS)('recruiting and deploying %s', (unitId) => {
  let state: GameState;
  let playerId: string;

  beforeEach(() => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    state = createActiveDuel();
    playerId = state.currentPlayerId ?? '';

    const resources = state.battlefield?.playerResources.find(
      (item) => item.playerId === playerId
    );

    if (resources === undefined) {
      throw new Error('The active player must have battlefield resources.');
    }

    resources.hand = [
      { kind: 'unit', unitId },
      { kind: 'unit', unitId },
      { kind: 'royal' },
    ];
    resources.supply = [
      { count: 2, total: getUnitDefinition(unitId).tokenCount, unitId },
    ];
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('offers deployment on free owned control points for a supported unit', () => {
    const options = getTurnActionOptions(state, playerId, 0);
    const owner = state.players.find((player) => player.id === playerId);
    const expectedCells = state.battlefield?.controlPoints
      .filter((point) => point.ownerTeam === owner?.team)
      .map((point) => point.cellId);

    expect(options.deployCells).toEqual(expectedCells);
    expect(options.recruitUnits).toEqual([unitId]);
  });

  test('recruiting spends the chosen coin face down and adds a revealed supply coin', () => {
    const [event] = decide(state, playerId, {
      action: { type: 'recruit', unitId },
      coinIndex: 2,
      type: 'PerformTurnAction',
    });

    expect(event?.type).toBe('TurnActionPerformed');

    if (event === undefined) {
      throw new Error('Recruitment must produce an event.');
    }

    const nextState = applyEvent(state, parseGameEventData(event));
    const resources = nextState.battlefield?.playerResources.find(
      (item) => item.playerId === playerId
    );

    expect(resources?.discard).toEqual([
      { coin: { kind: 'royal' }, faceUp: false },
      { coin: { kind: 'unit', unitId }, faceUp: true },
    ]);
    expect(
      resources?.supply.find((item) => item.unitId === unitId)?.count
    ).toBe(1);
  });

  test('rejects recruitment when supply is exhausted', () => {
    const resources = state.battlefield?.playerResources.find(
      (item) => item.playerId === playerId
    );

    if (resources === undefined) {
      throw new Error('The active player must have resources.');
    }

    resources.supply = [
      { count: 0, total: getUnitDefinition(unitId).tokenCount, unitId },
    ];

    expect(
      decide(state, playerId, {
        action: { type: 'recruit', unitId },
        coinIndex: 0,
        type: 'PerformTurnAction',
      })
    ).toEqual([]);
  });

  test('previews recruitment without spending confirmed resources or drawing coins', () => {
    const view = createViewFor(state, { playerId, role: 'player' });
    const originalView = structuredClone(view);
    const preview = previewTurnAction({
      action: { type: 'recruit', unitId },
      coinIndex: 0,
      playerId,
      view,
    });
    const resources = preview?.playerResources.find(
      (item) => item.playerId === playerId
    );

    expect(resources?.handCount).toBe(2);
    expect(resources?.discard).toEqual([
      { coin: { kind: 'unit', unitId }, faceUp: false },
      { coin: { kind: 'unit', unitId }, faceUp: true },
    ]);
    expect(
      resources?.supply.find((item) => item.unitId === unitId)?.count
    ).toBe(1);
    expect(view).toEqual(originalView);
    expect(preview?.playerResources.map((item) => item.bagCount)).toEqual(
      view.battlefield?.playerResources.map((item) => item.bagCount)
    );
  });

  test('rejects deployment paid with a royal coin', () => {
    const [cellId] = getTurnActionOptions(state, playerId, 0).deployCells;

    if (cellId === undefined) {
      throw new Error('The player must own a free control point.');
    }

    expect(
      decide(state, playerId, {
        action: { cellId, type: 'deploy' },
        coinIndex: 2,
        type: 'PerformTurnAction',
      })
    ).toEqual([]);
  });

  test('deployment creates one unit and then blocks another of the same type', () => {
    const [cellId] = getTurnActionOptions(state, playerId, 0).deployCells;

    if (cellId === undefined) {
      throw new Error('The player must own a free control point.');
    }

    const [event] = decide(state, playerId, {
      action: { cellId, type: 'deploy' },
      coinIndex: 0,
      type: 'PerformTurnAction',
    });

    if (event === undefined) {
      throw new Error('Deployment must produce an event.');
    }

    const nextState = applyEvent(state, event);
    nextState.currentPlayerId = playerId;

    expect(nextState.battlefield?.units).toEqual([
      {
        bolstered: 0,
        cellId,
        id: `${playerId}:1`,
        ownerId: playerId,
        unitId,
      },
    ]);
    expect(getTurnActionOptions(nextState, playerId, 0).deployCells).toEqual(
      []
    );
  });

  test('draft preview preserves the confirmed state and does not draw coins', () => {
    const view = createViewFor(state, { playerId, role: 'player' });
    const [cellId] = getTurnActionOptions(view, playerId, 0).deployCells;

    if (cellId === undefined) {
      throw new Error('The player must own a free control point.');
    }

    const preview = previewTurnAction({
      action: { cellId, type: 'deploy' },
      coinIndex: 0,
      playerId,
      view,
    });

    expect(preview?.units).toHaveLength(1);
    expect(view.battlefield?.units).toHaveLength(0);
    expect(preview?.round).toBe(view.battlefield?.round);
    expect(
      preview?.playerResources.find((item) => item.playerId === playerId)
        ?.bagCount
    ).toBe(
      view.battlefield?.playerResources.find(
        (item) => item.playerId === playerId
      )?.bagCount
    );
  });
});

describe.each(STANDARD_UNIT_IDS)('ordinary movement of %s', (unitId) => {
  let state: GameState;
  let movingUnit: BattlefieldUnit;

  beforeEach(() => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    state = createActiveDuel();
    state.currentPlayerId = 'player-one';

    if (state.battlefield === null) {
      throw new Error('The active duel must have a battlefield.');
    }

    const [resources] = state.battlefield.playerResources;

    if (resources === undefined) {
      throw new Error('The active player must have resources.');
    }

    resources.hand = [
      { kind: 'unit', unitId },
      { kind: 'unit', unitId: 'footman' },
      { kind: 'royal' },
    ];
    movingUnit = {
      bolstered: 2,
      cellId: 'B1',
      id: 'moving-unit',
      ownerId: 'player-one',
      unitId,
    };
    state.battlefield.units = [movingUnit];
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('offers B1 neighbors within the board', () => {
    expect(getTurnActionOptions(state, 'player-one', 0).moves).toEqual([
      { battlefieldUnitId: 'moving-unit', cellIds: ['A1', 'B2', 'C1', 'C2'] },
    ]);
  });

  test('offers all six neighbors of D4', () => {
    movingUnit.cellId = 'D4';

    expect(getTurnActionOptions(state, 'player-one', 0).moves).toEqual([
      {
        battlefieldUnitId: 'moving-unit',
        cellIds: ['C3', 'C4', 'D3', 'D5', 'E4', 'E5'],
      },
    ]);
  });

  test('excludes both friendly and enemy occupied neighbors', () => {
    state.battlefield!.units.push(
      {
        bolstered: 0,
        cellId: 'C1',
        id: 'friendly-unit',
        ownerId: 'player-one',
        unitId: 'footman',
      },
      {
        bolstered: 0,
        cellId: 'C2',
        id: 'enemy-unit',
        ownerId: 'player-two',
        unitId,
      }
    );

    expect(getTurnActionOptions(state, 'player-one', 0).moves).toEqual([
      { battlefieldUnitId: 'moving-unit', cellIds: ['A1', 'B2'] },
    ]);
  });

  test('moves B1 to C2 with the same identity and bolstered coins', () => {
    const [event] = decide(state, 'player-one', {
      action: { battlefieldUnitId: 'moving-unit', cellId: 'C2', type: 'move' },
      coinIndex: 0,
      type: 'PerformTurnAction',
    });

    if (event === undefined) {
      throw new Error('A legal move must produce an event.');
    }

    const nextState = applyEvent(state, parseGameEventData(event));

    expect(nextState.battlefield?.units).toEqual([
      {
        bolstered: 2,
        cellId: 'C2',
        id: 'moving-unit',
        ownerId: 'player-one',
        unitId,
      },
    ]);
    expect(movingUnit.cellId).toBe('B1');
  });

  test('spends the matching hand coin face up and advances the turn', () => {
    const [event] = decide(state, 'player-one', {
      action: { battlefieldUnitId: 'moving-unit', cellId: 'C2', type: 'move' },
      coinIndex: 0,
      type: 'PerformTurnAction',
    });

    if (event === undefined) {
      throw new Error('A legal move must produce an event.');
    }

    const nextState = applyEvent(state, event);
    const [resources] = nextState.battlefield!.playerResources;

    expect(resources?.hand).toHaveLength(2);
    expect(resources?.discard).toEqual([
      { coin: { kind: 'unit', unitId }, faceUp: true },
    ]);
    expect(nextState.currentPlayerId).toBe('player-two');
  });

  test('reveals the spent maneuver coin to spectators', () => {
    const [event] = decide(state, 'player-one', {
      action: { battlefieldUnitId: 'moving-unit', cellId: 'C2', type: 'move' },
      coinIndex: 0,
      type: 'PerformTurnAction',
    });

    if (event === undefined) {
      throw new Error('A legal move must produce an event.');
    }

    const viewEvent = createViewEventFor(event, { role: 'spectator' });

    if (viewEvent.type !== 'TurnActionPerformed') {
      throw new Error('Movement must emit TurnActionPerformed.');
    }

    expect(viewEvent.payload.coin).toEqual({ kind: 'unit', unitId });
  });

  test.each([
    { cellId: 'C2', coinIndex: 1, name: 'another unit coin' },
    { cellId: 'C2', coinIndex: 2, name: 'a royal coin' },
    { cellId: 'D3', coinIndex: 0, name: 'a non-adjacent cell' },
    { cellId: 'B1', coinIndex: 0, name: 'the source cell' },
    { cellId: 'E1', coinIndex: 0, name: 'a cell outside the duel' },
  ] as const)('rejects movement using $name', ({ cellId, coinIndex }) => {
    expect(
      decide(state, 'player-one', {
        action: { battlefieldUnitId: 'moving-unit', cellId, type: 'move' },
        coinIndex,
        type: 'PerformTurnAction',
      })
    ).toEqual([]);
  });

  test('rejects moving an opponent unit', () => {
    movingUnit.ownerId = 'player-two';

    expect(
      decide(state, 'player-one', {
        action: {
          battlefieldUnitId: 'moving-unit',
          cellId: 'C2',
          type: 'move',
        },
        coinIndex: 0,
        type: 'PerformTurnAction',
      })
    ).toEqual([]);
  });

  test('leaves control point ownership unchanged when moving onto it', () => {
    movingUnit.cellId = 'A2';
    const [event] = decide(state, 'player-one', {
      action: { battlefieldUnitId: 'moving-unit', cellId: 'A3', type: 'move' },
      coinIndex: 0,
      type: 'PerformTurnAction',
    });

    if (event === undefined) {
      throw new Error('A legal move must produce an event.');
    }

    expect(applyEvent(state, event).battlefield?.controlPoints).toEqual(
      state.battlefield?.controlPoints
    );
  });

  test('previews movement without mutating the confirmed view or drawing coins', () => {
    const view = createViewFor(state, {
      playerId: 'player-one',
      role: 'player',
    });
    const originalView = structuredClone(view);
    const preview = previewTurnAction({
      action: { battlefieldUnitId: 'moving-unit', cellId: 'C2', type: 'move' },
      coinIndex: 0,
      playerId: 'player-one',
      view,
    });

    expect(preview?.units[0]?.cellId).toBe('C2');
    expect(view).toEqual(originalView);
    expect(preview?.round).toBe(view.battlefield?.round);
    expect(preview?.playerResources.map((item) => item.bagCount)).toEqual(
      view.battlefield?.playerResources.map((item) => item.bagCount)
    );
  });
});

describe.each(['duel', 'team'] as const)('Mercenary in %s', (format) => {
  let state: GameState;
  let unit: BattlefieldUnit;

  beforeEach(() => {
    state = format === 'duel' ? createActiveDuel() : createActiveTeam();
    state.currentPlayerId = 'player-one';

    const [resources] = state.battlefield!.playerResources;
    resources.hand = [{ kind: 'unit', unitId: 'mercenary' }, { kind: 'royal' }];
    resources.supply = [{ count: 3, total: 5, unitId: 'mercenary' }];
    unit = {
      bolstered: 0,
      cellId: 'D2',
      id: 'mercenary-one',
      ownerId: 'player-one',
      unitId: 'mercenary',
    };
    state.battlefield!.units = [unit];
  });

  test('deploys on a free starting point', () => {
    state.battlefield!.units = [];

    const events = decide(state, 'player-one', {
      action: { cellId: 'B1', type: 'deploy' },
      coinIndex: 0,
      type: 'PerformTurnAction',
    });

    expect(events.reduce(applyEvent, state).battlefield?.units).toMatchObject([
      { cellId: 'B1', ownerId: 'player-one', unitId: 'mercenary' },
    ]);
  });

  test('recruitment with a deployed Mercenary ends the turn without a free maneuver', () => {
    const events = decide(state, 'player-one', {
      action: { type: 'recruit', unitId: 'mercenary' },
      coinIndex: 1,
      type: 'PerformTurnAction',
    });

    expect(state.teams.black).toContain(
      events.reduce(applyEvent, state).currentPlayerId
    );
  });

  test('moves one cell with its own coin', () => {
    const events = decide(state, 'player-one', {
      action: { battlefieldUnitId: unit.id, cellId: 'D3', type: 'move' },
      coinIndex: 0,
      type: 'PerformTurnAction',
    });

    expect(events.reduce(applyEvent, state).battlefield?.units).toEqual([
      { ...unit, cellId: 'D3' },
    ]);
  });

  test('takes control of the point it occupies', () => {
    const events = decide(state, 'player-one', {
      action: {
        battlefieldUnitId: unit.id,
        cellId: unit.cellId,
        type: 'capture',
      },
      coinIndex: 0,
      type: 'PerformTurnAction',
    });
    const next = events
      .map((event) => parseGameEventData(event))
      .reduce(applyEvent, state);

    expect(next.battlefield?.controlPoints).toContainEqual({
      cellId: unit.cellId,
      fortified: false,
      ownerTeam: 'white',
    });
  });
});

describe('capturing control points', () => {
  let state: GameState;
  let unit: BattlefieldUnit;
  const action = {
    battlefieldUnitId: 'scout-one',
    cellId: 'D2',
    type: 'capture',
  } as const;
  const command = { action, coinIndex: 0, type: 'PerformTurnAction' } as const;

  beforeEach(() => {
    state = createActiveDuel();
    state.currentPlayerId = 'player-one';
    const [resources] = state.battlefield!.playerResources;
    resources.hand = [
      { kind: 'unit', unitId: 'scout' },
      { kind: 'royal' },
      { kind: 'unit', unitId: 'archer' },
    ];
    unit = {
      id: 'scout-one',
      ownerId: 'player-one',
      unitId: 'scout',
      cellId: 'D2',
      bolstered: 1,
    };
    state.battlefield!.units = [unit];
  });

  describe('capture preview', () => {
    let view: GameView;
    let originalView: GameView;
    let preview: GameViewBattlefieldState | null;

    beforeEach(() => {
      view = createViewFor(state, { playerId: 'player-one', role: 'player' });
      originalView = structuredClone(view);
      preview = previewTurnAction({
        action,
        coinIndex: 0,
        playerId: 'player-one',
        view,
      });
    });

    test('projects control of the neutral point', () => {
      expect(
        preview?.controlPoints.find((point) => point.cellId === 'D2')?.ownerTeam
      ).toBe('white');
    });

    test('leaves the unit in place with its reinforcements', () => {
      expect(preview?.units).toEqual([unit]);
    });

    test('preserves the live view', () => {
      expect(view).toEqual(originalView);
    });
  });

  describe('enemy starting point', () => {
    let captured: GameState;

    beforeEach(() => {
      unit.cellId = 'F7';
      const events = decide(state, 'player-one', {
        ...command,
        action: { ...action, cellId: 'F7' },
      });
      captured = events
        .map((event) => parseGameEventData(event))
        .reduce(applyEvent, state);
    });

    test('transfers control to the acting team', () => {
      expect(
        captured.battlefield?.controlPoints.find(
          (point) => point.cellId === 'F7'
        )?.ownerTeam
      ).toBe('white');
    });

    test('keeps control after the unit leaves', () => {
      captured.currentPlayerId = 'player-one';
      const [resources] = captured.battlefield!.playerResources;
      resources.hand = [{ kind: 'unit', unitId: 'scout' }];
      const moved = decide(captured, 'player-one', {
        ...command,
        action: { ...action, type: 'move', cellId: 'F6' },
      }).reduce(applyEvent, captured);

      expect(moved.battlefield?.units).toEqual([{ ...unit, cellId: 'F6' }]);
      expect(
        moved.battlefield?.controlPoints.find((point) => point.cellId === 'F7')
          ?.ownerTeam
      ).toBe('white');
    });
  });

  test('pays one coin face up', () => {
    const next = decide(state, 'player-one', command).reduce(applyEvent, state);
    const [resources] = next.battlefield!.playerResources;

    expect(resources?.hand).toHaveLength(2);
    expect(resources?.discard).toEqual([
      { coin: { kind: 'unit', unitId: 'scout' }, faceUp: true },
    ]);
  });

  test('passes the turn once', () => {
    const next = decide(state, 'player-one', command).reduce(applyEvent, state);

    expect(next.currentPlayerId).toBe('player-two');
    expect(next.moveCount).toBe(state.moveCount + 1);
  });

  test('shows spectators the capture payment and cell', () => {
    const [event] = decide(state, 'player-one', command);

    expect(createViewEventFor(event, { role: 'spectator' })).toMatchObject({
      type: 'TurnActionPerformed',
      payload: { coin: { kind: 'unit', unitId: 'scout' }, action },
    });
  });

  test.each(['B1', 'C2'] as const)(
    'rejects a friendly point or ground at %s',
    (cellId) => {
      unit.cellId = cellId;

      expect(getTurnActionOptions(state, 'player-one', 0).captures).toEqual([]);
      expect(
        decide(state, 'player-one', {
          ...command,
          action: { ...action, cellId },
        })
      ).toEqual([]);
    }
  );

  test.each([1, 2, -1])(
    'rejects an invalid payment at index %i',
    (coinIndex) => {
      expect(decide(state, 'player-one', { ...command, coinIndex })).toEqual(
        []
      );
    }
  );

  test('does not preview a different point from the unit position', () => {
    const forged = { ...action, cellId: 'D6' } as const;
    const view = createViewFor(state, {
      playerId: 'player-one',
      role: 'player',
    });

    expect(
      previewTurnAction({
        action: forged,
        coinIndex: 0,
        playerId: 'player-one',
        view,
      })
    ).toBeNull();
  });

  test('rejects capture of a different point from the unit position', () => {
    const forged = { ...action, cellId: 'D6' } as const;

    expect(decide(state, 'player-one', { ...command, action: forged })).toEqual(
      []
    );
  });

  test('does not let the current player capture with an ally’s unit', () => {
    state = createActiveTeam();
    state.currentPlayerId = 'player-one';
    const [resources] = state.battlefield!.playerResources;
    resources.hand = [{ kind: 'unit', unitId: 'scout' }];
    state.battlefield!.units = [{ ...unit, ownerId: 'player-three' }];

    expect(decide(state, 'player-one', command)).toEqual([]);
  });

  describe.each([
    { format: 'duel', threshold: 6 },
    { format: 'team', threshold: 8 },
  ] as const)(
    'winning a $format at $threshold points',
    ({ format, threshold }) => {
      let events: GameEventData[];
      let finished: GameState;

      beforeEach(() => {
        if (format === 'team') {
          state = createActiveTeam();
          state.currentPlayerId = 'player-one';
          state.battlefield!.units = [unit];
        }

        const battlefield = state.battlefield!;
        const otherPoints = battlefield.controlPoints.filter(
          (point) => point.cellId !== 'D2'
        );
        for (const [index, point] of otherPoints.entries()) {
          point.ownerTeam = index < threshold - 1 ? 'white' : null;
        }
        for (const resources of battlefield.playerResources) {
          resources.hand = [];
        }
        const [resources] = battlefield.playerResources;
        resources.hand = [{ kind: 'unit', unitId: 'scout' }];

        events = decide(state, 'player-one', command).map((event) =>
          parseGameEventData(event)
        );
        finished = events.reduce(applyEvent, state);
      });

      test('publishes the result immediately after capture', () => {
        expect(events).toMatchObject([
          { type: 'TurnActionPerformed', payload: { nextPlayerId: null } },
          { type: 'GameFinished', payload: { winnerTeam: 'white' } },
        ]);
      });

      test('restores a finished game for the winning team', () => {
        expect(finished.status).toBe('finished');
        expect(finished.currentPlayerId).toBeNull();
        expect(finished.winnerTeam).toBe('white');
      });

      test('does not start a new round', () => {
        expect(finished.battlefield?.round).toBe(state.battlefield?.round);
      });

      test('leaves empty hands untouched', () => {
        expect(
          finished.battlefield?.playerResources.every(
            (item) => item.hand.length === 0
          )
        ).toBe(true);
      });
    }
  );

  test('continues a team game after taking a sixth point', () => {
    state = createActiveTeam();
    state.currentPlayerId = 'player-one';
    const [resources] = state.battlefield!.playerResources;
    resources.hand = [{ kind: 'unit', unitId: 'scout' }];
    state.battlefield!.units = [unit];
    for (const point of state.battlefield!.controlPoints) {
      if (['D6', 'B5', 'C4'].includes(point.cellId)) {
        point.ownerTeam = 'white';
      }
    }

    const next = decide(state, 'player-one', command).reduce(applyEvent, state);

    expect(next.status).toBe('active');
    expect(
      next.battlefield?.controlPoints.filter(
        (point) => point.ownerTeam === 'white'
      )
    ).toHaveLength(6);
  });
});

describe('footman deployment and tactic', () => {
  let state: GameState;
  let command: PerformTurnActionCommandData;

  beforeEach(() => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    state = createActiveDuel();
    state.currentPlayerId = 'player-one';

    if (state.battlefield === null) {
      throw new Error('The active duel must have a battlefield.');
    }

    const [resources] = state.battlefield.playerResources;

    if (resources === undefined) {
      throw new Error('The active player must have resources.');
    }

    resources.hand = [
      { kind: 'unit', unitId: 'footman' },
      { kind: 'royal' },
      { kind: 'unit', unitId: 'archer' },
    ];
    resources.supply = [{ count: 3, total: 5, unitId: 'footman' }];
    state.battlefield.units = [
      {
        bolstered: 1,
        cellId: 'B1',
        id: 'first-footman',
        ownerId: 'player-one',
        unitId: 'footman',
      },
      {
        bolstered: 0,
        cellId: 'C2',
        id: 'second-footman',
        ownerId: 'player-one',
        unitId: 'footman',
      },
    ];
    command = {
      action: {
        type: 'tactic',
        unitId: 'footman',
        maneuvers: [
          { battlefieldUnitId: 'first-footman', cellId: 'C1', type: 'move' },
          { battlefieldUnitId: 'second-footman', cellId: 'B1', type: 'move' },
        ],
      },
      coinIndex: 0,
      type: 'PerformTurnAction',
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('a capture followed by a footman movement', () => {
    let next: GameState;

    beforeEach(() => {
      const [first] = state.battlefield!.units;
      first.cellId = 'D2';
      const action = {
        type: 'tactic',
        unitId: 'footman',
        maneuvers: [
          { battlefieldUnitId: 'first-footman', cellId: 'D2', type: 'capture' },
          { battlefieldUnitId: 'second-footman', cellId: 'C3', type: 'move' },
        ],
      } satisfies PerformTurnActionCommandData['action'];

      next = decide(state, 'player-one', { ...command, action }).reduce(
        applyEvent,
        state
      );
    });

    test('keeps the control gained by the first footman', () => {
      expect(
        next.battlefield?.controlPoints.find((point) => point.cellId === 'D2')
          ?.ownerTeam
      ).toBe('white');
    });

    test('moves only the second footman', () => {
      expect(next.battlefield?.units.map((unit) => unit.cellId)).toEqual([
        'D2',
        'C3',
      ]);
    });

    test('spends only one coin', () => {
      const [resources] = next.battlefield!.playerResources;

      expect(resources.discard).toHaveLength(1);
    });
  });

  describe('two footmen on neutral points', () => {
    beforeEach(() => {
      const [first, second] = state.battlefield!.units;
      first.cellId = 'D2';
      second.cellId = 'E4';
    });

    test('offers either footman for ordinary capture', () => {
      expect(
        getTurnActionOptions(state, 'player-one', 0).captures
      ).toHaveLength(2);
    });

    test('only offers the unused footman after saving a capture', () => {
      const captures = getTurnActionOptions(state, 'player-one', 0).captures;
      const options = getUnitTacticOptions({
        coinIndex: 0,
        game: state,
        maneuvers: captures.slice(0, 1),
        playerId: 'player-one',
      });

      expect(options?.captures).toEqual(captures.slice(1));
      expect(options?.moves.map((move) => move.battlefieldUnitId)).toEqual([
        'second-footman',
      ]);
    });

    test('applies both captures in the same tactic', () => {
      const maneuvers = getTurnActionOptions(state, 'player-one', 0).captures;
      const events = decide(state, 'player-one', {
        ...command,
        action: {
          type: 'tactic',
          unitId: 'footman',
          maneuvers: [...maneuvers],
        },
      });
      const next = events
        .map((event) => parseGameEventData(event))
        .reduce(applyEvent, state);

      expect(
        next.battlefield?.controlPoints.filter(
          (point) => point.ownerTeam === 'white'
        )
      ).toHaveLength(4);
    });
  });

  describe('a second footman blocked on D1', () => {
    const capture = {
      battlefieldUnitId: 'first-footman',
      cellId: 'D2',
      type: 'capture',
    } as const;

    beforeEach(() => {
      const battlefield = state.battlefield!;
      const [first, second] = battlefield.units;
      first.cellId = 'D2';
      second.cellId = 'D1';
      battlefield.units.push(
        { ...first, cellId: 'C1', id: 'blocker-one', unitId: 'archer' },
        { ...first, cellId: 'E2', id: 'blocker-two', unitId: 'scout' }
      );
    });

    test('ordinary capture remains available', () => {
      expect(getTurnActionOptions(state, 'player-one', 0).captures).toEqual([
        capture,
      ]);
    });

    test('hides a tactical capture that leaves no second maneuver', () => {
      const options = getUnitTacticOptions({
        coinIndex: 0,
        game: state,
        playerId: 'player-one',
        maneuvers: [],
      });

      expect(options?.captures).toEqual([]);
    });

    test('allows the first footman to free D2 by moving', () => {
      const options = getUnitTacticOptions({
        coinIndex: 0,
        game: state,
        playerId: 'player-one',
        maneuvers: [],
      });

      const firstMove = options?.moves.find(
        (move) => move.battlefieldUnitId === 'first-footman'
      );

      expect(firstMove?.cellIds).toContain('D3');
    });

    test('rejects an unfinishable capture draft', () => {
      expect(
        previewTurnAction({
          action: { type: 'tactic', unitId: 'footman', maneuvers: [capture] },
          coinIndex: 0,
          playerId: 'player-one',
          view: createViewFor(state, {
            playerId: 'player-one',
            role: 'player',
          }),
        })
      ).toBeNull();
    });

    test('offers a winning first capture even without a second maneuver', () => {
      for (const point of state.battlefield!.controlPoints) {
        if (['D6', 'B5', 'C4'].includes(point.cellId)) {
          point.ownerTeam = 'white';
        }
      }
      const options = getUnitTacticOptions({
        coinIndex: 0,
        game: state,
        playerId: 'player-one',
        maneuvers: [],
      });

      expect(options?.captures).toEqual([capture]);
    });
  });

  describe('a winning first capture', () => {
    const action = {
      type: 'tactic',
      unitId: 'footman',
      maneuvers: [
        { battlefieldUnitId: 'first-footman', cellId: 'D2', type: 'capture' },
      ],
    } satisfies PerformTurnActionCommandData['action'];

    beforeEach(() => {
      const [first] = state.battlefield!.units;
      first.cellId = 'D2';
      for (const point of state.battlefield!.controlPoints) {
        if (['D6', 'B5', 'C4'].includes(point.cellId)) {
          point.ownerTeam = 'white';
        }
      }
    });

    test('ends the tactic immediately', () => {
      const events = decide(state, 'player-one', { ...command, action }).map(
        (event) => parseGameEventData(event)
      );

      expect(events.reduce(applyEvent, state).winnerTeam).toBe('white');
    });

    test('rejects a second maneuver after victory', () => {
      expect(
        decide(state, 'player-one', {
          ...command,
          action: {
            ...action,
            maneuvers: [
              ...action.maneuvers,
              {
                battlefieldUnitId: 'second-footman',
                cellId: 'C3',
                type: 'move',
              },
            ],
          },
        })
      ).toEqual([]);
    });
  });

  test('recruits a footman from supply using a royal coin', () => {
    const [event] = decide(state, 'player-one', {
      action: { type: 'recruit', unitId: 'footman' },
      coinIndex: 1,
      type: 'PerformTurnAction',
    });

    if (event === undefined) {
      throw new Error('Recruitment must produce an event.');
    }

    const [resources] = applyEvent(state, event).battlefield!.playerResources;

    expect(resources?.supply).toEqual([
      { count: 2, total: 5, unitId: 'footman' },
    ]);
    expect(resources?.discard).toEqual([
      { coin: { kind: 'royal' }, faceUp: false },
      { coin: { kind: 'unit', unitId: 'footman' }, faceUp: true },
    ]);
  });

  test('deploys a second footman with a distinct identity', () => {
    state.battlefield!.units = state.battlefield!.units.slice(0, 1);
    const [cellId] = getTurnActionOptions(state, 'player-one', 0).deployCells;

    if (cellId === undefined) {
      throw new Error('The player must own a free control point.');
    }

    const [event] = decide(state, 'player-one', {
      action: { cellId, type: 'deploy' },
      coinIndex: 0,
      type: 'PerformTurnAction',
    });

    if (event === undefined) {
      throw new Error('Second deployment must produce an event.');
    }

    const [firstUnit] = state.battlefield!.units;

    expect(applyEvent(state, event).battlefield?.units).toEqual([
      firstUnit,
      {
        bolstered: 0,
        cellId,
        id: 'player-one:1',
        ownerId: 'player-one',
        unitId: 'footman',
      },
    ]);
  });

  test('rejects deploying a third footman', () => {
    expect(
      decide(state, 'player-one', {
        action: { cellId: 'A3', type: 'deploy' },
        coinIndex: 0,
        type: 'PerformTurnAction',
      })
    ).toEqual([]);
  });

  test('does not count the opponent footman toward the deployment limit', () => {
    state.battlefield!.units = state.battlefield!.units.map((unit) => {
      if (unit.id === 'second-footman') {
        return { ...unit, ownerId: 'player-two' };
      }

      return unit;
    });

    expect(getTurnActionOptions(state, 'player-one', 0).deployCells).toContain(
      'A3'
    );
  });

  test('ordinary movement moves only the selected footman', () => {
    const [event] = decide(state, 'player-one', {
      action: {
        battlefieldUnitId: 'first-footman',
        cellId: 'C1',
        type: 'move',
      },
      coinIndex: 0,
      type: 'PerformTurnAction',
    });

    if (event === undefined) {
      throw new Error('Ordinary movement must produce an event.');
    }

    expect(
      applyEvent(state, event).battlefield?.units.map((unit) => unit.cellId)
    ).toEqual(['C1', 'C2']);
  });

  test('offers the second move against the position after the first', () => {
    const options = getUnitTacticOptions({
      coinIndex: 0,
      game: state,
      maneuvers: [
        { battlefieldUnitId: 'first-footman', cellId: 'C1', type: 'move' },
      ],
      playerId: 'player-one',
    });

    expect(options?.moves).toEqual([
      {
        battlefieldUnitId: 'second-footman',
        cellIds: ['B1', 'B2', 'C3', 'D2', 'D3'],
      },
    ]);
  });

  test('commits two ordered movements with one payment and one turn transition', () => {
    const originalState = structuredClone(state);
    const [event] = decide(state, 'player-one', command);

    if (event === undefined) {
      throw new Error('The footman tactic must produce an event.');
    }

    const nextState = applyEvent(state, parseGameEventData(event));
    const [resources] = nextState.battlefield!.playerResources;

    expect(nextState.battlefield?.units).toEqual([
      {
        bolstered: 1,
        cellId: 'C1',
        id: 'first-footman',
        ownerId: 'player-one',
        unitId: 'footman',
      },
      {
        bolstered: 0,
        cellId: 'B1',
        id: 'second-footman',
        ownerId: 'player-one',
        unitId: 'footman',
      },
    ]);
    expect(resources?.hand).toHaveLength(2);
    expect(resources?.discard).toEqual([
      { coin: { kind: 'unit', unitId: 'footman' }, faceUp: true },
    ]);
    expect(nextState.moveCount).toBe(state.moveCount + 1);
    expect(nextState.currentPlayerId).toBe('player-two');
    expect(state).toEqual(originalState);
  });

  test.each([
    { maneuverCount: 0, isComplete: false },
    { maneuverCount: 1, isComplete: false },
    { maneuverCount: 2, isComplete: true },
  ])(
    'reports tactic completion after $maneuverCount movements',
    ({ maneuverCount, isComplete }) => {
      if (command.action.type !== 'tactic') {
        throw new Error('The command must contain a footman tactic.');
      }

      const options = getUnitTacticOptions({
        coinIndex: 0,
        game: state,
        maneuvers: command.action.maneuvers.slice(0, maneuverCount),
        playerId: 'player-one',
      });

      expect(options?.isComplete).toBe(isComplete);
    }
  );

  test.each([
    { maneuverCount: 0, canSave: false },
    { maneuverCount: 1, canSave: true },
    { maneuverCount: 2, canSave: true },
  ])(
    'reports whether a prefix of $maneuverCount movements can be saved',
    ({ maneuverCount, canSave }) => {
      if (command.action.type !== 'tactic') {
        throw new Error('The command must contain a footman tactic.');
      }

      const options = getUnitTacticOptions({
        coinIndex: 0,
        game: state,
        maneuvers: command.action.maneuvers.slice(0, maneuverCount),
        playerId: 'player-one',
      });

      expect(options?.canSave).toBe(canSave);
    }
  );

  test('rejects a tactic whose unit type differs from the paying coin', () => {
    if (command.action.type !== 'tactic') {
      throw new Error('The command must contain a footman tactic.');
    }

    command.action.unitId = 'archer';

    expect(decide(state, 'player-one', command)).toEqual([]);
  });

  test('rejects an incomplete tactic in a persisted event', () => {
    const [event] = decide(state, 'player-one', command);

    if (
      event?.type !== 'TurnActionPerformed' ||
      event.payload.action.type !== 'tactic'
    ) {
      throw new Error('The tactic must produce a TurnActionPerformed event.');
    }

    event.payload.action.maneuvers = event.payload.action.maneuvers.slice(0, 1);

    expect(() => parseGameEventData(event)).toThrow();
  });

  test('previews the first step but rejects confirming an incomplete tactic', () => {
    const action: PerformTurnActionCommandData['action'] = {
      type: 'tactic',
      unitId: 'footman',
      maneuvers: [
        { battlefieldUnitId: 'first-footman', cellId: 'C1', type: 'move' },
      ],
    };
    const view = createViewFor(state, {
      playerId: 'player-one',
      role: 'player',
    });

    expect(
      previewTurnAction({
        action,
        coinIndex: 0,
        playerId: 'player-one',
        view,
      })?.units.map((unit) => unit.cellId)
    ).toEqual(['C1', 'C2']);
    expect(decide(state, 'player-one', { ...command, action })).toEqual([]);
  });

  test('keeps a tactic unavailable when only one footman is on the field', () => {
    state.battlefield!.units = state.battlefield!.units.slice(0, 1);

    expect(
      getUnitTacticOptions({
        coinIndex: 0,
        game: state,
        maneuvers: [],
        playerId: 'player-one',
      })
    ).toBeNull();
    expect(getTurnActionOptions(state, 'player-one', 0).moves).toHaveLength(1);
  });

  test.each([
    { name: 'the royal coin', coinIndex: 1 },
    { name: 'another unit coin', coinIndex: 2 },
  ])('rejects a tactic paid with $name', ({ coinIndex }) => {
    expect(decide(state, 'player-one', { ...command, coinIndex })).toEqual([]);
  });

  test('rejects moving the same footman twice', () => {
    command.action = {
      type: 'tactic',
      unitId: 'footman',
      maneuvers: [
        { battlefieldUnitId: 'first-footman', cellId: 'C1', type: 'move' },
        { battlefieldUnitId: 'first-footman', cellId: 'D2', type: 'move' },
      ],
    };

    expect(decide(state, 'player-one', command)).toEqual([]);
  });

  test('rejects a first movement into a cell the second footman has not vacated yet', () => {
    command.action = {
      type: 'tactic',
      unitId: 'footman',
      maneuvers: [
        { battlefieldUnitId: 'first-footman', cellId: 'C2', type: 'move' },
        { battlefieldUnitId: 'second-footman', cellId: 'D3', type: 'move' },
      ],
    };

    expect(decide(state, 'player-one', command)).toEqual([]);
  });

  test('rejects a second movement into the first footman destination', () => {
    command.action = {
      type: 'tactic',
      unitId: 'footman',
      maneuvers: [
        { battlefieldUnitId: 'first-footman', cellId: 'C1', type: 'move' },
        { battlefieldUnitId: 'second-footman', cellId: 'C1', type: 'move' },
      ],
    };

    expect(decide(state, 'player-one', command)).toEqual([]);
  });

  test('rejects moving an opponent footman', () => {
    state.battlefield!.units = state.battlefield!.units.map((unit) => ({
      ...unit,
      ownerId: 'player-two',
    }));

    expect(decide(state, 'player-one', command)).toEqual([]);
  });

  test('reveals the tactic payment to spectators', () => {
    const [event] = decide(state, 'player-one', command);

    if (event === undefined) {
      throw new Error('The tactic must produce an event.');
    }

    const viewEvent = createViewEventFor(event, { role: 'spectator' });

    if (viewEvent.type !== 'TurnActionPerformed') {
      throw new Error('The tactic must emit TurnActionPerformed.');
    }

    expect(viewEvent.payload.coin).toEqual({ kind: 'unit', unitId: 'footman' });
    expect(viewEvent.payload.action).toEqual(command.action);
  });
});

describe.each(['duel', 'team'] as const)('Scout deployment in %s', (format) => {
  let state: GameState;

  beforeEach(() => {
    if (format === 'duel') {
      state = createActiveDuel();
    } else {
      state = createActiveTeam();
    }

    state.currentPlayerId = 'player-one';
    const battlefield = state.battlefield;
    const resources = battlefield?.playerResources.find(
      (item) => item.playerId === 'player-one'
    );

    if (battlefield === null || resources === undefined) {
      throw new Error('The active game must have battlefield resources.');
    }

    resources.hand = [
      { kind: 'unit', unitId: 'scout' },
      { kind: 'unit', unitId: 'scout' },
      { kind: 'royal' },
    ];
    resources.supply = [{ count: 2, total: 5, unitId: 'scout' }];
    battlefield.units = [
      {
        bolstered: 0,
        cellId: 'C3',
        id: 'own',
        ownerId: 'player-one',
        unitId: 'pikeman',
      },
      {
        bolstered: 0,
        cellId: 'F5',
        id: 'enemy',
        ownerId: 'player-two',
        unitId: 'knight',
      },
    ];
  });

  test('offers all six empty neighbors of an owned unit', () => {
    expect(getTurnActionOptions(state, 'player-one', 0).deployCells).toEqual(
      expect.arrayContaining(['B2', 'B3', 'C2', 'C4', 'D3', 'D4'])
    );
  });

  test('keeps ordinary deployment on controlled points without nearby units', () => {
    if (state.battlefield === null) {
      throw new Error('The battlefield must exist.');
    }

    state.battlefield.units = [];
    expect(getTurnActionOptions(state, 'player-one', 0).deployCells).toEqual([
      'A3',
      'B1',
    ]);
  });

  test.each([
    { cellId: 'C3', reason: 'an occupied friendly cell' },
    { cellId: 'F5', reason: 'an occupied enemy cell' },
    { cellId: 'F6', reason: 'a cell adjacent only to an enemy' },
    { cellId: 'D1', reason: 'a distant uncontrolled cell' },
  ] as const)('rejects deployment on $reason', ({ cellId }) => {
    expect(
      decide(state, 'player-one', {
        action: { cellId, type: 'deploy' },
        coinIndex: 0,
        type: 'PerformTurnAction',
      })
    ).toEqual([]);
  });

  test('previews special deployment without changing confirmed state', () => {
    const view = createViewFor(state, {
      playerId: 'player-one',
      role: 'player',
    });
    const projected = previewTurnAction({
      action: { cellId: 'C2', type: 'deploy' },
      coinIndex: 0,
      playerId: 'player-one',
      view,
    });

    expect(projected?.units).toContainEqual(
      expect.objectContaining({
        cellId: 'C2',
        ownerId: 'player-one',
        unitId: 'scout',
      })
    );
    expect(view.battlefield?.units).not.toContainEqual(
      expect.objectContaining({ unitId: 'scout' })
    );
    expect(
      projected?.playerResources.find((item) => item.playerId === 'player-one')
        ?.handCount
    ).toBe(2);
  });

  test('confirms special deployment without capturing a neutral point', () => {
    const [event] = decide(state, 'player-one', {
      action: { cellId: 'C4', type: 'deploy' },
      coinIndex: 0,
      type: 'PerformTurnAction',
    });

    if (event === undefined) {
      throw new Error('Scout deployment must produce an event.');
    }

    const nextState = applyEvent(state, parseGameEventData(event));
    expect(nextState.battlefield?.units).toContainEqual(
      expect.objectContaining({
        cellId: 'C4',
        ownerId: 'player-one',
        unitId: 'scout',
      })
    );
    expect(
      nextState.battlefield?.controlPoints.find(
        (point) => point.cellId === 'C4'
      )?.ownerTeam
    ).toBeNull();
  });

  test('does not offer a second Scout when one is already deployed', () => {
    state.battlefield?.units.push({
      bolstered: 0,
      cellId: 'C2',
      id: 'scout',
      ownerId: 'player-one',
      unitId: 'scout',
    });
    expect(getTurnActionOptions(state, 'player-one', 0).deployCells).toEqual(
      []
    );
    expect(
      decide(state, 'player-one', {
        action: { cellId: 'D4', type: 'deploy' },
        coinIndex: 0,
        type: 'PerformTurnAction',
      })
    ).toEqual([]);
  });

  test('keeps special deployment within the selected board layout', () => {
    if (state.battlefield === null) {
      throw new Error('The battlefield must exist.');
    }

    state.battlefield.units = [
      {
        bolstered: 0,
        cellId: 'A4',
        id: 'edge',
        ownerId: 'player-one',
        unitId: 'pikeman',
      },
    ];
    const cells = getTurnActionOptions(state, 'player-one', 0).deployCells;

    if (format === 'duel') {
      expect(cells).not.toContain('A5');
    } else {
      expect(cells).toContain('A5');
    }
  });
});

describe('Scout actions with a teammate', () => {
  let state: GameState;

  beforeEach(() => {
    state = createActiveTeam();
    state.currentPlayerId = 'player-one';
    const battlefield = state.battlefield;
    const resources = battlefield?.playerResources.find(
      (item) => item.playerId === 'player-one'
    );

    if (battlefield === null || resources === undefined) {
      throw new Error('The team game must have battlefield resources.');
    }

    resources.hand = [{ kind: 'unit', unitId: 'scout' }, { kind: 'royal' }];
    resources.supply = [{ count: 2, total: 5, unitId: 'scout' }];
    battlefield.units = [
      {
        bolstered: 0,
        cellId: 'C5',
        id: 'ally',
        ownerId: 'player-three',
        unitId: 'archer',
      },
    ];
  });

  test('offers deployment beside a teammate even without controlled points', () => {
    if (state.battlefield === null) {
      throw new Error('The battlefield must exist.');
    }

    state.battlefield.controlPoints = state.battlefield.controlPoints.map(
      (point) => ({ ...point, ownerTeam: null })
    );
    const cells = getTurnActionOptions(state, 'player-one', 0).deployCells;
    expect(cells).toEqual(['B4', 'B5', 'C4', 'C6', 'D5', 'D6']);
  });

  test('confirms deployment next to the teammate and preserves the ally', () => {
    const [event] = decide(state, 'player-one', {
      action: { cellId: 'C6', type: 'deploy' },
      coinIndex: 0,
      type: 'PerformTurnAction',
    });

    if (event === undefined) {
      throw new Error('Team Scout deployment must produce an event.');
    }

    const nextState = applyEvent(state, event);
    expect(nextState.battlefield?.units).toEqual([
      ...(state.battlefield?.units ?? []),
      {
        bolstered: 0,
        cellId: 'C6',
        id: 'player-one:1',
        ownerId: 'player-one',
        unitId: 'scout',
      },
    ]);
  });

  test('recruits the Scout from the current players supply', () => {
    const [event] = decide(state, 'player-one', {
      action: { type: 'recruit', unitId: 'scout' },
      coinIndex: 1,
      type: 'PerformTurnAction',
    });

    if (event === undefined) {
      throw new Error('Team recruitment must produce an event.');
    }

    const resources = applyEvent(
      state,
      event
    ).battlefield?.playerResources.find(
      (item) => item.playerId === 'player-one'
    );
    expect(resources?.supply).toEqual([
      { count: 1, total: 5, unitId: 'scout' },
    ]);
    expect(resources?.discard).toEqual([
      { coin: { kind: 'royal' }, faceUp: false },
      { coin: { kind: 'unit', unitId: 'scout' }, faceUp: true },
    ]);
  });

  test('cannot recruit from a teammates supply', () => {
    const resources = state.battlefield?.playerResources.find(
      (item) => item.playerId === 'player-one'
    );

    if (resources === undefined) {
      throw new Error('The current player must have resources.');
    }

    resources.supply = [];
    expect(
      decide(state, 'player-one', {
        action: { type: 'recruit', unitId: 'scout' },
        coinIndex: 1,
        type: 'PerformTurnAction',
      })
    ).toEqual([]);
  });

  test('moves only the current players Scout one empty space', () => {
    state.battlefield?.units.push({
      bolstered: 2,
      cellId: 'C3',
      id: 'scout',
      ownerId: 'player-one',
      unitId: 'scout',
    });
    const [event] = decide(state, 'player-one', {
      action: { battlefieldUnitId: 'scout', cellId: 'D4', type: 'move' },
      coinIndex: 0,
      type: 'PerformTurnAction',
    });

    if (event === undefined) {
      throw new Error('Team Scout movement must produce an event.');
    }

    const battlefield = applyEvent(state, event).battlefield;
    expect(battlefield?.units).toContainEqual({
      bolstered: 2,
      cellId: 'D4',
      id: 'scout',
      ownerId: 'player-one',
      unitId: 'scout',
    });
    expect(
      battlefield?.playerResources.find(
        (item) => item.playerId === 'player-one'
      )?.discard
    ).toEqual([{ coin: { kind: 'unit', unitId: 'scout' }, faceUp: true }]);
  });

  test('cannot move the teammates Scout with the current players coin', () => {
    if (state.battlefield === null) {
      throw new Error('The battlefield must exist.');
    }

    state.battlefield.units = [
      {
        bolstered: 0,
        cellId: 'C5',
        id: 'ally-scout',
        ownerId: 'player-three',
        unitId: 'scout',
      },
    ];
    expect(getTurnActionOptions(state, 'player-one', 0).moves).toEqual([]);
    expect(
      decide(state, 'player-one', {
        action: { battlefieldUnitId: 'ally-scout', cellId: 'C6', type: 'move' },
        coinIndex: 0,
        type: 'PerformTurnAction',
      })
    ).toEqual([]);
  });

  test('alternates teams independently of the order players joined', () => {
    state.players = [...state.players].reverse();
    const expectedPlayers = [
      'player-four',
      'player-three',
      'player-two',
      'player-one',
    ];

    for (const expectedPlayerId of expectedPlayers) {
      const [event] = decide(state, state.currentPlayerId ?? '', {
        coinIndex: 0,
        type: 'PassTurn',
      });

      if (event === undefined) {
        throw new Error('Team passing must produce an event.');
      }

      state = applyEvent(state, event);
      expect(state.currentPlayerId).toBe(expectedPlayerId);
    }
  });
});

describe('team round transitions', () => {
  test('skips a teammate whose hand is empty', () => {
    const state = createActiveTeam();
    state.currentPlayerId = 'player-four';
    const resources = state.battlefield?.playerResources.find(
      (item) => item.playerId === 'player-three'
    );

    if (resources === undefined) {
      throw new Error('The teammate must have battlefield resources.');
    }

    resources.hand = [];
    const [event] = decide(state, 'player-four', {
      coinIndex: 0,
      type: 'PassTurn',
    });

    if (event === undefined) {
      throw new Error('The pass must produce an event.');
    }

    expect(applyEvent(state, event).currentPlayerId).toBe('player-two');
  });

  test('draws a new team round after all twelve starting coins are spent', () => {
    const state = createActiveTeam();
    const nextState = passCurrentCoin(state, 12);

    expect(nextState.battlefield?.round).toBe(2);
    expect(nextState.currentPlayerId).toBe(state.initiativePlayerId);
    expect(
      nextState.battlefield?.playerResources.map((item) => item.hand.length)
    ).toEqual([3, 3, 3, 3]);
  });
});

describe('light cavalry tactic', () => {
  let state: GameState;
  let command: PerformTurnActionCommandData;

  beforeEach(() => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    state = createActiveDuel();
    state.currentPlayerId = 'player-one';

    if (state.battlefield === null) {
      throw new Error('The active duel must have a battlefield.');
    }

    const [resources] = state.battlefield.playerResources;

    if (resources === undefined) {
      throw new Error('The acting player must have resources.');
    }

    resources.hand = [
      { kind: 'unit', unitId: 'lightCavalry' },
      { kind: 'royal' },
      { kind: 'unit', unitId: 'cavalry' },
    ];
    state.battlefield.units = [
      {
        bolstered: 2,
        cellId: 'B1',
        id: 'moving-light-cavalry',
        ownerId: 'player-one',
        unitId: 'lightCavalry',
      },
    ];
    command = {
      action: {
        maneuvers: [
          {
            battlefieldUnitId: 'moving-light-cavalry',
            cellId: 'D3',
            type: 'move',
          },
        ],
        type: 'tactic',
        unitId: 'lightCavalry',
      },
      coinIndex: 0,
      type: 'PerformTurnAction',
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('keeps the two-cell tactic unavailable for ordinary cavalry', () => {
    const [unit] = state.battlefield!.units;
    unit.unitId = 'cavalry';

    expect(
      getUnitTacticOptions({
        coinIndex: 2,
        game: state,
        maneuvers: [],
        playerId: 'player-one',
      })
    ).toBeNull();
  });

  test('offers every free cell within two hex steps from an edge', () => {
    expect(
      getUnitTacticOptions({
        coinIndex: 0,
        game: state,
        maneuvers: [],
        playerId: 'player-one',
      })?.moves
    ).toEqual([
      {
        battlefieldUnitId: 'moving-light-cavalry',
        cellIds: ['A1', 'A2', 'B2', 'B3', 'C1', 'C2', 'C3', 'D1', 'D2', 'D3'],
      },
    ]);
  });

  test('offers the full eighteen-cell radius in the center', () => {
    state.battlefield!.units[0].cellId = 'D4';

    expect(
      getUnitTacticOptions({
        coinIndex: 0,
        game: state,
        maneuvers: [],
        playerId: 'player-one',
      })?.moves
    ).toEqual([
      {
        battlefieldUnitId: 'moving-light-cavalry',
        cellIds: [
          'B2',
          'B3',
          'B4',
          'C2',
          'C3',
          'C4',
          'C5',
          'D2',
          'D3',
          'D5',
          'D6',
          'E3',
          'E4',
          'E5',
          'E6',
          'F4',
          'F5',
          'F6',
        ],
      },
    ]);
  });

  test('keeps ordinary movement limited to adjacent cells', () => {
    expect(getTurnActionOptions(state, 'player-one', 0).moves).toEqual([
      {
        battlefieldUnitId: 'moving-light-cavalry',
        cellIds: ['A1', 'B2', 'C1', 'C2'],
      },
    ]);
  });

  test('allows the light cavalry tactic on a team board', () => {
    const teamState = createActiveTeam();
    teamState.currentPlayerId = 'player-one';
    teamState.battlefield!.units = state.battlefield!.units;
    teamState.battlefield!.units[0].cellId = 'A3';
    const [resources] = teamState.battlefield!.playerResources;

    if (resources === undefined) {
      throw new Error('The acting player must have resources.');
    }

    resources.hand = [
      { kind: 'unit', unitId: 'lightCavalry' },
      { kind: 'royal' },
    ];

    if (command.action.type !== 'tactic') {
      throw new Error('The command must contain a tactic.');
    }

    const [maneuver] = command.action.maneuvers;
    maneuver.cellId = 'A5';
    const [event] = decide(teamState, 'player-one', command);

    if (event === undefined) {
      throw new Error('The team tactic must emit an event.');
    }

    expect(
      applyEvent(teamState, parseGameEventData(event)).battlefield?.units
    ).toEqual([{ ...state.battlefield!.units[0], cellId: 'A5' }]);
  });

  test.each(['player-one', 'player-two'])(
    'cannot move through occupied cells owned by %s',
    (ownerId) => {
      state.battlefield!.units.push(
        ...(['C1', 'C2'] as const).map((cellId) => ({
          bolstered: 0,
          cellId,
          id: `blocking-${cellId}`,
          ownerId,
          unitId: 'pikeman' as const,
        }))
      );

      expect(
        getUnitTacticOptions({
          coinIndex: 0,
          game: state,
          maneuvers: [],
          playerId: 'player-one',
        })?.moves
      ).toEqual([
        {
          battlefieldUnitId: 'moving-light-cavalry',
          cellIds: ['A1', 'A2', 'B2', 'B3', 'C3'],
        },
      ]);
      expect(decide(state, 'player-one', command)).toEqual([]);
    }
  );

  test('uses an alternative free route when one intermediate cell is blocked', () => {
    state.battlefield!.units.push({
      bolstered: 0,
      cellId: 'C2',
      id: 'blocker',
      ownerId: 'player-two',
      unitId: 'pikeman',
    });

    expect(
      getUnitTacticOptions({
        coinIndex: 0,
        game: state,
        maneuvers: [],
        playerId: 'player-one',
      })?.moves
    ).toEqual([
      {
        battlefieldUnitId: 'moving-light-cavalry',
        cellIds: ['A1', 'A2', 'B2', 'B3', 'C1', 'C3', 'D1', 'D2'],
      },
    ]);
  });

  test.each(['A1', 'D3'] as const)(
    'previews the tactic to %s while preserving the unit and live state',
    (cellId) => {
      if (command.action.type !== 'tactic') {
        throw new Error('The command must contain a tactic.');
      }

      const [maneuver] = command.action.maneuvers;
      maneuver.cellId = cellId;
      const originalState = structuredClone(state);
      const preview = previewTurnAction({
        action: command.action,
        coinIndex: 0,
        playerId: 'player-one',
        view: createViewFor(state, { playerId: 'player-one', role: 'player' }),
      });

      expect(preview?.units).toEqual([
        { ...state.battlefield!.units[0], cellId },
      ]);
      expect(state).toEqual(originalState);
    }
  );

  test.each(['A1', 'D3'] as const)(
    'commits and restores the tactic to %s while preserving the unit',
    (cellId) => {
      if (command.action.type !== 'tactic') {
        throw new Error('The command must contain a tactic.');
      }

      const [maneuver] = command.action.maneuvers;
      maneuver.cellId = cellId;
      const originalState = structuredClone(state);
      const [event] = decide(state, 'player-one', command);

      if (event === undefined) {
        throw new Error('The tactic must emit an event.');
      }

      const nextState = applyEvent(state, parseGameEventData(event));
      const expectedUnit = { ...state.battlefield!.units[0], cellId };

      expect(nextState.battlefield?.units).toEqual([expectedUnit]);
      expect(state).toEqual(originalState);
    }
  );

  test('spends one light cavalry coin face up and advances the turn once', () => {
    const [event] = decide(state, 'player-one', command);

    if (event === undefined) {
      throw new Error('The tactic must emit an event.');
    }

    const nextState = applyEvent(state, event);
    const [resources] = nextState.battlefield!.playerResources;

    expect(resources?.hand).toHaveLength(2);
    expect(resources?.discard).toEqual([
      { coin: { kind: 'unit', unitId: 'lightCavalry' }, faceUp: true },
    ]);
    expect(nextState.currentPlayerId).toBe('player-two');
    expect(nextState.moveCount).toBe(state.moveCount + 1);
  });

  test.each(['B1', 'D4', 'G7'] as const)(
    'rejects the source or out-of-radius target %s',
    (cellId) => {
      if (command.action.type !== 'tactic') {
        throw new Error('The command must contain a tactic.');
      }

      const [maneuver] = command.action.maneuvers;
      maneuver.cellId = cellId;

      expect(decide(state, 'player-one', command)).toEqual([]);
    }
  );

  test.each([1, 2])(
    'rejects payment with another coin at index %s',
    (coinIndex) => {
      expect(decide(state, 'player-one', { ...command, coinIndex })).toEqual(
        []
      );
    }
  );

  test.each(['player-two'])(
    'rejects moving light cavalry belonging to %s',
    (ownerId) => {
      state.battlefield!.units[0].ownerId = ownerId;

      expect(decide(state, 'player-one', command)).toEqual([]);
    }
  );

  test.each([0, 2])('rejects a tactic containing %s movements', (count) => {
    if (command.action.type !== 'tactic') {
      throw new Error('The command must contain a tactic.');
    }

    const [maneuver] = command.action.maneuvers;

    if (maneuver === undefined) {
      throw new Error('The fixture must contain a movement.');
    }

    command.action.maneuvers = Array.from({ length: count }, () => ({
      ...maneuver,
    }));

    expect(decide(state, 'player-one', command)).toEqual([]);
  });
});

function createActiveDuel(): GameState {
  const gameCreated = createGame({
    creatorId: 'player-one',
    featureFlags: DEFAULT_RUNTIME_FEATURE_FLAGS,
    settings: {
      cardSelectionMode: 'random',
      expansions: [],
      format: 'duel',
    },
    type: 'CreateGame',
  });
  let state = applyEvent(null, gameCreated);
  const commands: readonly [string, GameCommandData][] = [
    ['player-one', { seat: 1, team: 'white', type: 'JoinGame' }],
    ['player-two', { seat: 1, team: 'black', type: 'JoinGame' }],
    ['player-one', { type: 'StartGame' }],
  ];

  for (const [playerId, command] of commands) {
    state = decide(state, playerId, command).reduce(applyEvent, state);
  }

  return state;
}

function createActiveTeam(): GameState {
  const gameCreated = createGame({
    creatorId: 'player-one',
    featureFlags: DEFAULT_RUNTIME_FEATURE_FLAGS,
    settings: {
      cardSelectionMode: 'random',
      expansions: [],
      format: 'team',
    },
    type: 'CreateGame',
  });
  let state = applyEvent(null, gameCreated);
  const commands: readonly [string, GameCommandData][] = [
    ['player-one', { seat: 1, team: 'white', type: 'JoinGame' }],
    ['player-two', { seat: 1, team: 'black', type: 'JoinGame' }],
    ['player-three', { seat: 2, team: 'white', type: 'JoinGame' }],
    ['player-four', { seat: 2, team: 'black', type: 'JoinGame' }],
    ['player-one', { type: 'StartGame' }],
  ];

  for (const [playerId, command] of commands) {
    state = decide(state, playerId, command).reduce(applyEvent, state);
  }

  return state;
}

function passCurrentCoin(state: GameState, count: number): GameState {
  let nextState = state;

  for (let index = 0; index < count; index += 1) {
    const playerId = nextState.currentPlayerId;

    if (playerId === null) {
      throw new Error('An active game must have a current player.');
    }

    nextState = decide(nextState, playerId, {
      coinIndex: 0,
      type: 'PassTurn',
    }).reduce(applyEvent, nextState);
  }

  return nextState;
}
