// İçerik betikleri ayar sayfasını kendisi açamadığı için istek buraya gelir.
chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());
chrome.runtime.onMessage.addListener((message) => {
    if (message === 'open-options') chrome.runtime.openOptionsPage();
});
