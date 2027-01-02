import { expect, test } from '@playwright/test';
import { type FakeApiModule, prepareUnitDuel } from './prepareUnitDuel';

test.use({ actionTimeout: 10_000 });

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
