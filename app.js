const STORAGE_KEY = "shrimp-journal.entries.v1";
const SETTINGS_KEY = "shrimp-journal.settings.v1";
const BACKUP_SHEET_URL = "https://docs.google.com/spreadsheets/d/15Lmy1CxmJ8lcHzxhNwmU4Pq0Sf2ksF-5FYPrFc8JtTU/edit";
const DEFAULT_BACKUP_URL = "https://script.google.com/macros/s/AKfycbyB5l_tcEo7AcSvFSlRPg4LGyZPY4XtLNX1xm5Ok24aR8NP4u4acHVRLp83iwdViwpF/exec";

const $ = (id) => document.getElementById(id);
const todayIso = () => new Date().toISOString().slice(0, 10);
const formatDate = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("ja-JP", {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  weekday: "short"
});

let entries = loadEntries();
let settings = loadSettings();

const fields = {
  entryDate: $("entryDate"),
  temperature: $("temperature"),
  topOff: $("topOff"),
  waterChange: $("waterChange"),
  memo: $("memo"),
  backupUrl: $("backupUrl")
};

init();

function init() {
  $("todayDate").textContent = new Date().toLocaleDateString("ja-JP", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long"
  });
  fields.entryDate.value = todayIso();
  fields.backupUrl.value = settings.backupUrl || DEFAULT_BACKUP_URL;
  hydrateForm(todayIso());
  bindEvents();
  render();
  registerServiceWorker();
}

function bindEvents() {
  $("entryForm").addEventListener("submit", saveEntry);
  $("todayButton").addEventListener("click", () => {
    fields.entryDate.value = todayIso();
    hydrateForm(todayIso());
  });
  fields.entryDate.addEventListener("change", () => hydrateForm(fields.entryDate.value));
  $("makePromptButton").addEventListener("click", () => {
    $("promptOutput").value = buildPrompt();
  });
  $("copyPromptButton").addEventListener("click", copyPrompt);
  $("exportJsonButton").addEventListener("click", exportJson);
  $("saveBackupUrlButton").addEventListener("click", saveBackupUrl);
  $("backupButton").addEventListener("click", backupToSheet);
  $("openSheetButton").addEventListener("click", () => window.open(BACKUP_SHEET_URL, "_blank", "noopener"));
  $("clearButton").addEventListener("click", clearEntries);
}

function loadEntries() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
  } catch {
    return {};
  }
}

function persistSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function numberValue(input) {
  if (input.value === "") return null;
  const value = Number(input.value);
  return Number.isFinite(value) ? value : null;
}

function saveEntry(event) {
  event.preventDefault();
  const entry = {
    date: fields.entryDate.value,
    temperature: numberValue(fields.temperature),
    topOff: fields.topOff.checked,
    waterChange: fields.waterChange.checked,
    memo: fields.memo.value.trim(),
    updatedAt: new Date().toISOString()
  };

  entries = entries
    .filter((item) => item.date !== entry.date)
    .concat(entry)
    .sort((a, b) => a.date.localeCompare(b.date));

  persist();
  render();
  $("promptOutput").value = buildPrompt();
  setBackupStatus("端末に保存しました。必要ならスプシへバックアップできます。");
  if (fields.backupUrl.value.trim() || settings.backupUrl || DEFAULT_BACKUP_URL) backupToSheet();
}

function hydrateForm(date) {
  const entry = entries.find((item) => item.date === date);
  fields.temperature.value = entry?.temperature ?? "";
  fields.topOff.checked = Boolean(entry?.topOff);
  fields.waterChange.checked = Boolean(entry?.waterChange);
  fields.memo.value = entry?.memo ?? "";
}

function render() {
  const latest = entries[entries.length - 1] || null;
  $("latestStatus").textContent = latest ? formatDate(latest.date) : "未記録";
  $("latestTemp").textContent = latest?.temperature == null ? "--" : `${latest.temperature}℃`;
  $("latestTopOff").textContent = latest ? yesNo(latest.topOff) : "--";
  $("latestWaterChange").textContent = latest ? yesNo(latest.waterChange) : "--";
  renderHistory();
}

function renderHistory() {
  const container = $("historyList");
  if (!entries.length) {
    container.innerHTML = '<p class="empty">まだ日誌がありません。</p>';
    return;
  }

  container.innerHTML = entries.slice().reverse().map((entry) => `
    <article class="history-card">
      <div class="history-card-header">
        <h3>${formatDate(entry.date)}</h3>
        <button class="secondary-button" type="button" data-edit="${entry.date}">編集</button>
      </div>
      <div class="history-stats">
        <span>水温 ${entry.temperature == null ? "--" : `${entry.temperature}℃`}</span>
        <span>足し水 ${yesNo(entry.topOff)}</span>
        <span>水換え ${yesNo(entry.waterChange)}</span>
      </div>
      ${entry.memo ? `<p class="history-memo">${escapeHtml(entry.memo)}</p>` : ""}
    </article>
  `).join("");

  container.querySelectorAll("[data-edit]").forEach((button) => {
    button.addEventListener("click", () => {
      fields.entryDate.value = button.dataset.edit;
      hydrateForm(button.dataset.edit);
      $("entryHeading").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
}

function buildPrompt() {
  const sorted = entries.slice().sort((a, b) => a.date.localeCompare(b.date));
  const latest = sorted[sorted.length - 1];
  const recent = sorted.slice(-14);

  if (!sorted.length) {
    return "まだ日誌がありません。日付、水温、足し水、水換え、メモを保存してから生成してください。";
  }

  const lines = [
    "チェリーシュリンプ飼育の状況を見て、今日の管理アドバイスをください。",
    "",
    "前提:",
    "- 30cmキューブ水槽",
    "- 底面フィルター",
    "- Hygger照明",
    "- ウィローモス、ニューラージパールグラスあり",
    "- 抱卵個体あり",
    "- 水温目安は24〜26℃",
    "",
    "最新記録:",
    formatEntry(latest),
    "",
    `直近${recent.length}件の日誌:`,
    ...recent.map(formatEntry),
    "",
    "見てほしいこと:",
    "- 餌を与えるべきか",
    "- 水換えや足し水の判断",
    "- 抱卵個体や稚エビの観察ポイント",
    "- 異常の兆候がありそうか",
    "- 明日までにやること"
  ];

  return lines.join("\n");
}

function formatEntry(entry) {
  return [
    `- ${formatDate(entry.date)}`,
    `  水温: ${entry.temperature == null ? "未入力" : `${entry.temperature}℃`}`,
    `  足し水: ${yesNo(entry.topOff)}`,
    `  水換え: ${yesNo(entry.waterChange)}`,
    `  メモ: ${entry.memo || "なし"}`
  ].join("\n");
}

async function copyPrompt() {
  const output = $("promptOutput");
  if (!output.value) output.value = buildPrompt();

  try {
    await navigator.clipboard.writeText(output.value);
    $("copyPromptButton").textContent = "コピー済み";
    setTimeout(() => {
      $("copyPromptButton").textContent = "コピー";
    }, 1200);
  } catch {
    output.focus();
    output.select();
    document.execCommand("copy");
  }
}

function saveBackupUrl() {
  settings = {
    ...settings,
    backupUrl: fields.backupUrl.value.trim()
  };
  persistSettings();
  setBackupStatus(settings.backupUrl ? "バックアップURLを保存しました。" : "バックアップURLを空にしました。");
}

async function backupToSheet() {
  const backupUrl = fields.backupUrl.value.trim() || settings.backupUrl || DEFAULT_BACKUP_URL;
  if (!backupUrl) {
    setBackupStatus("先にApps Script WebアプリURLを入力してください。", true);
    return;
  }
  if (!entries.length) {
    setBackupStatus("バックアップする日誌がありません。", true);
    return;
  }

  settings = { ...settings, backupUrl };
  persistSettings();
  setBackupStatus("スプシへ送信中...");

  const payload = {
    source: "shrimp-journal",
    sentAt: new Date().toISOString(),
    entries
  };

  try {
    await fetch(backupUrl, {
      method: "POST",
      mode: "no-cors",
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: JSON.stringify(payload)
    });
    settings.lastBackupAt = new Date().toISOString();
    persistSettings();
    setBackupStatus("送信しました。スプシ側で反映を確認してください。");
  } catch {
    setBackupStatus("送信に失敗しました。URLや通信状態を確認してください。", true);
  }
}

function setBackupStatus(message, isError = false) {
  const status = $("backupStatus");
  status.textContent = message;
  status.classList.toggle("error", isError);
}

function exportJson() {
  const blob = new Blob([JSON.stringify(entries, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `shrimp-journal-${todayIso()}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function clearEntries() {
  if (!confirm("すべての日誌を削除しますか？")) return;
  entries = [];
  persist();
  hydrateForm(todayIso());
  $("promptOutput").value = "";
  render();
}

function yesNo(value) {
  return value ? "あり" : "なし";
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
  }
}
