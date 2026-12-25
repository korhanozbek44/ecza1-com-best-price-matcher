// Ürün sayfasını görünmez bir çerçevede açıp okur. İlanlar sayfaya sonradan yüklendiği için
// ham HTML yetmiyor; çerçeve, sitenin kendi kodunun listeyi doldurmasını sağlıyor.
(() => {
    const { parseOffers, parseCampaign } = globalThis.Ecza1Core;
    const PATHS = { product: '/Shop/SiteProductListUserProducts', offer: '/Shop/UserProductDetail' };
    const TIMEOUT = 20000;
    const EMPTY_AFTER = 6000;
    const PARALLEL = 3;

    const pageInfo = (doc, type) => {
        const id = doc.querySelector('#baseId')?.value;
        const title = type === 'offer' ? doc.title : doc.querySelector('.list-all-price-product-info .product-item__title')?.textContent;
        return id && title?.trim() ? { id, title: title.trim() } : null;
    };

    const readPage = (id, type = 'product') => new Promise((resolve, reject) => {
        const frame = document.createElement('iframe');
        frame.style.cssText = 'position:fixed;left:-9999px;top:0;width:1200px;height:800px;visibility:hidden;';
        frame.src = `${PATHS[type]}?id=${id}`;
        const started = Date.now();
        let previous = -1;
        const finish = (settle, value) => {
            clearInterval(timer);
            frame.remove();
            settle(value);
        };
        const timer = setInterval(() => {
            const doc = frame.contentDocument;
            const elapsed = Date.now() - started;
            const info = doc && pageInfo(doc, type);
            if (info && type === 'offer') return finish(resolve, info);
            if (info) {
                const rows = doc.querySelectorAll('#userList .all-price-item').length;
                if ((rows > 0 && rows === previous) || (rows === 0 && elapsed > EMPTY_AFTER && doc.readyState === 'complete')) {
                    return finish(resolve, { ...info, offers: parseOffers(doc) });
                }
                previous = rows;
            }
            if (elapsed > TIMEOUT) return finish(reject, new Error('timeout'));
            return null;
        }, 250);
        document.body.append(frame);
    });

    // Her görev için { value } ya da { error } döner; aynı anda en fazla PARALLEL sayfa açılır.
    const readAll = async (ids, onProgress) => {
        const results = new Map();
        const queue = [...ids];
        const worker = async () => {
            while (queue.length) {
                const id = queue.shift();
                try {
                    results.set(id, { value: await readPage(id) });
                } catch (error) {
                    results.set(id, { error });
                }
                onProgress(results.size);
            }
        };
        await Promise.all(Array.from({ length: PARALLEL }, worker));
        return results;
    };

    // Okunamazsa null döner; ücretsiz kargo o zaman "kesin" diye gösterilmez.
    const readCampaign = async () => {
        try {
            const response = await fetch('/sayfa/kargo-kampanyasi');
            if (!response.ok) return null;
            const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
            return parseCampaign(doc.body.textContent.replace(/\s+/g, ' '));
        } catch {
            return null;
        }
    };

    globalThis.Ecza1Reader = { pageInfo, readPage, readAll, readCampaign };
})();
