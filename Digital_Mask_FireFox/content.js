(function () {
    let _applied = false;

    window.addEventListener('message', function handler(e) {
        if (!e.data || e.data.type !== 'ua-switcher-settings') return;
        let s = {};
        try { s = JSON.parse(e.data.payload); } catch(err) { return; }
        if (_applied) {
            if (s.privacySettings && s.privacySettings.timezone) {
                spoofTimezone(s.privacySettings.timezoneId || null, s.privacySettings);
            }
            return;
        }
        _applied = true;
        applyAll(s.spoofedUA || null, s.privacySettings || {});
    });

    function applyAll(ua, privacy) {
        if (ua)                  spoofUA(ua);
        if (privacy.fingerprint) spoofFingerprint(privacy);
        if (privacy.canvas)      spoofCanvas();
        if (privacy.webgl)       spoofWebGL();
        if (privacy.timezone)    spoofTimezone(privacy.timezoneId || null, privacy);
    }

    function defProp(obj, prop, getter) {
        try {
            Object.defineProperty(obj, prop, { get: getter, configurable: true, enumerable: true });
        } catch(e) {}
    }

    function parseUA(ua) {
        const r = {
            isMobile: false, platform: 'Windows', platformVersion: '10.0.0',
            arch: 'x86', bitness: '64', model: '', fullVersion: '120.0.6099.199',
            majorVersion: '120', brands: [], isFirefox: false, isSafari: false, isChrome: false,
            osForPlatformStr: 'Win32'
        };
        r.isFirefox = /Firefox\/[\d.]+/.test(ua) && !/Seamonkey/.test(ua);
        r.isSafari  = /Safari\//.test(ua) && !/Chrome\//.test(ua) && !/Chromium\//.test(ua);
        r.isChrome  = /Chrome\/([\d.]+)/.test(ua);
        r.isMobile  = /Mobile|Android|iPhone|iPad/.test(ua);

        if (/iPhone/.test(ua)) {
            r.platform='iOS'; r.model='iPhone'; r.arch='arm'; r.osForPlatformStr='iPhone';
            const v=ua.match(/CPU iPhone OS ([\d_]+)/); r.platformVersion=v?v[1].replace(/_/g,'.'):'17.0.0';
        } else if (/iPad/.test(ua)) {
            r.platform='iOS'; r.model='iPad'; r.arch='arm'; r.osForPlatformStr='iPad';
            const v=ua.match(/CPU OS ([\d_]+)/); r.platformVersion=v?v[1].replace(/_/g,'.'):'17.0.0';
        } else if (/Android/.test(ua)) {
            r.platform='Android'; r.arch='arm'; r.osForPlatformStr='Linux armv8l';
            const v=ua.match(/Android ([\d.]+)/); r.platformVersion=v?v[1]+'.0':'13.0.0';
            const m=ua.match(/;\s*([^;)]+)\)\s*AppleWebKit/); if(m) r.model=m[1].trim();
        } else if (/Windows NT/.test(ua)) {
            r.platform='Windows'; r.arch='x86'; r.osForPlatformStr='Win32';
            const v=ua.match(/Windows NT ([\d.]+)/);
            if(v){const map={'10.0':'10.0.0','6.3':'8.1.0','6.2':'8.0.0','6.1':'7.0.0'}; r.platformVersion=map[v[1]]||'10.0.0';}
        } else if (/Macintosh|Mac OS X/.test(ua)) {
            r.platform='macOS'; r.arch='arm'; r.osForPlatformStr='MacIntel';
            const v=ua.match(/Mac OS X ([\d_.]+)/); r.platformVersion=v?v[1].replace(/_/g,'.'):'14.0.0';
        } else if (/Linux/.test(ua)) {
            r.platform='Linux'; r.arch='x86'; r.osForPlatformStr='Linux x86_64'; r.platformVersion='5.15.0';
        } else if (/CrOS/.test(ua)) {
            r.platform='Chrome OS'; r.arch='x86'; r.osForPlatformStr='Linux x86_64'; r.platformVersion='14541.0.0';
        }

        if (r.isChrome) {
            const v=ua.match(/Chrome\/([\d.]+)/);
            if(v){r.fullVersion=v[1]; r.majorVersion=v[1].split('.')[0];}
            r.brands=[{brand:'Not:A-Brand',version:'99'},{brand:'Chromium',version:r.majorVersion},{brand:'Google Chrome',version:r.majorVersion}];
        } else if (/Edg\//.test(ua)) {
            const ev=ua.match(/Chrome\/([\d.]+)/); const ev2=ua.match(/Edg\/([\d.]+)/);
            if(ev){r.fullVersion=ev[1]; r.majorVersion=ev[1].split('.')[0];}
            r.brands=[{brand:'Not:A-Brand',version:'99'},{brand:'Chromium',version:r.majorVersion},{brand:'Microsoft Edge',version:ev2?ev2[1].split('.')[0]:r.majorVersion}];
        } else if (/OPR\//.test(ua)) {
            const ov=ua.match(/OPR\/([\d.]+)/); const cv=ua.match(/Chrome\/([\d.]+)/);
            if(cv){r.fullVersion=cv[1]; r.majorVersion=cv[1].split('.')[0];}
            r.brands=[{brand:'Not:A-Brand',version:'99'},{brand:'Chromium',version:r.majorVersion},{brand:'Opera',version:ov?ov[1].split('.')[0]:'105'}];
        } else if (/Googlebot/.test(ua)) {
            r.brands=[{brand:'Googlebot',version:'2.1'}]; r.platform=''; r.isMobile=false;
        }
        return r;
    }

    function spoofUA(ua) {
        const p = parseUA(ua);
        const nav = Object.getPrototypeOf(navigator);

        defProp(nav, 'userAgent',  () => ua);
        defProp(nav, 'appVersion', () => ua.startsWith('Mozilla/') ? ua.slice(8) : ua);
        defProp(nav, 'platform',   () => p.osForPlatformStr);

        const oscpuMap = {
            'Win32':        'Windows NT 10.0; Win64; x64',
            'MacIntel':     'Intel Mac OS X ' + p.platformVersion,
            'Linux x86_64': 'Linux x86_64',
            'Linux armv8l': 'Linux armv8l',
            'iPhone':       'iPhone OS ' + p.platformVersion.replace(/\./g,'_'),
            'iPad':         'CPU OS '    + p.platformVersion.replace(/\./g,'_'),
        };
        defProp(nav, 'oscpu', () => oscpuMap[p.osForPlatformStr] || 'Windows NT 10.0; Win64; x64');

        if (p.isFirefox) {
            defProp(nav, 'vendor',     () => '');
            defProp(nav, 'vendorSub',  () => '');
            defProp(nav, 'product',    () => 'Gecko');
            defProp(nav, 'productSub', () => '20100101');
            defProp(nav, 'buildID',    () => '20181001000000');
        } else if (p.isChrome || /Edg\/|OPR\//.test(ua)) {
            defProp(nav, 'vendor',     () => 'Google Inc.');
            defProp(nav, 'vendorSub',  () => '');
            defProp(nav, 'product',    () => 'Gecko');
            defProp(nav, 'productSub', () => '20030107');
            defProp(nav, 'buildID',    () => '');
        } else if (p.isSafari) {
            defProp(nav, 'vendor',     () => 'Apple Computer, Inc.');
            defProp(nav, 'vendorSub',  () => '');
            defProp(nav, 'product',    () => 'Gecko');
            defProp(nav, 'productSub', () => '20030107');
            defProp(nav, 'buildID',    () => '');
        }

        try {
            if (p.isFirefox || p.isSafari) {
                Object.defineProperty(nav, 'userAgentData', {
                    value: undefined, writable: false, configurable: true, enumerable: false
                });
            } else if (p.brands.length) {
                const brands          = JSON.parse(JSON.stringify(p.brands));
                const fullVersionList = brands.map(b => ({
                    brand: b.brand, version: b.brand === 'Not:A-Brand' ? '99.0.0.0' : p.fullVersion
                }));
                const platform = p.platform, platformVersion = p.platformVersion;
                const arch = p.arch, bitness = p.bitness, model = p.model;
                const fullVersion = p.fullVersion, mobile = p.isMobile;
                const uad = {
                    brands, mobile, platform,
                    getHighEntropyValues: function(hints) {
                        const result = {};
                        hints.forEach(function(k) {
                            if (k==='platform')        result.platform        = platform;
                            if (k==='platformVersion') result.platformVersion = platformVersion;
                            if (k==='architecture')    result.architecture    = arch;
                            if (k==='bitness')         result.bitness         = bitness;
                            if (k==='model')           result.model           = model;
                            if (k==='uaFullVersion')   result.uaFullVersion   = fullVersion;
                            if (k==='fullVersionList') result.fullVersionList = fullVersionList;
                            if (k==='wow64')           result.wow64           = false;
                        });
                        return Promise.resolve(result);
                    },
                    toJSON: function() { return { brands: brands, mobile: mobile, platform: platform }; }
                };
                Object.defineProperty(nav, 'userAgentData', {
                    get: function() { return uad; }, configurable: true, enumerable: true
                });
            }
        } catch(e) {}
    }

    function spoofFingerprint(privacy) {
        const cores = privacy.cores   || 4;
        const sw    = privacy.screenW || 1920;
        const sh    = privacy.screenH || 1080;
        const nav   = Object.getPrototypeOf(navigator);
        const scr   = Object.getPrototypeOf(screen);
        defProp(nav, 'hardwareConcurrency', () => cores);
        defProp(scr, 'width',       () => sw);
        defProp(scr, 'availWidth',  () => sw);
        defProp(scr, 'height',      () => sh);
        defProp(scr, 'availHeight', () => sh - 30);
        defProp(scr, 'availTop',    () => 30);
        defProp(scr, 'availLeft',   () => 0);
        defProp(scr, 'colorDepth',  () => 24);
        defProp(scr, 'pixelDepth',  () => 24);
        try { Object.defineProperty(window, 'outerWidth',  { get: () => sw, configurable: true }); } catch(e) {}
        try { Object.defineProperty(window, 'outerHeight', { get: () => sh, configurable: true }); } catch(e) {}
    }

    function spoofCanvas() {
        const seed = Math.floor(Math.random() * 0xFFFFFF);
        try {
            const _toDataURL = HTMLCanvasElement.prototype.toDataURL;
            HTMLCanvasElement.prototype.toDataURL = function(type, quality) {
                const ctx = this.getContext('2d');
                if (ctx) { try {
                    const d = ctx.getImageData(0, 0, this.width, this.height);
                    const px = (seed % Math.max(1, this.width)) * 4;
                    d.data[px] = (d.data[px] + 1) % 256;
                    ctx.putImageData(d, 0, 0);
                } catch(e) {} }
                return _toDataURL.call(this, type, quality);
            };
            const _getImgData = CanvasRenderingContext2D.prototype.getImageData;
            CanvasRenderingContext2D.prototype.getImageData = function(sx, sy, sw, sh) {
                const d = _getImgData.call(this, sx, sy, sw, sh);
                if (d.data.length > 4) d.data[0] = (d.data[0] + (seed & 1)) % 256;
                return d;
            };
            const _toBlob = HTMLCanvasElement.prototype.toBlob;
            HTMLCanvasElement.prototype.toBlob = function(cb, type, quality) {
                const ctx = this.getContext('2d');
                if (ctx) { try {
                    const d = ctx.getImageData(0, 0, Math.max(1,this.width), Math.max(1,this.height));
                    d.data[0] = (d.data[0] + 1) % 256;
                    ctx.putImageData(d, 0, 0);
                } catch(e) {} }
                return _toBlob.call(this, cb, type, quality);
            };
        } catch(e) {}
    }

    function spoofWebGL() {
        const VENDOR = 'Intel Inc.', RENDERER = 'Intel Iris OpenGL Engine';
        function patchProto(proto) {
            try {
                const _getParam = proto.getParameter;
                proto.getParameter = function(param) {
                    if (param === 37445) return VENDOR;
                    if (param === 37446) return RENDERER;
                    return _getParam.call(this, param);
                };
            } catch(e) {}
            try {
                const _getExt = proto.getExtension;
                proto.getExtension = function(name) {
                    if (name === 'WEBGL_debug_renderer_info') {
                        return { UNMASKED_VENDOR_WEBGL: 37445, UNMASKED_RENDERER_WEBGL: 37446 };
                    }
                    return _getExt.call(this, name);
                };
            } catch(e) {}
        }
        patchProto(WebGLRenderingContext.prototype);
        if (window.WebGL2RenderingContext) patchProto(WebGL2RenderingContext.prototype);
    }

    function spoofTimezone(tzId, privacy) {
        if (!tzId) {
            chrome.runtime.sendMessage({ action: 'getTimezone' }, function(resp) {
                if (resp && resp.timezone) {
                    try {
                        const cached = JSON.parse(window.sessionStorage.getItem('__ua_switcher') || '{}');
                        if (cached.privacySettings) {
                            cached.privacySettings.timezoneId = resp.timezone;
                            window.sessionStorage.setItem('__ua_switcher', JSON.stringify(cached));
                        }
                    } catch(e) {}
                    applyTZ(resp.timezone);
                }
            });
            return;
        }
        applyTZ(tzId);
    }

    function applyTZ(tzId) {
        try {
            const _origDTF = Intl.DateTimeFormat;
            function PatchedDTF(locale, options) {
                options = Object.assign({}, options || {});
                if (!options.timeZone) options.timeZone = tzId;
                return new _origDTF(locale, options);
            }
            PatchedDTF.prototype          = _origDTF.prototype;
            PatchedDTF.supportedLocalesOf = _origDTF.supportedLocalesOf.bind(_origDTF);
            Object.defineProperty(Intl, 'DateTimeFormat', { value: PatchedDTF, writable: true, configurable: true });
            const _origResolved = _origDTF.prototype.resolvedOptions;
            _origDTF.prototype.resolvedOptions = function() {
                const r = _origResolved.call(this);
                r.timeZone = tzId;
                return r;
            };
        } catch(e) {}
    }

})();
