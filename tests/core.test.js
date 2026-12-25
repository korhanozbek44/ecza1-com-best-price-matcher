const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../chrome-extension/core.js');

const NOW = new Date(2026, 11, 25);
const SETTINGS = { minRating: 8.5, minMonths: 3, shipping: 130, allowUnrated: false, allowNoExpiry: true };
let nextId = 1;
const offer = (o) => ({
    offerId: String(nextId++), sellerId: 's1', sellerName: 's1', rating: 9.5, minCart: 0, freeShippingOver: 0,
    stock: 100, price: 10000, expiry: 'Haz.2029', ...o,
});
const item = (id, offers, qty = 1) => ({ id, name: id, qty, offers });
const solve = (items, settings = {}) => core.solve(items, { ...SETTINGS, ...settings }, NOW);

test('fiyat: normal ve 1.000 TL üstü bozuk biçim', () => {
    assert.equal(core.parsePrice(' 656,00 TL'), 65600);
    assert.equal(core.parsePrice(' 1,218 TL,41'), 121841);
    assert.equal(core.parsePrice('1,085 TL,00'), 108500);
    assert.equal(core.parsePrice('12.345,60 TL'), 1234560);
    assert.equal(core.parsePrice('59 TL'), 5900);
    assert.equal(core.parsePrice('-'), null);
});

test('miad: kalan ay', () => {
    assert.equal(core.monthsLeft('Oca.2027', NOW), 1);
    assert.equal(core.monthsLeft('Mar.2027', NOW), 3);
    assert.equal(core.monthsLeft('Ağu.2028', NOW), 20);
    assert.equal(core.monthsLeft('Miadsız Ürün', NOW), Infinity);
    assert.equal(core.monthsLeft('???', NOW), null);
});

test('link: ürün ve ilan sayfaları tanınır, başka siteler tanınmaz', () => {
    assert.deepEqual(core.parsePageUrl('https://www.ecza1.com/Shop/SiteProductListUserProducts?id=239446'), { type: 'product', id: '239446' });
    assert.deepEqual(core.parsePageUrl('ecza1.com/Shop/UserProductDetail?id=3074946#x'), { type: 'offer', id: '3074946' });
    assert.equal(core.parsePageUrl('https://evil.com/Shop/SiteProductListUserProducts?id=1'), null);
    assert.equal(core.parsePageUrl('https://www.ecza1.com/Shop/SiteProductListUserProducts?id=abc'), null);
    assert.equal(core.parsePageUrl('merhaba'), null);
});

test('link: id adresin yolunda da olabilir', () => {
    const product = { type: 'product', id: '231238' };
    assert.deepEqual(core.parsePageUrl('https://www.ecza1.com/Shop/SiteProductListUserProducts/231238'), product);
    assert.deepEqual(core.parsePageUrl('https://www.ecza1.com/Shop/SiteProductListUserProducts/231238/?x=1'), product);
    assert.deepEqual(core.parsePageUrl('https://www.ecza1.com/Shop/SiteProductListUserProducts/?id=231238'), product);
    assert.deepEqual(core.parsePageUrl('https://www.ecza1.com/Shop/UserProductDetail/3074946'), { type: 'offer', id: '3074946' });
    assert.equal(core.parsePageUrl('https://www.ecza1.com/Shop/SiteProductListUserProducts/abc'), null);
    assert.equal(core.parsePageUrl('https://www.ecza1.com/Shop/SiteProductListUserProducts'), null);
    assert.equal(core.parsePageUrl('https://www.ecza1.com/Shop/BaskaSayfa/231238'), null);
});

test('puan, puansız, miad ve miadsız filtreleri', () => {
    const offers = [offer({ rating: 8.5 }), offer({ rating: 8.49 }), offer({ rating: 0 }), offer({ expiry: 'Şub.2027' }), offer({ expiry: 'Miadsız Ürün' })];
    const r = core.filterOffers(offers, SETTINGS, NOW);
    assert.equal(r.eligible.length, 2);
    assert.deepEqual(r.rejected, { rating: 1, unrated: 1, expiry: 1, stock: 0 });
    assert.equal(core.filterOffers(offers, { ...SETTINGS, allowUnrated: true }, NOW).eligible.length, 3);
    assert.equal(core.filterOffers(offers, { ...SETTINGS, allowNoExpiry: false }, NOW).eligible.length, 1);
});

test('kargo, bir satıcıda toplamayı ucuza getirirse birleştirir; getirmezse ayırır', () => {
    const items = (dearer) => [
        item('a', [offer({ sellerId: 'x', price: 50000 }), offer({ sellerId: 'y', price: dearer })]),
        item('b', [offer({ sellerId: 'y', price: 20000 })]),
    ];
    assert.equal(solve(items(62000)).best.shipments.length, 1);
    assert.equal(solve(items(75000)).best.shipments.length, 2);
    assert.equal(solve(items(75000)).best.total, 50000 + 20000 + 26000);
});

test('minimum sepet geçilmeden satıcı seçilmez, ek adet ayrı öneri olur', () => {
    const r = solve([item('a', [offer({ sellerId: 'x', price: 30000, minCart: 50000 }), offer({ sellerId: 'y', price: 70000 })])]);
    assert.equal(r.best.shipments[0].sellerId, 'y');
    assert.equal(r.best.total, 83000);
    assert.equal(r.suggestion.total, 73000);
    assert.deepEqual(r.suggestion.shipments[0].extra, { itemId: 'a', qty: 1, reason: 'minCart' });
    assert.equal(r.suggestion.shipments[0].lines[0].qty, 2);
});

test('ek adet ucuzlatmıyorsa önerilmez', () => {
    const r = solve([item('a', [offer({ sellerId: 'x', price: 30000, minCart: 50000 }), offer({ sellerId: 'y', price: 31000 })])]);
    assert.equal(r.suggestion, null);
});

test('adet: minimum sepete sayılır, stok yetmeyen satıcı elenir, ilanlar birleştirilir', () => {
    const r = solve([item('a', [
        offer({ sellerId: 'x', price: 10000, stock: 2 }),
        offer({ sellerId: 'y', price: 20000, stock: 2, minCart: 50000 }),
        offer({ sellerId: 'y', price: 21000, stock: 5, minCart: 50000 }),
    ], 3)]);
    assert.equal(r.best.shipments[0].sellerId, 'y');
    assert.deepEqual(r.best.shipments[0].lines.map((l) => [l.qty, l.price]), [[2, 20000], [1, 21000]]);
    assert.equal(r.best.total, 61000 + 13000);
});

test('tek satıcıda yeterli adet yoksa nedeni söylenir', () => {
    const r = solve([item('a', [offer({ stock: 2 })], 5), item('b', [offer({})])]);
    assert.deepEqual(r.unavailable, [{ itemId: 'a', reason: 'qty', max: 2 }]);
    assert.equal(r.best.shipments.length, 1);
});

test('elenen ve ilanı olmayan ürünlerin nedeni', () => {
    const r = solve([item('a', [offer({ rating: 5 }), offer({ expiry: 'Oca.2027' })]), item('b', [])]);
    assert.equal(r.best, null);
    assert.deepEqual(r.unavailable, [
        { itemId: 'a', reason: 'filtered', rejected: { rating: 1, unrated: 0, expiry: 1, stock: 0 } },
        { itemId: 'b', reason: 'none' },
    ]);
});

test('yalnızca minimum sepet yüzünden alınamayan ürün', () => {
    const r = solve([item('a', [offer({ price: 10000, minCart: 50000, stock: 2 })]), item('b', [offer({ sellerId: 'z' })])]);
    assert.deepEqual(r.unavailable, [{ itemId: 'a', reason: 'minCart' }]);
    assert.equal(r.best.shipments.length, 1);
    assert.equal(r.suggestion, null);
});

test('ücretsiz kargo eşiği', () => {
    const r = solve([item('a', [offer({ price: 60000, freeShippingOver: 60000 })])]);
    assert.equal(r.best.total, 60000);
    assert.equal(r.best.shipments[0].shipping, 0);
});

test('aynı ilan iki sayfada görünürse stok iki kez sayılmaz', () => {
    const o = offer({ stock: 1 });
    const r = solve([item('a', [o, { ...o }], 2)]);
    assert.deepEqual(r.unavailable, [{ itemId: 'a', reason: 'qty', max: 1 }]);
});

const CAMPAIGN_TEXT = 'KOLAYGELSİN, DHL ve YURTİÇİ Kargoda; 999 TL ve üzeri alımlarda kargo ücretsiz 2) ... 6) Kargo kampanyası süresi ne kadar?14 - 31 Aralık 2026 tarihleri arasında geçerlidir.7) Hangi';

test('kargo kampanyası: tutar ve tarih sayfadan okunur', () => {
    const read = (text, now = NOW) => core.parseCampaign(text, now);
    assert.deepEqual(read(CAMPAIGN_TEXT), { freeOver: 99900, until: '31 Aralık 2026' });
    assert.ok(read(CAMPAIGN_TEXT, new Date(2026, 11, 31, 23, 30)));
    assert.equal(read(CAMPAIGN_TEXT, new Date(2027, 0, 1)), null);
    assert.equal(read(CAMPAIGN_TEXT, new Date(2026, 11, 13)), null);
    assert.ok(read(CAMPAIGN_TEXT.replace('14 - 31 Aralık 2026', '20 Aralık - 10 Ocak 2027')));
    assert.ok(read(CAMPAIGN_TEXT.replace('14 - 31 Aralık 2026', '20 Aralık 2026 – 10 Ocak 2027')));
    assert.equal(read(CAMPAIGN_TEXT.replace('999 TL', '1.250 TL')).freeOver, 125000);
    assert.equal(read('Kampanya sona erdi'), null);
    assert.equal(read(CAMPAIGN_TEXT.replace('14 - 31 Aralık 2026 tarihleri', 'Yakında')), null);
});

test('ücretsiz kargo sınırı ayardan gelir; satıcının daha düşük sınırı varsa o kullanılır', () => {
    const one = (o, settings) => solve([item('a', [offer(o)])], { freeOver: 1000, ...settings }).best.shipping;
    assert.equal(core.DEFAULT_SETTINGS.freeOver, 1000);
    assert.equal(one({ price: 100000 }), 0);
    assert.equal(one({ price: 99999 }), 13000);
    assert.equal(one({ price: 100000 }, { freeOver: 1500 }), 13000);
    assert.equal(one({ price: 900000 }, { freeOver: 0 }), 13000);
    assert.equal(one({ price: 60000, freeShippingOver: 60000 }), 0);
    assert.equal(one({ price: 100000, freeShippingOver: 350000 }), 0);
});

test('ücretsiz kargo yalnızca kampanya ya da satıcı doğruluyorsa kesindir', () => {
    const free = (o, campaign) => solve([item('a', [offer(o)])], { freeOver: 1000, campaign }).best.shipments[0].free;
    assert.equal(free({ price: 100000 }, { freeOver: 99900 }), 'sure');
    assert.equal(free({ price: 100000 }, null), 'setting');
    assert.equal(free({ price: 100000 }, { freeOver: 150000 }), 'setting');
    assert.equal(free({ price: 60000, freeShippingOver: 60000 }, null), 'sure');
    assert.equal(free({ price: 60000 }, { freeOver: 99900 }), null);
});

test('ek adet, kargoyu ücretsiz yaparak ucuzlatıyorsa önerilir', () => {
    const items = [item('a', [offer({ sellerId: 'x', price: 95000 })]), item('b', [offer({ sellerId: 'x', price: 2000 })])];
    const r = solve(items, { freeOver: 999 });
    assert.equal(r.best.total, 97000 + 13000);
    assert.equal(r.suggestion.total, 97000 + 4000);
    assert.deepEqual(r.suggestion.shipments[0].extra, { itemId: 'b', qty: 2, reason: 'freeShipping' });
});

// ecza1.com'dan 25.12.2026'da okunan gerçek ilanlar: ürün harfi + fiyat (stok 1 olanlar *)
const REAL = `Farmalinda 8.71 500 B645.78
Prozac 9.65 500 B645.77
mushap 10 1000 B655.88
WinWin 9.98 500 B687.30 M808 D224
bozokecza 8.06 1500 B723.06 C440.57 L1260.84* S143.56
IstekEcza 9.77 750 B729 T399* S145
Kayaeczadeposu 9.85 1000 B736.02 C353.08 L1420.38*
eczanemtek 8.82 500 B770 L1295* S220
HayattEcza 8.97 750 B798.98 K69.98
doktorpharma 10 500 B799 M729
KURVANA 8.64 1000 B799 M329 L1120
Zkfarma 9.85 500 B799.18 M540
FarmaTrend 8.98 1500 B832.5 M455 S160.41
Dermolay 8.82 500 B847.8 M328.9
avamedis 10 1000 B885 M345
AKDEMM 9.86 1000 C353.08 T314.87 S118.93
erenergun 9.9 500 C418.98 K65 L1085*
Ecz54 9.65 500 C419 M799 S119
neararsan 9.48 500 K59 M948.4 L1259.92 T314.98
Turuncukasa 9.54 500 K75.66 M695.94 L1274.91 D242.2* B999
yasamecz 9.78 500 M345 L1245
yasarpharma 9.88 500 B645.95 M539
GardenyaEcza 9.92 500 M903.28 T314.87
ECZOAR 10 500 B710 M600
coco21 9.91 500 T287.35 S118.93
CRANBERRY 10 0 M250
eczigo 8.89 1000 L1044
zoisaglik 9.73 500 L1085
lycia 10 500 D200
AVENUE 10 500 D234.61`;
const realItems = () => {
    const by = {};
    REAL.split('\n').forEach((line) => {
        const [name, rating, min, ...rest] = line.split(' ');
        rest.forEach((x) => (by[x[0]] ||= []).push(offer({
            sellerId: name, sellerName: name, rating: +rating, minCart: min * 100, stock: x.endsWith('*') ? 1 : 9, price: Math.round(parseFloat(x.slice(1)) * 100),
        })));
    });
    return Object.entries(by).map(([id, offers]) => item(id, offers));
};

test('gerçek sepet: 3.853,20 TL, ek serumla 3.775,49 TL', () => {
    const r = solve(realItems());
    assert.equal(r.best.total, 385320);
    assert.equal(r.suggestion.total, 377549);
    assert.deepEqual(r.suggestion.shipments.map((s) => s.sellerId).sort(), ['CRANBERRY', 'WinWin', 'coco21', 'erenergun']);
});

test('gerçek sepet, 1.000 TL üstü ücretsiz kargoyla', () => {
    const r = solve(realItems(), { freeOver: 1000 });
    assert.deepEqual([r.best.subtotal, r.best.shipping], [333320, 39000]);
    assert.deepEqual([r.suggestion.subtotal, r.suggestion.shipping], [333604, 26000]);
});

test('kaba kuvvetle aynı sonuç (rastgele 300 sepet)', () => {
    let seed = 7;
    const rnd = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    for (let t = 0; t < 300; t++) {
        const S = [0, 1, 2, 3].map((i) => ({ sellerId: 's' + i, minCart: [0, 20000, 50000][rnd(3)], freeShippingOver: [0, 0, 60000][rnd(3)] }));
        const items = [0, 1, 2, 3].map((i) => item('i' + i, S.filter(() => rnd(3) > 0).map((s) => offer({ ...s, price: 5000 + rnd(40000) })), 1 + rnd(2)));
        let best = Infinity;
        const rec = (i, pick) => {
            if (i === items.length) {
                let total = 0;
                for (const s of S) {
                    const mine = pick.filter((p) => p.o.sellerId === s.sellerId);
                    if (!mine.length) continue;
                    const sub = mine.reduce((a, p) => a + p.o.price * p.q, 0);
                    if (sub < s.minCart) return;
                    total += sub + (s.freeShippingOver && sub >= s.freeShippingOver ? 0 : 13000);
                }
                best = Math.min(best, total);
                return;
            }
            items[i].offers.forEach((o) => rec(i + 1, [...pick, { o, q: items[i].qty }]));
        };
        rec(0, []);
        const r = solve(items);
        if (best === Infinity) assert.ok(r.unavailable.length > 0);
        else { assert.equal(r.unavailable.length, 0); assert.equal(r.best.total, best); }
    }
});

test('15 ürün, 150 satıcı makul sürede', () => {
    let seed = 3;
    const rnd = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    const items = Array.from({ length: 15 }, (_, i) => item('i' + i, Array.from({ length: 150 }, (_, s) => s).filter((s) => rnd(100) < (s < 5 ? 70 : 15))
        .map((s) => offer({ sellerId: 's' + s, minCart: 50000, price: 5000 + rnd(90000) }))));
    const t = Date.now();
    const r = solve(items);
    const ms = Date.now() - t;
    console.log('15 ürün:', ms, 'ms');
    assert.equal(r.unavailable.length, 0);
    assert.ok(ms < 8000);
});
