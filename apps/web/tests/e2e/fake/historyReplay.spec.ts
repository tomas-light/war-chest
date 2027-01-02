import { type Page, expect, test } from '@playwright/test';
import type {
  CreateGameRequest,
  GameResponse,
  JoinGameRequest,
  PassTurnRequest,
  StartGameRequest,
  SurrenderGameRequest,
} from '@war-chest/api-contracts';

interface SetupGameApi {
  createGame(request: CreateGameRequest): Promise<GameResponse>;
  getGame(gameId: string): Promise<GameResponse>;
  joinGame(gameId: string, request: JoinGameRequest): Promise<GameResponse>;
  passTurn(gameId: string, request: PassTurnRequest): Promise<GameResponse>;
  startGame(gameId: string, request: StartGameRequest): Promise<GameResponse>;
  surrenderGame(
    gameId: string,
    request: SurrenderGameRequest
  ): Promise<GameResponse>;
}

interface FakeApiModule {
  createFakeGameApi(this: void, userId: string): SetupGameApi;
}

interface FakeClientModule {
  createFakeGameApiClient(this: void): SetupGameApi;
}

test.use({ hasTouch: true, viewport: { height: 844, width: 390 } });

test.beforeEach(async ({ context, page }) => {
  await context.addInitScript(() => {
    localStorage.setItem(
      'war-chest-dev-backend',
      JSON.stringify({ state: { backend: 'fake' }, version: 0 })
    );
  });
  await page.goto('/');
  await page.getByLabel('Email').fill('archer@example.com');
  await page.getByRole('button', { name: 'Получить код' }).click();
  const code = page.getByLabel('Код из письма');
  await code.fill('123456');
  await code.press('Enter');
  await expect(page).toHaveURL(/\/lobby$/);
});

test('keeps the first completed turn fully visible when the table resizes', async ({
  page,
}) => {
  await openGameWithHistory(page, 1);
  const queue = page.getByRole('complementary', { name: 'Очередь ходов' });
  const turn = queue.getByRole('listitem').getByRole('button');

  for (const viewport of [
    { width: 902, height: 981 },
    { width: 844, height: 390 },
    { width: 841, height: 390 },
    { width: 840, height: 390 },
    { width: 768, height: 1024 },
    { width: 761, height: 981 },
    { width: 760, height: 981 },
    { width: 902, height: 981 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(turn).toBeInViewport({ ratio: 1 });
  }
});

test('touch previews a completed turn before navigation and retains history when the game finishes', async ({
  page,
}) => {
  const gameId = await openGameWithHistory(page, 3);
  const gameHeader = page.locator('header').first();
  await expect(
    gameHeader.locator('[data-team="white"] [role="status"]')
  ).toHaveText('2');
  await expect(
    gameHeader.locator('[data-team="black"] [role="status"]')
  ).toHaveText('2');
  await expect(
    gameHeader.getByRole('button', { name: /Показать другого игрока/ })
  ).toHaveCount(0);
  const queue = page.getByRole('complementary', { name: 'Очередь ходов' });
  const turn = queue.locator('[data-sequence]').first().getByRole('button');
  await turn.tap();
  const detail = page.getByRole('dialog', { name: 'Детали хода' });
  await expect(detail.getByText('Пас', { exact: true })).toBeVisible();
  await expect(detail.getByText('Пас', { exact: true })).toHaveCSS(
    'font-family',
    /"Segoe UI"/
  );
  await expect(detail.getByText('Пас', { exact: true })).toHaveCSS(
    'font-size',
    '16px'
  );
  await page.setViewportSize({ height: 900, width: 1440 });
  await expect(gameHeader.getByText('Archer', { exact: true })).toBeVisible();
  await expect(gameHeader.getByText('Cavalry', { exact: true })).toBeVisible();
  await expect(detail.getByText('Пас', { exact: true })).toHaveCSS(
    'font-family',
    /"Segoe UI"/
  );
  await expect(detail.getByText('Пас', { exact: true })).toHaveCSS(
    'font-size',
    '16px'
  );
  await page.screenshot({
    path: 'test-results/history-pass-detail-1440.png',
    fullPage: true,
  });
  await expect(turn).not.toHaveAttribute('aria-current', 'step');
  await expect(queue.locator('[data-state="idle"]')).toBeVisible();
  await expect(
    queue.getByRole('img', { name: /^Сейчас ходит / })
  ).toBeVisible();
  await page.setViewportSize({ height: 390, width: 844 });
  await detail.getByRole('button', { name: 'Закрыть детали хода' }).tap();
  await expect(detail).toHaveCount(0);
  await turn.tap();
  await expect(
    detail.getByRole('button', { name: 'Показать этот ход' })
  ).toBeInViewport({ ratio: 1 });

  await page.setViewportSize({ height: 844, width: 320 });
  await expect(detail).toBeInViewport({ ratio: 1 });
  await page.screenshot({
    path: 'test-results/history-touch-detail-320.png',
    fullPage: true,
  });
  await detail.getByRole('button', { name: 'Показать этот ход' }).tap();
  await expect(turn).toHaveAttribute('aria-current', 'step');
  await expect(
    page.getByRole('button', { name: 'Проиграть историю до текущего хода' })
  ).toBeVisible();

  await page.evaluate(async (gameId) => {
    const moduleUrl = '/src/shared/api/fake/createFakeGameApiClient.ts';
    const module: unknown = await import(moduleUrl);
    const { createFakeGameApiClient } = module as FakeClientModule;
    const first = createFakeGameApiClient();
    const game = await first.getGame(gameId);
    await first.surrenderGame(gameId, {
      commandId: crypto.randomUUID(),
      expectedVersion: game.view.lastEventSequence,
    });
  }, gameId);

  await expect(queue.getByRole('img', { name: /^Сейчас ходит / })).toHaveCount(
    0
  );
  await expect(turn).toHaveAttribute('aria-current', 'step');
  await page
    .getByRole('button', { name: 'Вернуться к текущему ходу', exact: true })
    .tap();
  await expect(page.getByText('Вы сдались', { exact: true })).toBeVisible();
  await expect(queue).toBeVisible();
  await turn.tap();
  await page
    .getByRole('dialog', { name: 'Детали хода' })
    .getByRole('button', { name: 'Показать этот ход' })
    .tap();
  await expect(turn).toHaveAttribute('aria-current', 'step');
});

async function openGameWithHistory(page: Page, turnCount: number) {
  const gameId = await page.evaluate(async (turnCount) => {
    const moduleUrl = '/src/shared/api/fake/createFakeGameApi.ts';
    const module: unknown = await import(moduleUrl);
    const { createFakeGameApi } = module as FakeApiModule;
    const first = createFakeGameApi('10000000-0000-4000-8000-000000000001');
    const second = createFakeGameApi('10000000-0000-4000-8000-000000000002');
    let game = await first.createGame({
      commandId: crypto.randomUUID(),
      format: 'duel',
    });
    game = await first.joinGame(game.gameId, {
      commandId: crypto.randomUUID(),
      expectedVersion: game.view.lastEventSequence,
      seat: 1,
      team: 'white',
    });
    game = await second.joinGame(game.gameId, {
      commandId: crypto.randomUUID(),
      expectedVersion: game.view.lastEventSequence,
      seat: 1,
      team: 'black',
    });
    game = await first.startGame(game.gameId, {
      commandId: crypto.randomUUID(),
      expectedVersion: game.view.lastEventSequence,
    });

    for (let turn = 0; turn < turnCount; turn += 1) {
      const current = createFakeGameApi(game.view.currentPlayerId ?? '');
      const currentGame = await current.getGame(game.gameId);
      game = await current.passTurn(game.gameId, {
        coinIndex: 0,
        commandId: crypto.randomUUID(),
        expectedVersion: currentGame.view.lastEventSequence,
      });
    }

    return game.gameId;
  }, turnCount);
  await page.goto(`/games/play/${gameId}`);

  return gameId;
}
