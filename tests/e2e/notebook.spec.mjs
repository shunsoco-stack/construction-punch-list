import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const projectName = "凪庭交流室 内装改修";
const projectPath = "/projects/naginiwa";

async function expectNoPageOverflow(page, width = 390) {
  await expect
    .poll(() =>
      page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        layout: document.documentElement.scrollWidth,
      })),
    )
    .toEqual({ viewport: width, layout: width });
}

async function expectTouchTarget(locator) {
  await expect(locator).toBeVisible();
  const bounds = await locator.boundingBox();
  expect(bounds?.width).toBeGreaterThanOrEqual(44);
  expect(bounds?.height).toBeGreaterThanOrEqual(44);
}

async function registerIssue(page, title, submitTwice = false) {
  await page.goto(projectPath + "/issues/new");
  await page.getByLabel("タイトル", { exact: true }).fill(title);
  await page.getByLabel("詳細", { exact: true }).fill("扉を調整し、開閉を再確認する。");
  await page
    .getByRole("combobox", { name: "場所", exact: true })
    .selectOption("naginiwa-lounge-door");
  await page.getByLabel("分類", { exact: true }).fill("建具");
  await page.getByLabel("発見者", { exact: true }).fill("現場確認班");
  await page.getByLabel("是正の担当", { exact: true }).fill("建具班");
  const submit = page.getByRole("button", { name: "指摘を登録する" });
  await expectTouchTarget(submit);
  if (submitTwice) {
    await page
      .locator("form")
      .filter({ has: submit })
      .evaluate((form) => {
        form.requestSubmit();
        form.requestSubmit();
      });
  } else {
    await submit.press("Enter");
  }
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(page).toHaveURL(/\/issues\/[\da-f-]+$/);
  return page.url();
}

async function saveTransition(page, status) {
  const save = page.getByRole("button", { name: "状態を保存" });
  const form = page.locator("form").filter({ has: save });
  await form.getByLabel("変更先").selectOption({ label: status });
  await form.getByLabel("記入者").fill("建具班");
  await save.press("Enter");
  await expectIssueStatus(page, status);
}

async function expectIssueStatus(page, status) {
  await expect(page.locator('main header [aria-live="polite"]')).toContainText(status);
}

test("主要画面はモバイル幅に収まり、表は枠の中でスクロールする", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "今日の手直し" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expectNoPageOverflow(page);

  const skip = page.getByRole("link", { name: "本文へ移動" });
  await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);

  const navigation = page.getByRole("navigation", { name: "メインナビゲーション" });
  const projects = navigation.getByRole("link", { name: "案件", exact: true });
  await expectTouchTarget(projects);
  await projects.click();
  await expect(page.getByRole("heading", { level: 1, name: "案件一覧" })).toBeVisible();
  await expectNoPageOverflow(page);
  await page.getByRole("link", { name: projectName, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: projectName })).toBeVisible();
  await expect(page.getByRole("heading", { name: "場所ツリー" })).toBeVisible();
  await expectNoPageOverflow(page);
  await page.getByRole("link", { name: "指摘一覧", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "指摘一覧" })).toBeVisible();
  await expectNoPageOverflow(page);
  await page.getByRole("link", { name: "提出用一覧" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "是正指示・手直しリスト" }),
  ).toBeVisible();
  const table = page.getByRole("region", { name: "提出用の指摘一覧" });
  await expect(table.getByRole("table")).toBeVisible();
  await expectNoPageOverflow(page);
  await table.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => table.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);

  await navigation.getByRole("link", { name: "残件集計" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "集計" })).toBeVisible();
  await expectNoPageOverflow(page);
  await page.setViewportSize({ width: 375, height: 670 });
  await expectNoPageOverflow(page, 375);
  await navigation.getByRole("link", { name: "バックアップ" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "バックアップ" })).toBeVisible();
  await expectNoPageOverflow(page, 375);
  await navigation.getByRole("link", { name: "このデモ" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "このデモについて" })).toBeVisible();
  await expectNoPageOverflow(page, 375);
});

test("場所を指定した指摘を一度だけ登録し、是正と再確認を保存できる", async ({ page }) => {
  const title = "談話室の扉を再調整";
  const detailUrl = await registerIssue(page, title, true);
  await expect(page.getByText("南棟 / 1階 / 談話室 / 入口", { exact: true })).toBeVisible();
  await expectIssueStatus(page, "未着手");
  await expectNoPageOverflow(page);
  await saveTransition(page, "是正中");
  await saveTransition(page, "是正済み・確認待ち");
  const save = page.getByRole("button", { name: "確認結果を保存" });
  await page.getByRole("combobox", { name: "結果", exact: true }).selectOption({ label: "OK" });
  await page.getByLabel("確認者", { exact: true }).fill("現場確認班");
  await save.press("Enter");
  await expectIssueStatus(page, "確認OK");
  await expect(page.getByText("再確認 OK", { exact: true })).toBeVisible();

  await page.goto(projectPath + "/issues");
  const matchingIssue = page.getByRole("link", { name: new RegExp(title) });
  await expect(matchingIssue).toHaveCount(1);
  await matchingIssue.click();
  await expect(page).toHaveURL(detailUrl);
  await page.reload();
  await expectIssueStatus(page, "確認OK");
});

test("絞り込みが0件でも解除でき、存在しない詳細IDから案件一覧に戻れる", async ({ page }) => {
  await page.goto(projectPath + "/issues");
  await page.getByRole("searchbox", { name: "キーワード" }).fill("一致しない試験用キーワード");
  const resultCount = page.getByRole("heading", { name: /^0 件\s*\/\s*全/ });
  await expect(resultCount).toBeVisible();
  await expect(page.getByText("条件に合う指摘はありません。", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "絞り込みを解除" }).press("Enter");
  await expect(resultCount).toHaveCount(0);
  await expect(page.getByRole("link", { name: /談話室の引戸が戸当たりに干渉/ })).toBeVisible();

  await page.goto("/issues/notebook-unknown-id");
  await expect(page.getByRole("heading", { level: 1, name: "指摘が見つかりません" })).toBeVisible();
  await page.getByRole("link", { name: "案件一覧へ" }).press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "案件一覧" })).toBeVisible();
});

test("読み込めないJSONは既存データを保ち、書き出したバックアップから復元できる", async ({
  page,
}) => {
  const title = "バックアップ往復用の指摘";
  const detailUrl = await registerIssue(page, title);
  await page.goto("/backup");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "バックアップを書き出す（JSON）" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^なおしノート_\d{4}-\d{2}-\d{2}\.json$/);
  const content = await readFile(await download.path());
  expect(JSON.parse(content.toString("utf8")).issues).toEqual(
    expect.arrayContaining([expect.objectContaining({ title })]),
  );

  const input = page.getByLabel("バックアップを読み込む（JSON）");
  await expect(input).toBeEnabled();
  await input.setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"version":1,"projects":[]}'),
  });
  await expect(page.getByRole("main").getByRole("alert")).toContainText("バックアップ");
  await expect(page.getByRole("button", { name: "このデータを復元する" })).toHaveCount(0);
  await page.goto(detailUrl);
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();

  await page.goto("/backup");
  const reset = page.getByRole("button", { name: "既定データに戻す", exact: true });
  const dialog = page.getByRole("dialog", { name: "既定データに戻す" });
  await page.setViewportSize({ width: 390, height: 380 });
  await expect(reset).toBeEnabled();
  await reset.press("Enter");
  await expect(dialog.getByRole("button", { name: "キャンセル" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(reset).toBeFocused();
  await reset.press("Enter");
  await dialog.getByRole("button", { name: "データを消去して戻す" }).click();
  await expect(dialog).not.toBeVisible();
  await page.goto(detailUrl);
  await expect(page.getByRole("heading", { level: 1, name: "指摘が見つかりません" })).toBeVisible();

  await page.goto("/backup");
  await expect(input).toBeEnabled();
  await input.setInputFiles({
    name: download.suggestedFilename(),
    mimeType: "application/json",
    buffer: content,
  });
  await page.getByRole("button", { name: "このデータを復元する" }).click();
  await expect(page.getByText("バックアップを復元しました。", { exact: true })).toBeVisible();
  await page.goto(detailUrl);
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
});

test("壊れた端末データを読み込み直しても元のコピーを上書きしない", async ({ page }) => {
  await page.goto("/backup");
  const exportButton = page.getByRole("button", { name: "バックアップを書き出す（JSON）" });
  await expect(exportButton).toBeEnabled();
  const corruptData = '{"version":1,"projects":[';
  await page.evaluate((data) => localStorage.setItem("cpl:v1", data), corruptData);
  await page.reload();
  await expect(
    page.getByText("端末の記録を読み取れないため、デモデータを表示しています。"),
  ).toBeVisible();
  await expect(exportButton).toBeDisabled();
  expect(await page.evaluate(() => localStorage.getItem("cpl:v1"))).toBe(corruptData);
});

test("端末時計を戻して読み込み直しても登録済みの指摘を保持する", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2025-05-21T09:00:00+09:00"));
  const title = "端末時計の巻き戻り確認用の指摘";
  await registerIssue(page, title);
  const saved = await page.evaluate(() => localStorage.getItem("cpl:v1"));
  expect(JSON.parse(saved).issues).toContainEqual(
    expect.objectContaining({ title, foundDate: "2025-05-21" }),
  );

  await page.clock.setFixedTime(new Date("2025-05-18T09:00:00+09:00"));
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("cpl:v1"))).toBe(saved);
});
