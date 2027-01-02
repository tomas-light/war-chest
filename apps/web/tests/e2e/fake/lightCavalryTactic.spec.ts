import { expect, test } from '@playwright/test';
import { type FakeApiModule, prepareUnitDuel } from './prepareUnitDuel';

test.use({ actionTimeout: 10_000 });

test('keeps the queue below the hand and all tactic targets reachable in landscape', async ({
  context,
  page,
}, testInfo) => {
  const { actingPage, setup, coinIndex } = await prepareUnitDuel({
    context,
    page,
    unitId: 'lightCavalry',
    width: 844,
  });

  await actingPage.setViewportSize({ width: 844, height: 390 });
  await actingPage.goto(`/games/play/${setup.gameId}`);
  const coin = actingPage
    .getByRole('button', { name: /^(Жетон |Королевский жетон )/ })
    .nth(coinIndex);
  const queue = actingPage.getByRole('complementary', {
    name: 'Очередь ходов',
  });
  const coinBottom = await coin.evaluate(
    (button) => button.getBoundingClientRect().bottom
  );
  const queueTop = await queue.evaluate(
    (element) => element.getBoundingClientRect().top
  );

  expect(queueTop).toBeGreaterThan(coinBottom);
  await expect(queue).toBeInViewport({ ratio: 1 });
  expect(
    await actingPage.evaluate(() => document.documentElement.scrollHeight)
  ).toBe(390);
  await actingPage.screenshot({
    animations: 'disabled',
    path: testInfo.outputPath('duel-landscape.png'),
  });

  await coin.click();
  await actingPage.getByRole('button', { name: 'Манёвр', exact: true }).click();
  await actingPage
    .getByRole('button', { name: 'Тактика', exact: true })
    .click();
  const targets = actingPage.getByRole('button', {
    name: /^Переместить на клетку /,
  });
  await expect(targets).toHaveCount(10);

  for (const target of await targets.all()) {
    await target.click({ trial: true });
  }
});

for (const width of [1440, 390, 320]) {
  test(`Light Cavalry tactic highlights radius two and supports private drafts at ${width}px`, async ({
    context,
    page,
  }, testInfo) => {
    test.setTimeout(150_000);
    const { actingPage, observingPage, setup, coinIndex } =
      await prepareUnitDuel({ context, page, unitId: 'lightCavalry', width });

    await actingPage.goto(`/games/play/${setup.gameId}`);
    await observingPage.goto(`/games/play/${setup.gameId}`);
    const movingUnit = actingPage.locator('[data-unit-id]').filter({
      has: actingPage.getByRole('img', {
        name: /^Лёгкая кавалерия на клетке /,
      }),
    });
    const observedUnit = observingPage.locator('[data-unit-id]').filter({
      has: observingPage.getByRole('img', {
        name: /^Лёгкая кавалерия на клетке /,
      }),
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
