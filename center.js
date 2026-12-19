(function initAWAExtension() {
  if (window.self !== window.top && !location.pathname.includes('/control-center') && !location.pathname.includes('/community-giveaways') && !location.pathname.includes('/ucf/show')) return;
  function injectScript(fileName) {
    const s = document.createElement('script');
    s.src = chrome.runtime.getURL(fileName);
    s.onload = () => s.remove();
    (document.head || document.documentElement).appendChild(s);}
  injectScript('var.js');
  const collected = {
    arp_tier: 0, arp_balance: 0, arp_lifetime: 0,
    has_epsilon_rewards: false, epsilon_balance: 0,
    bonusCalendarArp: 0, artifactLangDiscount: 0,
    fragment_balance: 0, arpMultiplier: 1,
    monthly_logins: {}, consecutive_logins: {},
    user_username: ''};
  window.addEventListener('message', (ev) => {
    const msg = ev.data;
    if (!msg || msg.type !== 'AWA_IFRAME_BRIDGE') return;
    const g = msg.detail || {};
    collected.monthly_logins = Object.keys(g.monthly_logins || {}).length ? g.monthly_logins : collected.monthly_logins;
    collected.consecutive_logins = Object.keys(g.consecutive_logins || {}).length ? g.consecutive_logins : collected.consecutive_logins;
    collected.userActiveArtifacts = Object.keys(g.userActiveArtifacts || {}).length ? g.userActiveArtifacts : collected.userActiveArtifacts;
    collected.giveawayKeys = (Array.isArray(g.giveawayKeys) && g.giveawayKeys.length) ? g.giveawayKeys : collected.giveawayKeys;
    collected.user_username = g.user_username || collected.user_username;
    window.monthly_logins = collected.monthly_logins;
    window.consecutive_logins = collected.consecutive_logins;
    window.giveawayKeys = collected.giveawayKeys;
    window.user_username = collected.user_username;});
  document.addEventListener('AWA_GLOBALS_READY', (e) => {
    const g = e.detail || {};
    Object.assign(collected, g);
    window.arp_tier = g.arp_tier;
    window.arp_balance = g.arp_balance;
    window.arp_lifetime = g.arp_lifetime;
    window.has_epsilon_rewards = g.has_epsilon_rewards;
    window.epsilon_balance = g.epsilon_balance;
    window.bonusCalendarArp = g.bonusCalendarArp;
    window.artifactLangDiscount = g.artifactLangDiscount;
    window.fragment_balance = g.fragment_balance;
    window.arpMultiplier = g.arpMultiplier;
    window.monthly_logins = g.monthly_logins;
    window.consecutive_logins = g.consecutive_logins;
    window.giveawayKeys = g.giveawayKeys;
    window.user_username = g.user_username;
    startMeguminCenter();});})();
async function startMeguminCenter() {
  if (window.self !== window.top) return;
  'use strict';
  let currentLang = localStorage.getItem('awa-opt-language') || 'English';
  function t(key, vars = {}) {
    let str = translations[currentLang]?.[key] || translations.English?.[key] || key;
    for (const [k, v] of Object.entries(vars)) { str = str.replace(new RegExp(`{${k}}`, 'g'), v); }
    return str;}
  let artifactsBonus = { discord: 0, steam: 0, twitch: 0, timesite: 0, playtime: 0 };
  let equippedArtifacts = [];
  let cachedQuestsHtml = null;
  let ceStartTs = 0, ceEndTs = 0;
  let currentTab = sessionStorage.getItem('awa-current-tab') || 'artifacts';
  let cachedReminders = null;
  let cacheDate = null;
  const ONE_DAY = 24 * 60 * 60 * 1000;
  const twitchState = {
    selectedStreamer: null,
    onlineStreamers: [],
    doubleARPStreamers: [],
    widgetCreated: false};
  const TWO_DAY = ONE_DAY * 2;
  const GH_EVENT = 'https://raw.githubusercontent.com/MeguminShiro/awa-megumin-alien-center/main/event.json';
  const GH_TTL = 60 * 60 * 1000;
  const GH_VERSION = 'https://raw.githubusercontent.com/MeguminShiro/awa-megumin-alien-center/main/ver.json';
  let CURRENT_VERSION = 'unknown';
  try {
    CURRENT_VERSION = (chrome?.runtime?.getManifest?.() || browser?.runtime?.getManifest?.() || { version: 'unknown' }).version;
  } catch (e) {
    console.warn("Megumin Center: Extension context invalidated. Please refresh the page.");}
  function enableWidgetDragRightAnchored() {
    const widget = document.getElementById('arpStatus');
    const handle = document.getElementById('header');
    if (!widget || !handle) return;
    const saved = JSON.parse(localStorage.getItem('arpStatus-pos'));
    if (saved) {
      widget.style.top = saved.top;
      widget.style.right = saved.right;
      widget.style.left = 'auto';}
    let offsetX = 0, offsetY = 0, dragging = false;
    function startDrag(e) {
      if (e.target.closest('#toggleButton') || e.target.closest('#optionsButton') || e.target.tagName === 'BUTTON') return;
      dragging = true;
      const rect = widget.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      offsetX = rect.right - clientX;
      offsetY = clientY - rect.top;
      widget.style.left = 'auto';
      widget.style.transform = 'none';
      document.addEventListener('mousemove', onDrag);
      document.addEventListener('mouseup', stopDrag);
      document.addEventListener('touchmove', onDrag);
      document.addEventListener('touchend', stopDrag);}
    function onDrag(e) {
      if (!dragging) return;
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      let newTop = clientY - offsetY;
      let newRight = window.innerWidth - clientX - offsetX;
      const rect = widget.getBoundingClientRect();
      const viewportW = window.innerWidth;
      const viewportH = window.innerHeight;
      if (newTop < 0) newTop = 0;
      if (newTop + rect.height > viewportH) newTop = viewportH - rect.height;
      if (newRight < 0) newRight = 0;
      if (newRight + rect.width > viewportW) newRight = viewportW - rect.width;
      widget.style.top = newTop + 'px';
      widget.style.right = newRight + 'px';}
    function stopDrag() {
      dragging = false;
      localStorage.setItem('arpStatus-pos', JSON.stringify({ top: widget.style.top, right: widget.style.right }));
      document.removeEventListener('mousemove', onDrag);
      document.removeEventListener('mouseup', stopDrag);
      document.removeEventListener('touchmove', onDrag);
      document.removeEventListener('touchend', stopDrag);}
    const rescue = () => {
      widget.style.transform = 'none';
      const rect = widget.getBoundingClientRect();
      if (rect.height === 0) return;
      const vW = window.innerWidth;
      const vH = window.innerHeight;
      let top = parseInt(widget.style.top) || 0;
      let right = parseInt(widget.style.right) || 0;
      if (top < 0) widget.style.top = '0px';
      if (top + rect.height > vH) widget.style.top = Math.max(0, vH - rect.height) + 'px';
      if (right < 0) widget.style.right = '0px';
      if (right + rect.width > vW) widget.style.right = Math.max(0, vW - rect.width) + 'px';};
    widget.rescue = rescue;
    setTimeout(rescue, 100);
    window.addEventListener('resize', rescue);
    handle.style.cursor = 'move';
    handle.addEventListener('mousedown', startDrag);
    handle.addEventListener('touchstart', startDrag);}
  function makeDraggable(widget, handle, storageKey) {
    if (!widget || !handle) return;
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved) {
      widget.style.top = saved.top;
      widget.style.left = saved.left;}
    const rescue = () => {
      widget.style.transform = 'none';
      const rect = widget.getBoundingClientRect();
      if (rect.height === 0) return;
      const vW = window.innerWidth;
      const vH = window.innerHeight;
      let top = parseInt(widget.style.top) || 0;
      let left = parseInt(widget.style.left) || 20;
      if (top < 5) widget.style.top = '5px';
      if (top + rect.height > vH) widget.style.top = Math.max(0, vH - rect.height) + 'px';
      if (left < 5) widget.style.left = '5px';
      if (left + rect.width > vW) widget.style.left = Math.max(0, vW - rect.width) + 'px';};
    widget.rescue = rescue;
    setTimeout(rescue, 100);
    window.addEventListener('resize', rescue);
    let offsetX = 0, offsetY = 0, dragging = false;
    function startDrag(e) {
      if (e.target.closest('button') || e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT' || e.target.closest('.awa-close-btn')) return;
      e.preventDefault();
      dragging = true;
      const rect = widget.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      offsetX = clientX - rect.left;
      offsetY = clientY - rect.top;
      widget.style.transform = 'none';
      document.addEventListener('mousemove', onDrag);
      document.addEventListener('mouseup', stopDrag);
      document.addEventListener('touchmove', onDrag);
      document.addEventListener('touchend', stopDrag);}
    function onDrag(e) {
      if (!dragging) return;
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      let newTop = clientY - offsetY;
      let newLeft = clientX - offsetX;
      const rect = widget.getBoundingClientRect();
      const viewportW = window.innerWidth;
      const viewportH = window.innerHeight;
      if (newTop < 0) newTop = 0;
      if (newLeft < 0) newLeft = 0;
      if (newTop + rect.height > viewportH) newTop = viewportH - rect.height;
      if (newLeft + rect.width > viewportW) newLeft = viewportW - rect.width;
      widget.style.top = newTop + 'px';
      widget.style.left = newLeft + 'px';}
    function stopDrag() {
      dragging = false;
      localStorage.setItem(storageKey, JSON.stringify({ top: widget.style.top, left: widget.style.left }));
      document.removeEventListener('mousemove', onDrag);
      document.removeEventListener('mouseup', stopDrag);
      document.removeEventListener('touchmove', onDrag);
      document.removeEventListener('touchend', stopDrag);}
    handle.style.cursor = 'move';
    handle.addEventListener('mousedown', startDrag);
    handle.addEventListener('touchstart', startDrag);}
  async function fetchEventConfig() {
    const now = Date.now();
    const stored = localStorage.getItem('awaEventConfig');
    const then = +localStorage.getItem('awaEventConfig_ts') || 0;
    if (stored && now - then < GH_TTL) { return JSON.parse(stored); }
    const r = await fetch(GH_EVENT + '?_=' + now, { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    localStorage.setItem('awaEventConfig', JSON.stringify(j));
    localStorage.setItem('awaEventConfig_ts', String(now));
    return j;}
  async function fetchGameVaultUnlockDate() {
    const now = Date.now();
    const stored = localStorage.getItem('awaGvUnlockDate');
    const then = +localStorage.getItem('awaGvUnlockDate_ts') || 0;
    if (stored && now - then < GH_TTL) {
      return parseInt(stored, 10);}
    try {
      const res = await fetch(`${location.origin}/marketplace/game-vault`);
      if (!res.ok) throw new Error(res.status);
      const text = await res.text();
      const parser = new DOMParser();
      const doc = parser.parseFromString(text, 'text/html');
      const timerEl = doc.getElementById('game-vault-timer');
      if (timerEl) {
        const unlockStr = timerEl.getAttribute('data-unlock-date');
        if (unlockStr) {
          const val = new Date(unlockStr).getTime();
          if (!isNaN(val)) {
            localStorage.setItem('awaGvUnlockDate', String(val));
            localStorage.setItem('awaGvUnlockDate_ts', String(now));
            return val;}}}
    } catch (e) {
      console.error("Error fetching Game Vault unlock date:", e);}
    if (stored) return parseInt(stored, 10);
    return null;}
  async function fetchVersionInfo() {
    const now = Date.now();
    const stored = localStorage.getItem('awaVersionInfo');
    const then = +localStorage.getItem('awaVersionInfo_ts') || 0;
    if (stored && now - then < GH_TTL) {
      return JSON.parse(stored);
    }
    const r = await fetch(GH_VERSION + '?_=' + now, { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    localStorage.setItem('awaVersionInfo', JSON.stringify(j));
    localStorage.setItem('awaVersionInfo_ts', String(now));
    return j;}
  (async () => {
    try {
      const data = await fetchVersionInfo();
      if (data.latest !== CURRENT_VERSION) {
        let changelogHtml = "";
        for (const section in data.changelog) {
          changelogHtml += `<div><strong>${section}</strong><ul>`;
          data.changelog[section].forEach(item => {
            changelogHtml += `<li>${item}</li>`;});
          changelogHtml += "</ul></div>";}
        const banner = document.createElement("div");
        banner.id = "awaUpdateBanner";
        banner.innerHTML = `
          <span id="awaUpdateBannerClose">✖</span>
          <strong>${t('updateAvailable')}</strong> (${t('installed')}: ${CURRENT_VERSION}, ${t('latest')}: ${data.latest})<br>
          ${changelogHtml}
          <a href="${data.url}" target="_blank">${t('downloadLatest')}</a>`;
        document.body.prepend(banner);
        document.getElementById("awaUpdateBannerClose").addEventListener("click", () => {
          banner.remove();});}
    } catch (err) {console.error("Ver check failed", err);}})();
  const cfg = await fetchEventConfig();
  let chosenTime = null;
  const gvUnlockTime = await fetchGameVaultUnlockDate();
  if (gvUnlockTime && !isNaN(gvUnlockTime)) {
    chosenTime = gvUnlockTime;
	} else {
    chosenTime = getNextMondayMidnightUTC().getTime();}
  const promoTime = new Date(cfg.promoTime).getTime();
  const promoStart = new Date(cfg.promoStart).getTime();
  let communityEventsData = [];
  if (cfg.communityEvents && cfg.communityEvents.length > 0) {
    communityEventsData = cfg.communityEvents.map(ce => ({
      start: new Date(ce.start).getTime(),
      end: new Date(ce.end).getTime(),
      link: (u => `${location.protocol}//${location.host}${u.pathname}${u.search}`)(new URL(ce.link))}));
  } else if (cfg.SCEStart && cfg.SCETime && cfg.SCELinkBase) {
    communityEventsData.push({
      start: new Date(cfg.SCEStart).getTime(),
      end: new Date(cfg.SCETime).getTime(),
      link: (u => `${location.protocol}//${location.host}${u.pathname}${u.search}`)(new URL(cfg.SCELinkBase))});}
  const faLink = document.createElement('link');
  faLink.rel = 'stylesheet';
  faLink.href = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css';
  document.head.appendChild(faLink);
  const fontLink = document.createElement('link');
  fontLink.rel = 'stylesheet';
  fontLink.href = 'https://fonts.googleapis.com/css2?family=Rajdhani:wght@400;500;600;700&display=swap';
  document.head.appendChild(fontLink);
  function formatCountdown(diff) {
    if (diff <= 0) return t('ended');
    const totalSeconds = Math.floor(diff / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    if (days > 0) return `⏰ ${days}D ${hours}H`;
    if (hours > 0) return `⏰ ${hours}H ${mins}M`;
    return `⏰ ${mins}M`;}
  function getNextUtcHour(hour) {
    const now = new Date();
    const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hour, 0, 0));
    if (next.getTime() <= Date.now()) { next.setUTCDate(next.getUTCDate() + 1); }
    return next;}
  function getNextMondayMidnightUTC() {
    const now = new Date();
    const today = now.getUTCDay();
    const daysUntilMon = (8 - today) % 7 || 7;
    const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysUntilMon, 0, 0, 0));
    return next;}
  function countdownText(lockTime) {
    const endTime = lockTime + 24 * 60 * 60 * 1000;
    const now = Date.now();
    const remain = endTime - now;
    if (remain <= 0) return t('replaceable');
    const h = Math.floor(remain / 3600000);
    const m = Math.floor((remain % 3600000) / 60000);
    return `⏰ ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")} ${t('remaining')}`;}
  function updateCountdowns() {
    const now = Date.now();
    const cd00 = formatCountdown(getNextUtcHour(0) - now);
    const cd04 = formatCountdown(getNextUtcHour(4) - now);
    const cdMon = formatCountdown(getNextMondayMidnightUTC() - now);
    document.querySelectorAll('.countdown').forEach(el => {
      switch (el.dataset.type) {
        case 'cd04': el.textContent = cd04; break;
        case 'cdMon': el.textContent = cdMon; break;
        default: el.textContent = cd00; break;}});
    document.querySelectorAll('#equippedTable tbody tr td span.countdown-pre').forEach(span => {
      const tr = span.closest("tr");
      const slotIndex = tr.getAttribute("data-slot");
      if (slotIndex === null) return;
      const prevData = JSON.parse(localStorage.getItem("awa-artifact-slot-" + slotIndex) || "{}");
      if (prevData && prevData.lockTime) {
        const text = countdownText(prevData.lockTime);
        span.textContent = text;
        if (text.startsWith('✅')) {
          span.className = 'countdown-live';}}});}
  async function loadCommunityEventInfo() {
    if (communityEventsData.length === 0) return;
    for (let idx = 0; idx < communityEventsData.length; idx++) {
      const ce = communityEventsData[idx];
      const statusEl = document.getElementById(`seCommunityEventStatus_${idx}`);
      const timerEl = document.getElementById(`seCommunityEventTimer_${idx}`);
      if (!statusEl || !timerEl) continue;
      statusEl.textContent = "…";
      timerEl.innerHTML = "…";
      timerEl.className = "";
      try {
        const html = await fetch(ce.link, { credentials: "same-origin" }).then(r => r.ok ? r.text() : Promise.reject(r.status));
        const doc = new DOMParser().parseFromString(html, "text/html");
        const startTs = ce.start;
        const endTs = ce.end;
        if (idx === 0) { ceStartTs = startTs; ceEndTs = endTs; }
        const now = Date.now();
        if (now < startTs) {
          statusEl.textContent = "⏳";
          timerEl.innerHTML = `<span class="countdown-pre">${formatCountdown(startTs - now)}</span>`;
          continue;}
        if (now > endTs) {
          statusEl.textContent = "-";
          timerEl.textContent = t('ended');
          timerEl.classList.add("countdown-ended");
          continue;}
        const allCells = Array.from(doc.querySelectorAll(".carousel-cell"));
        const unlockedCells = allCells.filter(cell => cell.querySelector("i.fa-square-check.text-success"));
        if (!unlockedCells.length) {
          statusEl.textContent = "▶️";
          timerEl.innerHTML = `<span class="countdown-live">${formatCountdown(endTs - now)}</span>`;
          continue;}
        let sumFrag = 0, sumARP = 0, bonusARP = 0;
        unlockedCells.forEach(c => {
          const txt = c.querySelector("h3")?.textContent || "";
          const val = parseInt(txt.replace(/\D/g, "")) || 0;
          if (/fragment/i.test(txt)) sumFrag += val;
          else sumARP += val;
          const boosted = calculateArp(val, arpMultiplier);
          bonusARP += boosted - val;});
        const lastCell = unlockedCells[unlockedCells.length - 1];
        let mlNum = "?";
        const m = lastCell.querySelector("p:last-child")?.textContent.match(/Milestone\s+(\d+)/);
        if (m) mlNum = m[1];
        statusEl.innerHTML = `<a href="${ce.link}" target="_blank">✅ M${mlNum}</a>`;
        const rewardLine = sumFrag
          ? `${sumFrag} 🪨<br>${sumARP}${bonusARP ? ` + ${bonusARP}` : ""} ARP`
          : `${sumARP}${bonusARP ? ` + ${bonusARP}` : ""} ARP`;
        const cdText = formatCountdown(endTs - now);
        const timerLine = `<span class="countdown-live">${cdText}</span>`;
        timerEl.innerHTML = rewardLine + "<br>" + timerLine;
      } catch (err) {
        console.debug("SCE error:", err);
        statusEl.textContent = "❌";
        timerEl.textContent = "";
        timerEl.style.color = "#DC3545";
        timerEl.style.fontWeight = "bold";}}}
  const statusDiv = document.createElement('div');
  statusDiv.id = "arpStatus";
  const showSrp = getPref('awa-opt-uk-srp', false);
  statusDiv.innerHTML = `
    <div id="header" style="display:flex; justify-content:space-between; align-items:center;">
      <button id="toggleButton" title="${t('hideWidget')}">X</button>
      <div style="text-align:right;">
        <div class="top-row">
          TIER <span id="arpTier" class="num">${typeof arp_tier !== 'undefined' ? arp_tier : ''}</span>｜
          ARP <span id="arpBalance" class="num">${typeof arp_balance !== 'undefined' ? arp_balance.toLocaleString() : ''}</span>
          ${showSrp ? `｜ SRP <span id="srpBalance" class="num">${typeof arp_balance !== 'undefined' ? Math.round(arp_balance / 700).toLocaleString() : ''
      }</span>` : ''}
        </div>
        <div class="bottom-row">
          LIFETIME ARP <span id="arpLifetime" class="num">${typeof arp_lifetime !== 'undefined' ? arp_lifetime.toLocaleString() : ''}</span>
        </div>
      </div>
    </div>
    <div class="contents">
      <div class="tabs">
        <button class="tab-button" data-tab="artifacts">🏺 ${t('artifacts')}</button>
        <button class="tab-button" data-tab="arpDetails">🛸 ${t('details')}</button>
        <button class="tab-button" data-tab="info">ℹ️ ${t('info')}</button>
        <button class="tab-button" data-tab="gameVault">🏦 ${t('gameVault')}</button>
        <button class="tab-button" data-tab="marketplace">🛍️ ${t('marketplace')}</button>
        <button class="tab-button" data-tab="arpLog">💰 ${t('arpLog')}</button>
        <button class="tab-button" data-tab="communityGA">🫶 ${t('communityGA')}</button>
        <button class="tab-button" data-tab="giveaways">🎁 ${t('GA')}</button>
        <button class="tab-button" data-tab="achievements">🏆 ${t('achievements')}</button>
      </div>
      <div id="tabContentMEG" class="tab-content"></div>
    </div>
  `;
  document.body.appendChild(statusDiv);
  statusDiv.classList.add('minimized');
  enableWidgetDragRightAnchored();
  function renderWidget() {
    const statusDiv = document.getElementById('arpStatus');
    if (!statusDiv) return;
    const showUkSrp = getPref('awa-opt-uk-srp', false);
    statusDiv.querySelector('.top-row').innerHTML = `
    TIER <span id="arpTier" class="num">${typeof arp_tier !== 'undefined' ? arp_tier : ''}</span>｜
    ARP <span id="arpBalance" class="num">${typeof arp_balance !== 'undefined' ? arp_balance.toLocaleString() : ''}</span>
    ${showUkSrp ? `｜ SRP <span id="srpBalance" class="num">${typeof arp_balance !== 'undefined' ? Math.round(arp_balance / 700).toLocaleString() : ''
        }</span>` : ''}
  `;}
  function createUpdateBanner(data) {
    if (!data || !data.latest) return;
    if (data.latest !== CURRENT_VERSION) {
      let changelogHtml = "";
      for (const section in data.changelog) {
        changelogHtml += `<div><strong>${section}</strong><ul>`;
        data.changelog[section].forEach(item => {
          changelogHtml += `<li>${item}</li>`;});
        changelogHtml += "</ul></div>";}
      const old = document.getElementById("awaUpdateBanner");
      if (old) old.remove();
      const banner = document.createElement("div");
      banner.id = "awaUpdateBanner";
      banner.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div>
            <strong>${t('updateAvailable')}</strong>
            <span style="margin-left: 8px;">(${t('installed')}: ${CURRENT_VERSION}, ${t('latest')}: ${data.latest})</span>
          </div>
          <span id="awaUpdateBannerClose" style="cursor: pointer;">✖</span>
        </div>
        <div style="margin-top: 8px;">
          ${changelogHtml}
        </div>
        <a href="${data.url}" target="_blank">${t('downloadLatest')}</a>
    `;
      document.body.prepend(banner);
      const closeEl = document.getElementById("awaUpdateBannerClose");
      if (closeEl) closeEl.addEventListener("click", () => banner.remove());
    } else {
      const old = document.getElementById("awaUpdateBanner");
      if (old) old.remove();
      const banner = document.createElement("div");
      banner.id = "awaUpdateBanner";
      banner.style.borderLeft = "4px solid #00f2fe";
      banner.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: center;">
                  <div>
                    <strong style="color:#00f2fe;">${t('youAreUpToDate')}</strong>
                    <span style="margin-left: 8px;">(${t('version')}: ${CURRENT_VERSION})</span>
                  </div>
                  <span id="awaUpdateBannerClose" style="cursor: pointer;">✖</span>
                </div>
            `;
      document.body.prepend(banner);
      const closeEl = document.getElementById("awaUpdateBannerClose");
      if (closeEl) closeEl.addEventListener("click", () => banner.remove());
      setTimeout(() => { if (banner.parentNode) banner.remove(); }, 3000);}}
  const toggleBtn = document.getElementById("toggleButton");
  toggleBtn.innerHTML = '<i class="fa-solid fa-plus"></i>';
  toggleBtn.title = t('showWidget');
  toggleBtn.addEventListener("click", () => {
    statusDiv.classList.toggle("minimized");
    const isOpen = !statusDiv.classList.contains("minimized");
    toggleBtn.innerHTML = isOpen ? '<i class="fa-solid fa-xmark"></i>' : '<i class="fa-solid fa-plus"></i>';
    toggleBtn.title = isOpen ? t('hideWidget') : t('showWidget');
    if (isOpen) {
      const defaultTab = localStorage.getItem('awa-opt-default-tab') || 'artifacts';
      const tabBtn = document.querySelector(`.tab-button[data-tab="${defaultTab}"]`);
      if (tabBtn) tabBtn.click();}});
  if (typeof has_epsilon_rewards !== 'undefined' && has_epsilon_rewards) {
    const drpRow = `<div class="drp-row">DRP｜<span class="num">${epsilon_balance.toLocaleString()}</span></div>`;
    statusDiv.querySelector(".bottom-row").insertAdjacentHTML('afterend', drpRow);}
  const optsPopup = document.createElement('div');
  const modalOverlay = document.createElement('div');
  modalOverlay.id = 'modalOverlay';
  modalOverlay.className = 'modal-overlay hidden';
  document.body.appendChild(modalOverlay);
  optsPopup.id = 'optionsPopup';
  optsPopup.className = 'options-popup hidden';
  optsPopup.innerHTML = `
  <div class="popup-header" style="display:flex;justify-content:space-between;align-items:center;">
    <span class="options-title-span">${t('optionsTitle')}</span>
    <button id="checkUpdateBtn" style="background:linear-gradient(135deg,#01eafc,#0175ff);border:none;border-radius:20px;padding:4px 12px;font-size:12px;font-weight:600;color:#fff;cursor:pointer;">${t('checkUpdate')}</button>
  </div>
  <div class="popup-body">
    <div class="toggle-row">
      <span class="toggle-label lbl-language">${t('language')}</span>
      <select id="optLanguageSelect" style="flex:1; margin-left:10px; padding:4px; border-radius:4px;">
        ${Object.keys(translations).map(k => `<option value="${k}">${k}</option>`).join('')}
      </select>
    </div>
    <div class="toggle-row">
      <span class="toggle-label lbl-steam-reminder">${t('steamReminder')}</span>
      <label class="switch">
        <input type="checkbox" id="optSteamToggle">
        <span class="slider round"></span>
      </label>
    </div>
    <div class="toggle-row">
      <span class="toggle-label lbl-discount-reminder">${t('discountReminder')}</span>
      <label class="switch">
        <input type="checkbox" id="optDiscountToggle">
        <span class="slider round"></span>
      </label>
    </div>
    <div class="toggle-row">
      <span class="toggle-label lbl-uk-srp">${t('ukSrp')}</span>
      <label class="switch">
        <input type="checkbox" id="ukSrpToggle">
        <span class="slider"></span>
      </label>
    </div>
    <div class="toggle-row">
      <span class="toggle-label lbl-default-tab">${t('defaultTab')}</span>
      <select id="optDefaultTab" style="flex:1; margin-left:10px; padding:4px; border-radius:4px;">
        <option value="artifacts">🏺 ${t('artifacts')}</option>
        <option value="arpDetails">🛸 ${t('details')}</option>
        <option value="info">ℹ ${t('info')}</option>
        <option value="gameVault">🏦 ${t('gameVault')}</option>
        <option value="marketplace">🛍️ ${t('marketplace')}</option>
        <option value="arpLog">💰 ${t('arpLog')}</option>
        <option value="communityGA">🫶 ${t('communityGA')}</option>
        <option value="giveaways">🎁 ${t('GA')}</option>
        <option value="achievements">🏆 ${t('achievements')}</option>
      </select>
    </div>
  </div>
  <div class="popup-footer" style="display:flex;justify-content:space-between;align-items:center;">
    <div class="version-label" style="font-size:12px;color:#00f2fe;opacity:0.8;">
      💟 AWA Megumin's Alien Center v<span id="currentVersion"></span>
    </div>
    <button id="optsSaveBtn">${t('save')}</button>
  </div>
`;
  document.body.appendChild(optsPopup);
  const headerEl = document.getElementById('header');
  const optsBtn = document.createElement('button');
  optsBtn.id = 'optionsButton';
  optsBtn.title = t('optionsTitle');
  optsBtn.innerHTML = '<i class="fa-solid fa-gear"></i>';
  headerEl.insertBefore(optsBtn, headerEl.querySelector('#toggleButton').nextSibling);
  optsBtn.addEventListener('click', () => {
    modalOverlay.classList.toggle('hidden');
    optsPopup.classList.toggle('hidden');
    if (!optsPopup.classList.contains('hidden') && optsPopup.rescue) {
      setTimeout(optsPopup.rescue, 0);}});
  modalOverlay.addEventListener('click', () => {
    modalOverlay.classList.add('hidden');
    optsPopup.classList.add('hidden');});
  makeDraggable(optsPopup, optsPopup.querySelector('.popup-header'), 'optsPopup-pos');
  const defaultTabSelect = document.getElementById('optDefaultTab');
  defaultTabSelect.value = localStorage.getItem('awa-opt-default-tab') || 'artifacts';
  function getPref(k, def) { const v = localStorage.getItem(k); return v === null ? def : v === 'true'; }
  function setPref(k, v) { localStorage.setItem(k, v ? 'true' : 'false'); }
  const toggleSteam = document.getElementById('optSteamToggle');
  const toggleDiscount = document.getElementById('optDiscountToggle');
  const toggleUkSrp = document.getElementById('ukSrpToggle');
  const langSelect = document.getElementById('optLanguageSelect');
  toggleSteam.checked = getPref('awa-opt-steam-reminder', true);
  toggleDiscount.checked = getPref('awa-opt-discount-reminder', true);
  toggleUkSrp.checked = getPref('awa-opt-uk-srp', false);
  langSelect.value = currentLang;
  langSelect.addEventListener('change', (e) => applyLanguage(e.target.value));
  document.getElementById('currentVersion').textContent = CURRENT_VERSION;
  applyLanguage(currentLang);
  function showUpdateModal(data, loading = false) {
    let modal = document.getElementById('updateModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'updateModal';
      modal.style.cssText = `
            position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);
            background:rgba(30,30,30,0.95);border:1px solid #00f2fe;border-radius:10px;
            padding:20px;width:320px;max-width:90%;color:#e0f8ff;font-family:"Segoe UI",sans-serif;
            z-index:10000;box-shadow:0 8px 24px rgba(0,0,0,0.8);
        `;
      modal.innerHTML = `
            <span id="updateModalClose" style="float:right;cursor:pointer;color:#FFD700;font-weight:bold;">✖</span>
            <h3 style="margin-top:0;color:#FFD700;">${t('updateCheck')}</h3>
            <div id="updateModalContent"></div>
        `;
      document.body.appendChild(modal);
      modal.querySelector('#updateModalClose').onclick = () => { modal.remove(); };}
    const content = modal.querySelector('#updateModalContent');
    if (loading) {
      content.innerHTML = `<p>${t('checkingUpdates')}</p>`;
      return;}
    if (data && data.latest && data.latest !== CURRENT_VERSION) {
      let html = `<p><strong>${t('installed')}:</strong> ${CURRENT_VERSION}<br><strong>${t('latest')}:</strong> ${data.latest}</p>`;
      for (const section in data.changelog) {
        html += `<div><strong>${section}</strong><ul>`;
        data.changelog[section].forEach(item => { html += `<li>${item}</li>`; });
        html += "</ul></div>";}
      html += `<p><a href="${data.url}" target="_blank">${t('downloadLatest')}</a></p>`;
      content.innerHTML = html;
    } else if (data && data.latest) {
      content.innerHTML = `<p>${t('upToDate', { version: CURRENT_VERSION })}</p>`;
    } else {
      content.innerHTML = `<p style="color:#ffb3b3;">${t('failUpdateData')}</p>`;}}
  setTimeout(() => {
    const btn = document.getElementById('checkUpdateBtn');
    if (!btn) {
      console.error("Check Update button not found");
      return;}
    btn.addEventListener('click', async () => {
      console.log("Check Update clicked");
      try {
        const data = await fetchVersionInfo();
        createUpdateBanner(data);
      } catch (err) {
        console.debug("Version check failed", err);}});}, 0);
  function applyLanguage(lang) {
    cachedReminders = null;
    currentLang = lang;
    localStorage.setItem('awa-opt-language', lang);
    const titleSpan = document.querySelector('#optionsPopup .options-title-span');
    const lblLang = document.querySelector('#optionsPopup .lbl-language');
    const lblSteam = document.querySelector('#optionsPopup .lbl-steam-reminder');
    const lblDisc = document.querySelector('#optionsPopup .lbl-discount-reminder');
    const lblUkSrp = document.querySelector('#optionsPopup .lbl-uk-srp');
    const lblDefaultTab = document.querySelector('#optionsPopup .lbl-default-tab');
    const saveBtn = document.getElementById('optsSaveBtn');
    const artBtn = document.querySelector('.tab-button[data-tab="artifacts"]');
    const detBtn = document.querySelector('.tab-button[data-tab="arpDetails"]');
    const infoBtn = document.querySelector('.tab-button[data-tab="info"]');
    const gvBtn = document.querySelector('.tab-button[data-tab="gameVault"]');
    const mpBtn = document.querySelector('.tab-button[data-tab="marketplace"]');
    const logBtn = document.querySelector('.tab-button[data-tab="arpLog"]');
    const comGABtn = document.querySelector('.tab-button[data-tab="communityGA"]');
    const GABtn = document.querySelector('.tab-button[data-tab="giveaways"]');
    if (titleSpan) titleSpan.textContent = t('optionsTitle');
    if (typeof optsBtn !== 'undefined') optsBtn.title = t('optionsTitle');
    const toggleButton = document.getElementById('toggleButton');
    if (toggleButton) toggleButton.title = statusDiv.classList.contains('minimized') ? t('showWidget') : t('hideWidget');
    if (lblLang) lblLang.textContent = t('language');
    if (lblSteam) lblSteam.textContent = t('steamReminder');
    if (lblDisc) lblDisc.textContent = t('discountReminder');
    if (lblUkSrp) lblUkSrp.textContent = t('ukSrp');
    if (lblDefaultTab) lblDefaultTab.textContent = t('defaultTab');
    if (saveBtn) saveBtn.textContent = t('save');
    if (artBtn) artBtn.textContent = "🏺 " + t('artifacts');
    if (detBtn) detBtn.textContent = "🛸 " + t('details');
    if (infoBtn) infoBtn.textContent = "ℹ " + t('info');
    if (gvBtn) gvBtn.textContent = "🏦 " + t('gameVault');
    if (mpBtn) mpBtn.textContent = "🛍️ " + t('marketplace');
    if (logBtn) logBtn.textContent = "💰 " + t('arpLog');
    if (comGABtn) comGABtn.textContent = "🫶 " + t('communityGA');
    if (GABtn) GABtn.textContent = "🎁 " + t('GA');
    const achBtn = document.querySelector('.tab-button[data-tab="achievements"]');
    if (achBtn) achBtn.textContent = "🏆 " + t('achievements');
    const checkBtn = document.getElementById('checkUpdateBtn');
    if (checkBtn) checkBtn.textContent = t('checkUpdate');
    const defTabSel = document.getElementById('optDefaultTab');
    if (defTabSel) {
      defTabSel.options[0].textContent = "🏺 " + t('artifacts');
      defTabSel.options[1].textContent = "🛸 " + t('details');
      defTabSel.options[2].textContent = "ℹ " + t('info');
      defTabSel.options[3].textContent = "🏦 " + t('gameVault');
      defTabSel.options[4].textContent = "🛍️ " + t('marketplace');
      defTabSel.options[5].textContent = "💰 " + t('arpLog');
      defTabSel.options[6].textContent = "🫶 " + t('communityGA');
      defTabSel.options[7].textContent = "🎁 " + t('GA');
      if (defTabSel.options[8]) defTabSel.options[8].textContent = "🏆 " + t('achievements');}
    updatetabContentMEG(currentTab);
    renderReminders();}
  document.getElementById('optsSaveBtn').addEventListener('click', () => {
    setPref('awa-opt-steam-reminder', toggleSteam.checked);
    setPref('awa-opt-discount-reminder', toggleDiscount.checked);
    setPref('awa-opt-uk-srp', toggleUkSrp.checked);
    const chosenLang = langSelect.value;
    localStorage.setItem('awa-opt-language', chosenLang);
    localStorage.setItem('awa-opt-default-tab', defaultTabSelect.value);
    applyLanguage(chosenLang);
    cacheDate = null;
    cachedReminders = null;
    modalOverlay.classList.add('hidden');
    optsPopup.classList.add('hidden');
    renderReminders();
    renderWidget();
    const statusDiv = document.getElementById('arpStatus');
    if (statusDiv) {
      statusDiv.classList.add('minimized');
      const toggleBtn = document.getElementById("toggleButton");
      if (toggleBtn) toggleBtn.innerHTML = '<i class="fa-solid fa-plus"></i>';}});
  function formatNumber(num) {
    const n = parseFloat(num);
    const f = n.toFixed(2);
    return f.endsWith('.00') ? String(Math.round(n)) : f;}
  function calculateArp(base, multiplier) {
    if (base === 50 && Math.abs(multiplier - 1.1) < 0.001) {
      return 56;}
    return Math.ceil(base * multiplier);}
  function extractCalendarReward(day, root) {
    const cell = root.querySelector(`.calendar-rewards__day[data-day="${day}"]`);
    if (!cell) return "";
    const rv = cell.querySelector(".calendar-rewards__reward");
    const img = rv.querySelector("img");
    if (img && !img.src.includes("AW-calendar-reward.svg")) {
      const tip = img.dataset.bsTitle || img.getAttribute("data-bs-title") || img.getAttribute("title") || "";
      return tip || cell.textContent.trim();}
    if (img && img.src.includes("AW-calendar-reward.svg")) {
      const base = cell.querySelector("span")?.textContent.trim() || "0";
      const bonusEl = rv.querySelector(".calendar-rewards__reward-bonus")?.textContent.trim();
      if (bonusEl) {
        const sign = bonusEl[0], num = bonusEl.slice(1).trim();
        return `${base} ${sign} ${num} ARP`;}
      return `${base} ARP`;}
    const fragH1 = cell.querySelector("span.calendar-rewards__reward-fragments");
    if (fragH1) { return `${fragH1.textContent.trim()} Fragments`; }
    const tip2 = img?.dataset.bsTitle || img?.getAttribute("title");
    if (tip2) { if (tip2.includes("DRP")) { return `<span class="drp-reward">${tip2}</span>`; } return tip2; }
    return cell.textContent.trim();}
  function reloadCalendarData() {
    const sec = document.getElementById('calendarSection');
    if (!sec) return;
    let loader = sec.querySelector('#calendarLoading');
    if (!loader) {
      loader = document.createElement('div');
      loader.id = 'calendarLoading';
      loader.textContent = t('loadingCalendarData');
      sec.innerHTML = '';
      sec.appendChild(loader);}
    const ifr = document.createElement('iframe');
    Object.assign(ifr.style, {
      position: 'fixed',
      top: 0,
      left: 0,
      width: '1px',
      height: '1px',
      opacity: 0,
      pointerEvents: 'none',
      zIndex: -1});
    ifr.src = `${location.origin}/control-center`;
    document.body.appendChild(ifr);
    ifr.onload = () => {
      const d = ifr.contentDocument;
      const w = ifr.contentWindow;
      w.scrollTo(0, d.body.scrollHeight);
      let tries = 0;
      (function poll() {
        const dayCount = (w.monthly_logins && w.monthly_logins.count) || 0;
        const streakCount = (w.consecutive_logins && w.consecutive_logins.count) || 0;
        const baseExtra = (w.monthly_logins && w.monthly_logins.extra_arp) || 10;
        const calBonus = typeof bonusCalendarArp !== 'undefined' ? bonusCalendarArp : 0;
        const langMult = typeof arpMultiplier !== 'undefined' ? arpMultiplier : 1;
        tries++;
        if (dayCount > 28) {
          const totalCal = Math.ceil((baseExtra + calBonus) * langMult);
          const bonusCal = totalCal - baseExtra;
          const displayCal = `${baseExtra} + ${bonusCal} ARP`;
          const streakBase = streakCount > 0 ? streakCount : 0;
          const totalStreak = Math.ceil((streakBase + calBonus) * langMult);
          const bonusStreak = totalStreak - streakBase;
          const displayStreak = streakCount > 0 ? `${streakBase} + ${bonusStreak} ARP` : t("logoutRelogin");
          sec.querySelector('#calendarLoading').outerHTML = `
                <table class="quest-table">
                  <tr><td>${t('calendarDay')}</td><td>${dayCount}</td><td>${displayCal}</td></tr>
                  <tr><td>${t('loginStreak')}</td><td>${streakCount > 0 ? streakCount : "❌"}</td><td>${displayStreak}</td></tr>
                </table>`;
          document.body.removeChild(ifr);
          return;}
        const cards = Array.from(d.querySelectorAll('.user-profile__profile-card'));
        const daily = cards.find(c => c.querySelector('h3')?.textContent.includes('28-Day Daily Login Rewards'));
        const streak = cards.find(c => c.querySelector('h3')?.textContent.includes('7-Day Streak Rewards'));
        const dayCell = daily?.querySelector(`.calendar-rewards__day[data-day="${dayCount}"]`);
        if (dayCount > 0 && daily && streak && dayCell) {
          const drText = extractCalendarReward(dayCount, daily);
          const displayCal = drText;
          const srText = extractCalendarReward(streakCount, streak);
          const displayStreak = streakCount > 0 ? srText : t("logoutRelogin");
          sec.querySelector('#calendarLoading').outerHTML = `
                <table class="quest-table">
                  <tr><td>${t('calendarDay')}</td><td>${dayCount}</td><td>${displayCal}</td></tr>
                  <tr><td>${t('loginStreak')}</td><td>${streakCount > 0 ? streakCount : "❌"}</td><td>${displayStreak}</td></tr>
                </table>`;
          document.body.removeChild(ifr);
          return;
        } else if (tries < 30) {
          setTimeout(poll, 200);
        } else {
          loader.textContent = t('calendarDataNotFound');
          document.body.removeChild(ifr);}}());};}
  function getFragmentFallback() {
    const el = document.querySelector(".user-status-fragment__balance") ||
      document.querySelector(".fragment-count");
    if (el) {
      const txt = el.textContent.replace(/,/g, "").trim();
      const num = parseInt(txt, 10);
      return isNaN(num) ? 0 : num;}
    return 0;}
  function buildBonusTable() {
    if (!fragment_balance) fragment_balance = getFragmentFallback();
    const items = [
      { id: 'bonusCalendar', label: t('bonusCalendar'), value: bonusCalendarArp, suffix: "ARP", plus: true },
      { id: 'bonusDiscord', label: t('bonusDiscord'), value: artifactsBonus.discord, suffix: "ARP", plus: true },
      { id: 'bonusSteam', label: t('bonusSteam'), value: artifactsBonus.steam, suffix: "ARP", plus: true },
      { id: 'bonusTwitch', label: t('bonusTwitch'), value: artifactsBonus.twitch, suffix: "ARP", plus: true },
      { id: 'bonusTimesite', label: t('bonusTimesite'), value: artifactsBonus.timesite, suffix: "ARP", plus: true },
      { id: 'bonusAllARP', label: t('bonusAllARP'), value: (arpMultiplier - 1) * 100, suffix: "%", plus: true },
      { id: 'bonusDiscount', label: t('bonusDiscount'), value: (1 - artifactLangDiscount) * 100, suffix: "%", plus: false },
      { id: 'bonusPlaytime', label: t('bonusPlaytime'), value: artifactsBonus.playtime, suffix: "%", plus: true },
      { id: 'bonusFrag', label: t('bonusFrag'), value: fragment_balance, suffix: "", plus: null }];
    return `<table class="bonus-table">${items.map(it => {
      let disp = it.value == null
        ? '…'
        : (it.plus === true ? '+' + formatNumber(it.value)
          : it.plus === false ? '-' + formatNumber(it.value)
            : formatNumber(it.value));
      const cls = ((it.plus === true || it.plus === false) && parseFloat(it.value) !== 0)
        ? 'bonus-bg bonus-nonzero'
        : 'bonus-bg';
      return `
         <tr class="bonus-row">
           <td class="bonus-label">${it.label}</td>
           <td class="bonus-value">
             <span id="${it.id}" class="${cls}">${disp}</span>
           </td>
           <td class="bonus-suffix">${it.suffix}</td>
         </tr>
       `;
    }).join('')}</table>`;}
  function buildArtifactsHtml() {
    let html = `<div class="section-title">${t('artifactInfo')}</div>`;
    html += buildBonusTable();
    html += `
  <div class="section-title">
    <a href="https://${location.host}/user-artifacts-room" target="_blank">${t('equippedArtifacts')}</a>
    <i id="refreshArtifactsBtn" class="fa-solid fa-rotate" title="${t('refresh')}" style="cursor:pointer; margin-left:10px;"></i>
  </div>
  <table id="equippedTable" class="quest-table">
    <tbody>
      <tr><td>${t('loadingArtifacts')}</td><td>　</td></tr>
    </tbody>
  </table>`;
    html += `
        <details class="issues-details main-issues" open>
          <summary>${t('artifactIssues')}</summary>
          <div class="issue-item">
            <div class="issue-title">${t('upgradeArtifact')}</div>
            <div class="issue-method">${t('upgradeArtifactDesc')}</div>
          </div>
          <details class="issues-details">
            <summary>${t('baliFAQ')}</summary>
            <div class="issue-item">
              <div class="issue-method">${t('baliFAQDesc')}</div>
            </div>
          </details>
          <details class="issues-details">
            <summary>${t('chaiFAQ')}</summary>
            <div class="issue-item">
              <div class="issue-method">${t('chaiFAQDesc1')}</div>
            </div>
            <div class="issue-item">
              <div class="issue-method">${t('chaiFAQDesc2')}</div>
            </div>
            <div class="issue-item">
              <div class="issue-method">${t('chaiFAQDesc3')}</div>
            </div>
          </details>
          <details class="issues-details">
            <summary>${t('pnFAQ')}</summary>
            <div class="issue-item">
              <div class="issue-method">${t('pnFAQDesc1')}</div>
            </div>
            <div class="issue-item">
              <div class="issue-method">${t('pnFAQDesc2')}</div>
            </div>
            <div class="issue-item">
              <div class="issue-title">${t('pnFAQTitle')}</div>
              <div class="issue-method">${t('pnFAQAnswer')}</div>
            </div>
          </details>
          <details class="issues-details">
            <summary>${t('fluxFAQ')}</summary>
            <div class="issue-item">
              <div class="issue-method">${t('fluxFAQDesc')}</div>
            </div>
          </details>
          <details class="issues-details">
            <summary>${t('discountFAQ')}</summary>
            <div class="issue-item">
              <div class="issue-method">${t('discountFAQDesc')}</div>
            </div>
            <div class="issue-item">
              <div class="issue-title">${t('discountFAQTitle')}</div>
              <div class="issue-method">${t('discountFAQAnswer')}</div>
            </div>
          </details>
        </details>
    `;
    return html;}
  function buildSpecialEventsHtml() {
    let ceRows = "";
    if (communityEventsData.length > 0) {
      communityEventsData.forEach((ce, idx) => {
        ceRows += `
          <tr>
            <td><a href="${ce.link}" target="_blank">${t('communityEvent')}${communityEventsData.length > 1 ? ` ${idx + 1}` : ''}</a></td>
            <td id="seCommunityEventStatus_${idx}">…</td>
            <td id="seCommunityEventTimer_${idx}">…</td>
          </tr>
        `;});
    } else {
      ceRows = `
          <tr>
            <td>${t('communityEvent')}</td>
            <td id="seCommunityEventStatus_0">-</td>
            <td id="seCommunityEventTimer_0">-</td>
          </tr>
      `;}
    return `
        <div class="section-title">${t('specialEvents')}</div>
        <table class="quest-table" id="specialEventsTable">
          <tr>
            <td><a href="https://${location.host}/marketplace/game-vault" target="_blank">${t('gameVault')}</a></td>
            <td id="seGameVaultStatus">…</td>
            <td id="seGameVaultTimer">…</td>
          </tr>
${ceRows}
          <tr>
            <td>${t('promotionalCalendar')}</td>
            <td id="sePromoCalStatus">…</td>
            <td id="sePromoCalTimer">…</td>
          </tr>
          <tr>
            <td>${t('weeklyPromotionalCalendar')}</td>
            <td id="seWeeklyPromoCalStatus">…</td>
            <td id="seWeeklyPromoCalTimer">…</td>
          </tr>
        </table>
      `;}
  function buildArpDetailsHtml() {
    let html = "";
    html += buildSpecialEventsHtml() + `<div style="height:12px;"></div>`;
    html += `
            <div class="section-title">${t('controlCenterQuests')}</div>
            <div id="questsSection">${t('loadingQuests')}</div>
          `;
    return html;}
  function buildQuestsTable(data) {
    if (!data.length) return t('noneFound');
    let tbl = `<table class="quest-table">`;
    data.forEach(r => {
      const aocAttr = (r.awardOnClick === "true") ? ' data-award-on-click="true"' : "";
      const qidAttr = r.questId ? ` data-quest-id="${r.questId}"` : "";
      const rewardCell = r.status === "❌" ? "" : r.reward;
      const titleContent = `<span class="quest-title" style="color:#ffffff;" ${aocAttr}${qidAttr}>${r.title}</span>`;
      tbl += `<tr>
        <td>${titleContent}</td>
        <td>${r.status}</td>
        <td>${rewardCell}</td>
      </tr>`;});
    tbl += `</table>`;
    return tbl;}
  function buildQuestsHtml(htmlText) {
    const doc = new DOMParser().parseFromString(htmlText, 'text/html');
    let dailyCard = Array.from(doc.querySelectorAll('.user-profile__profile-card')).find(c => c.textContent.includes("Daily Quests"));
    const dailyRows = [];
    if (dailyCard) {
      dailyCard.querySelectorAll('.card-table-row').forEach(r => {
        const questEl = r.querySelector('.quest-title');
        const title = questEl?.textContent.trim() || t('unknownQuest');
        const url = (questEl?.tagName === 'A' ? questEl.href : "#") || "#";
        const aoc = questEl?.dataset.awardOnClick || questEl?.dataset.awardonclick || "false";
        const qid = questEl?.dataset.questId || questEl?.dataset.questid || "";
        const sp = r.querySelectorAll('span.quest-item-progress');
        const stat = Array.from(sp).some(s => s.textContent.includes("Complete")) ? "✅" : "❌";
        let rewardSpan = null;
        if (sp.length >= 2) {
          rewardSpan = sp[sp.length - 1];
        } else if (sp.length === 1 && !sp[0].textContent.includes("Complete")) {
          rewardSpan = sp[0];}
        let rew = "";
        if (rewardSpan) {
          rew = rewardSpan.textContent.trim().replace(/\s+/g, ' ');
          if (!rew.includes("ARP")) rew += " ARP";}
        dailyRows.push({ title, url, status: stat, reward: rew, awardOnClick: aoc, questId: qid });});}
    let html = `<div class="section-title">${t('dailyQuests')}<span class="countdown" data-type="cd04"></span></div>`;
    html += buildQuestsTable(dailyRows);
    html += `<br><div class="section-title">${t('dailyCalendar')}<span class="countdown" data-type="cd00"></span></div><div id="calendarSection"><div id="calendarLoading">${t('loadingCalendarData')}</div></div>`;
    let mArp = htmlText.match(/"timeOnSiteArp":\s*(\d+)/);
    let mCap = htmlText.match(/"timeOnSiteCap":\s*(\d+)/);
    html += `<br><div class="timesite-twitch-row">`;
    if (mArp && mCap) {
      const got = +mArp[1], cap = +mCap[1];
      const icon = got >= cap ? "✅" : "❌";
      const pct = cap > 0 ? formatNumber((got / cap) * 100) : 0;
      html += `
        <div class="timesite-col">
          <div class="section-title">${t('timeOnSite')}</div>
          <div>${icon} <span style="color:#ffd700;">${got}</span><span style="color:white;">／${cap} ARP (${pct}%)</span></div>
        </div>`;
    }
    html += `
        <div class="twitch-col">
          <div class="section-title">
            <div>
              ${t('watchTwitch')}
              <i id="openTwitchWidgetBtn" class="fa-solid fa-list-ul" title="${t('streamerList')}" style="cursor:pointer; margin-left:10px; font-size: 14px;"></i>
            </div>
          </div>
          <div id="twitchDynamicInfo">${t('loadingInfo')}</div>
        </div>
    </div>`;
    let steamCard = Array.from(doc.querySelectorAll('.user-profile__profile-card')).find(c => c.textContent.includes("Steam Quests"));
    const steamRows = [];
    if (steamCard) {
      steamCard.querySelectorAll('.card-table-row').forEach(r => {
        const td = r.querySelector('.quest-list__quest-details > div');
        const title = td?.textContent.trim() || t('unknownQuest');
        let link = r.querySelector('a.quest-list__play') || r.querySelector('a');
        let url = link?.href || "#";
        if (url.startsWith("/")) url = location.origin + url;
        const st = r.querySelector("[id^='control-center__steam-quest-status']")?.textContent.trim();
        const stat = st === "Complete" ? "✅" : "❌";
        let rw = r.querySelector("[id^='control-center__steam-quest-reward']")?.textContent.trim() || "";
        if (stat === "❌") rw = "";
        steamRows.push({ title, url, status: stat, reward: rw });});}
    html += `<br><div class="section-title">${t('steamQuests')}<span class="countdown" data-type="cdMon"></span></div>`;
    html += buildQuestsTable(steamRows);
    return html;}
  function buildInfoHtml() {
    const container = document.getElementById('tabContentMEG');
    container.classList.add('info-tab');
    const infoText = (key, fallback) => translations[currentLang]?.[key] || fallback;
    const renderFAQItem = (text) => {
      if (!text) return "";
      const arrow = text.includes("➡️") ? "➡️" : text.includes("->") ? "->" : null;
      if (arrow) {
        const parts = text.split(arrow);
        return `
          <div class="issue-item">
            <div class="issue-title">${parts[0].trim()}</div>
            <div class="issue-method">${parts[1].trim()}</div>
          </div>`;}
      return `
        <div class="issue-item">
          <div class="issue-method">${text}</div>
        </div>`;};
    const table = `
      <table class="info-table">
        <thead><tr><th>TIER</th><th>${t('name')}</th><th>${t('lifetimeArp')}</th></tr></thead>
        <tbody>
          <tr><td>🌕0/1</td><td>Lunar</td><td>0–2499</td></tr>
          <tr><td>🌎2</td><td>Planetary</td><td>2500–6999</td></tr>
          <tr><td>🌞3</td><td>Solar</td><td>7000–11999</td></tr>
          <tr><td>🌌4</td><td>Galactic</td><td>12000–17999</td></tr>
          <tr><td>🌟5</td><td>Interstellar</td><td>18000+</td></tr>
        </tbody>
      </table>
    `;
    const links = `
      <div class="section-title">${t('awaInfos')}</div>
      <div class="info-links">
    <div class="meguscript">🖥️ ᴍᴇɢᴜꜱᴄʀɪᴩᴛ</div>
    <div>💟｜<a href="https://docs.google.com/spreadsheets/d/1VCzq6Trwc9T_wEsvTANpL7yy8FaJ6psSsKYn4O4riw8/edit?gid=146458480"
               target="_blank" style="color:#01f5ff;text-decoration:none;">AWA Megumin's Tools</a></div>
    <div>📜｜<a href="/ucf/show/2167784/"
               target="_blank" style="color:#01f5ff;text-decoration:none;">${t('artifactList')}</a></div>
    <div>❓｜<a href="https://discord.com/channels/97149047281827840/1226927088678867134/1226928672208846868"
               target="_blank" style="color:#01f5ff;text-decoration:none;">${t('artifactFAQ')}</a></div>
  </div>
      <details class="issues-details main-issues" open>
    <summary>${t('awaFAQ')}</summary>
        <details class="issues-details">
          <summary>${t('dailyCalendarFAQ')}</summary>
          <div class="issue-item">
            <div class="issue-title">${infoText('infoDailyCalendarMissing', 'Missing 7-Day Login Rewards／Missing Daily Login Entry')}</div>
            <div class="issue-method">${infoText('infoDailyCalendarReason', '🔻 Your 28-Day Login <i>(aka Monthly Calendar)</i> has a non-ARP Reward <i>(Eg. Borders, Fragments, etc)</i>')}</div>
            <div class="issue-method">${infoText('infoDailyCalendarRelogin', '🔻 <b>Logout-Relogin</b>.')}</div>
          </div>
        </details>
        <details class="issues-details">
          <summary>${t('steamFAQ')}</summary>
          <div class="issue-item">
            <div class="issue-title">${infoText('infoSteamDetectionIssue', "Not detecting game / Can't start quest / Can't join event")}</div>
            <div class="issue-method">${infoText('infoSteamPlayGame', '🔻 <b>Play the game</b> for 6–15 min.')}</div>
            <div class="issue-method">${infoText('infoSteamAddF2P', '🔻 <b>Add any F2P</b> Game or DLC.')}</div>
            <div class="issue-method">${infoText('infoSteamPublicProfile', '🔻 Set Steam Profile as Public')}</div>
            <div class="issue-method">${infoText('infoSteamProfilePublic', '　🔸 My Profile ➡️ Public')}</div>
            <div class="issue-method">${infoText('infoSteamGameDetailsPublic', '　🔸 Game Details ➡️ Public')}</div>
            <div class="issue-method">${infoText('infoSteamPrivatePlaytime', '　🔸 Always keep my total playtime private… ➡️ UNCHECK!')}</div>
            <div class="issue-method">${infoText('infoSteamRetryCheckGame', '🔻 <b>1+ hour</b> after above methods, <b>retry "Check Game" button</b>')}</div>
          </div>
          <div class="issue-item">
            <div class="issue-title">${infoText('infoSteamProgressTitle', 'Progress bar no updates after 1 hour')} <i>(${infoText('infoSteamProgressScope', 'Steam Quests only')})</i></div>
            <div class="issue-method">${infoText('infoSteamWaitProgress', '🔻 <b>Wait 1+ hours</b> to see if progress bar is advancing or not.')}</div>
            <div class="issue-method">${infoText('infoSteamCloseGame', '🔻 <b>Remember to close game</b> for it to be updated.')}</div>
          </div>
          <div class="issue-item">
            <div class="issue-title">${infoText('infoSteamProgressTitle', 'Progress bar no updates after 1 hour')} <i>(${infoText('infoCommunityProgressScope', 'Community Event only')})</i></div>
            <div class="issue-method">${infoText('infoCommunityWaitProgress', '🔻 <b>Wait at least 1–2 hours</b> <i>(updates hourly)</i> to see if progress bar is advancing or not.')}</div>
          </div>
        </details>
      </details>
      `;
    return table + links;}
  function fetchControlCenterData() {
    fetch(`${location.origin}/control-center`, { credentials: 'same-origin' })
      .then(r => r.ok ? r.text() : Promise.reject(r.status))
      .then(txt => {
        const h = document.querySelector('#questsSection').previousElementSibling;
        if (h?.classList.contains('section-title')) h.remove();
        document.getElementById("questsSection").innerHTML = buildQuestsHtml(txt);
        const openBtn = document.getElementById("openTwitchWidgetBtn");
        if (openBtn) {
          openBtn.addEventListener("click", (e) => {
            e.preventDefault();
            createTwitchWidget();});}
        adjustSteamRewards();
        setTimeout(loadTwitchInfoUsingIframe, 300);
        reloadCalendarData();
        updateCountdowns();})
      .catch(e => {
        console.error(e);
        document.getElementById("questsSection").textContent = t('errorLoadingQuests');});}
  function adjustSteamRewards() {
    const bonusSteam = artifactsBonus.steam || 0;
    const multi = arpMultiplier || 1;
    const tables = document.querySelectorAll("#questsSection .quest-table");
    const steamTbl = tables[1];
    if (!steamTbl) return;
    Array.from(steamTbl.rows).forEach(tr => {
      const status = tr.cells[1].textContent.trim();
      const td = tr.cells[2];
      if (status === "❌") {
        td.textContent = "";
        return;}
      let base = parseInt(td.textContent) || 0;
      let special = calculateArp(base + bonusSteam, multi);
      let extra = special - base;
      td.textContent = extra > 0 ? `${base} + ${extra} ARP` : `${base} ARP`;});}
  async function fetchTiers(force = false) {
    const now = Date.now();
    const stored = localStorage.getItem('awaTiersConfig');
    const then = +localStorage.getItem('awaTiersConfig_ts') || 0;
    if (!force && stored && now - then < ONE_DAY) {
      try { return JSON.parse(stored); } catch (e) { }}
    try {
      const url = 'https://raw.githubusercontent.com/MeguminShiro/awa-megumin-alien-center/main/twitch.json';
      const r = await fetch(url + '?_=' + now, { cache: 'no-store' });
      if (!r.ok) throw new Error(r.status);
      const j = await r.json();
      localStorage.setItem('awaTiersConfig', JSON.stringify(j));
      localStorage.setItem('awaTiersConfig_ts', String(now));
      return j;
    } catch (e) {
      console.error("Failed to fetch Tiers from GitHub", e);
      if (stored) {
        try { return JSON.parse(stored); } catch (ex) { }}
      return { TIER_HIVE: ['alienware'], TIER_PARTNERS: ['alienware'] };}}
  function createTwitchWidget() {
    if (twitchState.widgetCreated || document.querySelector('.awa-widget')) {
      return;}
    const panel = document.createElement("div");
    panel.className = "awa-widget";
    panel.innerHTML = `
      <div class="awa-header">
          <div class="awa-brand" title="${t('twitchTitle')}">
          <img src="https://assets.twitch.tv/assets/favicon-32-e29e246c157142c94346.png" alt="Twitch">
          <img src="https://media.alienwarearena.com/images/favicons/favicon.ico" alt="Alienware Arena">
          <span class="awa-title">${t('streamers')}</span>
        </div>
        <div>
          <span class="awa-close-btn" title="${t('close')}">✖</span>
        </div>
      </div>
      <div class="awa-streamer-list" id="hiveList">
        <div class="awa-streamer-category">${t('hiveNexus')}</div>
        <div style="padding:10px;text-align:center;">${t('loading')}</div>
      </div>
      <div class="awa-streamer-list" id="partnerList">
        <div class="awa-streamer-category">${t('partner')}</div>
        <div style="padding:10px;text-align:center;">${t('loading')}</div>
      </div>
      <div class="awa-buttons">
        <button id="checkBtn" disabled>${t('check')}</button>
        <button id="watchBtn" style="display: none;">${t('watch')}</button>
        <button id="updateTiersBtn" title="${t('forceUpdateTiers')}" style="padding:4px 8px; font-weight:bold;">↻ ${t('update')}</button>
      </div>
    `;
    document.body.appendChild(panel);
    twitchState.widgetCreated = true;
    const closeBtn = panel.querySelector(".awa-close-btn");
    closeBtn.onclick = (e) => {
      e.stopPropagation();
      panel.remove();
      twitchState.widgetCreated = false;};
    const hiveList = document.getElementById("hiveList");
    const partnerList = document.getElementById("partnerList");
    const checkBtn = document.getElementById("checkBtn");
    const updateTiersBtn = document.getElementById("updateTiersBtn");
    async function populateTiers(force = false) {
      if (updateTiersBtn) updateTiersBtn.disabled = true;
      const tiers = await fetchTiers(force);  
      hiveList.innerHTML = `<div class="awa-streamer-category">${t('hiveNexus')}</div>`;
      (tiers.TIER_HIVE || []).forEach(name => {
        const item = document.createElement("div");
        item.className = "awa-streamer-item";
        item.dataset.name = name.toLowerCase();
        item.innerHTML = `<span class="awa-name">${name}</span><span class="awa-status"></span>`;
        item.onclick = () => {
          document.querySelectorAll(".awa-streamer-item").forEach(el => el.classList.remove("selected"));
          item.classList.add("selected");
          twitchState.selectedStreamer = item.dataset.name;};
        hiveList.appendChild(item);});
      partnerList.innerHTML = `<div class="awa-streamer-category">${t('partner')}</div>`;
      (tiers.TIER_PARTNERS || []).forEach(name => {
        const item = document.createElement("div");
        item.className = "awa-streamer-item";
        item.dataset.name = name.toLowerCase();
        item.innerHTML = `<span class="awa-name">${name}</span><span class="awa-status"></span>`;
        item.onclick = () => {
          document.querySelectorAll(".awa-streamer-item").forEach(el => el.classList.remove("selected"));
          item.classList.add("selected");
          twitchState.selectedStreamer = item.dataset.name;};
        partnerList.appendChild(item);});
      if (updateTiersBtn) updateTiersBtn.disabled = false;
      if (checkBtn) checkBtn.disabled = false;}
    populateTiers(false);
    updateTiersBtn.onclick = () => {
      hiveList.innerHTML = `<div class="awa-streamer-category">${t('hiveNexus')}</div><div style="padding:10px;text-align:center;">${t('updating')}</div>`;
      partnerList.innerHTML = `<div class="awa-streamer-category">${t('partner')}</div><div style="padding:10px;text-align:center;">${t('updating')}</div>`;
      checkBtn.disabled = true;
      populateTiers(true);};
    checkBtn.onclick = () => {
      const originalText = checkBtn.textContent;
      checkBtn.textContent = t('checking');
      checkBtn.disabled = true;
      getOnlineStreamers((online) => {
        updateListWithStatus();
        checkBtn.textContent = originalText;
        checkBtn.disabled = false;
        document.getElementById("watchBtn").style.display = "block";});};
    document.getElementById("watchBtn").onclick = () => {
      if (twitchState.selectedStreamer) {
        window.open(`https://www.twitch.tv/${twitchState.selectedStreamer}`, "_blank");
      } else {
        alert(t('selectStreamer'));}};
    makeDraggable(panel, panel.querySelector(".awa-header"), 'awa-twitch-widget-pos');}
  function updateListWithStatus() {
    function reorderList(listEl) {
      const items = Array.from(listEl.querySelectorAll(".awa-streamer-item"));
      items.forEach(item => {
        const nameKey = item.dataset.name;
        const statusEl = item.querySelector(".awa-status");
        const onlineMatch = twitchState.onlineStreamers.find(s => s.key === nameKey);
        if (onlineMatch) {
          statusEl.textContent = t('live');
          statusEl.className = "awa-status live";
          item.dataset.status = "live";
          item.querySelector(".awa-name").textContent = onlineMatch.display;
        } else {
          statusEl.textContent = t('offline');
          statusEl.className = "awa-status";
          statusEl.style.cssText = "color: #ff4444; font-size: 10px;";
          item.dataset.status = "offline";}});
      const sorted = items.sort((a, b) => {
        const statA = a.dataset.status === "live" ? 1 : 0;
        const statB = b.dataset.status === "live" ? 1 : 0;
        if (statA !== statB) return statB - statA;
        return a.dataset.name.localeCompare(b.dataset.name);});
      const category = listEl.querySelector(".awa-streamer-category");
      listEl.innerHTML = "";
      if (category) listEl.appendChild(category);
      sorted.forEach(item => listEl.appendChild(item));}
    reorderList(document.getElementById("hiveList"));
    reorderList(document.getElementById("partnerList"));}
  function getOnlineStreamers(callback) {
    twitchState.onlineStreamers = [];
    fetch(location.origin + '/quests', { credentials: 'same-origin' })
      .then(r => r.text())
      .then(html => {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const watchHeader = [...doc.querySelectorAll('h3')]
          .find(h3 => h3.textContent.trim() === "Watch Twitch");
        if (!watchHeader) {
          if (callback) callback([]);
          return;}
        const cardBody = watchHeader.closest('.user-profile__profile-card').querySelector('.user-profile__card-body');
        const rows = cardBody.querySelectorAll('.card-table-row');
        rows.forEach(row => {
          const nameEl = row.querySelector('.quest-list__quest-details > div:first-child');
          if (nameEl) {
            const displayName = nameEl.textContent.trim();
            const lookupName = displayName.toLowerCase();
            twitchState.onlineStreamers.push({ display: displayName, key: lookupName });}});
        if (callback) callback(twitchState.onlineStreamers);})
      .catch(err => {
        console.error("Error fetching online streamers", err);
        if (callback) callback([]);});}
  function redirectToStreamer(streamer, type = "component") {
    if (!streamer) return;
    const url = `https://www.twitch.tv/popout/${streamer}/extensions/ehc5ey5g9hoehi8ys54lr6eknomqgr/${type}`;
    window.open(url, "_blank");}
  function loadTwitchInfoUsingIframe() {
    const ifr = document.createElement('iframe');
    ifr.style.display = 'none';
    ifr.src = location.origin + '/control-center';
    document.body.appendChild(ifr);
    ifr.onload = () => {
      try {
        const d = ifr.contentDocument;
        const s = d.querySelector("#control-center__twitch-arp-status")?.textContent.trim();
        const a = +d.querySelector("#control-center__twitch-arp")?.textContent.trim() || 0;
        const tot = 15 + (artifactsBonus.twitch || 0);
        const icon = s === "Complete" ? "✅" : "❌";
        const pct = tot > 0 ? formatNumber((a / tot) * 100) : 0;
        document.getElementById("twitchDynamicInfo").innerHTML = `${icon} <span style="color:#ffd700;">${a}</span><span style="color:white;">／${tot} ARP (${pct}%)</span>`;
      } catch (e) { console.error(e); } finally { document.body.removeChild(ifr); }};}
  function loadArtifactsData() {
    const ifr = document.createElement('iframe');
    ifr.style.display = 'none';
    ifr.src = location.origin + '/user-artifacts-room';
    ifr.setAttribute('sandbox', 'allow-same-origin');
    document.body.appendChild(ifr);
    ifr.onload = () => {
      try {
        const doc = ifr.contentDocument;
        const newBonus = { discord: 0, steam: 0, twitch: 0, timesite: 0, playtime: 0 };
        const newArtifacts = [];
        doc.querySelectorAll('p.perk').forEach(p => {
          const ttxt = p.textContent;
          if (/additional\s+(\d+)\s*ARP\b(?=.*Discord)/i.test(ttxt)) { newBonus.discord += +RegExp.$1; }
          if (/Steam quest completions/i.test(ttxt)) { const m = ttxt.match(/(\d+)\s*ARP/i); if (m) newBonus.steam += Number(m[1]); }
          if (/Twitch quests by\s*(\d+)/i.test(ttxt)) { newBonus.twitch += +RegExp.$1; }
          if (/Time on Site ARP limit by\s*(\d+)/i.test(ttxt)) { newBonus.timesite += +RegExp.$1; }
          if (/community events by\s*(\d+)%/i.test(ttxt)) { newBonus.playtime += parseInt(RegExp.$1, 10); }});
        const slots = doc.querySelectorAll(".equipped-artifact-section .slot, .equipped-artifact-container .slot");
        slots.forEach((slot, index) => {
          const nameEl = slot.querySelector(".slot-back .title");
          const statusEl = slot.querySelector(".slot-front .slot-status i");
          if (!nameEl || !statusEl) return;
          const artifactName = nameEl.textContent.trim();
          const isOpen = statusEl.classList.contains("fa-lock-open");
          const isLocked = statusEl.classList.contains("fa-lock");
          const storageKey = "awa-artifact-slot-" + index;
          const prevData = JSON.parse(localStorage.getItem(storageKey) || "{}");
          let txt;
          if (isOpen) {
            txt = t('replaceable');
            localStorage.setItem(storageKey, JSON.stringify({ name: artifactName, status: "open" }));
          } else if (isLocked) {
            if (prevData.name !== artifactName || prevData.status === "open" || !prevData.lockTime) {
              const nowUTC = Date.now();
              localStorage.setItem(storageKey, JSON.stringify({ name: artifactName, status: "lock", lockTime: nowUTC }));
              txt = countdownText(nowUTC);
            } else {
              txt = countdownText(prevData.lockTime);}
          } else {
            txt = t('noreplace');
            if (prevData.name !== artifactName || !prevData.lockTime) {
              localStorage.setItem(storageKey, JSON.stringify({ name: artifactName, status: "lock", lockTime: Date.now() }));}}
          newArtifacts.push({
            title: artifactName,
            timer: txt,
            slot: index});});
        equippedArtifacts = newArtifacts;
        artifactsBonus = newBonus;
      } catch (e) {
        console.error("Artifact data load error:", e);
      } finally {
        document.body.removeChild(ifr);
        const updates = {
          bonusDiscord: artifactsBonus.discord,
          bonusSteam: artifactsBonus.steam,
          bonusTwitch: artifactsBonus.twitch,
          bonusTimesite: artifactsBonus.timesite,
          bonusPlaytime: artifactsBonus.playtime,};
        for (let [id, val] of Object.entries(updates)) {
          const el = document.getElementById(id);
          if (!el) continue;
          el.textContent = '+' + formatNumber(val);
          el.classList.toggle('bonus-nonzero', val !== 0);}
        const tbody = document.querySelector('#equippedTable tbody');
        if (tbody) {
          if (equippedArtifacts.length) {
            tbody.innerHTML = equippedArtifacts.map(a => {
              let spanCls = '';
              if (a.timer.startsWith('✅')) { spanCls = 'countdown-live'; }
              else if (a.timer.startsWith('⏰')) { spanCls = 'countdown-pre'; }
              else if (a.timer.startsWith('❌')) { spanCls = 'countdown-noreplace'; }
              const timerHtml = spanCls ? `<span class="${spanCls}">${a.timer}</span>` : a.timer;
              return `<tr data-slot="${a.slot}"><td>${a.title}</td><td>${timerHtml}</td></tr>`;
            }).join('');
          } else {
            tbody.innerHTML = `<tr><td colspan="2">${t('noArtifacts')}</td></tr>`;}}
        renderReminders();}};}
  function refreshArtifactsProcess() {
    const ifr = document.createElement('iframe');
    ifr.style.display = 'none';
    ifr.src = location.origin + '/user-artifacts-room';
    ifr.setAttribute('sandbox', 'allow-same-origin');
    document.body.appendChild(ifr);
    ifr.onload = () => {
      try {
        const doc = ifr.contentDocument;
        const targetArtifact = doc.querySelector('.artifact-list-item[data-title="H`erkow Warrior Script"]');
        if (!targetArtifact) {
          console.warn("H`erkow Warrior Script not found");
          document.body.removeChild(ifr);
          return;}
        const artifactId = targetArtifact.getAttribute("data-id");
        fetch("/upgrade-user-artifact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ artifactId }),
          credentials: "include"})
          .then(r => r.json())
          .then(() => {
            loadArtifactsData();})
          .catch(err => console.error("Upgrade failed:", err))
          .finally(() => {
            document.body.removeChild(ifr);});
      } catch (e) {
        console.error("Refresh process error:", e);
        document.body.removeChild(ifr);}};}
  function computeReminders() {
    const today = new Date().toDateString();
    if (cacheDate === today && cachedReminders) { return cachedReminders; }
    const nodes = [];
    const now = new Date(),
      utc = new Date(now.toUTCString()),
      wd = utc.getUTCDay(),
      diff = chosenTime - utc.getTime();
    if (getPref('awa-opt-steam-reminder', true) && (wd === 6 || wd === 0)) {
      const div = document.createElement('div');
      div.className = 'artifact-reminder steam-reminder';
      div.innerHTML = wd === 6 ? `${t('steamReminderTomorrow')}` : `${t('steamReminderToday')}`;
      nodes.push(div);}
    if (getPref('awa-opt-discount-reminder', true)) {
      if (diff > 0 && diff <= ONE_DAY) {
        const div = document.createElement('div');
        div.className = 'artifact-reminder discount-reminder';
        div.innerHTML = `${t('discountReminderToday')}`;
        nodes.push(div);
      } else if (diff > ONE_DAY && diff <= TWO_DAY) {
        const div = document.createElement('div');
        div.className = 'artifact-reminder discount-reminder';
        div.innerHTML = `${t('discountReminderTomorrow')}`;
        nodes.push(div);}}
    cacheDate = today;
    cachedReminders = nodes;
    return nodes;}
  function renderReminders() {
    const tab = document.getElementById('tabContentMEG');
    if (!tab) return;
    tab.querySelectorAll('.artifact-reminder').forEach(el => el.remove());
    if (currentTab !== 'artifacts') return;
    const anchor = tab.querySelector('.issues-details');
    computeReminders().forEach(n => {
      if (anchor) tab.insertBefore(n, anchor);
      else tab.appendChild(n);});}
  function updateSpecialEvents() {
    const nowMs = Date.now();
    const diff = chosenTime - nowMs;
    const gvStatus = document.getElementById("seGameVaultStatus");
    const gvTimer = document.getElementById("seGameVaultTimer");
    if (gvStatus && gvTimer) {
      if (diff > 0) {
        gvStatus.textContent = "⏳";
        gvTimer.textContent = formatCountdown(diff);
        gvTimer.classList.add("countdown-pre");
      } else {
        gvStatus.textContent = "▶️";
        gvTimer.textContent = t('open');
        gvTimer.classList.add("countdown-live");}}
    const promoRoot = document.getElementById("promotional-calendar-container");
    const peStat = document.getElementById("sePromoCalStatus");
    const peTime = document.getElementById("sePromoCalTimer");
    const pewStat = document.getElementById("seWeeklyPromoCalStatus");
    const pewTime = document.getElementById("seWeeklyPromoCalTimer");
    let rawSum = 0, bonus = 0, claimedCount = 0, totalDays = 0;
    if (promoRoot) {
      const days = Array.from(promoRoot.querySelectorAll(".promotional-calendar__day"));
      const claimed = days.filter(d => d.querySelector(".promotional-calendar__day-claimed"));
      const arpDays = claimed.filter(d => /\d+\s*ARP$/i.test(d.querySelector("h1").textContent));
      rawSum = arpDays.reduce((sum, d) => sum + parseInt(d.querySelector("h1").textContent), 0);
      const calB = bonusCalendarArp || 0;
      arpDays.forEach(d => {
        const base = parseInt(d.querySelector("h1").textContent, 10);
        const boosted = calculateArp(base + calB, arpMultiplier);
        bonus += boosted - base;});
      claimedCount = claimed.length;
      totalDays = days.reduce((m, d) => Math.max(m, +d.dataset.day), 0);
      const key = `awa-notified-promo-day-${claimedCount}`;
      if (claimedCount > 0 && !localStorage.getItem(key)) {
        alert(t('promoCalendarDayAlert', { claimedCount, totalDays }));
        localStorage.setItem(key, '1');
        const detailsBtn = document.querySelector('.tab-button[data-tab="arpDetails"]');
        if (detailsBtn) detailsBtn.classList.add('event-notice-promo');}}
    const nowTs = Date.now();
    const nowD = new Date();
    const d = new Date(Date.UTC(nowD.getUTCFullYear(), nowD.getUTCMonth(), nowD.getUTCDate(), 0, 0, 0));
    const day = d.getUTCDay();
    if (day === 6) d.setUTCDate(d.getUTCDate() + 6);
    else if (day < 5) d.setUTCDate(d.getUTCDate() + (5 - day));
    const weekStart = d.getTime();
    const weekEnd = weekStart + 24 * 60 * 60 * 1000;
    if (peStat && peTime) {
      peTime.classList.remove("countdown-ended");
      if (promoRoot && nowTs >= promoStart && nowTs < promoTime) {
        const cd3 = formatCountdown(promoTime - nowTs);
        peStat.innerText = claimedCount;
        peTime.innerHTML = bonus > 0
          ? `${rawSum} + ${bonus} ARP<br><span class="countdown-live">${cd3}</span>`
          : `${rawSum} ARP<br><span class="countdown-live">${cd3}</span>`;
      } else {
        peStat.textContent = "-";
        if (nowTs < promoStart) {
          peTime.innerHTML = `<span class="countdown-pre">${formatCountdown(promoStart - nowTs)}</span>`;
        } else {
          peTime.textContent = t('ended');
          peTime.classList.add("countdown-ended");}}}
    if (pewStat && pewTime) {
      pewTime.classList.remove("countdown-ended");
      if (promoRoot && nowTs >= weekStart && nowTs < weekEnd) {
        const cdw = formatCountdown(weekEnd - nowTs);
        pewStat.innerText = claimedCount;
        pewTime.innerHTML = bonus > 0
          ? `${rawSum} + ${bonus} ARP<br><span class="countdown-live">${cdw}</span>`
          : `${rawSum} ARP<br><span class="countdown-live">${cdw}</span>`;
      } else {
        pewStat.textContent = "-";
        if (nowTs < weekStart) {
          pewTime.innerHTML = `<span class="countdown-pre">${formatCountdown(weekStart - nowTs)}</span>`;
        } else {
          const nextFri = new Date(Date.UTC(nowD.getUTCFullYear(), nowD.getUTCMonth(), nowD.getUTCDate(), 0, 0, 0));
          const curDay = nextFri.getUTCDay();
          const daysToFri = curDay === 5 ? 7 : (5 - curDay + 7) % 7 || 7;
          nextFri.setUTCDate(nextFri.getUTCDate() + daysToFri);
          pewTime.innerHTML = `<span class="countdown-pre">${formatCountdown(nextFri.getTime() - nowTs)}</span>`;}}}}
  function updatetabContentMEG(tab) {
    if (tab === 'artifacts') {
      document.getElementById('tabContentMEG').innerHTML = buildArtifactsHtml();
      loadArtifactsData();
      const refreshBtn = document.getElementById("refreshArtifactsBtn");
      if (refreshBtn) {
        refreshBtn.addEventListener("click", () => {
          refreshBtn.classList.add("fa-spin");
          const tbody = document.querySelector('#equippedTable tbody');
          if (tbody) {
            tbody.innerHTML = `<tr><td>${t('loadingArtifacts')}</td><td>　</td></tr>`;}
          refreshArtifactsProcess();
          setTimeout(() => refreshBtn.classList.remove("fa-spin"), 1000);
          if (/^https?:\/\/[^\/]*alienwarearena\.com\/member\/[^\/]+\/artifacts\/?$/.test(window.location.href)) {
            setTimeout(() => window.location.reload(), 2000);}});}}
    else if (tab === 'arpDetails') {
      document.getElementById("tabContentMEG").innerHTML = buildArpDetailsHtml();
      fetchControlCenterData();
      reloadCalendarData();
      loadCommunityEventInfo();
      updateSpecialEvents();
      updateCountdowns();}
    else if (tab === 'info') {
      document.getElementById('tabContentMEG').innerHTML = buildInfoHtml();}
    else if (tab === 'gameVault') {
      const container = document.getElementById('tabContentMEG');
      container.innerHTML = `<div id="game-vault"></div>`;
      const last = localStorage.getItem('awa-gv-discount') || 'd15';
      renderGameVaultTab(last);}
    else if (tab === 'marketplace') {
      const container = document.getElementById('tabContentMEG');
      container.innerHTML = '<div id="marketplace"></div>';
      const last = localStorage.getItem('awa-mp-discount') || 'd15';
      renderMarketplaceTab(last);}
    else if (tab === 'arpLog') {
      const container = document.getElementById('tabContentMEG');
      container.innerHTML = '<div id="arp-log"></div>';
      renderArpLog(container);}
    else if (tab === 'communityGA') {
      const container = document.getElementById('tabContentMEG');
      container.innerHTML = '<div id="community-ga"></div>';
      renderCommunityGA(container);}
    else if (tab === 'giveaways') {
      const container = document.getElementById('tabContentMEG');
      container.innerHTML = '<div id="ga">Loading…</div>';
      renderGiveaways(1);}
    else if (tab === 'achievements') {
      const container = document.getElementById('tabContentMEG');
      container.innerHTML = '<div id="achievements-tab" style="padding:10px;">Loading…</div>';
      renderAchievementsTab();}}
  statusDiv.querySelectorAll('.tab-button').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.classList.contains('active')) return;
      statusDiv.querySelectorAll('.tab-button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentTab = btn.dataset.tab;
      sessionStorage.setItem('awa-current-tab', currentTab);
      updatetabContentMEG(currentTab);
      btn.classList.remove('event-notice', 'event-notice-ce', 'event-notice-promo');});});
  const initialBtn = statusDiv.querySelector(`.tab-button[data-tab="${currentTab}"]`);
  if (initialBtn) {
    initialBtn.classList.add('active');
    updatetabContentMEG(currentTab);
  } else {
    const def = statusDiv.querySelector('.tab-button[data-tab="artifacts"]');
    def.classList.add('active');
    updatetabContentMEG('artifacts');}
  updateDetailsBadge();
  setInterval(updateDetailsBadge, 60000);
  setInterval(() => {
    if (currentTab === 'arpDetails') {
      updateSpecialEvents();
      loadCommunityEventInfo();}}, 300000);
  function updateDetailsBadge() {
    const now = Date.now();
    const btn = document.querySelector('.tab-button[data-tab="arpDetails"]');
    if (!btn) return;
    communityEventsData.forEach(ce => {
      const keyCE = `awa-notified-ce-${ce.start}`;
      if (now >= ce.start && !localStorage.getItem(keyCE)) {
        if (!btn.querySelector('.event-reminder-ce')) {
          btn.classList.add('event-notice-ce');
          alert(t('communityEventStarted'));
          localStorage.setItem(keyCE, '1');}}});
    const keyP = `awa-notified-promo-${promoStart}`;
    if (now >= promoStart && now < promoTime && !localStorage.getItem(keyP)) {
      if (!btn.querySelector('.event-reminder-promo')) {
        btn.classList.add('event-notice-promo');
        alert(t('promotionalCalendarStarted'));
        localStorage.setItem(keyP, '1');}}
    const nowD = new Date();
    const d = new Date(Date.UTC(nowD.getUTCFullYear(), nowD.getUTCMonth(), nowD.getUTCDate(), 0, 0, 0));
    const day = d.getUTCDay();
    if (day === 6) d.setUTCDate(d.getUTCDate() + 6);
    else if (day < 5) d.setUTCDate(d.getUTCDate() + (5 - day));
    const weekStart = d.getTime();
    const keyWP = `awa-notified-weekly-promo-${weekStart}`;
    if (now >= weekStart && now < weekStart + 24 * 3600 * 1000 && !localStorage.getItem(keyWP)) {
      if (!btn.querySelector('.event-reminder-promo')) {
        btn.classList.add('event-notice-promo');
        alert(t('weeklyPromotionalCalendarStarted'));
        localStorage.setItem(keyWP, '1');}}}
  function updateARPBalance() {
    if (typeof arp_balance !== 'undefined') {
      document.getElementById('arpBalance').textContent = arp_balance.toLocaleString();}}
  setInterval(updateARPBalance, 300000);
  updateARPBalance();
  setInterval(() => { if (document.querySelector('.tab-button.active')?.dataset.tab === 'artifacts') { loadArtifactsData(); } }, 300000);
  document.body.addEventListener('click', e => {
    const link = e.target.closest('a.quest-title');
    if (!link || link.dataset.awardOnClick !== 'true') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const id = link.dataset.questId;
    const href = link.href;
    link.setAttribute('target', '_blank');
    fetch(`/ajax/user/quest-award/${id}`, { credentials: 'include' }).then(r => r.json()).then(json => {
      if (json.success) {
        window.open(href, '_blank');
      } else { alert(t('questFailed')); }
    }).catch(() => { alert(t('networkErrorQuest')); });});
  const DISCOUNT_OPTIONS = [
    { key: 'd2', label: '-2%', factor: 0.98 },
    { key: 'd15', label: '-15%', factor: 0.85 },
    { key: 'd17', label: '-17%', factor: 0.85 * 0.98 },
    { key: 'd22', label: '-22%', factor: 0.85 * 0.95 * 0.98 }];
  function getOptionLabel(label) {return label.replace("Option", t('option'));}
  async function fetchGameVaultRows() {
    const res = await fetch(`${location.origin}/ucf/show/2170390/`);
    const text = await res.text();
    const doc = new DOMParser().parseFromString(text, "text/html");
    const vaultTable = Array.from(doc.querySelectorAll("table"))
      .find(tbl => {
        const headers = Array.from(tbl.querySelectorAll("th"))
          .map(th => th.textContent.trim().toUpperCase());
        return headers.includes("GAME") && headers.includes("PLATFORM") && headers.includes("TIER");});
    if (!vaultTable) return [];
    return Array.from(vaultTable.querySelectorAll("tbody tr"))
      .map(tr => {
        const tds = tr.querySelectorAll("td");
        if (tds.length < 4) return null;
        const clean = txt => txt.replace(/\s+/g, " ").trim();
        const gameTd = tds[0];
        const rawText = gameTd.innerText.trim();
        let firstLink = gameTd.querySelector("a")?.href || null;
        let cleanGameName = rawText.replace(/⭐/g, "🌟").replace(/✨/g, "💸");
        if (!cleanGameName.startsWith("Mystery Box")) {
          if (cleanGameName.startsWith("- ")) {
            cleanGameName = "🔻" + cleanGameName.substring(2);
          } else if (cleanGameName.startsWith("-")) {
            cleanGameName = "🔻" + cleanGameName.substring(1).trim();
          } else if (!cleanGameName.startsWith("🔻") && !cleanGameName.startsWith("🌟") && !cleanGameName.startsWith("💸") && !cleanGameName.startsWith("🎮") && !cleanGameName.startsWith("🧧")) {
            cleanGameName = "🔻" + cleanGameName.trim();}}
        let gameHtml = null;
        if (rawText.startsWith("Mystery Box (NA)")) {
          let html = "Mystery Box (NA)";
          const allAnchors = Array.from(gameTd.querySelectorAll("a"));
          const lines = rawText.split("\n").map(l => l.trim()).filter(Boolean);
          for (let i = 1; i < lines.length; i++) {
            const rawLine = lines[i];
            const isStar = rawLine.includes("⭐") || rawLine.includes("🌟");
            const isDollar = rawLine.includes("✨") || rawLine.includes("💸");
            const cleanName = rawLine.replace(/[⭐✨🌟💸]/g, "").replace(/^[-\s]+/, "").trim();
            const prefix = isStar ? "🌟" : (isDollar ? "💸" : "🔻");
            const anchor = allAnchors.find(a => {
              const aText = a.textContent.replace(/[⭐✨🌟💸]/g, "").trim();
              return cleanName.includes(aText) || aText.includes(cleanName);});
            const href = anchor?.href || firstLink;
            html += `<br>${prefix}<a href="${href}" target="_blank">${cleanName}</a>`;}
          gameHtml = html;
        } else if (rawText.startsWith("Mystery Box (Non-NA)")) {
          const lines = rawText.split("\n").map(l => l.trim()).filter(Boolean);
          let html = lines[0];
          for (let i = 1; i < lines.length; i++) {
            const rawLine = lines[i];
            const entry = rawLine.replace(/⭐/g, "🌟").replace(/✨/g, "💸");
            html += `<br>${entry}`;}
          gameHtml = html;
          firstLink = null;}
        return {
          game: cleanGameName,
          link: rawText.startsWith("Mystery Box (Non-NA)") ? null : firstLink,
          gameHtml,
          platform: tds[1].innerText.trim(),
          tier: clean(tds[2].innerText),
          price: parseInt(clean(tds[3].innerText), 10)};})
      .filter(Boolean);}
  function drawGameVault(key, games) {
    const opt = DISCOUNT_OPTIONS.find(x => x.key === key);
    const useSRP = localStorage.getItem("awa-opt-uk-srp") === "true";
    const priceLabel = useSRP ? t("priceSrp") : t("priceArp");
    const convert = val => useSRP ? Math.round(val / 700) : val;
    const tableWrap = document.createElement("div");
    tableWrap.className = "game-vault-table";
    tableWrap.innerHTML = `
      <table class="quest-table">
        <thead>
          <tr>
            <th>${t("game")}</th>
            <th>${t("platform")}</th>
            <th>TIER</th>
            <th>${priceLabel}</th>
            <th>
              ${t("discount")}<br>
              <select id="gv-discount">
                ${DISCOUNT_OPTIONS.map(x =>
      `<option value="${x.key}" ${x.key === key ? "selected" : ""}>
                     ${getOptionLabel(x.label)}
                   </option>`
    ).join("")}
              </select>
            </th>
          </tr>
        </thead>
        <tbody>
          ${games.map(g => `
            <tr data-tier="${g.tier}" data-platform="${g.platform}">
              <td>${g.gameHtml ? g.gameHtml : (g.link ? `<a href="${g.link}" target="_blank">${g.game}</a>` : g.game)}</td>
              <td>${g.platform}</td>
              <td>${g.tier}</td>
              <td>${convert(g.price)}</td>
              <td>${convert(Math.max(g.price > 0 ? 1 : 0, Math.floor(g.price * opt.factor)))}</td>
            </tr>`).join("")}
        </tbody>
      </table>`;
    return tableWrap;}
  async function fetchMarketplaceItems() {
    try {
      const res = await fetch(`${location.origin}/ucf/show/2173957/`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      const doc = new DOMParser().parseFromString(text, "text/html");
      const table = doc.querySelector("table");
      if (!table) return [];
      const cleanText = (txt) => {
        if (!txt) return "";
        let cleaned = txt.replace(/&nbsp;|\u00a0|[\u3000]/g, " ").replace(/\s+/g, " ").trim();
        cleaned = cleaned.replace(/marketplace/gi, t('marketplace'));
        cleaned = cleaned.replace(/daily calendar/gi, t('dailyCalendarShort'));
        cleaned = cleaned.replace(/fragments/gi, t('fragment'));
        cleaned = cleaned.replace(/(\d+)\s*Days/gi, `$1 ${t('days')}`);
        cleaned = cleaned.replace(/(\d+)\s*Month/gi, "$1 Month");
        cleaned = cleaned.replace(/(\d+)\s*Year/gi, "$1 Year");
        return cleaned;};
      return Array.from(table.querySelectorAll("tbody tr"))
        .map(tr => {
          const tds = tr.querySelectorAll("td");
          if (tds.length < 4) return null;
          return {
            item: tds[0].innerHTML.split(/<br\s*\/?>/i).map(l => cleanText(l.replace(/<[^>]*>/g, ""))).join("<br>"),
            obtain: cleanText(tds[1].innerText),
            priceHtml: tds[2].innerHTML.trim(),
            status: tds[3].innerHTML.trim()};})
        .filter(Boolean);
    } catch (e) {
      console.debug('Error fetching marketplace items:', e);
      return [];}}
  function drawMarketplace(key, items) {
    const opt = DISCOUNT_OPTIONS.find(x => x.key === key);
    const useSRP = localStorage.getItem("awa-opt-uk-srp") === "true";
    const priceLabel = useSRP ? t("priceSrp") : t("priceArp");
    const convert = val => useSRP ? Math.round(val / 700) : val;
    const computeDiscount = (priceRaw, factor) => {
      const lines = priceRaw.split(/<br\s*\/?>/i).map(l => {
        const clean = l.replace(/&nbsp;|[\s\u00a0\u3000\u200b,]/g, "").replace(/<[^>]*>/g, "").trim();
        if (/^\d+$/.test(clean)) {
          const val = parseInt(clean, 10);
          const discounted = Math.max(val > 0 ? 1 : 0, Math.floor(val * factor));
          return `<div class="price-val-container"><span class="price-val-numeric">${convert(discounted)}</span></div>`;}
        return `<div class="price-val-container"><span class="price-val-text">-</span></div>`;});
      return lines.join("");};
    const formatPrice = (priceRaw) => {
      const lines = priceRaw.split(/<br\s*\/?>/i).map(l => {
        const clean = l.replace(/&nbsp;|[\s\u00a0\u3000\u200b,]/g, "").replace(/<[^>]*>/g, "").trim();
        if (/^\d+$/.test(clean)) {
          return `<div class="price-val-container"><span class="price-numeric price-val-numeric">${convert(parseInt(clean, 10))}</span></div>`;}
        let displayLine = l.trim();
        if (displayLine.toLowerCase().includes("days") || displayLine.toLowerCase().includes("day")) {
          displayLine = displayLine.replace(/(\d+)\s*Days?/i, `$1 ${t('days')}`);}
        return `<div class="price-val-container"><span class="price-text price-val-text">${displayLine || "-"}</span></div>`;});
      return lines.join("");};
    const processStatus = (statusHtml) => {
      let icon = statusHtml.includes("✅") ? "✅" : statusHtml.includes("⚠️") ? "🔮" : statusHtml.includes("❌") ? "❌" : "";
      let dateMatch = statusHtml.match(/Until\s+([A-Z][a-z]{2}\s+\d{2}(?:\s+\d{2}:\d{2})?)/i);
      let timerAttr = "";
      if (dateMatch) {
        let dateStr = dateMatch[1];
        if (!dateStr.includes(":")) dateStr += " 00:00";
        let year = new Date().getUTCFullYear();
        let target = new Date(`${dateStr} ${year} UTC`);
        if (target.getTime() < Date.now() - 86400000) target = new Date(`${dateStr} ${year + 1} UTC`);
        timerAttr = ` data-until="${target.getTime()}"`;}
      let content = statusHtml.includes("Days") ? statusHtml.replace(/(\d+)\s*Days/i, `$1 ${t('days')}`) : "";
      return `<div ${timerAttr} style="display: flex; align-items: center; justify-content: center;">${icon}<span class="mp-countdown">${content}</span></div>`;};
    const getItemColorHtml = (name) => {
      const lines = (name || "").split("<br>");
      return lines.map(line => {
        const lower = line.trim().toLowerCase();
        let color = "#00f2fe";
        if (lower.startsWith("alienware ")) color = "#A3E635";
        else if (lower.includes("gogift")) color = "#ffd700";
        else if (lower.endsWith(" drp")) color = "#ffffff";
        else if (lower.includes("fragments")) color = "#bd93f9";
        let displayLine = line;
        if (lower.includes("fragments")) {
          displayLine = line.replace(/Fragments/i, t('fragment'));
        }
        return `<span style="color:${color};">${displayLine}</span>`;
      }).join("<br>");};
    const getObtainColor = (obs) => {
      const lower = (obs || "").toLowerCase();
      if (lower.includes("calendar") || lower.includes("日曆") || lower.includes("日历") || lower.includes("カレンダー")) return "#ff79c6";
      if (lower.includes("market") || lower.includes("市場") || lower.includes("市场") || lower.includes("マーケット")) return "#00d8ff";
      return "inherit";};
    const tableWrap = document.createElement("div");
    tableWrap.className = "marketplace-table";
    tableWrap.innerHTML = `
      <table class="quest-table">
        <thead>
          <tr>
            <th>${t("item") || "Item"}</th>
            <th>${t("obtain") || "Obtain"}</th>
            <th>${priceLabel}</th>
            <th>
              ${t("discount")}<br>
              <select id="mp-discount">
                ${DISCOUNT_OPTIONS.map(x =>
      `<option value="${x.key}" ${x.key === key ? "selected" : ""}>
                     ${getOptionLabel(x.label)}
                   </option>`
    ).join("")}
              </select>
            </th>
            <th>${t("statusLabel") || "Status"}</th>
          </tr>
        </thead>
        <tbody>
          ${items.map(item => `
            <tr data-price-raw="${item.priceHtml.replace(/"/g, '&quot;')}">
              <td>${getItemColorHtml(item.item)}</td>
              <td style="color:${getObtainColor(item.obtain)} !important;">${item.obtain}</td>
              <td>${formatPrice(item.priceHtml)}</td>
              <td class="discount-cell">${computeDiscount(item.priceHtml, opt.factor)}</td>
              <td>${processStatus(item.status)}</td>
            </tr>`).join("")}
        </tbody>
      </table>`;
    tableWrap.querySelector("#mp-discount").addEventListener("change", e => {
      const newKey = e.target.value;
      localStorage.setItem("awa-mp-discount", newKey);
      const newOpt = DISCOUNT_OPTIONS.find(x => x.key === newKey);
      tableWrap.querySelectorAll("tbody tr").forEach(tr => {
        const raw = tr.dataset.priceRaw;
        tr.querySelector(".discount-cell").innerHTML = computeDiscount(raw, newOpt.factor);});});
    setTimeout(updateMarketplaceCountdowns, 0);
    return tableWrap;}
  function updateMarketplaceCountdowns() {
    const now = Date.now();
    const banner = document.querySelector(".mp-banner-container [data-until]");
    document.querySelectorAll(".marketplace-table [data-until], .mp-banner-container [data-until]").forEach(el => {
      const until = parseInt(el.dataset.until, 10);
      const diff = until - now;
      const d = Math.max(0, Math.floor(diff / 86400000));
      const h = Math.max(0, Math.floor((diff % 86400000) / 3600000));
      const m = Math.max(0, Math.floor((diff % 3600000) / 60000));
      const s = Math.max(0, Math.floor((diff % 60000) / 1000));
      const pad = n => n.toString().padStart(2, '0');
      if (el.closest('.mp-banner-container')) {
        const elD = document.getElementById('mp-d');
        const elH = document.getElementById('mp-h');
        const elM = document.getElementById('mp-m');
        const elS = document.getElementById('mp-s');
        if (elD) elD.innerText = pad(d);
        if (elH) elH.innerText = pad(h);
        if (elM) elM.innerText = pad(m);
        if (elS) elS.innerText = pad(s);
      } else {
        const span = el.querySelector(".mp-countdown");
        if (!span) return;
        if (diff <= 0) {
          span.textContent = t('expired').toUpperCase();
          return;}
        let parts = [];
        if (d > 0) parts.push(`${d}${t('daysShortCaps').charAt(0).toUpperCase()}`);
        parts.push(`${h}${t('hrsShortCaps').charAt(0).toUpperCase()}`);
        parts.push(`${m}${t('minShortCaps').charAt(0).toUpperCase()}`);
        span.textContent = parts.join(" ");}});
    if (window.mpTimerRequest) cancelAnimationFrame(window.mpTimerRequest);
    window.mpTimerRequest = requestAnimationFrame(updateMarketplaceCountdowns);}
  function renderMarketplaceBanner(items) {
    const expiring = items
      .map(item => {
        let dateMatch = item.status.match(/Until\s+([A-Z][a-z]{2}\s+\d{2}(?:\s+\d{2}:\d{2})?)/i);
        if (!dateMatch) return null;
        let dateStr = dateMatch[1];
        if (!dateStr.includes(":")) dateStr += " 00:00";
        let year = new Date().getUTCFullYear();
        let target = new Date(`${dateStr} ${year} UTC`);
        if (target.getTime() < Date.now() - 86400000) target = new Date(`${dateStr} ${year + 1} UTC`);
        return {
          name: item.item,
          until: target.getTime(),
          isAvailable: item.status.includes("✅")};})
      .filter(x => x && x.until > Date.now())
      .sort((a, b) => a.until - b.until);
    if (!expiring.length) return "";
    const closestDate = expiring[0].until;
    const atClosest = expiring.filter(x => x.until === closestDate);
    const hasAvailable = atClosest.some(x => x.isAvailable);
    const selectedItems = hasAvailable ? atClosest.filter(x => x.isAvailable) : atClosest;
    const totals = {};
    selectedItems.forEach(si => {
      si.name.split(/<br\s*\/?>/gi).forEach(line => {
        const cleaned = line.replace(/<[^>]*>/g, "").trim();
        const match = cleaned.match(/^([\d,]+)\s+(.*)$/);
        if (match) {
          const val = parseInt(match[1].replace(/,/g, ""), 10);
          const unit = match[2].trim();
          totals[unit] = (totals[unit] || 0) + val;
	} else if (cleaned) {totals[cleaned] = (totals[cleaned] || -1);}});});
    const listHtml = Object.entries(totals).map(([unit, val]) => {
      return val === -1 ? unit : `${val.toLocaleString()} ${unit}`;}).join("\n");
    return `
        <div class="mp-banner-container">
            <div class="mp-banner-label">${t('expireSoon').replace(' ', '<br>')}</div>
            <div class="mp-banner-content">${listHtml}</div>
            <div class="mp-banner-right">
                <div class="mp-timer-container" data-until="${closestDate}">
                    <div class="mp-timer-box">
                        <div class="mp-timer-value" id="mp-d">--</div>
                        <div class="mp-timer-label">${t('daysShortCaps')}</div>
                    </div>
                    <div class="mp-timer-colon">:</div>
                    <div class="mp-timer-box">
                        <div class="mp-timer-value" id="mp-h">--</div>
                        <div class="mp-timer-label">${t('hrsShortCaps')}</div>
                    </div>
                    <div class="mp-timer-colon">:</div>
                    <div class="mp-timer-box">
                        <div class="mp-timer-value" id="mp-m">--</div>
                        <div class="mp-timer-label">${t('minShortCaps')}</div>
                    </div>
                    <div class="mp-timer-colon">:</div>
                    <div class="mp-timer-box">
                        <div class="mp-timer-value" id="mp-s">--</div>
                        <div class="mp-timer-label">${t('secShortCaps')}</div>
                    </div>
                </div>
                <a href="${location.origin}/marketplace/" target="_blank" class="mp-banner-link-btn" title="${t('goToMarketplace')}">
                    <i class="fa-solid fa-arrow-up-right-from-square"></i>
                </a>
            </div>
        </div>
      `;}
  async function renderMarketplaceTab(selectedKey = "d15") {
    try {
      if (window.mpTimerRequest) cancelAnimationFrame(window.mpTimerRequest);
      const container = document.getElementById("marketplace");
      if (!container) return;
      container.innerHTML = `
        <div style="padding:10px 0; text-align:center; color:#00f2fe; font-weight:600;">
          ${t('loadingMarketplace') || 'Loading marketplace...'}
        </div>`;
      const items = await fetchMarketplaceItems();
      if (!items.length) {
        container.innerHTML = `<div style="padding:10px 0; text-align:center; color:#ff4444;">${t('noMarketplaceData') || 'No data found.'}</div>`;
        return;}
      const bannerHtml = renderMarketplaceBanner(items);
      container.innerHTML = bannerHtml;
      container.appendChild(drawMarketplace(selectedKey, items));
    } catch (e) {
      console.error("Error loading Marketplace:", e);
      const container = document.getElementById("marketplace");
      if (container) container.textContent = t('errorLoadingMarketplace');}}
  function updateGameVaultTimer() {
    const container = document.querySelector('.gv-timer-container');
    if (!container) return;
    const targetTime = typeof chosenTime !== 'undefined' ? chosenTime : getNextMondayMidnightUTC().getTime();
    const now = new Date();
    const diff = targetTime - now.getTime();
    if (diff <= 0) {
      ['d', 'h', 'm', 's'].forEach(k => document.getElementById(`gv-${k}`).innerText = '00');
      return;}
    const d = Math.floor(diff / (1000 * 60 * 60 * 24));
    const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const m = Math.floor((diff / (1000 * 60)) % 60);
    const s = Math.floor((diff / 1000) % 60);
    const pad = n => n.toString().padStart(2, '0');
    const elD = document.getElementById('gv-d');
    const elH = document.getElementById('gv-h');
    const elM = document.getElementById('gv-m');
    const elS = document.getElementById('gv-s');
    if (elD) elD.innerText = pad(d);
    if (elH) elH.innerText = pad(h);
    if (elM) elM.innerText = pad(m);
    if (elS) elS.innerText = pad(s);
    const boxes = document.querySelectorAll('.gv-timer-box');
    if (diff < 1000 * 60 * 60 * 24) {
      boxes.forEach(b => b.classList.add('urgent'));} else {boxes.forEach(b => b.classList.remove('urgent'));}
    if (window.gvTimerRequest) cancelAnimationFrame(window.gvTimerRequest);
    window.gvTimerRequest = requestAnimationFrame(updateGameVaultTimer);}
  window.addEventListener('beforeunload', () => {
    if (window.gvTimerRequest) cancelAnimationFrame(window.gvTimerRequest);});
  async function renderGameVaultTab(selectedKey = "d15") {
    try {
      const container = document.getElementById("game-vault");
      if (!container) return;
      if (!container.querySelector('.game-vault-table')) {
        container.innerHTML = `
            <div style="padding:10px 0; text-align:center; color:#00f2fe; font-weight:600;">
                ${t('initGameVaultStatus')}
            </div>`;}
      const games = await fetchGameVaultRows();
      if (!games.length) {
        container.innerHTML = "";
        container.textContent = t('noGameVaultData');
        return;}
      const gameVaultLink = `${location.origin}/marketplace/game-vault`;
      container.innerHTML = `
        <div class="gv-timer-container">
          <div class="gv-timer-box">
            <div class="gv-timer-value" id="gv-d">--</div>
            <div class="gv-timer-label">${t('daysShortCaps')}</div>
          </div>
          <div class="gv-timer-colon">:</div>
          <div class="gv-timer-box">
            <div class="gv-timer-value" id="gv-h">--</div>
            <div class="gv-timer-label">${t('hrsShortCaps')}</div>
          </div>
          <div class="gv-timer-colon">:</div>
          <div class="gv-timer-box">
            <div class="gv-timer-value" id="gv-m">--</div>
            <div class="gv-timer-label">${t('minShortCaps')}</div>
          </div>
          <div class="gv-timer-colon">:</div>
          <div class="gv-timer-box">
            <div class="gv-timer-value" id="gv-s">--</div>
            <div class="gv-timer-label">${t('secShortCaps')}</div>
          </div>
          <a href="${gameVaultLink}" target="_blank" class="gv-link-btn" title="${t('goToGameVault')}">
            <i class="fa-solid fa-arrow-up-right-from-square"></i>
          </a>
        </div>
      `;
      container.appendChild(drawGameVault(selectedKey, games));
      updateGameVaultTimer();
      container.querySelector("#gv-discount").addEventListener("change", e => {
        const key = e.target.value;
        localStorage.setItem("awa-gv-discount", key);
        renderGameVaultTab(key);});
    } catch (e) {
      console.error("Error loading Game Vault:", e);
      const container = document.getElementById("game-vault");
      if (container) container.textContent = t('errorLoadingGameVault');}}
  document.addEventListener('click', function (e) {
    const summary = e.target.closest('summary');
    if (!summary) return;
    const details = summary.parentElement;
    if (!details || !details.classList.contains('issues-details')) return;
    if (details.classList.contains('main-issues')) {
      if (!details.open) {
        details.open = true;}
      e.preventDefault();
      e.stopPropagation();
      return;}
    if (!details.open) {
      const container = details.parentElement;
      if (container) {
        const others = container.querySelectorAll(':scope > details.issues-details');
        others.forEach(d => {
          if (d !== details && !d.classList.contains('main-issues')) {
            d.removeAttribute('open');}});}}});
  function renderArpLog(container) {
    container.innerHTML = `
        <div class="arp-controls">
            <input type="date" id="arp-start" class="arp-input">
            <span style="margin:0 6px; color:var(--text-dim); font-size:12px;">${t('to')}</span>
            <input type="date" id="arp-end" class="arp-input">
            <button id="arp-load" class="arp-load-btn">${t('load')}</button>
        </div>
        <div id="arp-results"></div>
    `;
    const now = new Date();
    const utcYear = now.getUTCFullYear();
    const utcMonth = now.getUTCMonth();
    const start = new Date(Date.UTC(utcYear, utcMonth, 1));
    const end = new Date(Date.UTC(utcYear, utcMonth + 1, 0));
    document.getElementById("arp-start").value = start.toISOString().split("T")[0];
    document.getElementById("arp-end").value = end.toISOString().split("T")[0];
    document.getElementById("arp-load").addEventListener("click", async () => {
      const from = document.getElementById("arp-start").value;
      const to = document.getElementById("arp-end").value;
      const url = `${location.origin}/account/arp-log?from=${from}&to=${to}&max=500000`;
      const resp = await fetch(url, { credentials: "include" });
      const html = await resp.text();
      const doc = new DOMParser().parseFromString(html, "text/html");
      const rows = doc.querySelectorAll(".card-table-row");
      const entries = [];
      rows.forEach(row => {
        const action = row.querySelector(".col-lg-5, .col-4")?.innerText.trim();
        const arp = row.querySelector(".text-center")?.innerText.trim();
        const date = row.querySelector(".justify-content-end")?.innerText.trim();
        if (action && arp && date) entries.push({ action, arp: parseInt(arp, 10), date });});
      renderArpAccordion(entries);});}
  function renderArpAccordion(entries) {
    const priorityMap = {
      "Daily Login Calendar": 1,
      "Daily Login Streak": 2,
      "Complete Minigame": 3,
      "Time on Site": 4,
      "Twitch Passive": 5,
      "Discord Poll": 6,
      "Steam Quest": 7};
    const grouped = {};
    entries.forEach(e => {
      if (!grouped[e.date]) grouped[e.date] = [];
      grouped[e.date].push(e);});
    const container = document.getElementById("arp-results");
    container.innerHTML = "";
    const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a));
    sortedDates.forEach(date => {
      const items = grouped[date];
      items.sort((a, b) => {
        const pA = priorityMap[a.action] || 999;
        const pB = priorityMap[b.action] || 999;
        if (pA !== pB) return pA - pB;
        return a.action.localeCompare(b.action);});
      const total = items.reduce((sum, i) => sum + i.arp, 0);
      const row = document.createElement("div");
      row.className = "arp-list-row";
      row.innerHTML = `
                <div class="arp-row-header">
                    <span class="arp-date">${date}</span>
                    <span class="arp-total">${total} ARP <i class="fa-solid fa-caret-right"></i></span>
                </div>
                <div class="arp-row-details" style="display:none;"></div>
            `;
      const detailsDiv = row.querySelector(".arp-row-details");
      items.forEach(item => {
        const detailItem = document.createElement("div");
        detailItem.className = "arp-detail-item";
        detailItem.innerHTML = `<span>${item.action}</span><span>${item.arp}</span>`;
        detailsDiv.appendChild(detailItem);});
      const header = row.querySelector(".arp-row-header");
      const icon = header.querySelector("i");
      header.addEventListener("click", () => {
        const isOpen = detailsDiv.style.display === "block";
        detailsDiv.style.display = isOpen ? "none" : "block";
        icon.className = isOpen ? "fa-solid fa-caret-right" : "fa-solid fa-caret-down";
        row.classList.toggle("open", !isOpen);});
      container.appendChild(row);});}
  function parseUtcDate(dateStr) {
    if (!dateStr || typeof dateStr !== "string") return null;
    const m = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
    if (!m) return null;
    const [, y, mo, d, h, mi] = m;
    return new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi));}
  function countdownString(targetDate) {
    const nowUtcMs = Date.now();
    const diffMs = targetDate.getTime() - nowUtcMs;
    if (diffMs <= 0) return t('expired');
    const diffMinutes = Math.floor(diffMs / 60000);
    const hours = Math.floor(diffMinutes / 60);
    const minutes = diffMinutes % 60;
    const days = Math.floor(hours / 24);
    if (days > 0) return `${days}${t('daysShort')} ${hours % 24}${t('hoursShort')}`;
    return `${hours}${t('hoursShort')} ${minutes}${t('minutesShort')}`;}
  function saveCache(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify({
        timestamp: Date.now(),
        data: data
      }));
    } catch (e) { console.error("Cache save failed", e); }}
  function loadCache(key) {
    try {
      const item = localStorage.getItem(key);
      if (!item) return null;
      return JSON.parse(item).data;
    } catch (e) { return null; }}
  function getCookie(name) {
    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) return parts.pop().split(';').shift();}
  function detectGiveawayType(title) {
    if (title.includes("Blind Auction")) return "💸";
    if (title.includes("Sweepstakes")) return "🎟️";
    return "";}
  async function fetchGiveawayType(id) {
    const cleanId = String(id).split(':')[0];
    try {
      const res = await fetch(`${location.origin}/community-giveaways/${cleanId}`);
      const text = await res.text();
      if (text.includes("Blind Auction")) return "💸";
      if (text.includes("Sweepstakes")) return "🎟️";
      return "";
    } catch { return ""; }}
  async function detectEnteredStatus(id, delayMs = 2000) {
    const cleanId = String(id).split(':')[0];
    try {
      const res = await fetch(`${location.origin}/community-giveaways/${cleanId}`, {
        headers: { "accept": "text/html" },
        credentials: "include"});
      if (!res.ok) return false;
      const html = await res.text();
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, "text/html");
      const statusEl = doc.querySelector(".giveaway-status");
      return !!(statusEl && /entered/i.test(statusEl.textContent));} catch {return false;}}
  function detectAwaStatus(id, delayMs = 2000) {
    const cleanId = String(id).split(':')[0];
    return new Promise(resolve => {
      const iframe = document.createElement("iframe");
      iframe.style.display = "none";
      iframe.src = `${location.origin}/ucf/show/${cleanId}/`;
      document.body.appendChild(iframe);
      iframe.onload = () => {
        setTimeout(() => {
          try {
            const doc = iframe.contentDocument || iframe.contentWindow.document;
            const text = doc.body.innerText;
            const notifyContainer = doc.querySelector('[data-notify="container"]');
            const hasNotify = !!notifyContainer;
            const notifyText = notifyContainer ? notifyContainer.innerText : "";
            const claimed = hasNotify || /already claimed/i.test(text) || !!doc.getElementById('key-claimed') || doc.querySelector('.key-code') || (notifyText.toLowerCase().includes("key:"));
            const entered = /already entered/i.test(text) || claimed;
            resolve({
              entered: !!entered,
              claimed: !!claimed});
          } catch (e) {
            console.warn("Error in detectAwaStatus iframe:", e);
            resolve({ entered: false, claimed: false });
          } finally {if (iframe.parentNode) document.body.removeChild(iframe);}}, delayMs);};});}
  function formatTitle(title) {
    if (!title) return "";
    let clean = title.replace(/\s+Giveaway$/i, "").trim();
    if (clean.toLowerCase().includes("steam")) return "🎮 " + clean;
    if (clean.toLowerCase().includes("dlc") || clean.toLowerCase().includes("pack") || clean.toLowerCase().includes("package")) return "🧧 " + clean;
    return "🎁 " + clean;}
  function parseTier(html) {
    const t = document.createElement("div");
    t.innerHTML = html;
    const txt = t.textContent || "";
    const tierMatch = txt.match(/Tier\s+(\d+)/i);
    if (tierMatch) return `${tierMatch[1]}+`;
    const redeemMatch = txt.match(/redeeming\s+(\d+)\s+ARP/i);
    if (redeemMatch) return `${redeemMatch[1]} ARP`;
    const arpMatch = txt.match(/(\d+)\s*ARP/i);
    if (arpMatch) return `${arpMatch[1]} ARP`;
    return "1+";}
  function getSavedTiers() {
    try { return JSON.parse(localStorage.getItem('awa_ga_tiers')) || {}; }
    catch { return {}; }}
  function saveTierToLocal(id, tierStr) {
    const tiers = getSavedTiers();
    tiers[id] = tierStr;
    localStorage.setItem('awa_ga_tiers', JSON.stringify(tiers));}
  const GA_COOKIE_NAME = "awa_claimed_giveaways";
  const GIVEAWAY_KEYS_CACHE_KEY = "awa_giveaway_keys_cache";
  const PAGE_SIZE = 15;
  function getClaimedFromCookie() {
    const raw = document.cookie.split("; ").find(r => r.trim().startsWith(GA_COOKIE_NAME + "="));
    if (!raw) return [];
    try { return JSON.parse(decodeURIComponent(raw.split("=")[1])); }
    catch { return []; }}
  function saveClaimedToCookie(ids) {
    const expires = new Date();
    expires.setFullYear(expires.getFullYear() + 1);
    document.cookie = `${GA_COOKIE_NAME}=${encodeURIComponent(JSON.stringify(ids))}; expires=${expires.toUTCString()}; path=/`;}
  function buildGiveawayKeysMapFromWindow(win) {
    if (!win || !Array.isArray(win.giveawayKeys)) return {};
    return win.giveawayKeys.reduce((acc, e) => {
      acc[e.giveaway_id] = {
        status: e.status,
        remaining: typeof e.remaining === "number" ? e.remaining : null};
      return acc;}, {});}
  async function ensureGiveawayKeys(firstIdForBootstrap) {
    if (window.giveawayKeys && Object.keys(window.giveawayKeys).length > 2) {
      return buildGiveawayKeysMapFromWindow(window);}
    const cached = localStorage.getItem(GIVEAWAY_KEYS_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Date.now() - (parsed.ts || 0) < 30 * 60 * 1000) return parsed.map;}
    if (!firstIdForBootstrap) return {};
    return new Promise(resolve => {
      const ifr = document.createElement("iframe");
      ifr.style.cssText = "display:none;width:1px;height:1px;opacity:0;";
      ifr.src = `${location.origin}/community-giveaways/${firstIdForBootstrap}`;
      document.body.appendChild(ifr);
      let waited = 0;
      const poll = setInterval(() => {
        try {
          const iw = ifr.contentWindow;
          const m = buildGiveawayKeysMapFromWindow(iw);
          if (Object.keys(m).length) {
            clearInterval(poll);
            document.body.removeChild(ifr);
            localStorage.setItem(GIVEAWAY_KEYS_CACHE_KEY, JSON.stringify({ ts: Date.now(), map: m }));
            resolve(m);
          }} catch { }
        waited += 500;
        if (waited >= 8000) {
          clearInterval(poll);
          if (ifr.parentNode) document.body.removeChild(ifr);
          resolve({});}}, 500);});}
  async function fetchGiveawayPage(page = 1) {
    const url = page === 1
      ? `${location.origin}/esi/featured-tile-data/CommunityGiveaway`
      : `${location.origin}/esi/featured-tile-data/CommunityGiveaway/${page}`;
    const res = await fetch(url, {
      headers: { "accept": "*/*", "x-requested-with": "XMLHttpRequest" },
      credentials: "include"});
    return res.json();}
  async function renderCommunityGA(container) {
    const mount = container.querySelector('#community-ga');
    if (!mount) return;
    mount.innerHTML = `
    <table class="awa-table community-ga-table">
      <thead>
        <tr>
          <th>${currentLang === 'English' ? '🎁 GA' : '🎁 ' + t('GA')}</th>
          <th>🏆 TIER</th>
          <th>⭐ ${t('host') || 'Host'}</th>
          <th>⏰ ${t('ends') || 'Ends'}</th>
        </tr>
      </thead>
      <tbody></tbody>
    </table>
  `;
    const tbody = mount.querySelector('tbody');
    const renderRows = (items) => {
      tbody.innerHTML = "";
      const nowUtcMs = Date.now();
      const active = items
        .map(g => ({ g, closesUtc: parseUtcDate(g.closesAt) }))
        .filter(x => x.closesUtc && x.closesUtc.getTime() > nowUtcMs);
      active.sort((a, b) => {
        const ad = a.closesUtc.getTime();
        const bd = b.closesUtc.getTime();
        if (ad !== bd) return ad - bd;
        return (a.g.title || "").localeCompare(b.g.title || "");});
      for (const { g } of active) {
        const url = `${location.origin}/community-giveaways/${g.id}`;
        const row = document.createElement('tr');
        row.setAttribute("data-ga-id", g.id);
        let typeIcon = detectGiveawayType(g.title);
        if (g.detectedType) typeIcon = g.detectedType;
        const isEntered = g.userHasEntered;
        const timeStr = countdownString(parseUtcDate(g.closesAt));
        if (isEntered) row.classList.add('entered-ga');
        row.setAttribute('data-tier', (g.tier || 1) + '+');
        row.innerHTML = `
          <td><a href="${url}" target="_blank"><span class="ga-type-icon">${typeIcon}</span> ${g.title}</a></td>
          <td>${g.tier || 1}+</td>
          <td>${g.creator?.username || ''}</td>
          <td>${timeStr}</td>
        `;
        tbody.appendChild(row);}};
    const cachedData = loadCache('awa-community-ga');
    if (cachedData) renderRows(cachedData);
    const delay = (ms) => new Promise(r => setTimeout(r, ms));
    let allGiveaways = [];
    const MAX_PAGE = 5;
    for (let page = 1; page <= MAX_PAGE; page++) {
      try {
        const data = await fetchGiveawayPage(page);
        const items = Array.isArray(data?.data) ? data.data : (Array.isArray(data) ? data : []);
        if (items.length === 0) break;
        allGiveaways = allGiveaways.concat(items);
        if (page < MAX_PAGE) await delay(300);
      } catch (e) {
        if (page === 1) console.error("Community GA: Error fetching page 1", e);
        else console.warn(`Community GA: Stopped fetching at page ${page} due to error.`);
        break;}}
    if (cachedData) {
      allGiveaways.forEach(newItem => {
        const cachedItem = cachedData.find(c => c.id === newItem.id);
        if (cachedItem) {
          if (cachedItem.detectedType) {
            newItem.detectedType = cachedItem.detectedType;
            newItem.detectedTypeChecked = true;}
          if (cachedItem.userHasEntered) {
            newItem.userHasEntered = true;}}});}
    renderRows(allGiveaways);
    saveCache('awa-community-ga', allGiveaways);
    const runBackgroundChecks = async () => {
      for (const item of allGiveaways) {
        if (item.userHasEntered) continue;
        try {
          await delay(500);
          const row = tbody.querySelector(`tr[data-ga-id="${item.id}"]`);
          if (!row) continue;
          const icon = await fetchGiveawayType(item.id);
          if (icon !== item.detectedType) {
            item.detectedType = icon;
            item.detectedTypeChecked = true;
            const iconEl = row.querySelector('.ga-type-icon');
            if (iconEl) iconEl.textContent = icon;}
          if (!item.userHasEntered) {
            const entered = await detectEnteredStatus(item.id, 2000);
            if (entered) {
              item.userHasEntered = true;
              row.classList.add('entered-ga');}}
          saveCache('awa-community-ga', allGiveaways);
        } catch (e) { console.warn("Background check failed for", item.id); }}};
    runBackgroundChecks();}
  function cancelCommunityGA() {}
  const GAtabs = [];
  GAtabs.push({
    id: "communityGA",
    title: translations[currentLang].communityGA,
    render: renderCommunityGA,
    onClose: cancelCommunityGA});
  let dynamicStartsWithList = [];
  const STARTS_WITH_LIST_URL = "https://raw.githubusercontent.com/MeguminShiro/awa-megumin-alien-center/main/galist.txt";
  async function updateStartsWithList() {
    if (!STARTS_WITH_LIST_URL || STARTS_WITH_LIST_URL.includes("YOUR_USERNAME")) return;
    try {
      const cachedStr = localStorage.getItem('awa-starts-with-list-cache');
      if (cachedStr) {
        const cached = JSON.parse(cachedStr);
        if (Date.now() - cached.timestamp < 24 * 60 * 60 * 1000) {
          if (cached.data && cached.data.length > 0) {
            dynamicStartsWithList = cached.data;}
          return;}}
      const res = await fetch(STARTS_WITH_LIST_URL);
      if (res.ok) {
        const text = await res.text();
        const list = text.split('\n').map(s => s.trim().toLowerCase()).filter(s => s.length > 0);
        if (list.length > 0) {
          dynamicStartsWithList = list;
          localStorage.setItem('awa-starts-with-list-cache', JSON.stringify({
            timestamp: Date.now(),
            data: list}));}}} catch (e) {console.warn("Failed to update startsWith list from external source", e);}}
  updateStartsWithList();
  function formatTitle(rawTitle) {
    let title = rawTitle.replace(/ Key Giveaway$/, "").replace(/ Giveaway$/, "");
    if (title.endsWith(" Steam Playtest")) return `🎮 Steam｜${title.replace(/ Steam Playtest$/, "")} Playtest`;
    if (title.endsWith(" Steam Game Key")) return `🎮 Steam｜${title.replace(/ Steam Game Key$/, "")}`;
    if (title.endsWith(" Steam Game")) return `🎮 Steam｜${title.replace(/ Steam Game$/, "")}`;
    if (title.endsWith(" Steam")) return `🎮 Steam｜${title.replace(/ Steam$/, "")}`;
    if (title.endsWith(" DLC")) return `🧧 DLC｜${title.replace(/ DLC$/, "")}`;
    if (title.endsWith(" Epic Game") || title.endsWith(" Epic Games")) return `🎮 Epic Games｜${title.replace(/ Epic (Game|Games)$/, "")}`;
    const startsWithList = dynamicStartsWithList || [];
    for (const prefix of startsWithList) {
      if (title.toLowerCase().startsWith(prefix)) {
        let rest = title.slice(prefix.length);
        rest = rest.trimStart();
        rest = rest.replace(/^:\s*/, "");
        const originalPrefix = title.substring(0, prefix.length);
        if (!rest) {return `🧧 ${originalPrefix}`;}
        return `🧧 ${originalPrefix}｜${rest}`;}}
    if (title.endsWith(" Exclusive Alienware Game Pack")) return `🧧 ${title.replace(/ Exclusive Alienware Game Pack$/, "｜Exclusive Alienware Game Pack")}`;
    if (title.endsWith(" Exclusive Game Pack")) return `🧧 ${title.replace(/ Exclusive Game Pack$/, "｜Exclusive Game Pack")}`;
    if (title.endsWith(" Alienware Game Pack")) return `🧧 ${title.replace(/ Alienware Game Pack$/, "｜Alienware Game Pack")}`;
    if (title.endsWith(" Game Pack")) return `🧧 ${title.replace(/ Game Pack$/, "｜Game Pack")}`;
    return title;}
  async function renderGiveaways(page = 1) {
    if (typeof page !== "number") page = 1;
    const container = document.querySelector("#ga");
    if (!container) return;
    container.innerHTML = `
      <div style="padding:6px 0; text-align:center; color:#00f2fe; font-weight:600;">
        ${t('initGiveawayStatus')} <span id="ga-progress">0%</span>
      </div>
    `;
    const progressEl = container.querySelector("#ga-progress");
    let p = 0;
    const progTimer = setInterval(() => {
      p = Math.min(95, p + 5);
      if (progressEl) progressEl.textContent = `${p}%`;}, 150);
    const renderPagination = () => {
      return `
        <div class="awa-pagination-container" style="display:flex; justify-content:center; margin-top:10px;">
          <div class="awa-pagination" style="display:flex; align-items:center; gap:4px; background:rgba(0,0,0,0.4); padding:4px 8px; border-radius:16px; border:1px solid rgba(255,255,255,0.1);">
            <button id="awa-ga-prev" ${page <= 1 ? "disabled" : ""} title="${t('prev')}">«</button>
            <span style="font-family:monospace; color:#ccc; font-size:12px; margin:0 4px;">${t('Page')} ${page}</span>
            <button id="awa-ga-next" title="${t('next')}">»</button>
            <div style="width:1px; height:16px; background:rgba(255,255,255,0.2); margin:0 6px;"></div>
            <input id="awa-ga-page-input" type="number" min="1" placeholder="#" style="width:36px; background:#111; color:#fff; border:1px solid #333; border-radius:4px; text-align:center; padding:2px; font-size:11px;">
            <button id="awa-ga-page-go" style="font-size:11px; padding:2px 8px;">${t('Go')}</button>
            <button id="awa-ga-page-home" title="${t('backToPage1')}" style="font-size:11px; padding:2px 6px;">⏮</button>
          </div>
        </div>
      `;};
    const attachPageEvents = () => {
      container.querySelector("#awa-ga-prev")?.addEventListener("click", () => renderGiveaways(page - 1));
      container.querySelector("#awa-ga-next")?.addEventListener("click", () => renderGiveaways(page + 1));
      const input = container.querySelector("#awa-ga-page-input");
      const goBtn = container.querySelector("#awa-ga-page-go");
      const homeBtn = container.querySelector("#awa-ga-page-home");
      goBtn?.addEventListener("click", () => {
        const val = parseInt(input?.value, 10);
        if (Number.isFinite(val) && val > 0) renderGiveaways(val);});
      input?.addEventListener("keydown", e => {if (e.key === "Enter") goBtn?.click();});
      homeBtn?.addEventListener("click", () => renderGiveaways(1));};
    const renderGAList = (items) => {
      const gkMap = window._currentGkMap || {};
      const claimedIds = getClaimedFromCookie();
      container.innerHTML = "";
      let html = `
        <table class="awa-giveaways-table">
          <thead><tr><th>🎁 GA</th><th>🏆 TIER</th><th>📍 ${t('statusLabel')}</th></tr></thead>
          <tbody>
      `;
      items.slice(0, PAGE_SIZE).forEach(item => {
        const title = formatTitle(item.title);
        const link = `${location.origin}/ucf/show/${item.id}/`;
        const gk = gkMap[item.id];
        let status = "⌛";
        let claimed = false;
        if (gk?.status === "assigned" || claimedIds.includes(parseInt(item.id))) {
          status = "🔑";
          claimed = true;
          if (!claimedIds.includes(parseInt(item.id))) {
            claimedIds.push(parseInt(item.id));
            saveClaimedToCookie(claimedIds);}}
        let tierLabel = '1+';
        let tierNum = '1';
        let arpVal = null;
        const combinedText = (item.description || "") + " " + (item.instructions || "");
        const arpMatch = combinedText.match(/(?:spending|redeeming|costs?|requires(?: redeeming)?)\s*(\d+)\s*ARP/i) || combinedText.match(/(\d+)\s*ARP\s*(?:to claim|required|for)/i);
        const tierMatch = combinedText.match(/(?:Tier\s+|Level\s+)(\d+)/i);
        if (arpMatch) {arpVal = arpMatch[1];}
        if (tierMatch) {tierNum = tierMatch[1];
        } else if (!arpMatch) {
          let fallback = item.tier || '1+';
          if (typeof fallback === 'string' && fallback.toLowerCase().startsWith('tier ')) {
            fallback = fallback.replace(/tier\s+/i, '') + '+';}
          tierNum = String(fallback).match(/\d+/)?.[0] || '1';}
        if (arpVal && tierMatch) {
          tierLabel = arpVal + " ARP";
        } else if (arpVal) {
          tierLabel = arpVal + " ARP";
        } else if (tierMatch) {
          tierLabel = tierNum + "+";
        } else {
          let fallback = item.tier || '1+';
          if (typeof fallback === 'string' && fallback.toLowerCase().startsWith('tier ')) {
            fallback = fallback.replace(/tier\s+/i, '') + '+';}
          tierLabel = fallback;}
        const savedTiers = getSavedTiers();
        if (savedTiers[item.id] !== tierLabel) {
          saveTierToLocal(item.id, tierLabel);}
        html += `
          <tr data-ga-id="${item.id}" data-tier="${tierLabel}" ${arpVal ? `data-arp="${arpVal}"` : ''} class="${claimed ? 'claimed-ga' : ''}">
            <td><a href="${link}" target="_blank">${title}</a></td>
            <td class="ga-tier-cell">${tierLabel}</td>
            <td class="ga-status-cell" data-id="${item.id}" data-url="${link}">${status}</td>
          </tr>
        `;});
      html += `</tbody></table>`;
      container.innerHTML = html;
      container.innerHTML += renderPagination();
      attachPageEvents();};
    const cacheKey = `awa-giveaways-page-${page}`;
    const cachedData = loadCache(cacheKey);
    if (cachedData) renderGAList(cachedData);
    const delay = (ms) => new Promise(r => setTimeout(r, ms));
    try {
      const firstId = cachedData?.[0]?.id;
      if (firstId) {
        ensureGiveawayKeys(firstId).then(gkMap => {
          window._currentGkMap = gkMap;
          if (cachedData) renderGAList(cachedData);});}
      const res = await fetch(`${location.origin}/esi/featured-tile-data/Giveaway/${page}`, {
        headers: { "accept": "*/*", "x-requested-with": "XMLHttpRequest" },
        credentials: "include"});
      const data = await res.json();
      const list = Array.isArray(data) ? data : (data.data || []);
      if (list.length > 0) {
        ensureGiveawayKeys(list[0].id).then(gkMap => {
          window._currentGkMap = gkMap;
          renderGAList(list);
          saveCache(cacheKey, list);
          runBackgroundChecks();});
      } else {
        runBackgroundChecks();}
    } catch (err) {
      clearInterval(progTimer);
      console.error("Error loading giveaways:", err);
      if (!cachedData) container.textContent = t('errorLoadingGiveaways');}
    async function runBackgroundChecks() {
      const cells = Array.from(container.querySelectorAll(".ga-status-cell"));
      if (!cells.length) return;
      clearInterval(progTimer);
      if (progressEl) progressEl.textContent = "100%";
      const claimedIds = getClaimedFromCookie();
      const savedTiers = getSavedTiers();
      const promises = cells.map(async (cell, index) => {
        const id = cell.dataset.id;
        const isAlreadyClaimed = (cell.textContent === "🔑");
        const alreadyHasTier = !!savedTiers[id];
        if (isAlreadyClaimed) return;
        const row = cell.closest('tr');
        await delay(index * 100);
        const cleanId = String(id).split(':')[0];
        const iframe = document.createElement("iframe");
        iframe.style.display = "none";
        iframe.src = `${location.origin}/ucf/show/${cleanId}/`;
        document.body.appendChild(iframe);
        return new Promise(resolve => {
          let resolved = false;
          const finish = (statusIcon) => {
            if (resolved) return;
            resolved = true;
            if (statusIcon) cell.textContent = statusIcon;
            if (iframe.parentNode) document.body.removeChild(iframe);
            resolve();
          };
          iframe.onload = () => {
            const processData = () => {
              if (resolved) return;
              try {
                const doc = iframe.contentDocument || iframe.contentWindow.document;
                const notifyContainer = doc.querySelector('[data-notify="container"]');
                const hasNotify = !!notifyContainer;
                const notifyText = notifyContainer ? notifyContainer.innerText : "";
                const html = doc.body.innerHTML;
                const text = doc.body.innerText;
                const claimed = hasNotify || /already claimed/i.test(text) || !!doc.getElementById('key-claimed') || doc.querySelector('.key-code') || (notifyText.toLowerCase().includes("key:"));
                const entered = /already entered/i.test(text);
                if (claimed) {
                  row.classList.add('claimed-ga');
                  if (!claimedIds.includes(parseInt(id))) {
                    claimedIds.push(parseInt(id));
                    saveClaimedToCookie(claimedIds);}
                  finish("🔑");
                } else if (entered) {finish("✅");
                } else {
                  const isOutOfStock = /out of stock/i.test(text) || /no keys remaining/i.test(text) || /all keys claimed/i.test(text) || /no more keys left/i.test(text) || html.includes("All out!");
                  finish(isOutOfStock ? "❌" : "✅");}
              } catch (e) {
                console.warn("BG check error for item:", id, e);
                finish("❓");}};

            const checkReady = setInterval(() => {
              if (resolved) {
                clearInterval(checkReady);
                return;}
              try {
                const iWin = iframe.contentWindow;
                if (iWin && iWin.jQuery && iWin.jQuery.active === 0) {
                  clearInterval(checkReady);
                  setTimeout(processData, 100);}
              } catch (e) { }}, 100);
            setTimeout(() => {
              if (!resolved) {
                clearInterval(checkReady);
                processData();}}, 2500);};
          setTimeout(() => finish(null), 10000);});});
      await Promise.all(promises);}}
  ; (function () {
    if (!window.user_is_logged_in) return;
    const TOUR_KEY = 'awaMeguminTour';
    if (localStorage.getItem(TOUR_KEY)) return;
    const steps = [
      {
        selector: '#toggleButton',
        title: t('tourWelcomeTitle'),
        content: t('tourWelcomeContent'),
        mustClick: true,
        avatarUrl: 'https://lh3.googleusercontent.com/pw/AP1GczNkQ3foGURi5H71qrQhKoqXqmlxeAYKbdEIiSlSCY6qQANAI5JYyTZF-tot6k-r5ba5rsbeBvUqF04CdLBUxjQ5AiBvV0T4SAxFOQwaehX83OePSGc=w2400',
        avatarPosition: 'left',
        action: null,
        cleanup: null},
      {
        selector: '.tab-button[data-tab="artifacts"]',
        title: t('tourArtifactsTitle'),
        content: t('tourArtifactsContent'),
        mustClick: false,
        avatarUrl: 'AVATAR_URL_STEP_1',
        avatarPosition: 'right',
        action: () => document.querySelector('.tab-button[data-tab="artifacts"]').click(),
        cleanup: null},
      {
        selector: 'a[href*="/user-artifacts-room"]',
        title: t('tourEquippedTitle'),
        content: t('tourEquippedContent'),
        mustClick: false,
        avatarUrl: 'AVATAR_URL_STEP_2',
        avatarPosition: 'left',
        action: null,
        cleanup: null},
      {
        selector: 'details.issues-details.main-issues',
        title: t('tourIssuesTitle'),
        content: t('tourIssuesContent'),
        mustClick: false,
        avatarUrl: 'AVATAR_URL_STEP_3',
        avatarPosition: 'right',
        action: () => {
          document.querySelector('.tab-button[data-tab="artifacts"]').click();
          const main = document.querySelector('details.issues-details.main-issues');
          if (main) main.open = true;},
        cleanup: () => {
          const main = document.querySelector('details.issues-details.main-issues');
          if (main) main.open = false;}},
      {
        selector: 'details.issues-details.main-issues > details.issues-details',
        title: t('tourFAQTitle'),
        content: t('tourFAQContent'),
        mustClick: false,
        avatarUrl: 'AVATAR_URL_STEP_4',
        avatarPosition: 'left',
        action: () => {
          document.querySelector('.tab-button[data-tab="artifacts"]').click();
          const main = document.querySelector('details.issues-details.main-issues');
          if (main) main.open = true;
          const sub = main.querySelector('details.issues-details');
          if (sub) sub.open = true;},
        cleanup: () => {
          const sub = document.querySelector('details.issues-details.main-issues > details.issues-details');
          if (sub) sub.open = false;}},
      {
        selector: '.tab-button[data-tab="arpDetails"]',
        title: t('tourDetailsTitle'),
        content: t('tourDetailsContent'),
        mustClick: false,
        avatarUrl: 'AVATAR_URL_STEP_5',
        avatarPosition: 'right',
        action: () => {document.querySelector('.tab-button[data-tab="arpDetails"]').click();},
        cleanup: () => {
          const main = document.querySelector('details.issues-details.main-issues');
          if (main) main.open = false;},
        waitFor: () => new Promise(resolve => {
          const poll = () => {
            if (document.querySelector('#specialEventsTable')) resolve();
            else setTimeout(poll, 200);};
          poll();})},
      {
        selector: '#specialEventsTable',
        title: t('tourSpecialEventsTitle'),
        content: t('tourSpecialEventsContent'),
        mustClick: false,
        avatarUrl: 'AVATAR_URL_STEP_6',
        avatarPosition: 'left',
        action: null,
        cleanup: null},
      {
        selector: '#tabContent .section-title a[href*="/control-center"]',
        title: t('tourWatchTwitchTitle'),
        content: t('tourWatchTwitchContent'),
        mustClick: false,
        avatarUrl: 'AVATAR_URL_STEP_7',
        avatarPosition: 'right',
        action: null,
        cleanup: null,
        waitFor: () => new Promise(resolve => {
          const poll = () => {
            if (document.querySelector('#tabContent .section-title a[href*="/control-center"]'))
              resolve();
            else setTimeout(poll, 200);
          };
          poll();
        })},
      {
        selector: '.tab-button[data-tab="info"]',
        title: t('tourInfoTitle'),
        content: t('tourInfoContent'),
        mustClick: false,
        avatarUrl: 'AVATAR_URL_STEP_8',
        avatarPosition: 'left',
        action: () => document.querySelector('.tab-button[data-tab="info"]').click(),
        cleanup: () => {
          document.querySelector('.tab-button[data-tab="arpDetails"]').click();
        },
        waitFor: () => new Promise(resolve => {
          const poll = () => {
            if (document.querySelector('.info-links')) resolve();
            else setTimeout(poll, 200);
          };
          poll();
        })},
      {
        selector: '.info-links',
        title: t('tourAwaInfosTitle'),
        content: t('tourAwaInfosContent'),
        mustClick: false,
        avatarUrl: 'AVATAR_URL_STEP_9',
        avatarPosition: 'right',
        action: null,
        cleanup: null},
      {
        selector: 'details.issues-details > summary',
        title: t('tourAwaFAQsTitle'),
        content: t('tourAwaFAQsContent'),
        mustClick: false,
        avatarUrl: 'AVATAR_URL_STEP_10',
        avatarPosition: 'left',
        action: () => {
          const first = document.querySelector('details.issues-details > summary');
          first?.parentElement && (first.parentElement.open = true);},
        cleanup: () => {
          const first = document.querySelector('details.issues-details > summary');
          first?.parentElement && (first.parentElement.open = false);}},
      {
        selector: '#toggleButton',
        title: t('tourEndTitle'),
        content: t('tourEndContent'),
        mustClick: false,
        avatarUrl: 'AVATAR_URL_STEP_11',
        avatarPosition: 'right',
        action: () => {
          const w = document.getElementById('arpStatus');
          if (!w.classList.contains('minimized')) {
            w.classList.add('minimized');}
          steps[idx].state = { minimized: true };},
        cleanup: null}];
    const tourStyles = `
    .tour-overlay {
      position:fixed; top:0; left:0; width:100vw; height:100vh;
      background:rgba(0,0,0,0.6); z-index:9998; pointer-events:none;
    }
    .tour-highlight {
      position:relative!important; z-index:9999!important;
      box-shadow:0 0 0 3px #FFD700;
      animation:tourPulse 1.2s infinite ease-in-out;
    }
    @keyframes tourPulse {
      0%,100%{box-shadow:0 0 0 3px #FFD700;}
      50%   {box-shadow:0 0 0 8px #FFD70044;}
    }
    .tour-tooltip {
      position:absolute; z-index:9999;
      background:#111; color:#EEE;
      border:2px solid #FFD700;
      border-radius:10px;
      padding:16px; max-width:380px;
      display:flex; align-items:flex-start;
      pointer-events:all; font-family:'Segoe UI',sans-serif;
      box-shadow:0 4px 12px rgba(0,0,0,0.8);
    }
    .tour-tooltip.avatar-right { flex-direction:row-reverse; }
    .tour-avatar {
      width:120px; height:120px;
      background-size:cover; background-position:center;
      margin:0 16px 0 0; flex-shrink:0; border-radius:8px;
    }
    .tour-title {
      color:#FFD700; font-size:18px; font-weight:bold;
      margin:0 0 10px;
    }
    .tour-content {
      font-size:15px; line-height:1.4; margin:0;
    }
    .tour-nav {
      margin-top:14px; text-align:right;
    }
    .tour-nav button {
      background:rgba(255,215,0,0.2); border:1px solid #FFD700;
      width:36px; height:36px; border-radius:6px;
      font-size:18px; color:#FFD700; cursor:pointer;
      margin-left:10px; display:inline-flex;
      align-items:center; justify-content:center;
      transition:background .2s;
    }
    .tour-nav button:hover:not(:disabled) {
      background:rgba(255,215,0,0.4);
    }
    .tour-nav button:disabled {
      opacity:0.3; cursor:default;
    }
    `;
    const styleEl = document.createElement('style');
    styleEl.textContent = tourStyles;
    document.head.appendChild(styleEl);
    const overlay = document.createElement('div');
    overlay.className = 'tour-overlay';
    const tip = document.createElement('div');
    tip.className = 'tour-tooltip';
    tip.innerHTML = `
    <div class="tour-avatar"></div>
    <div style="flex:1">
      <div class="tour-title"></div>
      <div class="tour-content"></div>
      <div class="tour-nav">
        <button class="tour-prev">&lt;</button>
        <button class="tour-next">&gt;</button>
      </div>
    </div>
  `;
    document.body.append(overlay, tip);
    let idx = 0;
    const prevBtn = tip.querySelector('.tour-prev');
    const nextBtn = tip.querySelector('.tour-next');
    async function goTo(n) {
      const prev = idx;
      const prevStep = steps[prev];
      idx = n;
      if (n < prev && prevStep.cleanup) {
        prevStep.cleanup();}
      const step = steps[idx];
      step.action?.();
      if (step.waitFor) {
        nextBtn.disabled = true;
        await step.waitFor();
        nextBtn.disabled = false;}
      show();}
    function show() {
      if (idx === 0) {
        const w = document.getElementById('arpStatus');
        if (!w.classList.contains('minimized')) {
          document.querySelector('#toggleButton').click();}}
      document.querySelectorAll('.tour-highlight').forEach(el => {
        el.classList.remove('tour-highlight');});
      const s = steps[idx];
      if (idx === steps.length - 1) {
        const prevState = s.state || {};
        if (!prevState.minimized) {
          const w = document.getElementById('arpStatus');
          if (!w.classList.contains('minimized')) {
            document.querySelector('#toggleButton').click();}
          s.state = { minimized: true };}}
      if (idx > 0 && idx < steps.length - 1) {
        const w = document.getElementById('arpStatus');
        if (w.classList.contains('minimized')) {
          document.querySelector('#toggleButton').click();}}
      const el = document.querySelector(s.selector);
      if (!el) { return finish(); }
      el.classList.add('tour-highlight');
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      tip.querySelector('.tour-title').textContent = s.title;
      tip.querySelector('.tour-content').textContent = s.content;
      const avatarDiv = tip.querySelector('.tour-avatar');
      avatarDiv.style.backgroundImage = s.avatarUrl
        ? `url('${s.avatarUrl}')`
        : '';
      tip.classList.toggle('avatar-right', s.avatarPosition === 'right');
      prevBtn.disabled = (idx === 0);
      nextBtn.textContent = (idx === steps.length - 1 ? '💥' : '>');
      const M = 8;
      const wr = document.getElementById('arpStatus').getBoundingClientRect();
      const er = el.getBoundingClientRect();
      tip.style.left = '0px';
      tip.style.top = '0px';
      const tr = tip.getBoundingClientRect();
      let left, top;
      if (s.selector.includes('issues-details')) {
        left = window.scrollX + wr.left - tr.width - M;
        top = window.scrollY + er.top;
      } else {
        left = window.scrollX + wr.left - tr.width - M;
        top = window.scrollY + (idx === 0 ? er.top : er.bottom + M);}
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
      if (s.mustClick) {
        nextBtn.disabled = true;
        el.addEventListener('click', () => {
          nextBtn.disabled = false;
          setTimeout(() => goTo(idx + 1), 200);}, { once: true });}}
    function prev() {
      if (idx > 0) goTo(idx - 1).catch(console.error);}
    function next() {
      if (idx === steps.length - 1) return finish();
      goTo(idx + 1).catch(console.error);}
    function finish() {
      steps[idx].cleanup?.();
      overlay.remove();
      tip.remove();
      document.querySelectorAll('.tour-highlight')
        .forEach(el => el.classList.remove('tour-highlight'));
      localStorage.setItem(TOUR_KEY, '1');}
    prevBtn.addEventListener('click', prev);
    nextBtn.addEventListener('click', next);
    setTimeout(() => goTo(0), 300);})();
  const ACHIEVEMENT_MAP = {
    'ach_desc_add_first_border': 'Add your first border',
    'ach_desc_add_background_header_image': 'Add a background (Header image)',
    'ach_desc_visit_the_hive_page': 'Visit the Hive page',
    'ach_desc_visit_the_faq_page': 'Visit the FAQ page',
    'ach_desc_spend_1_hour_on_awa': 'Spend 1 hour on AWA',
    'ach_desc_post_a_relay': 'Post a Relay',
    'ach_desc_connect_discord': 'Connect Discord',
    'ach_desc_connect_your_twitch_account': 'Connect your Twitch account',
    'ach_desc_connect_your_steam_account': 'Connect your Steam account',
    'ach_desc_enter_a_comm_event': 'Enter a Comm Event',
    'ach_desc_make_your_first_purchase_in_the_marketplace': 'Make your first purchase in the Marketplace',
    'ach_desc_add_about_me': 'Add about me',
    'ach_desc_use_5_different_borders': 'Use 5 different borders',
    'ach_desc_use_10_different_borders': 'Use 10 different borders',
    'ach_desc_use_25_different_borders': 'Use 25 different borders',
    'ach_desc_change_your_border_once_a_day_for_a_week': 'Change your border once a day for a week',
    'ach_desc_change_your_border_once_a_month_for_a_year': 'Change your border once a month for a year',
    'ach_desc_change_your_avatar_items_every_day_for_a_week': 'Change your avatar items every day for a week',
    'ach_desc_change_your_avatar_once_a_month_for_1_year': 'Change your avatar once a month for 1 year',
    'ach_desc_change_your_avatar_once_a_month_for_3_months': 'Change your avatar once a month for 3 months',
    'ach_desc_change_your_avatar_once_a_month_for_6_months': 'Change your avatar once a month for 6 months',
    'ach_desc_enter_game_vault': 'Enter Game-Vault',
    'ach_desc_enter_game_vault_5_times': 'Enter Game-Vault 5 times',
    'ach_desc_enter_game_vault_12_times': 'Enter Game-Vault 12 times',
    'ach_desc_enter_game_vault_24_times': 'Enter Game-Vault 24 times',
    'ach_desc_get_1_game_from_game_vault': 'Get 1 game from game vault',
    'ach_desc_get_5_games_from_game_vault': 'Get 5 games from game vault',
    'ach_desc_get_10_games_from_game_vault': 'Get 10 games from game vault',
    'ach_desc_read_10_news_articles': 'Read 10 News Articles',
    'ach_desc_read_100_news_articles': 'Read 100 News Articles',
    'ach_desc_read_1000_news_articles': 'Read 1000 News Articles',
    'ach_desc_watch_10_videos': 'Watch 10 Videos',
    'ach_desc_watch_100_videos': 'Watch 100 Videos',
    'ach_desc_watch_1000_videos': 'Watch 1000 Videos',
    'ach_desc_comment_on_a_relay': 'Comment on a relay',
    'ach_desc_post_a_relay_small': 'Post a relay',
    'ach_desc_post_10_relays': 'Post 10 Relays',
    'ach_desc_post_50_relays': 'Post 50 relays',
    'ach_desc_react_to_a_relay': 'React to a relay',
    'ach_desc_react_to_10_relays': 'React to 10 relays',
    'ach_desc_react_to_50_relays': 'React to 50 relays',
    'ach_desc_react_to_100_relays': 'React to 100 relays',
    'ach_desc_vote_on_your_first_arena_connect_poll': 'Vote on your first Arena Connect Poll',
    'ach_desc_vote_on_10_arena_connect_polls': 'Vote on 10 Arena Connect polls',
    'ach_desc_vote_on_50_arena_connect_polls': 'Vote on 50 Arena Connect polls',
    'ach_desc_vote_on_100_arena_connect_polls': 'Vote on 100 Arena Connect polls',
    'ach_desc_vote_on_500_arena_connect_polls': 'Vote on 500 Arena Connect polls',
    'ach_desc_play_all_3_steam_quests': 'Play all 3 Steam quests',
    'ach_desc_play_all_3_steam_quests_5_times': 'Play all 3 Steam quests 5 times',
    'ach_desc_play_all_3_steam_quests_10_times': 'Play all 3 Steam quests 10 times',
    'ach_desc_play_all_3_steam_quests_20_times': 'Play all 3 Steam quests 20 times',
    'ach_desc_play_all_3_steam_quests_50_times': 'Play all 3 Steam quests 50 times',
    'ach_desc_steam_play_10_hours': 'Steam: Play 10 hours',
    'ach_desc_steam_play_50_hours': 'Steam: Play 50 hours',
    'ach_desc_steam_play_125_hours': 'Steam: Play 125 hours',
    'ach_desc_steam_play_500_hours': 'Steam: Play 500 hours',
    'ach_desc_steam_play_1000_hours': 'Steam: Play 1000 hours',
    'ach_desc_steam_play_2500_hours': 'Steam: Play 2500 hours',
    'ach_desc_steam_play_10000_hours': 'Steam: Play 10000 hours',
    'ach_desc_steam_play_10_steam_quests': 'Steam: Play 10 Steam Quests',
    'ach_desc_steam_play_25_steam_quests': 'Steam: Play 25 Steam Quests',
    'ach_desc_steam_play_50_steam_quests': 'Steam: Play 50 Steam Quests',
    'ach_desc_steam_play_100_steam_quests': 'Steam: Play 100 Steam Quests',
    'ach_desc_steam_play_365_steam_quests': 'Steam: Play 365 Steam Quests',
    'ach_desc_watch_10_hours_of_twitch_tv_on_hive_channels': 'Watch 10 hours of Twitch.tv on Hive channels',
    'ach_desc_watch_100_hours_of_twitch_tv_on_hive_channels': 'Watch 100 Hours of Twitch.tv on Hive channels',
    'ach_desc_watch_1000_hours_of_twitch_tv_on_hive_channels': 'Watch 1000 Hours of Twitch.tv on Hive channels',
    'ach_desc_watch_10_hours_of_twitch_on_nexus_channels': 'Watch 10 hours of Twitch on Nexus channels',
    'ach_desc_watch_100_hours_of_twitch_on_nexus_channels': 'Watch 100 hours of Twitch on Nexus channels',
    'ach_desc_watch_1000_hours_of_twitch_tv_on_nexus_channels': 'Watch 1000 Hours of Twitch.tv on Nexus channels',
    'ach_desc_be_a_member_for_1_year': 'Be a member for 1 year',
    'ach_desc_be_a_member_for_2_years': 'Be a member for 2 years',
    'ach_desc_be_a_member_for_3_years': 'Be a member for 3 years',
    'ach_desc_be_a_member_for_4_years': 'Be a member for 4 years',
    'ach_desc_be_a_member_for_5_years': 'Be a member for 5 years',
    'ach_desc_be_a_member_for_6_years': 'Be a member for 6 years',
    'ach_desc_be_a_member_for_7_years': 'Be a member for 7 years',
    'ach_desc_be_a_member_for_8_years': 'Be a member for 8 years',
    'ach_desc_be_a_member_for_9_years': 'Be a member for 9 years',
    'ach_desc_be_a_member_for_10_years': 'Be a member for 10 years',
    'ach_desc_get_your_first_border_from_calendar_rewards': 'Get your first border from Calendar rewards',
    'ach_desc_get_all_the_borders_from_a_monthly_calendar': 'Get all the borders from a monthly calendar',
    'ach_desc_get_all_borders_from_calendar_for_3_months': 'Get all borders from calendar for 3 months',
    'ach_desc_get_all_borders_from_calendar_for_6_months': 'Get all borders from calendar for 6 months',
    'ach_desc_get_all_borders_from_calendar_for_1_year': 'Get all borders from calendar for 1 year',
    'ach_desc_receive_all_28_day_rewards_in_a_single_month': 'Receive all 28-day rewards in a single month',
    'ach_desc_receive_all_28_day_rewards_for_3_months': 'Receive all 28-day rewards for 3 months',
    'ach_desc_receive_all_28_day_rewards_for_6_months': 'Receive all 28-day rewards for 6 months',
    'ach_desc_receive_all_28_day_rewards_for_1_year': 'Receive all 28-day rewards for 1 year',
    'ach_desc_reach_tier_2': 'Reach Tier 2',
    'ach_desc_reach_tier_3': 'Reach Tier 3',
    'ach_desc_reach_tier_4': 'Reach Tier 4',
    'ach_desc_reach_tier_5': 'Reach Tier 5',
    'ach_desc_finish_all_required_personal_hours_for_a_community_event': 'Finish all required personal hours for a community event',
    'ach_desc_finish_20_personal_hours_for_community_events': 'Finish 20 personal hours for community events',
    'ach_desc_finish_50_personal_hours_for_community_events': 'Finish 50 personal hours for community events',
    'ach_desc_finish_100_personal_hours_for_community_events': 'Finish 100 personal hours for community events',
    'ach_desc_participate_in_a_community_event': 'Participate in a Community Event',
    'ach_desc_participate_in_2_community_events': 'Participate in 2 Community Events',
    'ach_desc_participate_in_5_community_events': 'Participate in 5 Community Events',
    'ach_desc_participate_in_10_community_events': 'Participate in 10 Community Events',
    'ach_desc_participate_in_20_community_events': 'Participate in 20 Community Events',
    'ach_desc_earn_5_fragments': 'Earn 5 fragments',
    'ach_desc_earn_15_fragments': 'Earn 15 fragments',
    'ach_desc_earn_30_fragments': 'Earn 30 fragments',
    'ach_desc_earn_50_fragments': 'Earn 50 fragments',
    'ach_desc_equip_an_artifact': 'Equip an artifact',
    'ach_desc_equip_5_artifacts': 'Equip 5 artifacts',
    'ach_desc_equip_15_artifacts': 'Equip 15 artifacts',
    'ach_desc_fully_upgrade_an_artifact': 'Fully Upgrade an artifact',
    'ach_desc_fully_upgrade_3_artifacts': 'Fully Upgrade 3 artifacts',
    'ach_desc_fully_upgrade_5_artifacts': 'Fully Upgrade 5 artifacts',
    'ach_desc_spend_100_arp': 'Spend 100 ARP',
    'ach_desc_spend_1000_arp': 'Spend 1000 ARP',
    'ach_desc_spend_5000_arp': 'Spend 5000 ARP',
    'ach_desc_spend_10000_arp': 'Spend 10000 ARP',
    'ach_desc_upgrade_an_artifact': 'Upgrade an artifact',
    'ach_desc_upgrade_3_artifacts': 'Upgrade 3 artifacts',
    'ach_desc_upgrade_7_artifacts': 'Upgrade 7 Artifacts'
  };
  async function renderAchievementsTab() {
    const container = document.getElementById('achievements-tab');
    if (!window.user_username) {
      container.innerHTML = `<div style="padding:10px;color:#ffb3b3;">${t('userUsernameNotFound')}</div>`;
      return;}
    const achUrl = `https://${location.host}/member/${window.user_username}/achievements`;
    const ONBOARDING_LIST = [
      { sub: 'ach_sub_avatar' },
      'ach_desc_add_first_border',
      'ach_desc_add_background_header_image',
      { sub: 'ach_sub_perks' },
      'ach_desc_visit_the_hive_page',
      'ach_desc_visit_the_faq_page',
      { sub: 'ach_sub_levelup' },
      'ach_desc_spend_1_hour_on_awa',
      { sub: 'ach_sub_comm' },
      'ach_desc_post_a_relay',
      'ach_desc_connect_discord',
      { sub: 'ach_sub_conn' },
      'ach_desc_connect_your_twitch_account',
      'ach_desc_connect_your_steam_account',
      { sub: 'ach_sub_team' },
      'ach_desc_enter_a_comm_event',
      { sub: 'ach_sub_econ' },
      'ach_desc_make_your_first_purchase_in_the_marketplace',
    ];
    const CATEGORY_LISTS = [
      {
        name: 'ach_cat_avatar', items: [
          'ach_desc_add_about_me',
          'ach_desc_use_5_different_borders',
          'ach_desc_use_10_different_borders',
          'ach_desc_use_25_different_borders',
          'ach_desc_change_your_border_once_a_day_for_a_week',
          'ach_desc_change_your_border_once_a_month_for_a_year',
          'ach_desc_change_your_avatar_items_every_day_for_a_week',
          'ach_desc_change_your_avatar_once_a_month_for_1_year',
          'ach_desc_change_your_avatar_once_a_month_for_3_months',
          'ach_desc_change_your_avatar_once_a_month_for_6_months',
        ]},
      {
        name: 'ach_cat_perks', items: [
          'ach_desc_visit_the_hive_page',
          'ach_desc_visit_the_faq_page',
          'ach_desc_enter_game_vault',
          'ach_desc_enter_game_vault_5_times',
          'ach_desc_enter_game_vault_12_times',
          'ach_desc_enter_game_vault_24_times',
          'ach_desc_get_1_game_from_game_vault',
          'ach_desc_get_5_games_from_game_vault',
          'ach_desc_get_10_games_from_game_vault',
          'ach_desc_read_10_news_articles',
          'ach_desc_read_100_news_articles',
          'ach_desc_read_1000_news_articles',
          'ach_desc_watch_10_videos',
          'ach_desc_watch_100_videos',
          'ach_desc_watch_1000_videos',
        ]},
      {
        name: 'ach_cat_comm', items: [
          'ach_desc_comment_on_a_relay',
          'ach_desc_post_a_relay_small',
          'ach_desc_post_10_relays',
          'ach_desc_post_50_relays',
          'ach_desc_react_to_a_relay',
          'ach_desc_react_to_10_relays',
          'ach_desc_react_to_50_relays',
          'ach_desc_react_to_100_relays',
          'ach_desc_vote_on_your_first_arena_connect_poll',
          'ach_desc_vote_on_10_arena_connect_polls',
          'ach_desc_vote_on_50_arena_connect_polls',
          'ach_desc_vote_on_100_arena_connect_polls',
          'ach_desc_vote_on_500_arena_connect_polls',
        ]},
      {
        name: 'ach_cat_conn', items: [
          'ach_desc_play_all_3_steam_quests',
          'ach_desc_play_all_3_steam_quests_5_times',
          'ach_desc_play_all_3_steam_quests_10_times',
          'ach_desc_play_all_3_steam_quests_20_times',
          'ach_desc_play_all_3_steam_quests_50_times',
          'ach_desc_steam_play_10_hours',
          'ach_desc_steam_play_50_hours',
          'ach_desc_steam_play_125_hours',
          'ach_desc_steam_play_500_hours',
          'ach_desc_steam_play_1000_hours',
          'ach_desc_steam_play_2500_hours',
          'ach_desc_steam_play_10000_hours',
          'ach_desc_steam_play_10_steam_quests',
          'ach_desc_steam_play_25_steam_quests',
          'ach_desc_steam_play_50_steam_quests',
          'ach_desc_steam_play_100_steam_quests',
          'ach_desc_steam_play_365_steam_quests',
          'ach_desc_watch_10_hours_of_twitch_tv_on_hive_channels',
          'ach_desc_watch_100_hours_of_twitch_tv_on_hive_channels',
          'ach_desc_watch_1000_hours_of_twitch_tv_on_hive_channels',
          'ach_desc_watch_10_hours_of_twitch_on_nexus_channels',
          'ach_desc_watch_100_hours_of_twitch_on_nexus_channels',
          'ach_desc_watch_1000_hours_of_twitch_tv_on_nexus_channels',
        ]},
      {
        name: 'ach_cat_levelup', items: [
          'ach_desc_be_a_member_for_1_year',
          'ach_desc_be_a_member_for_2_years',
          'ach_desc_be_a_member_for_3_years',
          'ach_desc_be_a_member_for_4_years',
          'ach_desc_be_a_member_for_5_years',
          'ach_desc_be_a_member_for_6_years',
          'ach_desc_be_a_member_for_7_years',
          'ach_desc_be_a_member_for_8_years',
          'ach_desc_be_a_member_for_9_years',
          'ach_desc_be_a_member_for_10_years',
          'ach_desc_get_your_first_border_from_calendar_rewards',
          'ach_desc_get_all_the_borders_from_a_monthly_calendar',
          'ach_desc_get_all_borders_from_calendar_for_3_months',
          'ach_desc_get_all_borders_from_calendar_for_6_months',
          'ach_desc_get_all_borders_from_calendar_for_1_year',
          'ach_desc_receive_all_28_day_rewards_in_a_single_month',
          'ach_desc_receive_all_28_day_rewards_for_3_months',
          'ach_desc_receive_all_28_day_rewards_for_6_months',
          'ach_desc_receive_all_28_day_rewards_for_1_year',
          'ach_desc_reach_tier_2',
          'ach_desc_reach_tier_3',
          'ach_desc_reach_tier_4',
          'ach_desc_reach_tier_5',
        ]},
      {
        name: 'ach_cat_team', items: [
          'ach_desc_finish_all_required_personal_hours_for_a_community_event',
          'ach_desc_finish_20_personal_hours_for_community_events',
          'ach_desc_finish_50_personal_hours_for_community_events',
          'ach_desc_finish_100_personal_hours_for_community_events',
          'ach_desc_participate_in_a_community_event',
          'ach_desc_participate_in_2_community_events',
          'ach_desc_participate_in_5_community_events',
          'ach_desc_participate_in_10_community_events',
          'ach_desc_participate_in_20_community_events',
        ]},
      {
        name: 'ach_cat_econ', items: [
          'ach_desc_earn_5_fragments',
          'ach_desc_earn_15_fragments',
          'ach_desc_earn_30_fragments',
          'ach_desc_earn_50_fragments',
          'ach_desc_equip_an_artifact',
          'ach_desc_equip_5_artifacts',
          'ach_desc_equip_15_artifacts',
          'ach_desc_fully_upgrade_an_artifact',
          'ach_desc_fully_upgrade_3_artifacts',
          'ach_desc_fully_upgrade_5_artifacts',
          'ach_desc_spend_100_arp',
          'ach_desc_spend_1000_arp',
          'ach_desc_spend_5000_arp',
          'ach_desc_spend_10000_arp',
          'ach_desc_upgrade_an_artifact',
          'ach_desc_upgrade_3_artifacts',
          'ach_desc_upgrade_7_artifacts',
        ]},];
    try {
      const r = await fetch(achUrl, { credentials: 'same-origin' });
      if (!r.ok) throw new Error(r.status);
      const text = await r.text();
      const doc = new DOMParser().parseFromString(text, 'text/html');
      const isVerified = !!doc.querySelector('.verified-member-badge')
        || Array.from(doc.querySelectorAll('h3')).some(h => /VERIFIED\s+MEMBER/i.test(h.textContent));
      let overallDone = 0, overallTotal = 0;
      const progressH3 = Array.from(doc.querySelectorAll('h3')).find(h => /\d+\s*\/\s*\d+\s*ACHIEVEMENT/i.test(h.textContent));
      if (progressH3) {
        const m = progressH3.textContent.match(/(\d+)\s*\/\s*(\d+)/);
        if (m) { overallDone = parseInt(m[1]); overallTotal = parseInt(m[2]); }}
      const pct = overallTotal > 0 ? Math.round((overallDone / overallTotal) * 100) : 0;
      const doneSet = new Set();
      doc.querySelectorAll('.achievement-card:not(.unachieved)').forEach(card => {
        const descEl = card.querySelector('.achievement-description-text');
        if (descEl && descEl.textContent.trim()) {
          doneSet.add(descEl.textContent.trim().toLowerCase());}});
      const norm = t => t.trim().toLowerCase();
      function renderRows(list, allDone) {
        return list.map(entry => {
          if (typeof entry === 'object' && entry.sub) {
            return '<div style="display:flex;align-items:center;gap:7px;padding:6px 14px 3px;margin-top:1px;">' +
              '<span style="font-size:9px;font-weight:700;color:rgba(255,215,0,0.6);text-transform:uppercase;letter-spacing:1px;white-space:nowrap;">' + t(entry.sub) + '</span>' +
              '<div style="flex:1;height:1px;background:rgba(255,215,0,0.15);"></div>' +
              '</div>';}
          const canonicalName = ACHIEVEMENT_MAP[entry] || entry;
          const done = allDone || doneSet.has(norm(canonicalName));
          return '<div style="display:flex;align-items:flex-start;padding:5px 14px;font-size:11.5px;' +
            'color:' + (done ? '#cce8f4' : 'rgba(180,205,220,0.28)') + ';' +
            'border-bottom:1px solid rgba(255,255,255,0.035);">' +
            '<span style="display:inline-block;width:6px;height:6px;border-radius:50%;flex-shrink:0;margin-top:5px;margin-right:9px;' +
            'background:' + (done ? '#3ddc84' : 'rgba(255,90,90,0.5)') + ';' +
            (done ? 'box-shadow:0 0 5px rgba(61,220,132,0.65);' : '') + '"></span>' +
            '<span style="flex:1;line-height:1.4;">' + t(entry) + '</span>' +
            '</div>';}).join('');}
      const palette = ['#01eafc', '#ffd700', '#a78bfa', '#34d399', '#fb923c', '#60a5fa', '#f472b6', '#94a3b8'];
      function renderBlock(name, list, note, accent, allDone) {
        const titles = list.filter(e => typeof e === 'string');
        const done = allDone ? titles.length : titles.filter(tKey => doneSet.has(norm(ACHIEVEMENT_MAP[tKey] || tKey))).length;
        const total = titles.length;
        const rows = renderRows(list, allDone);
        return '<details class="ach-cat" style="border:1px solid rgba(255,255,255,0.07);border-radius:7px;overflow:hidden;margin-bottom:4px;"' +
          " ontoggle=\"this.querySelector('summary').style.borderLeftColor=this.open?'" + accent + "':'transparent'\">" +
          '<summary style="display:flex;align-items:center;justify-content:space-between;padding:9px 12px;' +
          'background:rgba(255,255,255,0.04);cursor:pointer;list-style:none;border-left:3px solid transparent;transition:border-left-color 0.2s;">' +
          '<span style="font-size:12px;font-weight:500;color:#b8d0e0;">' + t(name) +
          (note ? ' <span style="font-size:9.5px;opacity:0.4;font-weight:400;">' + note + '</span>' : '') + '</span>' +
          '<span style="font-size:12.5px;font-weight:700;font-family:monospace;color:' + accent + ';white-space:nowrap;margin-left:8px;">' +
          done + ' / ' + total + '</span></summary>' +
          '<div style="background:rgba(0,0,0,0.22);">' + rows + '</div>' +
          '</details>';}
      let html = '<div style="display:flex;gap:8px;margin-bottom:12px;">' +
        '<a href="' + achUrl + '" target="_blank" style="flex:1;text-decoration:none;display:block;">' +
        '<div style="height:100%;box-sizing:border-box;background:rgba(255,215,0,0.05);border:1px solid rgba(255,215,0,0.18);border-radius:8px;padding:10px 12px;">' +
        '<div style="font-size:11px;color:rgba(224,248,255,0.72);text-transform:uppercase;letter-spacing:1px;margin-bottom:4px;font-weight:600;">' + t('ach_ui_global_completion') + ' <span style="float:right;font-size:10px;">&#x2197;</span></div>' +
        '<div style="font-size:19px;font-weight:800;color:#ffd700;font-family:monospace;">' + overallDone +
        ' <span style="font-size:13px;font-weight:400;color:rgba(255,215,0,0.42);">/</span> <span style="font-size:15px;font-weight:600;">' + overallTotal + '</span></div>' +
        (overallTotal > 0
          ? '<div style="margin-top:7px;height:2px;background:rgba(255,215,0,0.1);border-radius:99px;"><div style="height:100%;width:' + pct + '%;background:linear-gradient(90deg,#ffd700,#ffb300);border-radius:99px;box-shadow:0 0 6px #ffd70055;"></div></div>' +
          '<div style="font-size:9px;color:rgba(255,215,0,0.37);margin-top:3px;text-align:right;">' + pct + '%</div>'
          : '') +
        '</div></a>' +
        '<div style="min-width:100px;background:' + (isVerified ? 'rgba(1,234,252,0.07)' : 'rgba(255,255,255,0.03)') + ';border:1px solid ' + (isVerified ? 'rgba(1,234,252,0.22)' : 'rgba(255,255,255,0.07)') + ';border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;">' +
        '<div style="font-size:11px;color:rgba(224,248,255,0.72);text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;font-weight:600;">' + t('ach_ui_verified_member') + '</div>' +
        '<div style="font-size:20px;">' + (isVerified ? '&#x2705;' : '&#x274C;') + '</div>' +
        '</div></div>';
      html += '<div style="font-size:9px;color:rgba(224,248,255,0.3);text-transform:uppercase;letter-spacing:1.2px;margin:0 0 5px 2px;">' + t('ach_ui_onboarding') + '</div>';
      html += renderBlock('ach_ui_onboarding', ONBOARDING_LIST, t('ach_ui_verified_req'), '#a78bfa', isVerified);
      html += '<div style="height:6px;"></div>';
      html += '<div style="font-size:9px;color:rgba(224,248,255,0.3);text-transform:uppercase;letter-spacing:1.2px;margin:0 0 5px 2px;">' + t('ach_ui_categories') + '</div>';
      CATEGORY_LISTS.forEach((cat, i) => {
        html += renderBlock(cat.name, cat.items, '', palette[i % palette.length], false);});
      container.innerHTML = html;
    } catch (e) {
      console.error(e);
      container.innerHTML = `<div style="padding:10px;color:#ffb3b3;">${t('errorLoadingAchievements')}</div>`;}}}

