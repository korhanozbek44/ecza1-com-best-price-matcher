const { DEFAULT_SETTINGS } = globalThis.Ecza1Core;
const LIMITS = { minRating: [0, 10], minMonths: [0, 120], shipping: [0, 10000], freeOver: [0, 100000] };
const CHECKS = ['allowNoExpiry', 'allowUnrated'];
const field = (id) => document.getElementById(id);
const status = field('status');

const show = (settings) => {
    Object.keys(LIMITS).forEach((id) => {
        field(id).value = String(settings[id]).replace('.', ',');
        field(id).removeAttribute('aria-invalid');
    });
    CHECKS.forEach((id) => { field(id).checked = settings[id]; });
};

const read = () => {
    const settings = Object.fromEntries(CHECKS.map((id) => [id, field(id).checked]));
    let valid = true;
    Object.entries(LIMITS).forEach(([id, [min, max]]) => {
        const text = field(id).value.trim().replace(',', '.');
        const value = Number(text);
        const ok = text !== '' && value >= min && value <= max && (id !== 'minMonths' || Number.isInteger(value));
        field(id).setAttribute('aria-invalid', String(!ok));
        settings[id] = value;
        valid &&= ok;
    });
    return valid ? settings : null;
};

const save = async (settings) => {
    // Eski ayarlarla bulunan sonuç artık geçerli değil.
    await chrome.storage.local.set({ settings, result: null });
    status.textContent = 'Kaydedildi';
};

document.addEventListener('change', () => {
    const settings = read();
    if (settings) save(settings);
    else status.textContent = 'Kırmızı alanları düzelt';
});
field('reset').addEventListener('click', () => { show(DEFAULT_SETTINGS); save(DEFAULT_SETTINGS); });
chrome.storage.local.get('settings').then(({ settings }) => show({ ...DEFAULT_SETTINGS, ...settings }));
