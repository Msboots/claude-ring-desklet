// Разбор вывода `claude -p "/usage"`. Без зависимостей от Cinnamon, чтобы проверять через cjs.

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

// "Dec 12, 9:49am", "Dec 12, 7pm", "9:49am" -> мс; CLI печатает время в местном поясе
function parseReset(text, now) {
    let m = text.match(/(?:([A-Za-z]{3})[a-z]*\s+(\d{1,2})(?:,|\s+at)?\s+)?(\d{1,2})(?::(\d{2}))?\s*([ap]m)/i);
    if (!m) return null;
    let hours = (parseInt(m[3]) % 12) + (m[5].toLowerCase() === "pm" ? 12 : 0);
    let minutes = m[4] ? parseInt(m[4]) : 0;
    let base = new Date(now);
    if (!m[1]) {
        let date = new Date(base.getFullYear(), base.getMonth(), base.getDate(), hours, minutes);
        if (date.getTime() <= now) date.setDate(date.getDate() + 1);
        return date.getTime();
    }
    let month = MONTHS.indexOf(m[1].toLowerCase());
    if (month < 0) return null;
    let date = new Date(base.getFullYear(), month, parseInt(m[2]), hours, minutes);
    // год в выводе не указан: в конце декабря сброс может быть уже в январе
    if (now - date.getTime() > 180 * 86400000) date.setFullYear(date.getFullYear() + 1);
    return date.getTime();
}

function parseLimit(text, label, now) {
    let line = text.split("\n").find(l => l.trim().startsWith(label));
    if (!line) return null;
    let used = line.match(/(\d+(?:\.\d+)?)%\s+used/);
    if (!used) return null;
    let reset = line.match(/resets\s+(.*)$/);
    return {
        left: Math.max(0, Math.min(100, Math.round(100 - parseFloat(used[1])))),
        reset: reset ? parseReset(reset[1], now) : null
    };
}

// stdout CLI -> { session, week } или null, если лимит получить не удалось
function parseUsage(stdout, now) {
    let data;
    try {
        data = JSON.parse(stdout);
    } catch (e) {
        return null;
    }
    if (!data || data.is_error || typeof data.result !== "string") return null;
    let session = parseLimit(data.result, "Current session", now);
    if (!session) return null;
    return { session: session, week: parseLimit(data.result, "Current week (all models)", now) };
}

function formatLeft(ms) {
    let minutes = Math.max(0, Math.ceil(ms / 60000));
    let days = Math.floor(minutes / 1440);
    let hours = Math.floor((minutes % 1440) / 60);
    if (days > 0) return days + "д " + hours + "ч";
    if (hours > 0) return hours + "ч " + (minutes % 60) + "м";
    return minutes + "м";
}

const MIN_USED = 10;      // при меньшем расходе округление процента слишком портит оценку
const MAX_SAMPLES = 10;

// Запоминает оценку полного лимита для окна: { "<время сброса>": лимит }
function addSample(samples, session, usedTokens) {
    let result = Object.assign({}, samples);
    let used = 100 - session.left;
    if (used < MIN_USED || !session.reset || !(usedTokens > 0)) return result;
    // время сброса в выводе CLI гуляет на минуту
    result[String(Math.round(session.reset / 600000) * 600000)] = Math.round(usedTokens * 100 / used);
    let keys = Object.keys(result).sort((a, b) => a - b);
    while (keys.length > MAX_SAMPLES) delete result[keys.shift()];
    return result;
}

// Медиана устойчива к окнам, где часть лимита ушла на другом устройстве
function estimateLimit(samples) {
    let values = Object.values(samples).filter(v => v > 0).sort((a, b) => a - b);
    if (values.length === 0) return null;
    let middle = Math.floor(values.length / 2);
    return values.length % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2;
}

function formatTokens(n) {
    if (n >= 999500) return (n / 1e6).toFixed(1).replace(".", ",") + " млн";
    return Math.round(n / 1000) + " тыс";
}
