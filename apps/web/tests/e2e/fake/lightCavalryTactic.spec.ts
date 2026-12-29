import { type Page, expect, test } from '@playwright/test';
import type {
  ConfirmTurnDraftRequest,
  CreateGameRequest,
  GameEventsResponse,
  GameResponse,
  GameTurnDraftResponse,
  JoinGameRequest,
  PassTurnRequest,
  SaveTurnDraftRequest,
  StartGameRequest,
} from '@war-chest/api-contracts';

const FIRST_PLAYER_ID = '10000000-0000-4000-8000-000000000001';
const SECOND_PLAYER_ID = '10000000-0000-4000-8000-000000000002';

interface FakeApiModule {
  createFakeGameApi(this: void, userId: string): SetupGameApi;
}

interface SetupGameApi {
  confirmTurnDraft(
    gameId: string,
    request: ConfirmTurnDraftRequest
  ): Promise<GameResponse>;
  createGame(request: CreateGameRequest): Promise<GameResponse>;
  getGame(gameId: string): Promise<GameResponse>;
  getGameEvents(gameId: string): Promise<GameEventsResponse>;
  joinGame(gameId: string, request: JoinGameRequest): Promise<GameResponse>;
  passTurn(gameId: string, request: PassTurnRequest): Promise<GameResponse>;
  saveTurnDraft(
    gameId: string,
    request: SaveTurnDraftRequest
  ): Promise<GameTurnDraftResponse>;
  startGame(gameId: string, request: StartGameRequest): Promise<GameResponse>;
}

interface AdvanceOptions {
  gameId: string;
  playerId: string;
}

test.use({ actionTimeout: 10_000 });

for (const width of [1440, 390, 320]) {
  test(`Light Cavalry tactic highlights radius two and supports private drafts at ${width}px`, async ({
    context,
    page,
  }, testInfo) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width, height: 900 });

    if (width === 320) {
      await page.emulateMedia({ reducedMotion: 'reduce' });
    }

    await context.addInitScript(() => {
      localStorage.setItem(
        'war-chest-dev-backend',
        JSON.stringify({ state: { backend: 'fake' }, version: 0 })
      );
    });
    await page.goto('/');
    await signIn(page, 'archer@example.com');
    const secondPage = await context.newPage();
    await secondPage.goto('/');
    await signIn(secondPage, 'cavalry@example.com');

    const setup = await page.evaluate(
      async (playerIds) => {
        const moduleUrl = '/src/shared/api/fake/createFakeGameApi.ts';
        const module: unknown = await import(moduleUrl);
        const { createFakeGameApi } = module as FakeApiModule;
        const firstApi = createFakeGameApi(playerIds.first);
        const secondApi = createFakeGameApi(playerIds.second);
        const originalRandom = Math.random;
        Math.random = fixedRandom;

        try {
          let game = await firstApi.createGame({
            commandId: crypto.randomUUID(),
            format: 'duel',
          });
          game = await firstApi.joinGame(game.gameId, {
            commandId: crypto.randomUUID(),
            expectedVersion: game.view.lastEventSequence,
            seat: 1,
            team: 'white',
          });
          game = await secondApi.joinGame(game.gameId, {
            commandId: crypto.randomUUID(),
            expectedVersion: game.view.lastEventSequence,
            seat: 1,
            team: 'black',
          });
          game = await firstApi.startGame(game.gameId, {
            commandId: crypto.randomUUID(),
            expectedVersion: game.view.lastEventSequence,
          });
          const player = game.view.players.find((player) =>
            player.cardIds.includes('lightCavalry')
          );

          if (player === undefined) {
            throw new Error(
              'The deterministic duel must include Light Cavalry.'
            );
          }

          return {
            gameId: game.gameId,
            playerId: player.id,
            source: player.team === 'white' ? ('B1' as const) : ('F7' as const),
          };
        } finally {
          Math.random = originalRandom;
        }

        function fixedRandom(): number {
          return 0.37;
        }
      },
      { first: FIRST_PLAYER_ID, second: SECOND_PLAYER_ID }
    );

    const deploymentCoinIndex = await advanceToLightCavalry(page, setup);
    await page.evaluate(
      async (input) => {
        const moduleUrl = '/src/shared/api/fake/createFakeGameApi.ts';
        const module: unknown = await import(moduleUrl);
        const api = (module as FakeApiModule).createFakeGameApi(input.playerId);
        const game = await api.getGame(input.gameId);
        const { draft } = await api.saveTurnDraft(input.gameId, {
          action: { cellId: input.source, type: 'deploy' },
          coinIndex: input.coinIndex,
          expectedVersion: game.view.lastEventSequence,
        });

        if (draft === null) {
          throw new Error('Light Cavalry deployment must save a draft.');
        }

        await api.confirmTurnDraft(input.gameId, {
          commandId: crypto.randomUUID(),
          draftId: draft.id,
          expectedVersion: game.view.lastEventSequence,
          revision: draft.revision,
        });
      },
      { ...setup, coinIndex: deploymentCoinIndex }
    );

    const coinIndex = await advanceToLightCavalry(page, setup);
    const actingPage = setup.playerId === FIRST_PLAYER_ID ? page : secondPage;
    const observingPage = actingPage === page ? secondPage : page;
    await actingPage.setViewportSize({ width, height: 900 });

    if (width === 320) {
      await actingPage.emulateMedia({ reducedMotion: 'reduce' });
    }

    await actingPage.goto(`/games/play/${setup.gameId}`);
    await observingPage.goto(`/games/play/${setup.gameId}`);
    const movingUnit = actingPage.locator('[data-unit-id]').filter({
      has: actingPage.getByRole('img', { name: /^lightCavalry на клетке / }),
    });
    const observedUnit = observingPage.locator('[data-unit-id]').filter({
      has: observingPage.getByRole('img', { name: /^lightCavalry на клетке / }),
    });
    const unitId = await movingUnit.getAttribute('data-unit-id');
    let destination = 'D3';
    let targets = ['A1', 'A2', 'B2', 'B3', 'C1', 'C2', 'C3', 'D1', 'D2', 'D3'];

    if (setup.source === 'F7') {
      destination = 'D5';
      targets = ['D5', 'D6', 'D7', 'E5', 'E6', 'E7', 'F5', 'F6', 'G6', 'G7'];
    }

    await openTactic();
    const movementTargets = actingPage.getByRole('button', {
      name: /^Переместить на клетку /,
    });
    expect(
      await movementTargets.evaluateAll((buttons) =>
        buttons
          .map((button) =>
            button
              .getAttribute('aria-label')
              ?.replace('Переместить на клетку ', '')
          )
          .sort()
      )
    ).toEqual(targets);
    await actingPage.screenshot({
      path: testInfo.outputPath('light-cavalry-targets.png'),
      fullPage: true,
    });
    const target = actingPage.getByRole('button', {
      name: `Переместить на клетку ${destination}`,
      exact: true,
    });
    await target.focus();
    await expect(target).toBeFocused();
    await actingPage.keyboard.press('Enter');
    await expect(movingUnit).toHaveAttribute('data-cell-id', destination);
    await expect(observedUnit).toHaveAttribute('data-cell-id', setup.source);
    await expect(
      actingPage.getByRole('button', { name: 'Подтвердить ход' })
    ).toBeEnabled();
    await actingPage.getByRole('button', { name: 'Отменить ход' }).click();
    await expect(movingUnit).toHaveAttribute('data-cell-id', setup.source);

    await openTactic();
    await target.click();
    await expect(
      actingPage.getByRole('button', { name: 'Подтвердить ход' })
    ).toBeEnabled();
    await actingPage.reload();
    await expect(movingUnit).toHaveAttribute('data-cell-id', destination);
    await expect(
      actingPage.getByRole('region', { name: 'Черновик хода' })
    ).toBeVisible();
    await expect(observedUnit).toHaveAttribute('data-cell-id', setup.source);
    await actingPage.getByRole('button', { name: 'Подтвердить ход' }).click();
    await expect(
      actingPage.getByRole('region', { name: 'Черновик хода' })
    ).toHaveCount(0);
    await expect(observedUnit).toHaveAttribute('data-cell-id', destination);

    const history = await page.evaluate(async (input) => {
      const moduleUrl = '/src/shared/api/fake/createFakeGameApi.ts';
      const module: unknown = await import(moduleUrl);
      return (module as FakeApiModule)
        .createFakeGameApi(input.playerId)
        .getGameEvents(input.gameId);
    }, setup);
    const lastEvent = history.events.at(-1);

    if (lastEvent?.type !== 'TurnActionPerformed') {
      throw new Error('The tactic must be recorded in history.');
    }

    expect(lastEvent.payload.action).toEqual({
      maneuvers: [
        { battlefieldUnitId: unitId, cellId: destination, type: 'move' },
      ],
      type: 'tactic',
      unitId: 'lightCavalry',
    });
    await actingPage.getByRole('button', { name: /выполнил тактику/ }).focus();
    await expect(
      actingPage
        .getByRole('dialog', { name: 'Детали хода' })
        .getByText(`${setup.source} → ${destination}`, { exact: true })
    ).toBeVisible();

    async function openTactic(): Promise<void> {
      await actingPage
        .getByRole('button', { name: /^(Жетон |Королевский жетон )/ })
        .nth(coinIndex)
        .click();
      await actingPage
        .getByRole('button', { name: 'Манёвр', exact: true })
        .click();
      await actingPage
        .getByRole('button', { name: 'Тактика', exact: true })
        .click();
      await expect(
        actingPage
          .getByRole('button', { name: /^Переместить на клетку / })
          .first()
      ).toBeVisible();
      await expect(
        actingPage.getByText('Выберите подсвеченную клетку', { exact: true })
      ).toBeVisible();
    }
  });
}

async function advanceToLightCavalry(
  page: Page,
  options: AdvanceOptions
): Promise<number> {
  return page.evaluate(async (input) => {
    const moduleUrl = '/src/shared/api/fake/createFakeGameApi.ts';
    const module: unknown = await import(moduleUrl);
    const { createFakeGameApi } = module as FakeApiModule;

    for (let turn = 0; turn < 80; turn += 1) {
      const current = await createFakeGameApi(input.playerId).getGame(
        input.gameId
      );
      const currentPlayerId = current.view.currentPlayerId;

      if (currentPlayerId === null) {
        throw new Error('The duel must have a current player.');
      }

      const api = createFakeGameApi(currentPlayerId);
      const game = await api.getGame(input.gameId);
      const hand = game.view.battlefield?.playerResources.find(
        (resources) => resources.playerId === currentPlayerId
      )?.hand;
      const coinIndex =
        hand?.findIndex(
          (coin) => coin.kind === 'unit' && coin.unitId === 'lightCavalry'
        ) ?? -1;

      if (currentPlayerId === input.playerId && coinIndex >= 0) {
        return coinIndex;
      }

      await api.passTurn(input.gameId, {
        coinIndex: 0,
        commandId: crypto.randomUUID(),
        expectedVersion: game.view.lastEventSequence,
      });
    }

    throw new Error('No light cavalry coin appeared after 80 turns.');
  }, options);
}

async function signIn(page: Page, email: string): Promise<void> {
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Получить код' }).click();
  await page.getByLabel('Код из письма').fill('123456');
  await page.getByLabel('Код из письма').press('Enter');
  await expect(page).toHaveURL(/\/lobby$/);
}
