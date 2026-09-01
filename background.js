chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (!tab || !tab.url) return;
    if (changeInfo.status && changeInfo.status !== 'complete' && !changeInfo.url) return;
    if (tab.url.indexOf("takealot.com") > -1 && tab.url.indexOf("PLID") > -1) {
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

async function fetchData(url) {
    //we want to extract the 8 digit code after PLID from the url and return https://www.servaltracker.com/products/PLIDXXXXXXXX/
    //Loop through url and find the index of PLID
    for (let i = 0; i < url.length-5; i++) {
        if (url[i] === "P" && url[i + 1] === "L" && url[i + 2] === "I" && url[i + 3] === "D") {
            //we found the index of PLID
            //now we want to extract the 8 digit code after PLID
            let code = "";
            for (let j = i + 4; j < i + 12; j++) {
                if (j >= url.length) break;
                code += url[j];
            }
            if (code.length === 8 && /^\d{8}$/.test(code)) {
                return `https://www.servaltracker.com/products/PLID${code}/`;
            }
            return null;
        }
    }
    //If we finish the for loop that means we did not find the index of PLID
    //so we return null 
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
