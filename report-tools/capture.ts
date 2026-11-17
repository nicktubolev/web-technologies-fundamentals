import { execSync, spawn } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import puppeteer, { type Browser, type Page } from "puppeteer-core";
import { ROOT } from "./blocks.ts";

/**
 * Runs every lab locally and saves the screenshots the reports use into labN/report/assets.
 * Terminal figures are real command output rendered as a terminal window.
 */

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const JSON_HEADER = "-H 'Content-Type: application/json'";

const assets = (dir: string) => {
  const path = join(ROOT, dir, "report", "assets");
  mkdirSync(path, { recursive: true });
  return path;
};

async function startServer(dir: string, command: string, port: number, resetDb?: string) {
  const cwd = join(ROOT, dir);
  if (resetDb) rmSync(join(cwd, resetDb), { force: true });
  const child = spawn("zsh", ["-c", command], { cwd, env: { ...process.env, PORT: String(port) }, stdio: "ignore", detached: true });

  for (let attempt = 0; attempt < 60; attempt += 1) {
    const up = await fetch(`http://localhost:${port}/`).then(
      () => true,
      () => false,
    );
    if (up) break;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  // Seeding (bcrypt for lab 2) finishes right after the port opens.
  await new Promise((resolve) => setTimeout(resolve, 600));
  return () => process.kill(-child.pid!);
}

const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

type Command = { run: string; show?: string };

async function terminal(browser: Browser, dir: string, file: string, commands: Command[], title = "zsh") {
  const cwd = join(ROOT, dir);
  const body = commands
    .map(({ run, show }) => {
      let output: string;
      try {
        output = execSync(run, { cwd, shell: "/bin/zsh", encoding: "utf8" });
      } catch (error) {
        output = (error as { stdout?: string }).stdout ?? String(error);
      }
      const prompt = `<span class="prompt">${escapeHtml(dir)} %</span> <span class="cmd">${escapeHtml(show ?? run)}</span>`;
      return `${prompt}\n${escapeHtml(output.trimEnd())}`;
    })
    .join("\n\n");

  const page = await browser.newPage();
  await page.setViewport({ width: 980, height: 400, deviceScaleFactor: 2 });
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>
    body{margin:0;background:#fff;padding:12px}
    .win{width:940px;border-radius:10px;overflow:hidden;box-shadow:0 2px 10px #0003;background:#1e1e2e}
    .bar{background:#313244;color:#bac2de;font:13px -apple-system,sans-serif;text-align:center;padding:7px;position:relative}
    .dots{position:absolute;left:12px;top:9px}.dots i{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:6px}
    pre{margin:0;padding:14px 16px;color:#cdd6f4;font:13px/1.45 Menlo,monospace;white-space:pre-wrap;word-break:break-all}
    .prompt{color:#a6e3a1}.cmd{color:#f9e2af}
  </style><div class="win"><div class="bar"><span class="dots"><i style="background:#f38ba8"></i><i style="background:#f9e2af"></i><i style="background:#a6e3a1"></i></span>${escapeHtml(title)}</div><pre>${body}</pre></div>`);
  const element = await page.$(".win");
  await element!.screenshot({ path: join(assets(dir), file) });
  await page.close();
  console.log(`  ${dir}/${file}`);
}

async function shot(page: Page, dir: string, file: string) {
  await page.screenshot({ path: join(assets(dir), file) });
  console.log(`  ${dir}/${file}`);
}

async function openPage(browser: Browser, url: string, width = 1100, height = 680) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 2 });
  await page.goto(url, { waitUntil: "networkidle0" });
  return page;
}

async function lab1(browser: Browser) {
  const dir = "lab1-socket-chat";
  const stop = await startServer(dir, "node server.ts", 3201);
  try {
    const join = async (name: string) => {
      const page = await openPage(browser, "http://localhost:3201", 900, 560);
      await page.type("#name", name);
      await page.keyboard.press("Enter");
      await page.waitForSelector("#m:not([disabled])");
      return page;
    };
    const say = async (page: Page, text: string) => {
      await page.type("#m", text);
      await page.keyboard.press("Enter");
      await new Promise((resolve) => setTimeout(resolve, 300));
    };

    const mykola = await join("Микола");
    await shot(mykola, dir, "01-join.png");
    const olena = await join("Олена");
    await say(mykola, "Привіт! Це чат на Socket.IO");
    await say(olena, "Привіт, повідомлення приходить миттєво 👍");
    await say(mykola, "Зараз має прийти автоматичне повідомлення");

    await mykola.waitForSelector("#messages li.auto", { timeout: 30_000 });
    await new Promise((resolve) => setTimeout(resolve, 300));
    await shot(mykola, dir, "02-chat-mykola.png");
    await shot(olena, dir, "03-chat-olena.png");
  } finally {
    stop();
  }
}

async function lab2(browser: Browser) {
  const dir = "lab2-jwt-auth";
  const stop = await startServer(dir, "node server.ts", 3202, "users.db");
  try {
    const page = await openPage(browser, "http://localhost:3202", 1100, 760);
    const fill = async (form: string, username: string, password: string) => {
      await page.$eval(`${form} [name=username]`, (el, v) => ((el as HTMLInputElement).value = v), username);
      await page.$eval(`${form} [name=password]`, (el, v) => ((el as HTMLInputElement).value = v), password);
      await page.click(`${form} button`);
      await new Promise((resolve) => setTimeout(resolve, 500));
    };

    await fill("#register", "ivan", "secret1");
    await shot(page, dir, "01-register.png");
    await fill("#login", "ivan", "secret1");
    await page.click('[data-get="/api/profile"]');
    await new Promise((resolve) => setTimeout(resolve, 400));
    await page.setViewport({ width: 1100, height: 1000, deviceScaleFactor: 2 });
    await shot(page, dir, "02-login-token.png");
    await page.click('[data-get="/api/admin/users"]');
    await new Promise((resolve) => setTimeout(resolve, 400));
    await page.setViewport({ width: 1100, height: 330, deviceScaleFactor: 2 });
    await shot(page, dir, "03-user-forbidden.png");

    await page.click("#logout");
    await fill("#login", "admin", "admin123");
    await page.setViewport({ width: 1100, height: 1500, deviceScaleFactor: 2 });
    await shot(page, dir, "04-admin.png");

    const login = (user: string, password: string) =>
      `curl -s localhost:3202/api/login ${JSON_HEADER} -d '{"username":"${user}","password":"${password}"}' | jq -r .token`;
    await terminal(browser, dir, "05-curl.png", [
      { run: `curl -s localhost:3202/api/profile; echo` },
      { run: `curl -s localhost:3202/api/profile -H 'Authorization: Bearer abc.def.ghi'; echo` },
      { run: `TOKEN=$(${login("ivan", "secret1")}); echo \${TOKEN:0:60}...`, show: `TOKEN=$(${login("ivan", "secret1")})` },
      {
        run: `TOKEN=$(${login("ivan", "secret1")}); curl -s localhost:3202/api/admin/users -H "Authorization: Bearer $TOKEN" -w ' HTTP %{http_code}'; echo`,
        show: `curl -s localhost:3202/api/admin/users -H "Authorization: Bearer $TOKEN" -w ' HTTP %{http_code}'`,
      },
      {
        run: `ADMIN=$(${login("admin", "admin123")}); curl -s localhost:3202/api/admin/users -H "Authorization: Bearer $ADMIN" | jq -c '.users[]'`,
        show: `curl -s localhost:3202/api/admin/users -H "Authorization: Bearer $ADMIN" | jq -c '.users[]'`,
      },
      { run: `sqlite3 -header -column users.db "SELECT id, username, passwordHash, role FROM users"` },
    ]);
  } finally {
    stop();
  }
}

async function lab4(browser: Browser) {
  const dir = "lab4-rest-crud";
  const stop = await startServer(dir, "node server.ts", 3204, "contracts.db");
  try {
    const page = await openPage(browser, "http://localhost:3204", 1100, 640);
    await shot(page, dir, "01-home.png");

    await page.goto("http://localhost:3204/contracts", { waitUntil: "networkidle0" });
    await shot(page, dir, "02-list.png");

    await page.goto("http://localhost:3204/add-contract", { waitUntil: "networkidle0" });
    await page.type("[name=clientCompany]", "Т");
    await page.click("form button");
    await new Promise((resolve) => setTimeout(resolve, 400));
    await shot(page, dir, "03-validation.png");

    await page.$eval("[name=clientCompany]", (el) => ((el as HTMLInputElement).value = "ТОВ «Ромашка»"));
    await page.select("[name=contractType]", "Оренди");
    await page.$eval("[name=startDate]", (el) => ((el as HTMLInputElement).value = "2026-12-01"));
    await page.$eval("[name=endDate]", (el) => ((el as HTMLInputElement).value = "2027-11-30"));
    await shot(page, dir, "04-add.png");
    await Promise.all([page.waitForNavigation(), page.click("form button")]);
    await shot(page, dir, "05-list-after-add.png");

    await page.goto("http://localhost:3204/edit/8", { waitUntil: "networkidle0" });
    await page.$eval("[name=endDate]", (el) => ((el as HTMLInputElement).value = "2028-11-30"));
    await shot(page, dir, "06-edit.png");
    await Promise.all([page.waitForNavigation(), page.click("form button")]);

    page.once("dialog", (dialog) => void dialog.accept());
    await page.click('[data-delete="7"]');
    await new Promise((resolve) => setTimeout(resolve, 500));
    await shot(page, dir, "07-delete.png");

    const api = "localhost:3204/api/contracts";
    await terminal(browser, dir, "08-api.png", [
      { run: `curl -s ${api} | jq -c '.[] | {id, clientCompany, contractType, startDate, endDate}'` },
      { run: `curl -s ${api}/2 | jq -c` },
      { run: `curl -s -X POST ${api} ${JSON_HEADER} -d '{"clientCompany":"ТОВ «Альфа»","contractType":"Підряду","startDate":"2026-12-01","endDate":"2027-06-01"}' -w ' HTTP %{http_code}'; echo` },
      { run: `curl -s -X PUT ${api}/9 ${JSON_HEADER} -d '{"clientCompany":"ТОВ «Альфа-Буд»","contractType":"Підряду","startDate":"2026-12-01","endDate":"2027-12-01"}' | jq -c` },
      { run: `curl -s -X DELETE ${api}/9 -w ' HTTP %{http_code}'; echo` },
      { run: `curl -s ${api}/9 -w ' HTTP %{http_code}'; echo` },
      { run: `curl -s -X POST ${api} ${JSON_HEADER} -d '{"clientCompany":"А","contractType":"Позики","startDate":"2026-01-01","endDate":"2025-01-01"}' -w ' HTTP %{http_code}'; echo` },
    ]);
  } finally {
    stop();
  }
}

async function lab5(browser: Browser) {
  const dir = "lab5-fastapi";
  const stop = await startServer(dir, ".venv/bin/uvicorn main:app --port $PORT", 8205, "contracts.db");
  try {
    const page = await openPage(browser, "http://localhost:8205/docs", 1100, 900);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await shot(page, dir, "01-swagger.png");

    await page.click("#operations-default-get_contract_api_contracts__contract_id__get button.opblock-summary-control");
    await page.waitForSelector(".try-out__btn");
    await page.click(".try-out__btn");
    await page.type("input[placeholder='contract_id']", "3");
    await page.click(".execute");
    await page.waitForSelector(".live-responses-table");
    await new Promise((resolve) => setTimeout(resolve, 500));
    // Crop from the operation header down to the live response, leaving out the static schema examples.
    const clip = await page.$eval("#operations-default-get_contract_api_contracts__contract_id__get", (el) => {
      const top = el.getBoundingClientRect();
      const bottom = el.querySelector(".live-responses-table")!.getBoundingClientRect();
      return { x: top.left, y: top.top + window.scrollY, width: top.width, height: bottom.bottom - top.top };
    });
    await page.screenshot({ path: join(assets(dir), "02-swagger-get.png"), clip, captureBeyondViewport: true });
    console.log(`  ${dir}/02-swagger-get.png`);

    const api = "localhost:8205/api/contracts";
    await terminal(browser, dir, "03-api.png", [
      { run: `curl -s localhost:8205/` },
      { run: `curl -s ${api} | jq -c '.[]'` },
      { run: `curl -s ${api}/3 | jq -c` },
      { run: `curl -s -X POST ${api} ${JSON_HEADER} -d '{"client_company":"ТОВ «Ромашка»","contract_type":"Оренди","start_date":"2026-12-01","end_date":"2027-11-30"}' -w ' HTTP %{http_code}'; echo` },
      { run: `curl -s -X PUT ${api}/8 ${JSON_HEADER} -d '{"client_company":"ТОВ «Ромашка»","contract_type":"Оренди","start_date":"2026-12-01","end_date":"2028-11-30"}' | jq -c` },
      { run: `curl -s -X DELETE ${api}/8 -w ' HTTP %{http_code}'; echo` },
      { run: `curl -s ${api}/8 -w ' HTTP %{http_code}'; echo` },
      { run: `curl -s -X POST ${api} ${JSON_HEADER} -d '{"client_company":"ТОВ «Бета»","contract_type":"Позики","start_date":"2026-01-01","end_date":"2025-01-01"}' | jq -c '.detail[] | {loc, msg}'` },
    ]);
  } finally {
    stop();
  }
}

async function lab6(browser: Browser) {
  const dir = "lab6-mcp-server";
  rmSync(join(ROOT, dir, "contracts.db"), { force: true });
  await terminal(browser, dir, "01-check-tools.png", [{ run: ".venv/bin/python check_tools.py 2>/dev/null", show: ".venv/bin/python check_tools.py" }]);
  rmSync(join(ROOT, dir, "contracts.db"), { force: true });
}

const SCENARIOS: Record<number, (browser: Browser) => Promise<void>> = { 1: lab1, 2: lab2, 4: lab4, 5: lab5, 6: lab6 };

const only = process.argv.slice(2).map(Number);
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
try {
  for (const [number, scenario] of Object.entries(SCENARIOS)) {
    if (only.length > 0 && !only.includes(Number(number))) continue;
    console.log(`ЛР${number}`);
    await scenario(browser);
  }
} finally {
  await browser.close();
}
