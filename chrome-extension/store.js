// Liste, ayarlar ve son sonuç; tüm ecza1 sekmeleri arasında ortaktır.
// Ürün: { id, name, qty, pages: [{ id, title }] } — pages, aynı ürünün farklı sayfalarıdır.
(() => {
    const { DEFAULT_SETTINGS } = globalThis.Ecza1Core;

    const load = async () => {
        const data = await chrome.storage.local.get(['items', 'settings', 'result']);
        return { items: data.items || [], settings: { ...DEFAULT_SETTINGS, ...data.settings }, result: data.result || null };
    };

    // Liste değişince eski sonuç geçersizdir.
    const saveItems = (items) => chrome.storage.local.set({ items, result: null });
    const update = async (change) => saveItems(change((await load()).items));

    globalThis.Ecza1Store = {
        load,
        findByPage: (items, pageId) => items.find((item) => item.pages.some((page) => page.id === pageId)),
        addItem: (page, qty) => update((items) => [...items, { id: `${page.id}-${Date.now()}`, name: page.title, qty, pages: [page] }]),
        // Sayfa başka bir ürünün altındaysa oradan taşınır; boşalan ürün listeden düşer.
        linkPage: (itemId, page) => update((items) => items
            .map((item) => ({ ...item, pages: item.pages.filter((p) => p.id !== page.id) }))
            .map((item) => (item.id === itemId ? { ...item, pages: [...item.pages, page] } : item))
            .filter((item) => item.pages.length)),
        unlinkPage: (itemId, pageId) => update((items) => items
            .map((item) => (item.id === itemId ? { ...item, pages: item.pages.filter((p) => p.id !== pageId) } : item))
            .filter((item) => item.pages.length)),
        setQty: (itemId, qty) => update((items) => items.map((item) => (item.id === itemId ? { ...item, qty } : item))),
        removeItem: (itemId) => update((items) => items.filter((item) => item.id !== itemId)),
        clear: () => saveItems([]),
        saveResult: (result) => chrome.storage.local.set({ result }),
        onChange: (listener) => chrome.storage.onChanged.addListener((_, area) => area === 'local' && listener()),
    };
})();
