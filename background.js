chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    const url = changeInfo.url ?? tab?.url;
    if (!url) return;
    if (changeInfo.status && changeInfo.status !== 'complete' && !changeInfo.url) return;
    if (url.indexOf("takealot.com") > -1 && url.indexOf("PLID") > -1) {
        chrome.tabs.sendMessage(tabId, {message: "OnTakealot"}, () => {
            if (chrome.runtime.lastError) {
                // content script not yet injected — ignore, ApplySettings also runs on load
            }
        });
    }
}
);

chrome.runtime.onInstalled.addListener((details) => {
    // Check if values already exist, and set defaults only if they don't
    chrome.storage.local.get(['enableLittleButton', 'theme', 'showPriceHistory', 'enableButton'], (result) => {
        if (result.enableLittleButton === undefined) {
            chrome.storage.local.set({ enableLittleButton: true });
        }
        if (result.theme === undefined) {
            chrome.storage.local.set({ theme: 'modern' });
        }
        if (result.showPriceHistory === undefined) {
            chrome.storage.local.set({ showPriceHistory: false });
        }
        if (result.enableButton === undefined) {
            chrome.storage.local.set({ enableButton: true });
        }
    });
    
    if (details.reason === "install" || details.reason === "update") {
        const optionsUrl = chrome.runtime.getURL('options.html');
        const urlWithParam = `${optionsUrl}?reason=${details.reason}`;
        chrome.tabs.create({ url: urlWithParam });
    }
});

const extractPlid = (url) => {
    const m = url.match(/PLID(\d{8})/);
    return m ? `PLID${m[1]}` : null;
};

async function fetchData(url) {
    const plid = extractPlid(url);
    if (plid) return `https://www.servaltracker.com/products/${plid}/`;
    return null;
}

const OnClickEventHandler = () => {
    chrome.tabs.query({active: true, lastFocusedWindow: true}, tabs => {
        if (!tabs[0]?.url) return;
        let url = tabs[0].url;
        fetchData(url).then(data => {
            if (data != null) {
               chrome.tabs.create({url: data});
            }else{
                alert("Doesn't seem to be a valid takealot url, ensure you have the product page open");
            }
        });
    });
}

//when I receive a message from the content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.message === "ButtonClicked") {
        OnClickEventHandler();
    }
});
