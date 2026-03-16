(function () {
    const cached = window.sessionStorage.getItem('__ua_switcher');
    if (cached) {
        window.postMessage({ type: 'ua-switcher-settings', payload: cached }, '*');
    }

    chrome.storage.sync.get(['spoofedUA', 'privacySettings'], function (data) {
        const payload = JSON.stringify({
            spoofedUA:       data.spoofedUA       || null,
            privacySettings: data.privacySettings || {}
        });
        window.sessionStorage.setItem('__ua_switcher', payload);
        window.postMessage({ type: 'ua-switcher-settings', payload: payload }, '*');
    });
})();
