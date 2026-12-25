// Site (Cloudflare Rocket Loader) "load" olayını iki kez tetikliyor. Bu yüzden "load" dinlenmez
// ve arayüz sayfaya yalnızca bir kez eklenir.
(() => {
    const { mountPanel, mountInline } = globalThis.Ecza1UI;
    const { pageInfo } = globalThis.Ecza1Reader;
    const { parsePageUrl } = globalThis.Ecza1Core;

    mountPanel();

    const page = parsePageUrl(window.location.href);
    if (!page) return;
    const tryMount = () => {
        const list = document.querySelector('.container #userList');
        const info = pageInfo(document, page.type);
        if (!list || !info) return false;
        mountInline(list.parentElement, info);
        return true;
    };
    if (tryMount()) return;
    const observer = new MutationObserver(() => tryMount() && observer.disconnect());
    observer.observe(document.documentElement, { childList: true, subtree: true });
    setTimeout(() => observer.disconnect(), 20000);
})();
