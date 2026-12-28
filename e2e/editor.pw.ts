import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const names = ['basics', 'photoshop'].flatMap((file) =>
  [...readFileSync(new URL(`./${file}.ts`, import.meta.url), 'utf8').matchAll(/^scenario\(\s*'([^']+)'/gm)].map((m) => m[1]),
);

for (const name of names) {
  test(name, async ({ page }) => {
    if (name.startsWith('MOBILE')) await page.setViewportSize({ width: 390, height: 900 });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('/');
    await page.locator('.canvas-area').waitFor();
    await page.waitForTimeout(400);
    // The page itself loads the module, so the scenarios share the application's state.
    const problems = await page.evaluate(`import('/e2e/scenarios.ts').then(m => m.runScenario(${JSON.stringify(name)}))`);
    expect(problems).toEqual([]);
    expect(errors).toEqual([]);
  });
}
