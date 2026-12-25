// Ürün sayfasındaki tek buton ve sağ alttaki "Alınacaklar" listesi.
// Her ikisi de shadow DOM içindedir; sitenin stilleri karışmaz.
(() => {
    const Core = globalThis.Ecza1Core;
    const Store = globalThis.Ecza1Store;
    const Reader = globalThis.Ecza1Reader;

    const h = (tag, props = {}, ...children) => {
        const el = document.createElement(tag);
        Object.entries(props).forEach(([key, value]) => {
            if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
            else if (key in el && key !== 'list') el[key] = value;
            else el.setAttribute(key, value);
        });
        el.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
        return el;
    };
    const tl = (kurus) => `${(kurus / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`;
    const num = (value) => value.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
    const openOptions = () => chrome.runtime.sendMessage('open-options');

    const STYLE = `
        :host { all: initial; }
        *, *::before, *::after { box-sizing: border-box; }
        .root { font: 14px/1.45 "Open Sans", system-ui, sans-serif; color: #26303a; text-align: left; }
        button, input, select { font: inherit; color: inherit; }
        button { cursor: pointer; border: 0; background: none; padding: 0; }
        button:disabled { cursor: default; opacity: .45; }
        :focus-visible { outline: 2px solid #f8203a; outline-offset: 2px; }
        .primary { background: #333e48; color: #fff; font-weight: 700; border-radius: 24px; padding: 11px 20px; }
        .primary:hover:not(:disabled) { background: #1f272e; }
        .link { color: #45525e; text-decoration: underline; text-underline-offset: 2px; font-size: 13px; }
        .link:hover { color: #000; }
        .muted { color: #5f6b76; font-size: 13px; }
        .error { color: #b3122a; font-size: 13px; }
        input[type=text], input[type=number], select { border: 1px solid #b9c1c8; border-radius: 8px; padding: 8px 10px; background: #fff; min-width: 0; }
        .row { display: flex; align-items: center; gap: 10px; }
        .between { justify-content: space-between; }
        .grow { flex: 1; min-width: 0; }
        .stepper { display: inline-flex; align-items: center; border: 1px solid #b9c1c8; border-radius: 18px; background: #fff; flex: none; }
        .stepper button { width: 32px; height: 32px; font-size: 18px; line-height: 1; border-radius: 50%; }
        .stepper button:hover:not(:disabled) { background: #eef1f3; }
        .stepper output { min-width: 22px; text-align: center; font-weight: 700; font-variant-numeric: tabular-nums; }

        .inline { margin: 20px 0; }
        .inline .card { border: 1px solid #d5dade; border-radius: 14px; padding: 16px; max-width: 520px; display: grid; gap: 14px; }
        .inline .choice { display: flex; gap: 8px; align-items: center; }
        .inline select { flex: 1; width: 100%; }
        .inline .added { flex-wrap: wrap; }
        .ok { font-weight: 700; color: #17663a; }

        .launcher { position: fixed; right: 20px; bottom: 96px; z-index: 2147483000; box-shadow: 0 4px 16px rgba(0,0,0,.25); }
        .panel { position: fixed; right: 20px; bottom: 96px; z-index: 2147483000; width: min(400px, calc(100vw - 32px)); max-height: min(680px, calc(100vh - 120px));
            display: flex; flex-direction: column; background: #fff; border-radius: 16px; box-shadow: 0 10px 40px rgba(0,0,0,.3); overflow: hidden; }
        .head { padding: 14px 16px; background: #333e48; color: #fff; }
        .head h2 { font-size: 16px; margin: 0; }
        .head button { color: #fff; width: 32px; height: 32px; border-radius: 50%; font-size: 17px; }
        .head button:hover { background: rgba(255,255,255,.15); }
        .head :focus-visible { outline-color: #fff; }
        .body { overflow-y: auto; padding: 4px 16px 16px; flex: 1; }
        .foot { border-top: 1px solid #e1e5e8; padding: 14px 16px; display: grid; gap: 10px; }
        .foot .primary { width: 100%; }
        .item { padding: 14px 0; border-bottom: 1px solid #e8ebee; display: grid; gap: 8px; }
        .item:last-child { border-bottom: 0; }
        .name { font-weight: 700; overflow-wrap: anywhere; }
        .pages { display: grid; gap: 4px; margin: 0; padding: 0; list-style: none; }
        .pages li { display: flex; gap: 6px; align-items: baseline; justify-content: space-between; }
        .pages a { color: #45525e; font-size: 13px; overflow-wrap: anywhere; }
        .x { width: 26px; height: 26px; border-radius: 50%; color: #5f6b76; flex: none; }
        .x:hover { background: #eef1f3; color: #000; }
        .chips { display: flex; flex-wrap: wrap; gap: 8px; }
        .chips button { border: 1px solid #b9c1c8; border-radius: 18px; padding: 7px 14px; }
        .chips button[aria-pressed=true] { background: #333e48; border-color: #333e48; color: #fff; font-weight: 700; }
        .ask { display: grid; gap: 14px; padding-top: 14px; }
        .ask h3, .result h3 { margin: 0; font-size: 15px; }
        .total { font-size: 26px; font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1.2; }
        .shipping { font-weight: 700; }
        .result { display: grid; gap: 14px; padding-top: 14px; }
        .ship { border: 1px solid #d5dade; border-radius: 12px; padding: 12px 14px; display: grid; gap: 10px; }
        .ship a { color: #26303a; overflow-wrap: anywhere; }
        .price { font-variant-numeric: tabular-nums; white-space: nowrap; font-weight: 700; }
        .sum { border-top: 1px solid #e8ebee; padding-top: 8px; }
        .note { background: #fff5dc; border-radius: 12px; padding: 12px 14px; display: grid; gap: 8px; }
        .note.bad { background: #fdebed; }
        .note ul { margin: 0; padding-left: 18px; }
        progress { width: 100%; accent-color: #333e48; }
    `;

    const createHost = (id) => {
        const host = document.createElement('div');
        host.id = id;
        const shadow = host.attachShadow({ mode: 'open' });
        const root = h('div', { className: 'root' });
        shadow.append(h('style', { textContent: STYLE }), root);
        // Site klavye kısayolları panelde yazarken çalışmasın.
        ['keydown', 'keyup', 'keypress'].forEach((type) => root.addEventListener(type, (event) => event.stopPropagation()));
        return { host, shadow, root };
    };

    // Yeniden çizerken odağı ve kaydırmayı korur.
    const paint = ({ shadow, root }, ...children) => {
        const key = shadow.activeElement?.dataset.k;
        const scroll = root.querySelector('.body')?.scrollTop;
        root.replaceChildren(...children.filter(Boolean));
        if (scroll) root.querySelector('.body')?.scrollTo(0, scroll);
        if (key) root.querySelector(`[data-k="${CSS.escape(key)}"]`)?.focus();
    };
    const keyed = (el, key) => { el.dataset.k = key; return el; };

    const stepper = (qty, label, key, onChange) => h('div', { className: 'stepper', role: 'group', 'aria-label': `${label} adedi` },
        keyed(h('button', { type: 'button', 'aria-label': 'Azalt', disabled: qty <= 1, onclick: () => onChange(qty - 1) }, '−'), `${key}-`),
        h('output', {}, String(qty)),
        keyed(h('button', { type: 'button', 'aria-label': 'Artır', disabled: qty >= 999, onclick: () => onChange(qty + 1) }, '+'), `${key}+`));

    const productUrl = (id) => `https://www.ecza1.com/Shop/SiteProductListUserProducts?id=${id}`;
    const offerUrl = (id) => `https://www.ecza1.com/Shop/UserProductDetail?id=${id}`;

    let openPanel = () => {};

    /* ---------- Ürün sayfasındaki buton ---------- */

    const words = (text) => new Set(text.toLocaleLowerCase('tr').split(/[^\p{L}\d]+/u).filter(Boolean));
    const similarity = (a, b) => {
        const [x, y] = [words(a), words(b)];
        return [...x].filter((word) => y.has(word)).length / Math.max(x.size, y.size);
    };

    const mountInline = (container, page) => {
        if (document.getElementById('ecza1-kombinasyon-buton')) return;
        const ui = createHost('ecza1-kombinasyon-buton');
        let form = null;

        const render = async () => {
            const { items } = await Store.load();
            const existing = Store.findByPage(items, page.id);
            if (existing) {
                form = null;
                const linked = existing.name !== page.title;
                return paint(ui, h('div', { className: 'inline row added' },
                    h('span', { className: 'ok' }, linked ? `✓ Listede: ${existing.name} ile aynı ürün` : '✓ Listede'),
                    stepper(existing.qty, existing.name, 'q', (qty) => Store.setQty(existing.id, qty)),
                    keyed(h('button', { type: 'button', className: 'link', onclick: () => openPanel() }, 'Listeyi aç'), 'open')));
            }
            if (!form) {
                return paint(ui, h('div', { className: 'inline' },
                    keyed(h('button', { type: 'button', className: 'primary', onclick: () => { form = { qty: 1, target: '' }; render(); } }, '+ Listeye ekle'), 'add')));
            }
            const sorted = [...items].sort((a, b) => similarity(b.name, page.title) - similarity(a.name, page.title));
            if (form.target && !items.some((item) => item.id === form.target)) form.target = '';
            const isNew = !form.target;
            const full = isNew && items.length >= Core.MAX_ITEMS;
            const submit = async () => {
                if (isNew) await Store.addItem(page, form.qty);
                else await Store.linkPage(form.target, page);
                openPanel();
            };
            const radio = (checked, label, onselect, key) => h('label', { className: 'choice' },
                keyed(h('input', { type: 'radio', name: 'kind', checked, onchange: onselect }), key), label);
            return paint(ui, h('div', { className: 'inline' }, h('div', { className: 'card' },
                items.length > 0 && radio(isNew, 'Yeni ürün', () => { form.target = ''; render(); }, 'new'),
                items.length > 0 && radio(!isNew, 'Listedeki bir ürünle aynı', () => { form.target = sorted[0].id; render(); }, 'same'),
                !isNew && keyed(h('select', { 'aria-label': 'Aynı ürün', onchange: (event) => { form.target = event.target.value; render(); } },
                    sorted.map((item) => h('option', { value: item.id, selected: item.id === form.target }, item.name))), 'target'),
                isNew && h('div', { className: 'row between' }, 'Kaç adet alacaksın?', stepper(form.qty, page.title, 'f', (qty) => { form.qty = qty; render(); })),
                !isNew && h('span', { className: 'muted' }, 'İki sayfadaki satıcılar birlikte değerlendirilir, ürün tek kez alınır.'),
                full && h('span', { className: 'error' }, `Listeye en fazla ${Core.MAX_ITEMS} ürün eklenebilir.`),
                h('div', { className: 'row' },
                    keyed(h('button', { type: 'button', className: 'primary', disabled: full, onclick: submit }, isNew ? 'Ekle' : 'Aynı ürün olarak ekle'), 'submit'),
                    h('button', { type: 'button', className: 'link', onclick: () => { form = null; render(); } }, 'Vazgeç')))));
        };

        container.prepend(ui.host);
        Store.onChange(render);
        render();
    };

    /* ---------- Sağ alttaki liste ---------- */

    const REJECT_TEXT = { rating: 'puanı düşük', unrated: 'puansız', expiry: 'miadı uymuyor', stock: 'stokta yok' };
    const whyUnavailable = (entry, hasSuggestion) => {
        if (entry.reason === 'none') return 'satışta ilan yok';
        if (entry.reason === 'qty') return `tek satıcıda bu kadar adet yok (en fazla ${entry.max})`;
        if (entry.reason === 'minCart') return `satıcıların minimum sepet tutarı geçilemiyor${hasSuggestion ? '; aşağıdaki ek adet önerisine bak' : ''}`;
        const parts = Object.entries(entry.rejected).filter(([, count]) => count).map(([key, count]) => `${count} ilan ${REJECT_TEXT[key]}`);
        return `uygun ilan yok (${parts.join(', ')})`;
    };

    const mountPanel = () => {
        if (document.getElementById('ecza1-kombinasyon-liste')) return;
        const ui = createHost('ecza1-kombinasyon-liste');
        // view: list | ask | loading | failed | result
        const state = { open: false, view: 'list', linking: null, months: null, custom: false, progress: null, failed: [], showExtra: false, confirmClear: false };
        const set = (patch) => { Object.assign(state, patch); return render(); };

        const linkForm = (item) => {
            const { linking } = state;
            const submit = async (event) => {
                event.preventDefault();
                const target = Core.parsePageUrl(linking.value);
                if (!target) return set({ linking: { ...linking, error: 'Bu bir ecza1.com ürün linki değil.' } });
                await set({ linking: { ...linking, busy: true, error: null } });
                try {
                    const { id, title } = await Reader.readPage(target.id, target.type);
                    if (item.pages.some((page) => page.id === id)) return set({ linking: { ...linking, busy: false, error: 'Bu sayfa zaten bu üründe var.' } });
                    state.linking = null;
                    return Store.linkPage(item.id, { id, title });
                } catch {
                    return set({ linking: { ...linking, busy: false, error: 'Sayfa okunamadı. Linki ve oturumunu kontrol edip tekrar dene.' } });
                }
            };
            return h('form', { onsubmit: submit, className: 'pages' },
                h('div', { className: 'row' },
                    keyed(h('input', { type: 'text', className: 'grow', placeholder: 'Aynı ürünün diğer sayfasının linki', 'aria-label': 'Aynı ürünün linki', value: linking.value, disabled: !!linking.busy,
                        oninput: (event) => { linking.value = event.target.value; } }), 'linkinput'),
                    h('button', { type: 'submit', className: 'link', disabled: !!linking.busy }, linking.busy ? 'Okunuyor…' : 'Ekle'),
                    h('button', { type: 'button', className: 'link', onclick: () => set({ linking: null }) }, 'Vazgeç')),
                linking.error && h('span', { className: 'error', role: 'alert' }, linking.error));
        };

        const itemCard = (item) => h('div', { className: 'item' },
            h('div', { className: 'row between' },
                h('span', { className: 'name grow' }, item.name),
                stepper(item.qty, item.name, `i${item.id}`, (qty) => Store.setQty(item.id, qty)),
                h('button', { type: 'button', className: 'x', 'aria-label': `${item.name} ürününü listeden çıkar`, title: 'Listeden çıkar', onclick: () => Store.removeItem(item.id) }, '✕')),
            item.pages.length > 1 && h('ul', { className: 'pages' }, item.pages.map((page) => h('li', {},
                h('a', { href: productUrl(page.id), target: '_blank' }, page.title),
                h('button', { type: 'button', className: 'x', 'aria-label': `${page.title} sayfasını ayır`, title: 'Bu sayfayı çıkar', onclick: () => Store.unlinkPage(item.id, page.id) }, '✕')))),
            state.linking?.itemId === item.id ? linkForm(item)
                : h('div', {}, keyed(h('button', { type: 'button', className: 'link', onclick: async () => { await set({ linking: { itemId: item.id, value: '' } }); ui.root.querySelector('[data-k=linkinput]')?.focus(); } },
                    '+ aynı ürünün başka sayfası'), `l${item.id}`)));

        const calculate = async () => {
            const { items, settings } = await Store.load();
            const ids = [...new Set(items.flatMap((item) => item.pages.map((page) => page.id)))];
            const months = state.months;
            await set({ view: 'loading', progress: { done: 0, count: ids.length } });
            const [pages, campaign] = await Promise.all([
                Reader.readAll(ids, (done) => set({ progress: { done, count: ids.length } })),
                settings.freeOver ? Reader.readCampaign() : null,
            ]);
            const failed = items.flatMap((item) => item.pages).filter((page) => pages.get(page.id).error);
            // Eksik veriyle yanlış sonuç göstermektense hangi sayfanın okunamadığını söyle.
            if (failed.length) return set({ view: 'failed', failed: failed.map((page) => page.title) });
            const used = { ...settings, minMonths: months, campaign };
            const solved = Core.solve(items.map((item) => ({ ...item, offers: item.pages.flatMap((page) => pages.get(page.id).value.offers) })), used);
            // Hesap sürerken liste başka sekmede değiştiyse bu sonuç geçersizdir.
            if (JSON.stringify((await Store.load()).items) !== JSON.stringify(items)) return set({ view: 'list' });
            Object.assign(state, { view: 'result', showExtra: false });
            return Store.saveResult({ ...solved, settings: used, names: Object.fromEntries(items.map((item) => [item.id, item.name])), at: Date.now() });
        };

        const askView = (settings) => {
            const presets = [3, 6, 12];
            const custom = state.custom || !presets.includes(state.months);
            const valid = Number.isInteger(state.months) && state.months >= 0 && state.months <= 120;
            return [
                h('div', { className: 'body' }, h('form', { className: 'ask', id: 'ask', onsubmit: (event) => { event.preventDefault(); if (valid) calculate(); } },
                    h('h3', {}, 'Ürünlerin miadı en az kaç ay olsun?'),
                    h('div', { className: 'chips' },
                        presets.map((months) => keyed(h('button', { type: 'button', 'aria-pressed': String(!custom && state.months === months), onclick: () => set({ months, custom: false }) }, `${months} ay`), `m${months}`)),
                        keyed(h('button', { type: 'button', 'aria-pressed': String(custom), onclick: async () => { await set({ custom: true }); ui.root.querySelector('[data-k=months]')?.focus(); } }, 'Özel'), 'mc')),
                    custom && h('label', { className: 'row' }, keyed(h('input', { type: 'number', min: 0, max: 120, step: 1, value: Number.isNaN(state.months) ? '' : String(state.months), style: 'width:90px',
                        oninput: (event) => { state.months = event.target.value === '' ? NaN : Number(event.target.value); ui.root.querySelector('[data-k=go]').disabled = !(Number.isInteger(state.months) && state.months >= 0 && state.months <= 120); } }), 'months'), 'ay'),
                    h('div', { className: 'muted' }, `Puan en az ${num(settings.minRating)} · satıcı başına kargo ${num(settings.shipping)} TL `,
                        h('button', { type: 'button', className: 'link', onclick: openOptions }, 'Değiştir')))),
                h('div', { className: 'foot' },
                    keyed(h('button', { type: 'button', className: 'primary', disabled: !valid, onclick: calculate }, 'Hesapla'), 'go'),
                    h('button', { type: 'button', className: 'link', onclick: () => set({ view: 'list' }) }, 'Listeye dön')),
            ];
        };

        const shipmentCard = (shipment, result) => h('section', { className: 'ship' },
            h('div', { className: 'row between' },
                h('a', { className: 'name', href: `https://www.ecza1.com/Profile/UserProfile?userId=${shipment.sellerId}`, target: '_blank' }, shipment.sellerName),
                h('span', { className: 'muted' }, shipment.rating ? `Puan ${num(shipment.rating)}` : 'Puansız')),
            shipment.lines.map((line) => {
                const lowest = result.cheapest[line.itemId];
                const details = [line.expiry, line.stock <= 3 && `stokta ${line.stock}`, line.price > lowest && `en ucuz ilan ${tl(lowest)}`].filter(Boolean).join(' · ');
                return h('div', { className: 'row between' },
                    h('div', { className: 'grow' },
                        h('a', { href: offerUrl(line.offerId), target: '_blank' }, `${line.qty} × ${result.names[line.itemId]}`),
                        h('div', { className: 'muted' }, details)),
                    h('span', { className: 'price' }, tl(line.price * line.qty)));
            }),
            shipment.extra && h('span', { className: 'muted' }, `${shipment.extra.reason === 'freeShipping' ? 'Ücretsiz kargo' : 'Minimum sepet'} için ${shipment.extra.qty} adet fazla: ${result.names[shipment.extra.itemId]}`),
            h('div', { className: 'row between sum muted' },
                h('span', {}, `Sepet ${tl(shipment.subtotal)}${shipment.minCart ? ` (min. ${num(shipment.minCart / 100)} TL)` : ''}`),
                h('span', { className: shipment.free === 'sure' ? 'ok' : '' }, `+ ${num(shipment.shipping / 100)} TL kargo (${shipment.free === 'sure' ? 'kesin' : 'tahmini'})`)));

        const campaignNote = (campaign, limit) => {
            if (!campaign) return 'Ecza1 kampanya sayfasından doğrulanamadı, sepette kontrol et.';
            if (campaign.freeOver > limit * 100) return `Kampanya sayfasında sınır ${num(campaign.freeOver / 100)} TL yazıyor, ayarını güncelle.`;
            return `Kampanya ${campaign.until} gününe kadar, en ucuz kargo firmasını seçersen geçerli.`;
        };

        const resultView = (result) => {
            const { campaign, freeOver: limit } = result.settings;
            const showExtra = state.showExtra && result.suggestion;
            const shown = showExtra ? result.suggestion : result.best;
            const saving = result.best && result.suggestion ? result.best.total - result.suggestion.total : 0;
            const time = new Date(result.at).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
            const extras = result.suggestion?.shipments.filter((s) => s.extra).map((s) => `${s.extra.qty} adet fazla ${result.names[s.extra.itemId]}`).join(', ');
            return [
                h('div', { className: 'body' }, h('div', { className: 'result' },
                    shown ? h('div', {},
                        h('h3', {}, showExtra ? 'Ek adetli kombinasyon' : 'En uygun kombinasyon'),
                        h('div', { className: 'total' }, tl(shown.subtotal)),
                        h('div', { className: 'shipping' }, `+ ${tl(shown.shipping)} kargo ücreti (${shown.shipments.every((s) => s.free === 'sure') ? 'kesin' : 'tahmini'})`),
                        h('div', { className: 'muted' }, `${shown.shipments.length} satıcı${limit ? ` · tek satıcıdan ${num(limit)} TL ve üzeri kargo ücretsiz sayıldı` : ''}`),
                        limit > 0 && h('div', { className: 'muted' }, campaignNote(campaign, limit)))
                        : h('h3', {}, 'Bu koşullarla kombinasyon bulunamadı'),
                    !showExtra && result.unavailable.length > 0 && h('div', { className: 'note bad' },
                        h('strong', {}, shown ? 'Toplama girmeyen ürünler' : 'Nedeni'),
                        h('ul', {}, result.unavailable.map((entry) => h('li', {}, `${result.names[entry.itemId]}: ${whyUnavailable(entry, !!result.suggestion)}`)))),
                    result.suggestion && h('div', { className: 'note' },
                        showExtra ? h('span', {}, 'Ek adetlerin fiyatı toplama dahildir.')
                            : h('span', {}, `${extras} alırsan ${saving > 0 ? `kargo dahil toplamda ${tl(saving)} daha az ödersin.` : 'minimum sepet tutarı geçilir ve daha çok ürün alınabilir.'}`),
                        h('div', {}, keyed(h('button', { type: 'button', className: 'link', onclick: () => set({ showExtra: !showExtra }) }, showExtra ? 'Ek adetsiz kombinasyona dön' : 'Bu kombinasyonu göster'), 'extra'))),
                    shown?.shipments.map((shipment) => shipmentCard(shipment, result)),
                    h('div', { className: 'muted' }, `Fiyatlar ${time} itibarıyla. Miad en az ${result.settings.minMonths} ay, puan en az ${num(result.settings.minRating)}.`))),
                h('div', { className: 'foot' },
                    keyed(h('button', { type: 'button', className: 'primary', onclick: () => set({ view: 'ask', months: result.settings.minMonths, custom: false }) }, 'Yeniden hesapla'), 'again'),
                    h('button', { type: 'button', className: 'link', onclick: () => set({ view: 'list' }) }, 'Listeye dön')),
            ];
        };

        const listView = (items, settings, result) => {
            if (!items.length) {
                return [h('div', { className: 'body' }, h('p', { className: 'muted' }, 'Listen boş. Ürünün ilan listesi sayfasında "+ Listeye ekle" butonuna bas.'))];
            }
            return [
                h('div', { className: 'body' }, items.map(itemCard)),
                h('div', { className: 'foot' },
                    keyed(h('button', { type: 'button', className: 'primary', onclick: () => set({ view: 'ask', months: settings.minMonths, custom: false }) }, 'En uygun kombinasyonu bul'), 'find'),
                    h('div', { className: 'row between' },
                        state.confirmClear
                            ? h('span', { className: 'row' }, 'Tüm liste silinsin mi?',
                                h('button', { type: 'button', className: 'link', onclick: () => { state.confirmClear = false; Store.clear(); } }, 'Evet, sil'),
                                h('button', { type: 'button', className: 'link', onclick: () => set({ confirmClear: false }) }, 'Vazgeç'))
                            : h('button', { type: 'button', className: 'link', onclick: () => set({ confirmClear: true }) }, 'Listeyi temizle'),
                        result && !state.confirmClear && h('button', { type: 'button', className: 'link', onclick: () => set({ view: 'result' }) }, 'Son sonucu gör'))),
            ];
        };

        const loadingView = () => [h('div', { className: 'body' }, h('div', { className: 'ask', role: 'status' },
            h('h3', {}, 'Güncel fiyatlar okunuyor'),
            h('progress', { max: state.progress.count, value: state.progress.done }),
            h('span', { className: 'muted' }, `${state.progress.done} / ${state.progress.count} sayfa`)))];

        const failedView = () => [
            h('div', { className: 'body' }, h('div', { className: 'ask', role: 'alert' },
                h('h3', {}, 'Bazı sayfalar okunamadı'),
                h('div', { className: 'note bad' }, h('ul', {}, state.failed.map((title) => h('li', {}, title)))),
                h('span', { className: 'muted' }, 'Eksik fiyatla yanlış sonuç çıkmasın diye hesap yapılmadı. Ecza1 oturumunun açık olduğunu kontrol et.'))),
            h('div', { className: 'foot' },
                h('button', { type: 'button', className: 'primary', onclick: calculate }, 'Tekrar dene'),
                h('button', { type: 'button', className: 'link', onclick: () => set({ view: 'list' }) }, 'Listeye dön')),
        ];

        let latest = 0;
        const render = async () => {
            const turn = (latest += 1);
            const { items, settings, result } = await Store.load();
            if (turn !== latest) return;
            if (!state.open) {
                paint(ui, keyed(h('button', { type: 'button', className: 'primary launcher', onclick: () => openPanel() }, `Alınacaklar (${items.length})`), 'launcher'));
                return;
            }
            if (state.view === 'result' && !result) state.view = 'list';
            const views = {
                list: () => listView(items, settings, result),
                ask: () => askView(settings),
                loading: loadingView,
                failed: failedView,
                result: () => resultView(result),
            };
            paint(ui, h('div', { className: 'panel', role: 'dialog', 'aria-label': 'Alınacaklar', onkeydown: (event) => { if (event.key === 'Escape') set({ open: false }); } },
                h('div', { className: 'head row between' }, h('h2', {}, `Alınacaklar (${items.length})`),
                    h('div', { className: 'row' },
                        h('button', { type: 'button', 'aria-label': 'Ayarlar', title: 'Ayarlar', onclick: openOptions }, '⚙'),
                        keyed(h('button', { type: 'button', 'aria-label': 'Kapat', title: 'Kapat', onclick: () => set({ open: false }) }, '✕'), 'close'))),
                ...views[state.view]()));
        };

        openPanel = () => set({ open: true, view: ['loading', 'failed'].includes(state.view) ? state.view : state.view === 'result' ? 'result' : 'list' });
        document.body.append(ui.host);
        Store.onChange(render);
        render();
    };

    globalThis.Ecza1UI = { mountPanel, mountInline };
})();
