// GluCopilot Scriptable widget — paste into a new Scriptable script named "GluCopilot".
// Fetches the live glucose state and renders a home-screen widget (refresh controlled by iOS).
// Tap the widget to open the full dashboard.

const LIVE_URL = "https://raw.githubusercontent.com/josephghaly7/glucopilot/main/glucopilot-live.json";
const DASH_URL = "https://josephghaly7.github.io/glucopilot/";
const CACHE_FILE = "glucopilot-cache.json";

function cachePath() {
  const fm = FileManager.local();
  return fm.joinPath(fm.documentsDirectory(), CACHE_FILE);
}

function loadCache() {
  try {
    const fm = FileManager.local();
    const p = cachePath();
    if (fm.fileExists(p)) return JSON.parse(fm.readString(p));
  } catch (e) {}
  return null;
}

function saveCache(st) {
  try {
    const fm = FileManager.local();
    fm.writeString(cachePath(), JSON.stringify({
      current: st.current,
      forecast: st.forecast,
      trend_arrow: st.trend_arrow,
      stale: st.stale,
      server_time: st.server_time,
    }));
  } catch (e) {}
}

async function fetchState() {
  const liveReq = new Request(LIVE_URL + "?t=" + Date.now());
  liveReq.timeoutInterval = 10;
  const live = await liveReq.loadJSON();
  if (!live || !live.api_base) throw new Error("no api_base");
  const stReq = new Request(String(live.api_base).replace(/\/+$/, "") + "/api/state");
  stReq.timeoutInterval = 10;
  const st = await stReq.loadJSON();
  if (!st || !st.ok) throw new Error("bad state");
  return st;
}

function ago(sec) {
  if (sec < 60) return Math.max(0, Math.round(sec)) + "s ago";
  const m = Math.round(sec / 60);
  if (m < 90) return m + "m ago";
  return Math.floor(m / 60) + "h " + (m % 60) + "m ago";
}

(async () => {
  let st = null;
  let err = null;
  try {
    st = await fetchState();
    saveCache(st);
  } catch (e) {
    err = e;
    st = loadCache();
  }

  const w = new ListWidget();
  w.backgroundColor = new Color("#0b0f14");
  w.setPadding(12, 14, 12, 14);
  w.url = DASH_URL;
  w.refreshAfterDate = new Date(Date.now() + 5 * 60 * 1000);

  const head = w.addText("GluCopilot");
  head.font = Font.boldSystemFont(12);
  head.textColor = new Color("#8ea0ad");
  w.addSpacer(4);

  const cur = st && st.current ? st.current.value : null;
  const pred = (st && st.forecast && st.forecast.pred) || {};
  const f45 = pred["45"] !== undefined ? pred["45"] : pred[45];
  const arrow = (st && st.trend_arrow) || "";
  const isStale = !st || st.stale || !!err;

  if (cur === null || cur === undefined) {
    const off = w.addText("offline");
    off.font = Font.boldSystemFont(28);
    off.textColor = new Color("#ff5d5d");
    const hint = w.addText("Tap to open dashboard");
    hint.font = Font.systemFont(11);
    hint.textColor = new Color("#8ea0ad");
  } else {
    const row = w.addStack();
    row.centerAlignContent();
    const val = row.addText(String(Math.round(cur)));
    val.font = Font.boldSystemFont(34);
    val.textColor = cur >= 180 ? new Color("#ff5d5d") : new Color("#35d0ba");
    const unit = row.addText(" mg/dL " + arrow);
    unit.font = Font.systemFont(12);
    unit.textColor = new Color("#8ea0ad");
    w.addSpacer(4);

    const fc = w.addText("45m: " + (f45 !== undefined && f45 !== null ? Math.round(f45) : "--") + " mg/dL");
    fc.font = Font.semiboldSystemFont(13);
    fc.textColor = new Color("#5eb4ff");

    const foot = w.addText(
      isStale
        ? "stale / offline"
        : "updated " + ago(Math.max(0, (st.server_time || 0) - (st.current.ts || 0)))
    );
    foot.font = Font.systemFont(10);
    foot.textColor = new Color("#6c7d8a");
  }

  if (config.runsInWidget) {
    Script.setWidget(w);
  } else {
    await w.presentMedium();
  }
  Script.complete();
})();
