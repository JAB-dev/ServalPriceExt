(() => {
    const OnClickEventHandler = () => {
        chrome.runtime.sendMessage({message: "ButtonClicked"});
    }

    const extractPlid = (url) => {
        for (let i = 0; i < url.length-5; i++) {
            if (url[i] === "P" && url[i + 1] === "L" && url[i + 2] === "I" && url[i + 3] === "D") {
                let code = "";
                for (let j = i + 4; j < i + 12; j++) {
                    code += url[j];
                }
                if (code.length === 8 && /^\d{8}$/.test(code)) return `PLID${code}`;
                return null;
            }
        }
        return null;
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
        const pos = (high - low) === 0 ? 1 : Math.min(1, Math.max(0, (current - low) / (high - low)));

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
        fill.style.cssText = `position:absolute;left:0;top:0;bottom:0;width:${(pos * 100).toFixed(1)}%;background:#0b79bf;border-radius:2px;`;
        const marker = document.createElement("div");
        marker.style.cssText = `position:absolute;top:-2.5px;left:calc(${(pos * 100).toFixed(1)}% - 4px);width:8px;height:8px;background:#0b79bf;border-radius:50%;`;
        bar.appendChild(fill);
        bar.appendChild(marker);

        const footer = document.createElement("div");
        footer.style.cssText = "display:flex;justify-content:space-between;font-size:10px;color:#4d4d4f;";
        footer.innerHTML = `<span>lowest</span><span>now ${fmtPrice(current)}</span><span>highest</span>`;

        strip.appendChild(header);
        strip.appendChild(bar);
        strip.appendChild(footer);

        return strip;
    };

    let lastFetchedPlid = null;

    const fetchPriceRange = (plid) => {
        if (plid === lastFetchedPlid && document.getElementById("price-history-strip")) return;
        lastFetchedPlid = plid;
        chrome.runtime.sendMessage({message: "FetchPriceRange", plid}, (response) => {
            const existing = document.getElementById("price-history-strip");
            if (!response || !response.ok) {
                if (existing) existing.remove();
                return;
            }
            const targetElement = document.querySelector(".buybox-actions-container");
            if (!targetElement) return;
            if (existing) existing.remove();
            targetElement.insertAdjacentElement("beforebegin", createPriceStrip(response.data));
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
        if (document.getElementById(buttonId) === null) {
            let button = document.createElement("img");
            button.id = buttonId;
            button.src = theme === 'classic'
                ? "https://github.com/JAB-dev/ServalPriceExt/blob/main/PriceButtonClassic.png?raw=true"
                : "https://github.com/JAB-dev/ServalPriceExt/blob/main/PriceButton.png?raw=true";

            button.title = "Click me to view price history";
            const targetElement = isLittleButton
                ? document.querySelector(".buybox-actions-container")
                : document.getElementsByClassName("pdp-main-panel")[0];

            if (targetElement) {
                if (isLittleButton) {
                    targetElement.insertAdjacentElement("beforebegin", button);
                } else {
                    targetElement.appendChild(button);
                }
                button.addEventListener("click", () => {
                    OnClickEventHandler();
                });
            } else {
                console.error("Target element not found for button insertion.");
            }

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
        }
    };

    const ApplySettings = () => {
        chrome.storage.local.get(['enableLittleButton', 'theme'], function(result) {
            const isLittleButton = result.enableLittleButton || false;
            const theme = result.theme || 'modern';

            // Remove any existing buttons to avoid duplicates
            const existingLargeButton = document.getElementById("takealot-button");
            const existingLittleButton = document.getElementById("little-button");
            if (existingLargeButton) existingLargeButton.remove();
            if (existingLittleButton) existingLittleButton.remove();

            CreateButton(theme, isLittleButton);

            const plid = extractPlid(location.href);
            if (plid) fetchPriceRange(plid);
        });
    };

    // Listen for changes in storage and reapply settings
    chrome.storage.onChanged.addListener((changes, namespace) => {
        if (namespace === "local" && (changes.enableLittleButton || changes.theme)) {
            ApplySettings();
        }
    });

    // Initial application of settings might still be needed depending on injection timing,
    // but ApplySettings will also be called by the OnTakealot message if the page matches.
    ApplySettings();
})();