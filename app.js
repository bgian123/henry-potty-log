(function () {
  "use strict";
  const { WORKER_URL, CAPTURE_TOKEN } = window.APP_CONFIG;
  const { GREEN, PLANTER, WALL_A, WALL_B, WALL_C } = window.SiteShapes;
  const { isInsideGreen } = window.SiteGeometryHelpers;
  const RAD = Math.PI / 180;
  const QUEUE_KEY = "henryPottyQueue";

  const svg = document.getElementById("site");
  const hint = document.getElementById("hint");
  const toast = document.getElementById("toast");
  const sunreadout = document.getElementById("sunreadout");
  const countOut = document.getElementById("countOut");

  const backdrop = document.getElementById("backdrop");
  const sheet = document.getElementById("sheet");
  const sheetClose = document.getElementById("sheetClose");
  const sheetStatus = document.getElementById("sheetStatus");
  const confirmEl = document.getElementById("confirm");
  const confirmDetail = document.getElementById("confirmDetail");
  const confirmDone = document.getElementById("confirmDone");

  // ---------- static site rendering (rotated to fill a portrait screen) ----------
  function edgeVec(poly, i) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    return [b[0] - a[0], b[1] - a[1]];
  }
  let longestLen = 0, longVec = [1, 0];
  for (let i = 0; i < GREEN.length; i++) {
    const v = edgeVec(GREEN, i), len = Math.hypot(v[0], v[1]);
    if (len > longestLen) { longestLen = len; longVec = v; }
  }
  const ROT = Math.atan2(longVec[0], longVec[1]);

  function rotate(p, angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
  }
  function toScreen(p) {
    const r = rotate(p, ROT);
    return [r[0], -r[1]];
  }
  function fromScreen(sp) {
    return rotate([sp[0], -sp[1]], -ROT);
  }

  const boundsPts = GREEN.concat(WALL_A, WALL_B, WALL_C).map((p) => rotate(p, ROT));
  const xs = boundsPts.map((p) => p[0]), ys = boundsPts.map((p) => p[1]);
  const PAD = 2.4;
  const minX = Math.min(...xs) - PAD, maxX = Math.max(...xs) + PAD;
  const minY = Math.min(...ys) - PAD, maxY = Math.max(...ys) + PAD;
  const vbW = maxX - minX, vbH = maxY - minY;
  const vbX = minX, vbY = -maxY;
  svg.setAttribute("viewBox", `${vbX} ${vbY} ${vbW} ${vbH}`);
  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");

  function pathFrom(poly) {
    if (!poly || poly.length === 0) return "";
    return "M " + poly.map(toScreen).map((p) => p[0].toFixed(3) + "," + p[1].toFixed(3)).join(" L ") + " Z";
  }
  const strokeW = Math.max(vbW, vbH) / 260;

  svg.innerHTML = `
    <defs>
      <clipPath id="greenClip"><path d="${pathFrom(GREEN)}"/></clipPath>
    </defs>
    <rect x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" fill="var(--paper)"/>
    <path d="${pathFrom(GREEN)}" fill="var(--turf)" stroke="var(--turf-line)" stroke-width="${strokeW}"/>
    <g clip-path="url(#greenClip)">
      <path id="shadowA" fill="var(--shadow-fill)"/>
      <path id="shadowB" fill="var(--shadow-fill)"/>
      <path id="shadowC" fill="var(--shadow-fill)"/>
      <path id="shadowP" fill="var(--shadow-fill)"/>
      <rect id="nightOverlay" x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" fill="var(--shadow-fill)" opacity="0"/>
    </g>
    <path d="${pathFrom(PLANTER)}" fill="var(--concrete)" stroke="var(--concrete-line)" stroke-width="${strokeW * 0.7}"/>
    <circle cx="${toScreen([PLANTER.reduce((s, p) => s + p[0], 0) / 4, PLANTER.reduce((s, p) => s + p[1], 0) / 4])[0]}"
      cy="${toScreen([PLANTER.reduce((s, p) => s + p[0], 0) / 4, PLANTER.reduce((s, p) => s + p[1], 0) / 4])[1]}"
      r="${Math.max(vbW, vbH) / 34}" fill="var(--turf-deep)" opacity="0.35"/>
    <line x1="${toScreen(WALL_A[0])[0]}" y1="${toScreen(WALL_A[0])[1]}" x2="${toScreen(WALL_A[1])[0]}" y2="${toScreen(WALL_A[1])[1]}"
      stroke="var(--concrete-line)" stroke-width="${strokeW * 2.6}" stroke-linecap="round"/>
    <line x1="${toScreen(WALL_B[0])[0]}" y1="${toScreen(WALL_B[0])[1]}" x2="${toScreen(WALL_B[1])[0]}" y2="${toScreen(WALL_B[1])[1]}"
      stroke="var(--concrete-line)" stroke-width="${strokeW * 2.6}" stroke-linecap="round"/>
    <line x1="${toScreen(WALL_C[0])[0]}" y1="${toScreen(WALL_C[0])[1]}" x2="${toScreen(WALL_C[1])[0]}" y2="${toScreen(WALL_C[1])[1]}"
      stroke="var(--concrete-line)" stroke-width="${strokeW * 2.6}" stroke-linecap="round"/>
    <g id="mapCompass"></g>
    <g id="pinLayer"></g>
  `;

  (function () {
    const northDir = toScreen([0, 1]);
    const mag = Math.hypot(northDir[0], northDir[1]);
    const ux = northDir[0] / mag, uy = northDir[1] / mag;
    const acx = vbX + vbW * 0.1, acy = vbY + vbH * 0.08, alen = Math.max(vbW, vbH) * 0.045;
    const tipX = acx + ux * alen, tipY = acy + uy * alen;
    const tailX = acx - ux * alen * 0.5, tailY = acy - uy * alen * 0.5;
    document.getElementById("mapCompass").innerHTML = `
      <line x1="${tailX}" y1="${tailY}" x2="${tipX}" y2="${tipY}" stroke="var(--ink)" stroke-width="${strokeW * 0.8}"/>
      <circle cx="${tipX}" cy="${tipY}" r="${alen * 0.16}" fill="var(--ink)"/>
      <text x="${tipX + ux * alen * 0.35}" y="${tipY + uy * alen * 0.35}" text-anchor="middle" dominant-baseline="middle"
        font-size="${alen * 0.55}" font-family="ui-monospace,monospace" font-weight="700" fill="var(--ink)">N</text>
    `;
  })();

  const shadowAEl = document.getElementById("shadowA");
  const shadowBEl = document.getElementById("shadowB");
  const shadowCEl = document.getElementById("shadowC");
  const shadowPEl = document.getElementById("shadowP");
  const nightOverlay = document.getElementById("nightOverlay");
  const pinLayer = document.getElementById("pinLayer");

  // ---------- live sun/shadow state, pulled from the Worker (it holds the real solar math) ----------
  async function refreshState() {
    try {
      const res = await fetch(`${WORKER_URL}/state`);
      const state = await res.json();
      if (state.isNight) {
        shadowAEl.setAttribute("d", ""); shadowBEl.setAttribute("d", "");
        shadowCEl.setAttribute("d", ""); shadowPEl.setAttribute("d", "");
        nightOverlay.setAttribute("opacity", "0.85");
        sunreadout.innerHTML = `<span class="pill">🌙 sun below horizon</span>`;
      } else {
        nightOverlay.setAttribute("opacity", "0");
        shadowAEl.setAttribute("d", pathFrom(state.polys.wallA));
        shadowBEl.setAttribute("d", pathFrom(state.polys.wallB));
        shadowCEl.setAttribute("d", pathFrom(state.polys.wallC));
        shadowPEl.setAttribute("d", pathFrom(state.polys.planter));
        const pct = state.shadePct;
        sunreadout.innerHTML = `
          <span class="pill warm">☀️ alt ${state.sun.altitudeDeg.toFixed(0)}°</span>
          <span class="pill">${pct === null || pct === undefined ? "—" : Math.round(pct) + "% shaded"}</span>
        `;
      }
    } catch (err) {
      sunreadout.innerHTML = `<span class="pill warn">⚠️ can't reach server — check connection</span>`;
    }
  }
  refreshState();
  setInterval(refreshState, 20000);

  async function refreshCount() {
    try {
      const res = await fetch(`${WORKER_URL}/count`);
      const d = await res.json();
      countOut.textContent = `${d.count} logged`;
    } catch (err) {
      countOut.textContent = "";
    }
  }
  refreshCount();

  // ---------- offline-safe queue ----------
  function loadQueue() {
    try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]"); } catch { return []; }
  }
  function saveQueue(q) { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); }

  async function submitLog(payload) {
    const res = await fetch(`${WORKER_URL}/log`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Capture-Token": CAPTURE_TOKEN },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw Object.assign(new Error(data.error || "Save failed."), { recoverable: false });
    return data;
  }

  async function flushQueue() {
    const q = loadQueue();
    if (!q.length) return;
    const remaining = [];
    for (const item of q) {
      try { await submitLog(item); }
      catch (err) { remaining.push(item); }
    }
    saveQueue(remaining);
    if (remaining.length !== q.length) refreshCount();
  }
  flushQueue();
  window.addEventListener("online", flushQueue);

  // ---------- tap-to-log flow ----------
  let pendingXY = null;

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 2200);
  }

  function screenToXY(evt) {
    const pt = svg.createSVGPoint();
    const touch = evt.touches && evt.touches[0] ? evt.touches[0] : evt;
    pt.x = touch.clientX; pt.y = touch.clientY;
    const svgPt = pt.matrixTransform(svg.getScreenCTM().inverse());
    return fromScreen([svgPt.x, svgPt.y]);
  }

  function placePin(xy) {
    const s = toScreen(xy);
    pinLayer.innerHTML = `
      <circle cx="${s[0]}" cy="${s[1]}" r="${Math.max(vbW, vbH) / 55}" fill="#fff" stroke="var(--ink)" stroke-width="${strokeW * 0.6}"/>
      <circle cx="${s[0]}" cy="${s[1]}" r="${Math.max(vbW, vbH) / 130}" fill="var(--danger)"/>
    `;
  }
  function clearPin() { pinLayer.innerHTML = ""; }

  function openSheet() {
    backdrop.classList.add("show");
    sheet.classList.add("show");
    sheetStatus.textContent = "";
    sheetStatus.classList.remove("err");
    document.querySelectorAll(".gapbtn").forEach((b) => { b.disabled = false; b.classList.remove("picked"); });
  }
  function closeSheet() {
    backdrop.classList.remove("show");
    sheet.classList.remove("show");
  }

  svg.addEventListener("click", (evt) => {
    const xy = screenToXY(evt);
    if (!isInsideGreen(xy)) {
      showToast("Tap inside the green, please.");
      return;
    }
    pendingXY = xy;
    placePin(xy);
    hint.style.display = "none";
    openSheet();
  });

  sheetClose.addEventListener("click", () => {
    closeSheet();
    clearPin();
    pendingXY = null;
    hint.style.display = "";
  });
  backdrop.addEventListener("click", () => sheetClose.click());

  document.querySelectorAll(".gapbtn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!pendingXY) return;
      document.querySelectorAll(".gapbtn").forEach((b) => (b.disabled = true));
      btn.classList.add("picked");
      sheetStatus.textContent = "Saving…";
      sheetStatus.classList.remove("err");
      const payload = { x_m: pendingXY[0], y_m: pendingXY[1], gap: btn.dataset.gap };
      try {
        const data = await submitLog(payload);
        closeSheet();
        showConfirm(data.summary, false);
        refreshCount();
      } catch (err) {
        if (err.recoverable === false) {
          // a real validation error (outside green, bad answer) — let them retry the same tap
          sheetStatus.textContent = err.message;
          sheetStatus.classList.add("err");
          document.querySelectorAll(".gapbtn").forEach((b) => (b.disabled = false));
          btn.classList.remove("picked");
        } else {
          // network failure — queue it locally so nothing is lost, confirm anyway
          const q = loadQueue();
          q.push(payload);
          saveQueue(q);
          closeSheet();
          showConfirm(null, true);
        }
      }
    });
  });

  function showConfirm(summary, queuedOffline) {
    let detail = "";
    if (queuedOffline) {
      detail = "No connection right now — saved on this phone and will upload automatically once you're back online.";
    } else if (summary) {
      const parts = [`Logged at ${summary.timeLocal}`, summary.inShade ? "in shade" : "in full sun"];
      detail = parts.join(" · ") + " · weather details will be added when you next sync.";
    }
    confirmDetail.textContent = detail;
    confirmEl.classList.add("show");
  }
  confirmDone.addEventListener("click", () => {
    confirmEl.classList.remove("show");
    clearPin();
    pendingXY = null;
    hint.style.display = "";
  });
})();
