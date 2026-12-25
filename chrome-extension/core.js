// Sayfadan okuma ve en uygun kombinasyon hesabı. Tüm tutarlar kuruş cinsindendir.
(() => {
    const MONTHS = ['oca', 'şub', 'mar', 'nis', 'may', 'haz', 'tem', 'ağu', 'eyl', 'eki', 'kas', 'ara'];
    // Hesap 2^ürün sayısı kadar durum gezdiği için listeyi sınırlıyoruz.
    const MAX_ITEMS = 15;
    const DEFAULT_SETTINGS = { minRating: 8.5, minMonths: 3, shipping: 130, freeOver: 1000, allowUnrated: false, allowNoExpiry: true };

    // Site 1.000 TL üstünü "1,218 TL,41" diye yazıyor; bu yüzden son iki haneyi kuruş sayıyoruz.
    const parsePrice = (text) => {
        const clean = String(text).replace(/TL|\s/g, '');
        const digits = clean.replace(/\D/g, '');
        if (!digits) return null;
        return /[.,]\d{2}$/.test(clean) ? Number(digits) : Number(digits) * 100;
    };

    // Kalan ay; miadsız ürün için Infinity, okunamayan miad için null.
    const monthsLeft = (expiry, now = new Date()) => {
        const text = String(expiry).trim();
        if (/miads[ıi]z/i.test(text)) return Infinity;
        const match = text.match(/^(\S{3})\.?\s*(\d{4})$/);
        const month = match ? MONTHS.indexOf(match[1].toLocaleLowerCase('tr')) : -1;
        if (month < 0) return null;
        return (Number(match[2]) - now.getFullYear()) * 12 + month - now.getMonth();
    };

    const parsePageUrl = (raw) => {
        let url;
        try {
            const text = String(raw).trim();
            url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
        } catch {
            return null;
        }
        if (!/^(www\.)?ecza1\.com$/i.test(url.hostname)) return null;
        // Site aynı sayfayı hem ".../231238" hem de ".../?id=231238" adresiyle açıyor.
        const match = url.pathname.match(/^\/Shop\/(SiteProductListUserProducts|UserProductDetail)(?:\/(\d+))?\/?$/i);
        const id = match && (match[2] || url.searchParams.get('id'));
        if (!/^\d+$/.test(id || '')) return null;
        return { type: match[1].toLowerCase() === 'userproductdetail' ? 'offer' : 'product', id };
    };

    // Ecza1'in "X TL ve üzeri kargo ücretsiz" kampanya sayfasını okur. Tutar ya da tarih
    // anlaşılamazsa veya kampanya bugün geçerli değilse null döner.
    const parseCampaign = (text, now = new Date()) => {
        const amount = text.match(/([\d.]+)\s*TL ve üzeri alımlarda kargo ücretsiz/);
        const dates = text.match(/(\d{1,2})(?:\s+(\p{L}+))?(?:\s+(\d{4}))?\s*[-–]\s*(\d{1,2})\s+(\p{L}+)\s+(\d{4})\s+tarihleri/u);
        if (!amount || !dates) return null;
        const monthOf = (name) => MONTHS.indexOf(name.toLocaleLowerCase('tr').slice(0, 3));
        const [, startDay, startName, startYear, endDay, endName, endYear] = dates;
        const endMonth = monthOf(endName);
        const startMonth = startName ? monthOf(startName) : endMonth;
        if (endMonth < 0 || startMonth < 0) return null;
        const start = new Date(startYear || endYear - (startMonth > endMonth ? 1 : 0), startMonth, startDay);
        const end = new Date(endYear, endMonth, Number(endDay) + 1);
        if (now < start || now >= end) return null;
        return { freeOver: Number(amount[1].replace(/\./g, '')) * 100, until: `${endDay} ${endName} ${endYear}` };
    };

    const parseOffers = (doc) => [...doc.querySelectorAll('#userList .all-price-item')].flatMap((row) => {
        const seller = row.querySelector('.pharmacy-name');
        const cart = row.querySelector('.add-to-cart') || row.querySelector('input[data-pid]');
        const price = parsePrice(row.querySelector('.all-price-item-content.price')?.textContent ?? '');
        if (!seller || !cart || price === null) return [];
        const expiryCell = [...row.querySelectorAll('.all-price-item-content')].find((cell) => /Miad:/.test(cell.textContent));
        const stock = Number(cart.dataset.maxCount) || 0;
        const limit = Number(cart.dataset.qtyLimit) || 0;
        return [{
            offerId: cart.dataset.pid,
            sellerId: seller.dataset.id,
            sellerName: seller.textContent.trim(),
            rating: Number(row.dataset.avg) || 0,
            minCart: Math.round((Number(row.dataset.min) || 0) * 100),
            freeShippingOver: Math.round((Number(row.dataset.cam) || 0) * 100),
            stock: limit > 0 ? Math.min(stock, limit) : stock,
            price,
            expiry: expiryCell ? expiryCell.textContent.replace(/Miad:/, '').trim() : '',
        }];
    });

    const filterOffers = (offers, settings, now) => {
        const rejected = { rating: 0, unrated: 0, expiry: 0, stock: 0 };
        const eligible = offers.filter((offer) => {
            const left = monthsLeft(offer.expiry, now);
            let reason = null;
            if (offer.stock < 1) reason = 'stock';
            else if (offer.rating === 0) reason = settings.allowUnrated ? null : 'unrated';
            else if (offer.rating < settings.minRating) reason = 'rating';
            if (!reason && (left === Infinity ? !settings.allowNoExpiry : left === null || left < settings.minMonths)) reason = 'expiry';
            if (reason) rejected[reason] += 1;
            return !reason;
        });
        return { eligible, rejected };
    };

    // Aynı satıcının ilanlarından en ucuzdan başlayarak istenen adedi toplar.
    const fill = (offers, qty) => {
        const lines = [];
        let left = qty;
        let cost = 0;
        for (const offer of offers) {
            if (!left) break;
            const take = Math.min(left, offer.stock);
            lines.push({ offerId: offer.offerId, qty: take, price: offer.price, expiry: offer.expiry, stock: offer.stock });
            cost += take * offer.price;
            left -= take;
        }
        return left ? null : { lines, cost };
    };

    // Sepetteki tek bir üründen fazladan alarak eksik tutarı en ucuza tamamlar.
    const cheapestExtra = (chosen, items, missing) => {
        let best = null;
        chosen.forEach(([index, product]) => {
            for (let add = Math.max(1, Math.floor(missing / product.maxPrice)); ; add += 1) {
                const filled = fill(product.offers, items[index].qty + add);
                if (!filled) break;
                const added = filled.cost - product.base.cost;
                if (added >= missing) {
                    if (!best || added < best.added) best = { index, add, added };
                    break;
                }
            }
        });
        return best;
    };

    const sellerOptions = (seller, items, shipping, allowExtra) => {
        const entries = [...seller.products.entries()];
        const options = [];
        for (let pick = 1; pick < 1 << entries.length; pick += 1) {
            const chosen = entries.filter((_, i) => pick & (1 << i));
            const base = chosen.reduce((sum, [, product]) => sum + product.base.cost, 0);
            const shippingFor = (subtotal) => (seller.freeShippingOver > 0 && subtotal >= seller.freeShippingOver ? 0 : shipping);
            const cost = (subtotal) => subtotal + shippingFor(subtotal);
            let subtotal = base >= seller.minCart ? base : null;
            let extra = null;
            if (allowExtra) {
                // Ek adet ya minimum sepeti geçmek ya da kargoyu ücretsiz yapmak için işe yarar.
                const targets = [];
                if (base < seller.minCart) targets.push(['minCart', seller.minCart]);
                if (shippingFor(base) > 0 && seller.freeShippingOver > 0) targets.push(['freeShipping', Math.max(seller.freeShippingOver, seller.minCart)]);
                targets.forEach(([reason, target]) => {
                    const found = cheapestExtra(chosen, items, target - base);
                    if (found && (subtotal === null || cost(base + found.added) < cost(subtotal))) {
                        subtotal = base + found.added;
                        extra = { ...found, reason };
                    }
                });
            }
            if (subtotal === null) continue;
            options.push({
                seller, subtotal, extra,
                shipping: shippingFor(subtotal),
                indexes: chosen.map(([index]) => index),
                mask: chosen.reduce((mask, [index]) => mask | (1 << index), 0),
            });
        }
        return options;
    };

    const optimize = (sellers, items, shipping, allowExtra) => {
        const size = 1 << items.length;
        const cost = new Float64Array(size).fill(Infinity);
        const count = new Uint8Array(size);
        const from = new Array(size).fill(null);
        cost[0] = 0;

        // Tek ürün satan satıcılardan yalnızca o üründe en ucuz olan işe yarar.
        const singles = new Map();
        const groups = [];
        sellers.forEach((seller) => {
            const options = sellerOptions(seller, items, shipping, allowExtra);
            if (seller.products.size > 1) {
                if (options.length) groups.push(options);
                return;
            }
            options.forEach((option) => {
                const current = singles.get(option.mask);
                if (!current || option.subtotal + option.shipping < current.subtotal + current.shipping) singles.set(option.mask, option);
            });
        });
        singles.forEach((option) => groups.push([option]));

        groups.forEach((options) => {
            // Büyükten küçüğe gezmek aynı satıcının iki kez seçilmesini önler.
            for (let mask = size - 1; mask >= 0; mask -= 1) {
                if (cost[mask] === Infinity) continue;
                for (const option of options) {
                    if (mask & option.mask) continue;
                    const next = mask | option.mask;
                    const total = cost[mask] + option.subtotal + option.shipping;
                    if (total < cost[next] || (total === cost[next] && count[mask] + 1 < count[next])) {
                        cost[next] = total;
                        count[next] = count[mask] + 1;
                        from[next] = { option, prev: from[mask] };
                    }
                }
            }
        });

        // Hepsi alınamıyorsa en çok ürünü kapsayan en ucuz çözüme düş.
        const bits = (n) => { let c = 0; for (let m = n; m; m &= m - 1) c += 1; return c; };
        let best = 0;
        for (let mask = 1; mask < size; mask += 1) {
            if (cost[mask] === Infinity) continue;
            const diff = bits(mask) - bits(best);
            if (diff > 0 || (diff === 0 && cost[mask] < cost[best])) best = mask;
        }
        return { mask: best, covered: bits(best), total: cost[best], path: from[best] };
    };

    const freeStatus = (seller, subtotal, campaign) => {
        const reaches = (over) => over > 0 && subtotal >= over;
        if (!reaches(seller.freeShippingOver)) return null;
        return reaches(seller.ownFreeOver) || reaches(campaign?.freeOver) ? 'sure' : 'setting';
    };

    const describe = (result, items, campaign) => {
        const shipments = [];
        for (let node = result.path; node; node = node.prev) {
            const { seller, subtotal, shipping, indexes, extra } = node.option;
            shipments.push({
                sellerId: seller.id, sellerName: seller.name, rating: seller.rating, minCart: seller.minCart, subtotal, shipping,
                free: freeStatus(seller, subtotal, campaign),
                extra: extra && { itemId: items[extra.index].id, qty: extra.add, reason: extra.reason },
                lines: indexes.flatMap((index) => {
                    const product = seller.products.get(index);
                    const filled = extra && extra.index === index ? fill(product.offers, items[index].qty + extra.add) : product.base;
                    return filled.lines.map((line) => ({ itemId: items[index].id, ...line }));
                }),
            });
        }
        shipments.sort((a, b) => b.subtotal - a.subtotal);
        return {
            total: result.total,
            subtotal: shipments.reduce((sum, s) => sum + s.subtotal, 0),
            shipping: shipments.reduce((sum, s) => sum + s.shipping, 0),
            shipments,
        };
    };

    // settings.freeOver: tek satıcıdan bu tutarın (TL) üstünde kargo ücretsiz sayılır.
    // settings.campaign: kampanya sayfasından okunan { freeOver }; hesabı değiştirmez, ücretsiz kargonun kesin olup olmadığını söyler.
    // items: [{ id, name, qty, offers }] — offers, ürünün tüm sayfalarındaki ilanların birleşimi.
    const solve = (items, settings, now = new Date()) => {
        const shipping = Math.round(settings.shipping * 100);
        const limit = Math.round((settings.freeOver || 0) * 100);
        // İki sınırdan düşük olanı; 0, sınır yok demektir.
        const freeOver = (offer) => (offer.freeShippingOver && limit ? Math.min(offer.freeShippingOver, limit) : offer.freeShippingOver || limit);
        const unavailable = [];
        const cheapest = {};
        const usable = [];
        const sellers = new Map();

        items.forEach((item) => {
            const unique = [...new Map(item.offers.map((offer) => [offer.offerId, offer])).values()];
            if (!unique.length) return unavailable.push({ itemId: item.id, reason: 'none' });
            const { eligible, rejected } = filterOffers(unique, settings, now);
            if (!eligible.length) return unavailable.push({ itemId: item.id, reason: 'filtered', rejected });
            cheapest[item.id] = Math.min(...eligible.map((offer) => offer.price));

            const bySeller = new Map();
            eligible.forEach((offer) => bySeller.set(offer.sellerId, [...(bySeller.get(offer.sellerId) || []), offer]));
            const ready = [];
            let max = 0;
            bySeller.forEach((offers, sellerId) => {
                offers.sort((a, b) => a.price - b.price);
                max = Math.max(max, offers.reduce((sum, offer) => sum + offer.stock, 0));
                const base = fill(offers, item.qty);
                if (base) ready.push({ sellerId, product: { offers, base, maxPrice: offers[offers.length - 1].price } });
            });
            if (!ready.length) return unavailable.push({ itemId: item.id, reason: 'qty', max });

            const index = usable.push(item) - 1;
            ready.forEach(({ sellerId, product }) => {
                const first = product.offers[0];
                if (!sellers.has(sellerId)) {
                    sellers.set(sellerId, {
                        id: sellerId, name: first.sellerName, rating: first.rating, minCart: first.minCart,
                        freeShippingOver: freeOver(first), ownFreeOver: first.freeShippingOver, products: new Map(),
                    });
                }
                sellers.get(sellerId).products.set(index, product);
            });
            return null;
        });

        if (!usable.length) return { best: null, suggestion: null, unavailable, cheapest };

        const strict = optimize(sellers, usable, shipping, false);
        const extra = optimize(sellers, usable, shipping, true);
        usable.forEach((item, index) => {
            if (!(strict.mask & (1 << index))) unavailable.push({ itemId: item.id, reason: 'minCart' });
        });
        const better = extra.covered > strict.covered || (extra.covered === strict.covered && extra.total < strict.total);
        return {
            best: strict.covered ? describe(strict, usable, settings.campaign) : null,
            suggestion: better ? describe(extra, usable, settings.campaign) : null,
            unavailable,
            cheapest,
        };
    };

    const api = { MAX_ITEMS, DEFAULT_SETTINGS, parsePrice, monthsLeft, parsePageUrl, parseCampaign, parseOffers, filterOffers, solve };
    globalThis.Ecza1Core = api;
    if (typeof module !== 'undefined') module.exports = api;
})();
