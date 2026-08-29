chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if ( (tab.url.indexOf("takealot.com") > -1 ) && (tab.url.indexOf("PLID") > -1) ) {
        chrome.tabs.sendMessage(tabId, {message: "OnTakealot"});
    }
}
);

chrome.runtime.onInstalled.addListener((details) => {
    // Check if values already exist, and set defaults only if they don't
    chrome.storage.local.get(['enableLittleButton', 'theme'], (result) => {
        if (result.enableLittleButton === undefined) {
            chrome.storage.local.set({ enableLittleButton: true });
        }
        if (result.theme === undefined) {
            chrome.storage.local.set({ theme: 'modern' });
        }
    });
    
    if (details.reason === "install" || details.reason === "update") {
        const optionsUrl = chrome.runtime.getURL('options.html');
        const urlWithParam = `${optionsUrl}?reason=${details.reason}`;
        chrome.tabs.create({ url: urlWithParam });
    }
});

async function fetchData(url) {
    //we want to extract the 8 digit code after PLID from the url and return the PLID
    //Loop through url and find the index of PLID
    for (let i = 0; i < url.length-5; i++) {
        if (url[i] === "P" && url[i + 1] === "L" && url[i + 2] === "I" && url[i + 3] === "D") {
            //we found the index of PLID
            //now we want to extract the 8 digit code after PLID
            let code = "";
            for (let j = i + 4; j < i + 12; j++) {
                code += url[j];
            }
            return `PLID${code}`;
        }
    }
    //If we finish the for loop that means we did not find the index of PLID
    //so we return null 
    return null;

}

const OnClickEventHandler = () => {
    chrome.tabs.query({active: true, lastFocusedWindow: true}, tabs => {
        let url = tabs[0].url;
        fetchData(url).then(plid => {
            if (plid != null) {
                chrome.tabs.create({url: chrome.runtime.getURL(`history.html?plid=${plid}`)});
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
    } else if (request.message === "FetchPriceRange") {
        const apiUrl = `http://129.151.175.60:8001/api/price-history?url=${encodeURIComponent(`https://www.takealot.com/p/${request.plid}`)}`;
        fetch(apiUrl)
            .then(resp => {
                if (!resp.ok) throw new Error(`Proxy returned HTTP ${resp.status}`);
                return resp.json();
            })
            .then(data => sendResponse({ ok: true, data }))
            .catch(err => sendResponse({ ok: false, error: err.message }));
        return true; // keep the message channel open for the async response
    }
});
