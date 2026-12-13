# Claude Ring

[Русский](#русский) · [English](#english) · [Українська](#українська)

<img src="screenshot.png" width="220" alt="Кольцо: осталось 92%, ≈9,1 млн токенов, до сброса 3ч 39м, на фоне полупрозрачный череп">

## Русский

Круглый десклет для рабочего стола Cinnamon (Linux Mint). Показывает, сколько осталось от лимита подписки Claude и через сколько он сбросится.

### Что показывает

- **В центре:** остаток 5-часового лимита в процентах, примерный остаток в токенах и время до сброса.
- **Внешнее кольцо:** 5-часовой лимит. **Тонкое внутреннее:** недельный.
- **Цвет:** зелёный, меньше 50% жёлтый, меньше 20% красный. Серый: данные получить не удалось.
- Если недельный лимит исчерпан, в центре показывается он.

### Управление

- Значок над процентами обновляет данные.
- Клик по виджету открывает приложение Claude, если оно установлено.
- При наведении видны оба лимита и точное время сброса.
- Правый клик, «Настроить»: размер, частота обновления, недельное кольцо, остаток токенов, череп на фоне и его прозрачность.

### Требования

- Cinnamon (проверено на 6.6.9, Linux Mint 22.3).
- [Claude Code](https://claude.com/claude-code) с выполненным входом по подписке (проверено на 2.1.336).
- Python 3 для оценки токенов (в Linux Mint уже есть).

### Установка

Скачайте `claude-ring.zip` со страницы [релизов](../../releases/latest) и распакуйте:

```bash
unzip claude-ring.zip -d ~/.local/share/cinnamon/desklets/
```

Затем правый клик по рабочему столу, «Добавить десклеты», и включите «Claude: остаток лимита».

### Откуда данные

Раз в 5 минут десклет выполняет `claude -p "/usage"`. Токены на это не тратятся, ключ доступа десклет не читает. Если формат вывода команды изменится, виджет покажет «нет данных».

Если «нет данных» держится долго, запустите `claude` в терминале и войдите заново.

### Остаток токенов

Это оценка: Anthropic сообщает лимит только в процентах. Десклет складывает токены из журналов Claude Code на этом компьютере (`~/.claude/projects`) и делит сумму на израсходованный процент.

- Токены условные: разные виды приведены к входным по соотношению цен (выходной 5, запись в кэш 1,25 или 2, чтение из кэша 0,1).
- Полный лимит считается как медиана последних 10 пятичасовых окон. Первая оценка появляется, когда израсходовано не меньше 10% лимита.
- Расход на других устройствах и в чате claude.ai в журналы не попадает, поэтому при активной работе там оценка занижена.
- Из журналов берутся только счётчики. Десклет никуда их не отправляет.

### Тесты

```bash
cjs tests/usage.test.js claude-ring@mrboot
python3 tests/test_tokens.py
```

Неофициальный проект, с компанией Anthropic не связан.

Лицензия: [MIT](LICENSE).

## English

A round desktop desklet for Cinnamon (Linux Mint). It shows how much of your Claude subscription limit is left and how long until it resets. The widget's own text is in Russian.

### What it shows

- **Center:** percentage left of the 5-hour limit, an estimate of the tokens left, and the time until it resets.
- **Outer ring:** the 5-hour limit. **Thin inner ring:** the weekly limit.
- **Color:** green, yellow below 50%, red below 20%. Gray means the data could not be fetched.
- If the weekly limit is used up, the center shows that limit instead.

### Controls

- The icon above the percentage refreshes the data.
- Clicking the widget opens the Claude app, if it is installed.
- Hovering shows both limits and their exact reset times.
- Right-click and choose "Configure..." to change the size, refresh interval, weekly ring, token estimate, and the background skull and its transparency.

### Requirements

- Cinnamon (tested on 6.6.9, Linux Mint 22.3).
- [Claude Code](https://claude.com/claude-code), signed in with a subscription (tested on 2.1.336).
- Python 3 for the token estimate (included in Linux Mint).

### Installation

Download `claude-ring.zip` from the [releases page](../../releases/latest) and unpack it:

```bash
unzip claude-ring.zip -d ~/.local/share/cinnamon/desklets/
```

Then right-click the desktop, choose "Add Desklets" and enable "Claude: остаток лимита".

### Where the data comes from

Every 5 minutes the desklet runs `claude -p "/usage"`. This uses no tokens, and the desklet does not read your access key. If the command's output format changes, the widget shows "нет данных" (no data).

If "нет данных" stays for a long time, run `claude` in a terminal and sign in again.

### Tokens left

This is an estimate, because Anthropic reports the limit only as a percentage. The desklet adds up the tokens in this computer's Claude Code logs (`~/.claude/projects`) and divides the sum by the percentage used.

- The tokens are weighted: each kind is converted to input tokens by relative price (output 5, cache write 1.25 or 2, cache read 0.1).
- The full limit is the median of the last 10 five-hour windows. The first estimate appears once at least 10% of the limit is used.
- Usage on other devices and in the claude.ai chat is not in these logs, so heavy use there makes the estimate too low.
- Only the counters are read from the logs. The desklet does not send them anywhere.

### Tests

```bash
cjs tests/usage.test.js claude-ring@mrboot
python3 tests/test_tokens.py
```

This is an unofficial project, not affiliated with Anthropic.

License: [MIT](LICENSE).

## Українська

Круглий десклет для робочого столу Cinnamon (Linux Mint). Показує, скільки залишилося від ліміту підписки Claude і через скільки він скинеться. Написи в самому віджеті російською.

### Що показує

- **У центрі:** залишок 5-годинного ліміту у відсотках, приблизний залишок у токенах і час до скидання.
- **Зовнішнє кільце:** 5-годинний ліміт. **Тонке внутрішнє:** тижневий.
- **Колір:** зелений, менше 50% жовтий, менше 20% червоний. Сірий: дані отримати не вдалося.
- Якщо тижневий ліміт вичерпано, у центрі показується він.

### Керування

- Значок над відсотками оновлює дані.
- Клік по віджету відкриває застосунок Claude, якщо його встановлено.
- При наведенні видно обидва ліміти й точний час скидання.
- Правий клік, «Налаштувати»: розмір, частота оновлення, тижневе кільце, залишок токенів, череп на тлі та його прозорість.

### Вимоги

- Cinnamon (перевірено на 6.6.9, Linux Mint 22.3).
- [Claude Code](https://claude.com/claude-code) з виконаним входом за підпискою (перевірено на 2.1.336).
- Python 3 для оцінки токенів (у Linux Mint вже є).

### Встановлення

Завантажте `claude-ring.zip` зі сторінки [релізів](../../releases/latest) і розпакуйте:

```bash
unzip claude-ring.zip -d ~/.local/share/cinnamon/desklets/
```

Потім клацніть правою кнопкою по робочому столу, виберіть «Додати десклети» та увімкніть «Claude: остаток лимита».

### Звідки дані

Раз на 5 хвилин десклет виконує `claude -p "/usage"`. Токени на це не витрачаються, ключ доступу десклет не читає. Якщо формат виводу команди зміниться, віджет покаже «нет данных» (немає даних).

Якщо «нет данных» тримається довго, запустіть `claude` у терміналі та увійдіть знову.

### Залишок токенів

Це оцінка: Anthropic повідомляє ліміт лише у відсотках. Десклет додає токени з журналів Claude Code на цьому комп'ютері (`~/.claude/projects`) і ділить суму на витрачений відсоток.

- Токени умовні: різні види зведено до вхідних за співвідношенням цін (вихідний 5, запис у кеш 1,25 або 2, читання з кешу 0,1).
- Повний ліміт рахується як медіана останніх 10 п'ятигодинних вікон. Перша оцінка з'являється, коли витрачено щонайменше 10% ліміту.
- Витрати на інших пристроях і в чаті claude.ai до журналів не потрапляють, тому за активної роботи там оцінка занижена.
- Із журналів беруться лише лічильники. Десклет нікуди їх не надсилає.

### Тести

```bash
cjs tests/usage.test.js claude-ring@mrboot
python3 tests/test_tokens.py
```

Неофіційний проєкт, з компанією Anthropic не пов'язаний.

Ліцензія: [MIT](LICENSE).
