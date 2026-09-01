document.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const reason = urlParams.get('reason');

    const messageDiv = document.getElementById('install-update-message');

    if (reason === 'install' && messageDiv) {
        messageDiv.textContent = "Welcome! Thanks for installing Takealot Price Tracker. Configure your preferences below.";
        messageDiv.style.display = 'block';
        history.replaceState(null, '', location.pathname);
    } else if (reason === 'update' && messageDiv) {
        messageDiv.textContent = "Takealot Price Tracker has been updated!";
        messageDiv.style.display = 'block';
        history.replaceState(null, '', location.pathname);
    }

    const updateButtonSubOptions = () => {
        const enabled = document.getElementById('enable-button').checked;
        document.getElementById('group-little-button').classList.toggle('hidden', !enabled);
        document.getElementById('group-theme').classList.toggle('hidden', !enabled);
    };

    // Load saved settings
    chrome.storage.local.get(['theme', 'enableLittleButton', 'showPriceHistory', 'enableButton'], (result) => {
        if (result.theme) {
            document.getElementById('theme').value = result.theme;
        }
        if (result.enableLittleButton !== undefined) {
            document.getElementById('little-button').checked = result.enableLittleButton;
        }
        if (result.showPriceHistory !== undefined) {
            document.getElementById('show-price-history').checked = result.showPriceHistory;
        }
        if (result.enableButton !== undefined) {
            document.getElementById('enable-button').checked = result.enableButton;
        } else {
            document.getElementById('enable-button').checked = true;
        }
        updateButtonSubOptions();
    });

    // Save theme selection
    document.getElementById('theme').addEventListener('change', (event) => {
        chrome.storage.local.set({ theme: event.target.value }, () => {
            console.log(`Theme set to ${event.target.value}`);
        });
    });

    // Save little button checkbox state
    document.getElementById('little-button').addEventListener('change', (event) => {
        chrome.storage.local.set({ enableLittleButton: event.target.checked }, () => {
            console.log(`Enable Little Button set to ${event.target.checked}`);
        });
    });

    // Save price history checkbox state
    document.getElementById('show-price-history').addEventListener('change', (event) => {
        chrome.storage.local.set({ showPriceHistory: event.target.checked }, () => {
            console.log(`Show Price History set to ${event.target.checked}`);
        });
    });

    // Save tracker button checkbox state
    document.getElementById('enable-button').addEventListener('change', (event) => {
        chrome.storage.local.set({ enableButton: event.target.checked }, () => {
            console.log(`Enable Button set to ${event.target.checked}`);
        });
        updateButtonSubOptions();
    });
});