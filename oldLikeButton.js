// NAME: Old Like Button
// AUTHOR: Maskowh
// VERSION: 2.0.0
// DESCRIPTION: Restores the heart button (add/remove from Liked Songs) in tracklists and in the now playing bar.
//              A half heart means another version of the same recording (same ISRC) is already liked.

(function OldLikeButton() {
    const S = window.Spicetify;
    if (!S?.Platform?.LibraryAPI || !S.Player?.addEventListener || !S.CosmosAsync || !S.showNotification || !document.body) {
        setTimeout(OldLikeButton, 300);
        return;
    }

    const LIB = S.Platform.LibraryAPI;
    const CACHE_PREFIX = "maskowh-oldlike-"; // same keys as v1, so the existing ISRC cache is reused
    const NO_ISRC = "-";
    const ISRC_RE = /^[A-Z0-9]{12}$/i;
    const TRACK_PREFIX = "spotify:track:";
    const RELOAD_INTERVAL = 2 * 60 * 1000;

    // ---------- Texts ----------
    const lang = (S.Locale?.getLocale?.() || navigator.language || "en").toLowerCase();
    const T = lang.startsWith("fr")
        ? {
              add: "Ajouter aux Titres likés",
              addHalf: "Ajouter aux Titres likés (une autre version de cet enregistrement est déjà likée)",
              remove: "Retirer des Titres likés",
              added: "Ajouté aux Titres likés",
              removed: "Retiré des Titres likés",
              error: "Impossible de modifier les Titres likés",
          }
        : {
              add: "Save to Liked Songs",
              addHalf: "Save to Liked Songs (another version of this recording is already liked)",
              remove: "Remove from Liked Songs",
              added: "Added to Liked Songs",
              removed: "Removed from Liked Songs",
              error: "Could not update Liked Songs",
          };

    // ---------- Icons (24x24) ----------
    const P = d => `<path d="${d}"/>`;
    const HEART_FULL = P("M12 4.248c-3.148-5.402-12-3.825-12 2.944 0 4.661 5.571 9.427 12 15.808 6.43-6.381 12-11.147 12-15.808 0-6.792-8.875-8.306-12-2.944z");
    const HEART_MINUS = P("M19.5 10c-2.483 0-4.5 2.015-4.5 4.5s2.017 4.5 4.5 4.5 4.5-2.015 4.5-4.5-2.017-4.5-4.5-4.5zm2.5 5h-5v-1h5v1zm-6.527 4.593c-1.108 1.086-2.275 2.219-3.473 3.407-6.43-6.381-12-11.147-12-15.808 0-6.769 8.852-8.346 12-2.944 3.125-5.362 12-3.848 12 2.944 0 .746-.156 1.496-.423 2.253-1.116-.902-2.534-1.445-4.077-1.445-3.584 0-6.5 2.916-6.5 6.5 0 2.063.97 3.901 2.473 5.093z");
    const HEART_PLUS_OUTLINE = P("M19.5 10c-2.483 0-4.5 2.015-4.5 4.5s2.017 4.5 4.5 4.5 4.5-2.015 4.5-4.5-2.017-4.5-4.5-4.5zm2.5 5h-2v2h-1v-2h-2v-1h2v-2h1v2h2v1zm-6.527 4.593c-1.108 1.086-2.275 2.219-3.473 3.407-6.43-6.381-12-11.147-12-15.808 0-4.005 3.098-6.192 6.281-6.192 2.197 0 4.434 1.042 5.719 3.248 1.279-2.195 3.521-3.238 5.726-3.238 3.177 0 6.274 2.171 6.274 6.182 0 .746-.156 1.496-.423 2.253-.527-.427-1.124-.768-1.769-1.014.122-.425.192-.839.192-1.239 0-2.873-2.216-4.182-4.274-4.182-3.257 0-4.976 3.475-5.726 5.021-.747-1.54-2.484-5.03-5.72-5.031-2.315-.001-4.28 1.516-4.28 4.192 0 3.442 4.742 7.85 10 13l2.109-2.064c.376.557.839 1.048 1.364 1.465z");
    const HEART_HALF = P("M 5.449219 1.058594 C 5.339844 1.078125 5 1.148438 4.699219 1.210938 C 4.398438 1.269531 3.769531 1.5 3.300781 1.71875 C 0.710938 2.960938 -0.550781 5.949219 0.261719 8.949219 C 0.648438 10.410156 1.851562 12.390625 3.550781 14.398438 C 4.089844 15.03125 6.210938 17.238281 8.269531 19.300781 L 12 23.050781 L 15.730469 19.300781 C 19.769531 15.25 21.019531 13.859375 22.160156 12.148438 C 23.359375 10.339844 23.851562 9.109375 23.960938 7.550781 C 24.199219 4.410156 22.148438 1.761719 19 1.140625 C 16.480469 0.640625 13.738281 1.699219 12.390625 3.691406 C 12.199219 3.96875 12.03125 4.199219 12 4.199219 C 11.96875 4.199219 11.871094 4.070312 11.769531 3.910156 C 11.238281 3.011719 10 1.988281 8.871094 1.53125 C 7.839844 1.109375 6.28125 0.898438 5.449219 1.058594 Z M 9.289062 4.039062 C 9.691406 4.171875 10.269531 4.449219 10.570312 4.660156 C 11.160156 5.070312 11.859375 5.871094 11.949219 6.230469 C 11.980469 6.351562 11.988281 9.550781 11.980469 13.351562 L 11.949219 20.25 L 9.140625 17.449219 C 5.28125 13.589844 4.019531 12.011719 3.269531 10.050781 C 3.121094 9.660156 3.070312 9.28125 3.070312 8.351562 C 3.058594 7.179688 3.070312 7.128906 3.410156 6.398438 C 3.929688 5.300781 4.898438 4.441406 6.050781 4.050781 C 6.679688 3.839844 6.800781 3.820312 7.699219 3.808594 C 8.359375 3.800781 8.730469 3.859375 9.289062 4.039062 Z");
    const HEART_HALF_PLUS =
        P("M 4.851562 1.148438 C 1.820312 1.808594 -0.191406 4.480469 0.0390625 7.550781 C 0.148438 9.109375 0.640625 10.339844 1.839844 12.148438 C 2.980469 13.859375 4.230469 15.25 8.261719 19.300781 L 12 23.050781 L 13.710938 21.328125 L 15.429688 19.621094 L 14.78125 18.910156 C 13.679688 17.730469 13.128906 16.449219 13.039062 14.851562 C 12.839844 11.730469 15.078125 8.789062 18.148438 8.148438 C 19.871094 7.789062 21.910156 8.199219 23.171875 9.160156 C 23.339844 9.289062 23.511719 9.398438 23.539062 9.398438 C 23.660156 9.398438 23.910156 8.300781 23.96875 7.550781 C 24.148438 5.050781 22.859375 2.75 20.699219 1.730469 C 20.230469 1.5 19.640625 1.269531 19.378906 1.210938 C 17.539062 0.78125 15.570312 1.109375 14.019531 2.121094 C 13.390625 2.53125 12.550781 3.371094 12.230469 3.910156 C 12.140625 4.070312 12.03125 4.199219 12 4.199219 C 11.96875 4.199219 11.800781 3.96875 11.609375 3.691406 C 10.878906 2.621094 9.621094 1.730469 8.25 1.300781 C 7.328125 1.011719 5.800781 0.949219 4.851562 1.148438 Z M 8.988281 3.949219 C 10.101562 4.238281 11.179688 4.980469 11.78125 5.871094 L 12 6.179688 L 11.980469 13.191406 L 11.949219 20.210938 L 9.5 17.769531 C 7.328125 15.621094 6.578125 14.828125 5.410156 13.5 C 4.558594 12.53125 3.609375 10.921875 3.261719 9.851562 C 3 9.050781 2.949219 8.050781 3.148438 7.300781 C 3.589844 5.589844 4.539062 4.570312 6.25 3.988281 C 6.878906 3.78125 8.269531 3.75 8.988281 3.949219 Z") +
        P("M 18.449219 10.140625 C 17.621094 10.339844 16.988281 10.699219 16.339844 11.339844 C 14.570312 13.121094 14.570312 15.878906 16.339844 17.660156 C 18.121094 19.429688 20.878906 19.429688 22.660156 17.660156 C 24.429688 15.878906 24.429688 13.121094 22.660156 11.339844 C 21.519531 10.210938 19.980469 9.769531 18.449219 10.140625 Z M 20 13 L 20 14 L 22 14 L 22 15 L 20 15 L 20 17 L 19 17 L 19 15 L 17 15 L 17 14 L 19 14 L 19 12 L 20 12 Z");

    const svg = (cls, paths) => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
    const ICONS = {
        none: svg("oldlike-default", HEART_PLUS_OUTLINE) + svg("oldlike-hover", HEART_PLUS_OUTLINE),
        liked: svg("oldlike-default", HEART_FULL) + svg("oldlike-hover", HEART_MINUS),
        half: svg("oldlike-default", HEART_HALF) + svg("oldlike-hover", HEART_HALF_PLUS),
    };

    // ---------- Styles ----------
    const style = document.createElement("style");
    style.id = "oldlike-style";
    style.textContent = `
        .oldlike-btn {
            display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
            width: 32px; height: 32px; padding: 0; margin: 0; border: 0; background: transparent;
            color: var(--text-subdued, #b3b3b3); cursor: pointer;
        }
        .oldlike-btn:hover { color: var(--text-base, #fff); }
        .oldlike-btn[data-state="liked"], .oldlike-btn[data-state="half"] { color: var(--text-bright-accent, #1ed760); }
        .oldlike-btn:hover[data-state="liked"], .oldlike-btn:hover[data-state="half"] { filter: brightness(1.15); }
        .oldlike-btn svg { width: 16px; height: 16px; fill: currentColor; pointer-events: none; }
        .oldlike-btn .oldlike-hover, .oldlike-btn:hover .oldlike-default { display: none; }
        .oldlike-btn:hover .oldlike-hover { display: block; }
        .oldlike-row { margin-inline-end: 8px; opacity: 0; }
        .main-trackList-trackListRow:hover .oldlike-row,
        .main-trackList-trackListRow:focus-within .oldlike-row,
        [aria-selected="true"] .oldlike-row,
        .oldlike-row[data-state="liked"], .oldlike-row[data-state="half"] { opacity: 1; }
    `;
    document.head.appendChild(style);

    // ---------- ISRC cache ----------
    const idOf = uri => uri.slice(TRACK_PREFIX.length);
    const isrcCache = new Map(); // track id -> ISRC or NO_ISRC

    function getIsrc(id) {
        if (isrcCache.has(id)) return isrcCache.get(id);
        const v = localStorage.getItem(CACHE_PREFIX + id);
        if (v && (v === NO_ISRC || ISRC_RE.test(v))) {
            isrcCache.set(id, v.toUpperCase());
            return isrcCache.get(id);
        }
        return undefined;
    }

    function setIsrc(id, isrc) {
        const v = isrc && ISRC_RE.test(isrc) ? isrc.toUpperCase() : NO_ISRC;
        isrcCache.set(id, v);
        try {
            localStorage.setItem(CACHE_PREFIX + id, v);
        } catch (e) {
            /* storage full: keep in memory only */
        }
    }

    const B62 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    function base62ToHex(id) {
        let n = 0n;
        for (const c of id) n = n * 62n + BigInt(B62.indexOf(c));
        return n.toString(16).padStart(32, "0");
    }

    async function fetchIsrc(id) {
        let lastError;
        try {
            const r = await S.CosmosAsync.get(`https://spclient.wg.spotify.com/metadata/4/track/${base62ToHex(id)}?market=from_token`);
            if (r && typeof r === "object" && ("external_id" in r || "gid" in r || "name" in r)) {
                return (r.external_id || []).find(x => x?.type?.toLowerCase() === "isrc")?.id ?? null;
            }
        } catch (e) {
            lastError = e;
        }
        try {
            const t = await S.CosmosAsync.get(`https://api.spotify.com/v1/tracks/${id}`);
            if (t && typeof t === "object" && t.id) return t.external_ids?.isrc ?? null;
        } catch (e) {
            lastError = e;
        }
        throw lastError ?? new Error("No ISRC source available");
    }

    // Fetch queue: visible tracks go first, liked library fills in the background.
    const queue = [];
    const pending = new Set();
    const failedAt = new Map();
    let active = 0;
    let pausedUntil = 0;
    let pumpTimer = null;

    function requestIsrc(id, priority) {
        if (getIsrc(id) !== undefined || pending.has(id)) return;
        if (Date.now() - (failedAt.get(id) ?? 0) < 10 * 60 * 1000) return;
        pending.add(id);
        priority ? queue.unshift(id) : queue.push(id);
        pump();
    }

    function pump() {
        while (active < 3 && queue.length) {
            const wait = pausedUntil - Date.now();
            if (wait > 0) {
                if (!pumpTimer) pumpTimer = setTimeout(() => ((pumpTimer = null), pump()), wait);
                return;
            }
            const id = queue.shift();
            active++;
            fetchIsrc(id)
                .then(isrc => {
                    setIsrc(id, isrc);
                    pending.delete(id);
                    scheduleRefresh();
                })
                .catch(err => {
                    if (/429|rate/i.test(String(err?.message ?? err) + (err?.status ?? "") + (err?.code ?? ""))) {
                        pausedUntil = Date.now() + 15000;
                        queue.push(id);
                    } else {
                        pending.delete(id);
                        failedAt.set(id, Date.now());
                        console.warn("[old-like-button] ISRC lookup failed for", id, err);
                    }
                })
                .finally(() => {
                    active--;
                    setTimeout(pump, 50);
                });
        }
    }

    // ---------- Liked songs ----------
    let likedUris = new Set();
    let likedIsrcs = new Map(); // ISRC -> number of liked tracks with it
    let loaded = false;

    async function fetchLikedUris() {
        const uris = new Set();
        try {
            const limit = 5000;
            for (let offset = 0; ; ) {
                const res = await LIB.getTracks({ offset, limit });
                const items = res?.items ?? [];
                for (const it of items) if (it?.uri?.startsWith(TRACK_PREFIX)) uris.add(it.uri);
                offset += items.length;
                if (!items.length || offset >= (res?.totalLength ?? 0)) break;
            }
            return uris;
        } catch (e) {
            console.warn("[old-like-button] LibraryAPI.getTracks failed, trying cosmos", e);
        }
        const res = await S.CosmosAsync.get("sp://core-collection/unstable/@/list/tracks/all?responseFormat=protobufJson");
        for (const it of res?.item ?? []) {
            const uri = it?.trackMetadata?.link;
            if (uri?.startsWith(TRACK_PREFIX)) uris.add(uri);
        }
        return uris;
    }

    async function loadLiked() {
        try {
            likedUris = await fetchLikedUris();
            loaded = true;
            for (const uri of likedUris) requestIsrc(idOf(uri), false);
            scheduleRefresh();
        } catch (e) {
            console.error("[old-like-button] Could not load Liked Songs", e);
        }
    }

    function rebuildIsrcCounts() {
        const counts = new Map();
        for (const uri of likedUris) {
            const isrc = getIsrc(idOf(uri));
            if (isrc && isrc !== NO_ISRC) counts.set(isrc, (counts.get(isrc) ?? 0) + 1);
        }
        likedIsrcs = counts;
    }

    function setLiked(uri, liked) {
        if (!uri?.startsWith(TRACK_PREFIX) || likedUris.has(uri) === liked) return;
        liked ? likedUris.add(uri) : likedUris.delete(uri);
        if (liked) requestIsrc(idOf(uri), true);
        scheduleRefresh();
    }

    // Stay in sync with likes made elsewhere (native buttons, context menus, other devices).
    let reloadTimer = null;
    const scheduleReload = () => {
        clearTimeout(reloadTimer);
        reloadTimer = setTimeout(loadLiked, 2000);
    };
    try {
        const events = LIB.getEvents();
        events.addListener("update_item", e => {
            const d = e?.data ?? e;
            if (typeof d?.isInLibrary === "boolean") setLiked(d.uri, d.isInLibrary);
        });
        events.addListener("operation_complete", scheduleReload);
    } catch (e) {
        console.warn("[old-like-button] Could not subscribe to library events", e);
    }
    setInterval(loadLiked, RELOAD_INTERVAL);
    loadLiked();

    // ---------- Buttons ----------
    function stateOf(uri) {
        if (likedUris.has(uri)) return "liked";
        const isrc = getIsrc(idOf(uri));
        return isrc && isrc !== NO_ISRC && likedIsrcs.get(isrc) ? "half" : "none";
    }

    function updateButton(btn) {
        const uri = btn.dataset.uri;
        if (!uri || !loaded) return;
        const state = stateOf(uri);
        if (btn.dataset.state === state) return;
        btn.dataset.state = state;
        btn.innerHTML = ICONS[state];
        const label = state === "liked" ? T.remove : state === "half" ? T.addHalf : T.add;
        btn.setAttribute("aria-checked", String(state === "liked"));
        btn.setAttribute("aria-label", label);
        if (btn._oldlikeTippy) btn._oldlikeTippy.setContent(label);
        else btn.title = label;
    }

    let refreshTimer = null;
    function scheduleRefresh() {
        if (refreshTimer) return;
        refreshTimer = setTimeout(() => {
            refreshTimer = null;
            rebuildIsrcCounts();
            document.querySelectorAll(".oldlike-btn").forEach(updateButton);
        }, 50);
    }

    async function toggle(btn) {
        const uri = btn.dataset.uri;
        if (!uri) return;
        const wasLiked = likedUris.has(uri);
        setLiked(uri, !wasLiked);
        try {
            if (wasLiked) await LIB.remove({ uris: [uri], silent: true });
            else await LIB.add({ uris: [uri], silent: true });
            S.showNotification(wasLiked ? T.removed : T.added);
        } catch (e) {
            console.error("[old-like-button] Toggle failed", e);
            setLiked(uri, wasLiked);
            S.showNotification(T.error, true);
        }
    }

    function createButton(variant) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `oldlike-btn oldlike-${variant}`;
        btn.setAttribute("role", "checkbox");
        btn.innerHTML = ICONS.none;
        // Keep clicks from selecting / playing the row underneath.
        for (const type of ["mousedown", "pointerdown", "dblclick"]) btn.addEventListener(type, e => e.stopPropagation());
        btn.addEventListener("click", e => {
            e.preventDefault();
            e.stopPropagation();
            toggle(btn);
        });
        if (S.Tippy && S.TippyProps) {
            try {
                btn._oldlikeTippy = S.Tippy(btn, { ...S.TippyProps, content: T.add, hideOnClick: true });
            } catch (e) {
                /* fall back to title attribute */
            }
        }
        return btn;
    }

    function removeButton(btn) {
        btn._oldlikeTippy?.destroy();
        btn.remove();
    }

    function setButtonUri(btn, uri) {
        if (btn.dataset.uri === uri) return;
        btn.dataset.uri = uri;
        delete btn.dataset.state;
        requestIsrc(idOf(uri), true);
        updateButton(btn);
    }

    // ---------- Tracklists ----------
    const URI_RE = /^spotify:(track|episode|local):/;
    function pickUri(p) {
        if (!p || typeof p !== "object") return null;
        for (const c of [p.uri, p.item?.uri, p.track?.uri, p.trackUri, p.data?.uri]) {
            if (typeof c === "string" && URI_RE.test(c)) return c;
        }
        return null;
    }

    function getRowUri(row) {
        const key = Object.keys(row).find(k => k.startsWith("__reactFiber$"));
        let fiber = key && row[key];
        for (let i = 0; fiber && i < 30; i++, fiber = fiber.return) {
            const uri = pickUri(fiber.memoizedProps);
            if (uri) return uri;
        }
        const href = row.querySelector('a[href*="/track/"]')?.getAttribute("href");
        const m = href?.match(/\/track\/([A-Za-z0-9]{22})/);
        return m ? TRACK_PREFIX + m[1] : null;
    }

    function directChild(parent, el) {
        while (el && el.parentElement !== parent) el = el.parentElement;
        return el;
    }

    function scanRows() {
        for (const row of document.querySelectorAll(".main-trackList-trackListRow")) {
            const uri = getRowUri(row);
            let btn = row.querySelector(".oldlike-row");
            if (!uri?.startsWith(TRACK_PREFIX)) {
                if (btn) removeButton(btn);
                continue;
            }
            if (!btn) {
                const end = row.querySelector(".main-trackList-rowSectionEnd");
                if (!end) continue;
                btn = createButton("row");
                const anchor = directChild(end, end.querySelector(".main-trackList-rowAddToPlaylistButton")) ?? end.firstChild;
                end.insertBefore(btn, anchor);
            }
            setButtonUri(btn, uri);
        }
    }

    // ---------- Now playing bar ----------
    function scanNowPlaying() {
        const widget = document.querySelector('[data-testid="now-playing-widget-v2"], [data-testid="now-playing-widget"]');
        const uri = S.Player.data?.item?.uri;
        let btn = document.querySelector(".oldlike-npb");
        if (!widget || !uri?.startsWith(TRACK_PREFIX)) {
            if (btn) removeButton(btn);
            return;
        }
        if (!btn || !widget.contains(btn)) {
            if (btn) removeButton(btn);
            const buttons = widget.querySelectorAll(":scope > div button");
            const lastBtn = buttons[buttons.length - 1];
            const container = lastBtn ? directChild(widget, lastBtn) : null;
            if (!container) return;
            btn = createButton("npb");
            container.insertBefore(btn, directChild(container, lastBtn));
        }
        setButtonUri(btn, uri);
    }

    // ---------- Wiring ----------
    let scanTimer = null;
    function scheduleScan() {
        if (scanTimer) return;
        scanTimer = setTimeout(() => {
            scanTimer = null;
            try {
                scanRows();
                scanNowPlaying();
            } catch (e) {
                console.error("[old-like-button] Scan failed", e);
            }
        }, 80);
    }

    new MutationObserver(scheduleScan).observe(document.body, { childList: true, subtree: true });
    S.Player.addEventListener("songchange", scheduleScan);
    scheduleScan();
})();
