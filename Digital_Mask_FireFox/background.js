// ─── STATE ───────────────────────────────────────────────────────────────────
let _globalUA   = null;   // string | null
let _siteRules  = [];     // [{pattern, ua, enabled}]

// ─── PATTERN MATCHING ────────────────────────────────────────────────────────
function patternToRegex(pattern) {
    const p = pattern.trim();
    const escaped = p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    return new RegExp(escaped, 'i');
}

function getUAForUrl(url) {
    for (let i = _siteRules.length - 1; i >= 0; i--) {
        const rule = _siteRules[i];
        if (!rule.enabled) continue;
        try { if (patternToRegex(rule.pattern).test(url)) return rule.ua; } catch(e) {}
    }
    return _globalUA;
}

// ─── WEBREQUEST LISTENER ─────────────────────────────────────────────────────
function onBeforeSendHeaders(details) {
    const ua = getUAForUrl(details.url);
    if (!ua) return {};
    const headers = details.requestHeaders.filter(h => h.name.toLowerCase() !== 'user-agent');
    headers.push({ name: 'User-Agent', value: ua });
    return { requestHeaders: headers };
}

function attachListener() {
    try { chrome.webRequest.onBeforeSendHeaders.removeListener(onBeforeSendHeaders); } catch(e) {}
    chrome.webRequest.onBeforeSendHeaders.addListener(
        onBeforeSendHeaders,
        { urls: ['<all_urls>'] },
        ['blocking', 'requestHeaders']
    );
}

function detachListener() {
    try { chrome.webRequest.onBeforeSendHeaders.removeListener(onBeforeSendHeaders); } catch(e) {}
}

function syncListener() {
    if (_globalUA || _siteRules.some(r => r.enabled)) {
        attachListener();
    } else {
        detachListener();
    }
}

// ─── MESSAGE HANDLER ─────────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'setUserAgent' && request.ua) {
        _globalUA = request.ua;
        syncListener();
        chrome.storage.sync.set({ spoofedUA: request.ua });
        sendResponse({ status: 'ok' });

    } else if (request.action === 'resetUserAgent') {
        _globalUA = null;
        syncListener();
        chrome.storage.sync.remove('spoofedUA');
        sendResponse({ status: 'ok' });

    } else if (request.action === 'getRealUA') {
        sendResponse({ ua: navigator.userAgent });

    } else if (request.action === 'setSiteRules') {
        _siteRules = (request.rules || []);
        syncListener();
        chrome.storage.sync.set({ siteRules: request.rules || [] });
        sendResponse({ status: 'ok' });

    } else if (request.action === 'setPrivacy') {
        chrome.storage.sync.set({ privacySettings: request.settings || {} });
        sendResponse({ status: 'ok' });

    } else if (request.action === 'getTimezone') {
        fetchTimezoneByIP()
            .then(tz => sendResponse({ timezone: tz }))
            .catch(() => sendResponse({ timezone: null }));
    }
    return true;
});

// ─── RESTORE STATE ON STARTUP / INSTALL ──────────────────────────────────────
function restoreState() {
    chrome.storage.sync.get(['spoofedUA', 'siteRules'], data => {
        if (data.spoofedUA) _globalUA = data.spoofedUA;
        if (data.siteRules && data.siteRules.length) _siteRules = data.siteRules;
        syncListener();
    });
}

chrome.runtime.onStartup.addListener(restoreState);
chrome.runtime.onInstalled.addListener(restoreState);

// ─── TIMEZONE HELPER ─────────────────────────────────────────────────────────
async function fetchTimezoneByIP() {
    try {
        const resp = await fetch('http://ip-api.com/json/?fields=timezone', {
            signal: AbortSignal.timeout(3000)
        });
        const data = await resp.json();
        return data.timezone || null;
    } catch (e) {
        console.warn('[UA Switcher] Timezone fetch failed:', e.message);
        return null;
    }
}
