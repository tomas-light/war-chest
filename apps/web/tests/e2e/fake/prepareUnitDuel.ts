import { type BrowserContext, type Page, expect } from '@playwright/test';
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

export interface FakeApiModule {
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
  unitId: Options['unitId'];
}

interface Options {
  context: BrowserContext;
  page: Page;
  unitId: 'lightCavalry' | 'mercenary' | 'warriorPriest';
  width: number;
}

export async function prepareDuelForDeployment(options: Options) {
  const { context, page, unitId, width } = options;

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
    async (input) => {
      const moduleUrl = '/src/shared/api/fake/createFakeGameApi.ts';
      const module: unknown = await import(moduleUrl);
      const { createFakeGameApi } = module as FakeApiModule;
      const firstApi = createFakeGameApi(input.first);
      const secondApi = createFakeGameApi(input.second);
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
          player.cardIds.includes(input.unitId)
        );

        if (player === undefined) {
          throw new Error(
            `The deterministic duel must include ${input.unitId}.`
          );
        }

        return {
          gameId: game.gameId,
          unitId: input.unitId,
          playerId: player.id,
          team: player.team,
          source: player.team === 'white' ? ('B1' as const) : ('F7' as const),
        };
      } finally {
        Math.random = originalRandom;
      }

      function fixedRandom(): number {
        return input.unitId === 'warriorPriest' ? 0.77 : 0.37;
      }
    },
    { first: FIRST_PLAYER_ID, second: SECOND_PLAYER_ID, unitId }
  );

  const actingPage = setup.playerId === FIRST_PLAYER_ID ? page : secondPage;
  const observingPage = actingPage === page ? secondPage : page;
  await actingPage.setViewportSize({ width, height: 900 });

  if (width === 320) {
    await actingPage.emulateMedia({ reducedMotion: 'reduce' });
  }

  return { actingPage, observingPage, setup };
}

export async function prepareUnitDuel(options: Options) {
  const { page } = options;
  const { actingPage, observingPage, setup } =
    await prepareDuelForDeployment(options);
  const deploymentCoinIndex = await advanceToUnitCoin(page, setup);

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
        throw new Error(`Deployment of ${input.unitId} must save a draft.`);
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

  const coinIndex = await advanceToUnitCoin(page, setup);

  return { actingPage, observingPage, setup, coinIndex, openManeuver };

  async function openManeuver(): Promise<void> {
    const turnCoinIndex = await advanceToUnitCoin(page, setup);

    await actingPage.goto(`/games/play/${setup.gameId}`);
    await actingPage
      .getByRole('button', { name: /^(Жетон |Королевский жетон )/ })
      .nth(turnCoinIndex)
      .click();
    await actingPage
      .getByRole('button', { name: 'Манёвр', exact: true })
      .click();
  }
}

export async function advanceToUnitCoin(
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
          (coin) => coin.kind === 'unit' && coin.unitId === input.unitId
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

    throw new Error(`No ${input.unitId} coin appeared after 80 turns.`);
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
