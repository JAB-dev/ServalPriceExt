(() => {
    const OnClickEventHandler = () => {
        chrome.runtime.sendMessage({message: "ButtonClicked"});
    }

    const extractPlid = (url) => {
        const m = url.match(/PLID(\d{8})/);
        return m ? `PLID${m[1]}` : null;
    };

    const fmtPrice = (v) => v == null ? "-" : `R${Math.round(v)}`;

    const createPriceStrip = (data) => {
        const stripId = "price-history-strip";
        const existing = document.getElementById(stripId);
        if (existing) existing.remove();

        const strip = document.createElement("div");
        strip.id = stripId;

        const low = data.min_price, high = data.max_price;
        const current = data.latest && data.latest.current_price;
        const hasHistory = (data.points && data.points.length >= 2) || (low != null && high != null && low < high);
        const hasValidPos = Number.isFinite(low) && Number.isFinite(high) && Number.isFinite(current);
        const pos = !hasValidPos ? 0 : (high - low) === 0 ? 1 : Math.min(1, Math.max(0, (current - low) / (high - low)));

        strip.style.cssText = `
            display: flex; flex-direction: column; gap: 4px;
            padding: 6px 0; margin: 6px 0;
            cursor: auto; box-sizing: border-box; width: 100%;
        `;

        if (!hasHistory) {
            const emptyText = document.createElement("span");
            emptyText.style.cssText = "font-size:12px;color:#4d4d4f;";
            emptyText.textContent = "No price history yet";
            strip.appendChild(emptyText);
            return strip;
        }

        const header = document.createElement("div");
        header.style.cssText = "display:flex;justify-content:space-between;align-items:baseline;font-size:11px;color:#0b79bf;";
        const label = document.createElement("span");
        label.textContent = "Price history";
        const rangeText = document.createElement("span");
        rangeText.style.cssText = "color:#4d4d4f;font-size:12px;";
        rangeText.textContent = `${fmtPrice(low)} - ${fmtPrice(high)}`;
        header.appendChild(label);
        header.appendChild(rangeText);

        const bar = document.createElement("div");
        bar.style.cssText = "position:relative;height:3px;background:#ececec;border-radius:2px;";
        const fill = document.createElement("div");
        const safePos = Number.isFinite(pos) ? pos : 0;
        fill.style.cssText = `position:absolute;left:0;top:0;bottom:0;width:${(safePos * 100).toFixed(1)}%;background:#0b79bf;border-radius:2px;`;
        const marker = document.createElement("div");
        marker.style.cssText = `position:absolute;top:-2.5px;left:${(safePos * 100).toFixed(1)}%;transform:translateX(-50%);width:8px;height:8px;background:#0b79bf;border-radius:50%;`;
        bar.appendChild(fill);
        bar.appendChild(marker);

        const footer = document.createElement("div");
        footer.style.cssText = "display:flex;justify-content:space-between;font-size:10px;color:#4d4d4f;";
        for (const text of ["lowest", `now ${fmtPrice(current)}`, "highest"]) {
            const s = document.createElement("span");
            s.textContent = text;
            footer.appendChild(s);
        }

        strip.appendChild(header);
        strip.appendChild(bar);
        strip.appendChild(footer);

        return strip;
    };

    const ensurePulseStyle = () => {
        if (!document.getElementById('serval-pulse-style')) {
            const s = document.createElement('style');
            s.id = 'serval-pulse-style';
            s.textContent = '@keyframes serval-pulse{0%{opacity:0.6}50%{opacity:1}100%{opacity:0.6}}';
            document.head.appendChild(s);
        }
    };

    const createSkeleton = () => {
        ensurePulseStyle();
        const strip = document.createElement("div");
        strip.id = "price-history-strip";
        strip.style.cssText = `display:flex;flex-direction:column;gap:6px;padding:6px 0;margin:6px 0;box-sizing:border-box;width:100%;`;
        strip.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;">
                <span style="width:80px;height:10px;background:#ececec;border-radius:4px;animation: serval-pulse 1.2s ease-in-out infinite;"></span>
                <span style="width:100px;height:10px;background:#ececec;border-radius:4px;animation: serval-pulse 1.2s ease-in-out infinite;"></span>
            </div>
            <div style="height:3px;background:#ececec;border-radius:2px;animation: serval-pulse 1.2s ease-in-out infinite;"></div>
            <div style="display:flex;justify-content:space-between;">
                <span style="width:40px;height:8px;background:#ececec;border-radius:4px;animation: serval-pulse 1.2s ease-in-out infinite;"></span>
                <span style="width:60px;height:8px;background:#ececec;border-radius:4px;animation: serval-pulse 1.2s ease-in-out infinite;"></span>
                <span style="width:40px;height:8px;background:#ececec;border-radius:4px;animation: serval-pulse 1.2s ease-in-out infinite;"></span>
            </div>
        `;
        return strip;
    };

    const createErrorStrip = () => {
        const strip = document.createElement("div");
        strip.id = "price-history-strip";
        strip.style.cssText = `display:flex;flex-direction:column;gap:4px;padding:6px 0;margin:6px 0;box-sizing:border-box;width:100%;`;
        const msg = document.createElement("span");
        msg.style.cssText = "font-size:11px;color:#8a8a8a;";
        msg.textContent = "Price stats unavailable";
        strip.appendChild(msg);
        return strip;
    };

    let lastFetchedPlid = null;
    let fetchSeq = 0;

    const fetchPriceRange = (plid, shouldShow) => {
        if (plid === lastFetchedPlid && shouldShow && document.getElementById("price-history-strip") && !document.getElementById("price-history-strip").querySelector('[style*="serval-pulse"]')) return;
        const reqPlid = plid;
        const reqId = ++fetchSeq;
        lastFetchedPlid = plid;
        const isStale = () => reqId !== fetchSeq || reqPlid !== extractPlid(location.href);

        const insertWithTarget = (node) => {
            const target = document.querySelector(".buybox-actions-container");
            if (target) {
                const existing = document.getElementById("price-history-strip");
                if (existing) existing.remove();
                target.insertAdjacentElement("beforebegin", node);
                return true;
            }
            return false;
        };

        // show skeleton immediately when enabled (retry if target not yet rendered)
        if (shouldShow) {
            if (!insertWithTarget(createSkeleton())) {
                let tries = 0;
                const timer = setInterval(() => {
                    if (isStale()) { clearInterval(timer); return; }
                    if (insertWithTarget(createSkeleton()) || ++tries > 10) clearInterval(timer);
                }, 500);
            }
        }

        const apiUrl = `https://api.saffa-sourcer.co.za/api/price-history?url=${encodeURIComponent(`https://www.takealot.com/p/${plid}`)}`;
        fetch(apiUrl)
            .then(resp => {
                if (!resp.ok) throw new Error(`Proxy returned HTTP ${resp.status}`);
                return resp.json();
            })
            .then(data => {
                if (isStale()) return;
                const existing = document.getElementById("price-history-strip");
                if (!shouldShow) {
                    if (existing) existing.remove();
                    return;
                }
                const targetElement = document.querySelector(".buybox-actions-container");
                if (targetElement) {
                    if (existing) existing.remove();
                    targetElement.insertAdjacentElement("beforebegin", createPriceStrip(data));
                } else {
                    // target not yet ready, retry
                    let tries = 0;
                    const timer = setInterval(() => {
                        if (isStale()) { clearInterval(timer); return; }
                        const t = document.querySelector(".buybox-actions-container");
                        if (t) {
                            const e = document.getElementById("price-history-strip");
                            if (e) e.remove();
                            t.insertAdjacentElement("beforebegin", createPriceStrip(data));
                            clearInterval(timer);
                        } else if (++tries > 10) {
                            const e = document.getElementById("price-history-strip");
                            if (e) e.remove();
                            clearInterval(timer);
                        }
                    }, 500);
                }
            })
            .catch(() => {
                if (isStale()) return;
                if (!shouldShow) {
                    const existing = document.getElementById("price-history-strip");
                    if (existing) existing.remove();
                    return;
                }
                const targetElement = document.querySelector(".buybox-actions-container");
                if (targetElement) {
                    const existing = document.getElementById("price-history-strip");
                    if (existing) existing.remove();
                    targetElement.insertAdjacentElement("beforebegin", createErrorStrip());
                } else {
                    // target not yet ready (skeleton may also not exist yet) — retry
                    // so a fast failure + slow DOM can't leave a stuck skeleton.
                    let tries = 0;
                    const timer = setInterval(() => {
                        if (isStale()) { clearInterval(timer); return; }
                        const t = document.querySelector(".buybox-actions-container");
                        if (t) {
                            const e = document.getElementById("price-history-strip");
                            if (e) e.remove();
                            t.insertAdjacentElement("beforebegin", createErrorStrip());
                            clearInterval(timer);
                        } else if (++tries > 10) {
                            const e = document.getElementById("price-history-strip");
                            if (e) e.remove();
                            clearInterval(timer);
                        }
                    }, 500);
                }
            });
    };

    // Listen for the message from the background script
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.message === "OnTakealot") {
            // Apply settings, which will fetch from storage and then create the button
            ApplySettings();
        }
    });

    const CreateButton = (theme, isLittleButton) => {
        const buttonId = isLittleButton ? "little-button" : "takealot-button";
        if (document.getElementById(buttonId) !== null) return;
        const getTarget = () => isLittleButton
            ? document.querySelector(".buybox-actions-container")
            : document.getElementsByClassName("pdp-main-panel")[0];
        const buildButton = () => {
            const button = document.createElement("img");
            button.id = buttonId;
            button.src = theme === 'classic'
                ? "https://github.com/JAB-dev/ServalPriceExt/blob/main/PriceButtonClassic.png?raw=true"
                : "https://github.com/JAB-dev/ServalPriceExt/blob/main/PriceButton.png?raw=true";
            button.title = "Click me to open on servaltracker.com";
            return button;
        };
        const styleButton = (button) => {
            // Apply styles based on button type
            button.style.width = isLittleButton ? "100%" : "fit-content";
            button.style.maxWidth = isLittleButton ? "100%" : "90%";
            button.style.height = isLittleButton ? "3%" : "4%";
            button.style.maxHeight = isLittleButton ? "3%" : "4%";
            button.style.border = theme === 'classic' ? "1px solid black" : "0px";
            button.style.objectFit = "contain";
            button.style.marginTop = isLittleButton ? "5px" : "10px";
            button.style.marginBottom = isLittleButton ? "5px" : "10px";
            button.style.display = "inline-block";
            button.style.boxSizing = "border-box";
            button.style.padding = "0";
            button.style.backgroundColor = "transparent";
            button.style.borderRadius = isLittleButton ? "4px" : "20px";
        };
        const tryInsert = (targetElement) => {
            if (!targetElement || document.getElementById(buttonId) !== null) return false;
            const button = buildButton();
            if (isLittleButton) {
                targetElement.insertAdjacentElement("beforebegin", button);
            } else {
                targetElement.appendChild(button);
            }
            button.addEventListener("click", () => {
                OnClickEventHandler();
            });
            styleButton(button);
            return true;
        };

        if (tryInsert(getTarget())) return;
        // target not yet rendered — bounded retry so a slow first paint
        // doesn't leave the button missing until the next message/toggle.
        let tries = 0;
        const timer = setInterval(() => {
            if (tryInsert(getTarget()) || ++tries > 10) clearInterval(timer);
        }, 500);
    };

    const ApplySettings = () => {
        chrome.storage.local.get(['enableLittleButton', 'theme', 'showPriceHistory', 'enableButton'], function(result) {
            const isLittleButton = result.enableLittleButton || false;
            const theme = result.theme || 'modern';
            const showPriceHistory = result.showPriceHistory || false;
            const enableButton = result.enableButton !== undefined ? result.enableButton : true;

            // Remove any existing buttons to avoid duplicates
            const existingLargeButton = document.getElementById("takealot-button");
            const existingLittleButton = document.getElementById("little-button");
            if (existingLargeButton) existingLargeButton.remove();
            if (existingLittleButton) existingLittleButton.remove();

            if (enableButton) {
                CreateButton(theme, isLittleButton);
            }

            const plid = extractPlid(location.href);
            if (plid) fetchPriceRange(plid, showPriceHistory);
            else {
                const existing = document.getElementById("price-history-strip");
                if (existing) existing.remove();
            }
            // if disabled, ensure strip is removed (fetch still happens for cache)
            if (!showPriceHistory) {
                const existing = document.getElementById("price-history-strip");
                if (existing) existing.remove();
            }
        });
    };

    // Listen for changes in storage and reapply settings
    chrome.storage.onChanged.addListener((changes, namespace) => {
        if (namespace === "local" && (changes.enableLittleButton || changes.theme || changes.showPriceHistory || changes.enableButton)) {
            ApplySettings();
        }
    });

    // Initial application of settings might still be needed depending on injection timing,
    // but ApplySettings will also be called by the OnTakealot message if the page matches.
    ApplySettings();
})();