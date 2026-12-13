const Desklet = imports.ui.desklet;
const Settings = imports.ui.settings;
const Tooltips = imports.ui.tooltips;
const Main = imports.ui.main;
const { St, GLib, Gio, Clutter, Cinnamon } = imports.gi;
const Cairo = imports.cairo;
const Mainloop = imports.mainloop;
const Usage = require("./usage");
const Skull = require("./skull");

const CACHE_DIR = GLib.build_filenamev([GLib.get_user_cache_dir(), "claude-ring"]);
const LIMITS_FILE = GLib.build_filenamev([CACHE_DIR, "limits.json"]);
const SESSION_MS = 5 * 3600000;
const CLAUDE_APP = "com.anthropic.Claude.desktop";

const GREEN = [0.30, 0.82, 0.55];
const YELLOW = [0.96, 0.76, 0.28];
const RED = [0.94, 0.36, 0.36];
const GREY = [0.55, 0.57, 0.60];

function colorFor(left) {
    if (left < 20) return RED;
    return left < 50 ? YELLOW : GREEN;
}

class ClaudeRing extends Desklet.Desklet {
    constructor(metadata, deskletId) {
        super(metadata, deskletId);
        this.path = metadata.path;
        this.samples = this._loadSamples();   // оценки полного лимита по прошлым окнам
        this.data = null;        // последние удачно полученные лимиты
        this.fresh = false;      // false, если последний запрос не удался
        this.updatedAt = 0;
        this.requestedAt = 0;
        this.cancellable = null;
        this.timer = 0;

        this.settings = new Settings.DeskletSettings(this, metadata.uuid, deskletId);
        this.settings.bind("size", "size", () => this._layout());
        this.settings.bind("interval", "interval", null);
        this.settings.bind("show-week", "showWeek", () => this._render());
        this.settings.bind("show-tokens", "showTokens", () => this._render());
        this.settings.bind("show-skull", "showSkull", () => this._render());
        this.settings.bind("skull-opacity", "skullOpacity", () => this._render());

        this.root = new St.Widget({ layout_manager: new Clutter.BinLayout() });
        this.area = new St.DrawingArea({ x_expand: true, y_expand: true });
        this.area.connect("repaint", area => this._draw(area));
        this.box = new St.BoxLayout({
            vertical: true, x_expand: true, y_expand: true,
            x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.CENTER
        });
        this.icon = new St.Icon({ icon_name: "view-refresh-symbolic", icon_type: St.IconType.SYMBOLIC });
        this.icon.set_pivot_point(0.5, 0.5);
        // Кнопка сама забирает нажатие, поэтому клик по значку не открывает Claude
        this.button = new St.Button({
            child: this.icon, reactive: true, track_hover: true, x_align: Clutter.ActorAlign.CENTER
        });
        this.button.connect("clicked", () => this._manualRefresh());
        this.button.connect("notify::hover", () => this._styleIcon());
        this.box.add(this.button, { x_fill: false, x_align: St.Align.MIDDLE });
        this.percent = new St.Label({ x_align: Clutter.ActorAlign.CENTER });
        this.tokens = new St.Label({ x_align: Clutter.ActorAlign.CENTER });
        this.caption = new St.Label({ x_align: Clutter.ActorAlign.CENTER });
        this.countdown = new St.Label({ x_align: Clutter.ActorAlign.CENTER });
        for (let label of [this.percent, this.tokens, this.caption, this.countdown]) this.box.add_actor(label);
        this.root.add_actor(this.area);
        this.root.add_actor(this.box);
        this.setContent(this.root);
        this.tooltip = new Tooltips.Tooltip(this.actor, "");

        this._layout();
        this._refresh();
        this.timer = Mainloop.timeout_add_seconds(15, () => this._tick());
    }

    _layout() {
        let s = this.size;
        this.root.set_style(`width: ${s}px; height: ${s}px;`);
        this.area.set_style(`width: ${s}px; height: ${s}px;`);
        this.percent.set_style(`font-size: ${Math.round(s * 0.2)}px; font-weight: bold; color: #ffffff;`);
        this.tokens.set_style(`font-size: ${Math.round(s * 0.075)}px; font-weight: bold; color: #ffffff;`);
        this.caption.set_style(`font-size: ${Math.round(s * 0.07)}px; color: rgba(255,255,255,0.88);`);
        this.countdown.set_style(`font-size: ${Math.round(s * 0.1)}px; font-weight: bold; color: #ffffff;`);
        this._styleIcon();
        this._render();
    }

    _styleIcon() {
        let s = this.size;
        this.icon.set_style(`icon-size: ${Math.round(s * 0.095)}px; color: rgba(255,255,255,${this.button.hover ? 1 : 0.8});`);
        this.button.set_style(`padding: ${Math.round(s * 0.025)}px;`);
    }

    _manualRefresh() {
        this._refresh();
        this.icon.remove_all_transitions();
        this.icon.rotation_angle_z = 0;
        if (this.cancellable) {
            this.icon.ease({ rotation_angle_z: 1440, duration: 4000, mode: Clutter.AnimationMode.LINEAR });
        }
    }

    _openClaude() {
        let app = Cinnamon.AppSystem.get_default().lookup_app(CLAUDE_APP);
        let windows = app ? app.get_windows() : [];
        if (windows.length > 0) {
            Main.activateWindow(windows[0]);
            return;
        }
        // окно закрыто или свёрнуто в трей: повторный запуск показывает его снова
        let info = Gio.DesktopAppInfo.new(CLAUDE_APP);
        if (info) info.launch([], global.create_app_launch_context());
        else Main.notifyError("Claude", "Приложение Claude не найдено");
    }

    _tick() {
        let now = Date.now();
        // после ошибки повторяем раз в минуту, а сразу после сброса не ждём полного интервала
        let wait = this.fresh ? this.interval * 60000 : 60000;
        let limits = this.data ? [this.data.session, this.data.week] : [];
        let passed = limits.some(l => l && l.reset && l.reset <= now);
        if (passed) wait = 60000;
        if (now - this.requestedAt >= wait) this._refresh();
        this._render();
        return GLib.SOURCE_CONTINUE;
    }

    _refresh() {
        if (this.cancellable) return;
        this.requestedAt = Date.now();
        let cancellable = this.cancellable = new Gio.Cancellable();
        let local = GLib.build_filenamev([GLib.get_home_dir(), ".local", "bin", "claude"]);
        let claude = GLib.file_test(local, GLib.FileTest.IS_EXECUTABLE) ? local : "claude";
        this._run([claude, "-p", "/usage", "--output-format", "json",
            "--strict-mcp-config", "--no-session-persistence"], cancellable, stdout => {
            let data = stdout ? Usage.parseUsage(stdout, Date.now()) : null;
            if (!data || !data.session.reset) {
                this._finish(data);
                return;
            }
            let start = data.session.reset - SESSION_MS;
            this._run(["python3", this.path + "/tokens.py", String(start)], cancellable, sum => {
                let used = parseInt(sum);
                let samples = Usage.addSample(this.samples, data.session, used);
                if (JSON.stringify(samples) !== JSON.stringify(this.samples)) {
                    this.samples = samples;
                    this._saveSamples();
                }
                this._finish(data);
            });
        });
    }

    _finish(data) {
        this.cancellable = null;
        this.icon.remove_all_transitions();
        this.icon.rotation_angle_z = 0;
        this.fresh = data !== null;
        if (data) {
            this.data = data;
            this.updatedAt = Date.now();
        }
        this._render();
    }

    // Запускает команду и отдаёт её вывод, а при ошибке null. После отмены не отвечает
    _run(argv, cancellable, callback) {
        try {
            GLib.mkdir_with_parents(CACHE_DIR, 0o700);
            let launcher = new Gio.SubprocessLauncher({
                flags: Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE
            });
            launcher.set_cwd(CACHE_DIR);
            launcher.setenv("DISABLE_AUTOUPDATER", "1", true);
            let proc = launcher.spawnv(["timeout", "60"].concat(argv));
            proc.communicate_utf8_async(null, cancellable, (p, res) => {
                let out = null;
                try {
                    out = p.communicate_utf8_finish(res)[1];
                } catch (e) {
                    if (!cancellable.is_cancelled()) global.logError("claude-ring: " + e);
                }
                if (!cancellable.is_cancelled()) callback(out);
            });
        } catch (e) {
            global.logError("claude-ring: " + e);
            callback(null);
        }
    }

    _loadSamples() {
        try {
            let data = JSON.parse(imports.byteArray.toString(GLib.file_get_contents(LIMITS_FILE)[1]));
            return data && typeof data === "object" ? data : {};
        } catch (e) {
            return {};   // файла ещё нет или он повреждён: оценка накопится заново
        }
    }

    _saveSamples() {
        try {
            GLib.file_set_contents(LIMITS_FILE, JSON.stringify(this.samples));
        } catch (e) {
            global.logError("claude-ring: " + e);
        }
    }

    // Если недельный лимит исчерпан, остаток пятичасового уже ничего не значит
    _main() {
        let { session, week } = this.data;
        return week && week.left === 0 ? week : session;
    }

    _render() {
        let now = Date.now();
        if (!this.fresh) {
            this.percent.set_text("—");
            this.caption.set_text(this.cancellable && !this.data ? "загрузка" : "нет данных");
            this.countdown.set_text("");
            this.tokens.hide();
        } else {
            let main = this._main();
            let limit = Usage.estimateLimit(this.samples);
            // недельный лимит в токенах не оцениваем, поэтому при его исчерпании строки нет
            let tokens = this.showTokens && limit && main === this.data.session;
            this.percent.set_text(main.left + "%");
            if (tokens) this.tokens.set_text("≈" + Usage.formatTokens(limit * main.left / 100));
            this.tokens.visible = Boolean(tokens);
            this.caption.set_text(main.reset ? "до сброса" : "отсчёт не начат");
            this.countdown.set_text(main.reset ? Usage.formatLeft(main.reset - now) : "");
        }
        this.tooltip.set_text(this._details(now));
        this.area.queue_repaint();
    }

    _details(now) {
        if (!this.data) return "Лимит Claude ещё не получен";
        let clock = (ms, format) => GLib.DateTime.new_from_unix_local(Math.floor(ms / 1000)).format(format);
        let line = (name, l) => `${name}: осталось ${l.left}%` + (l.reset
            ? `, сброс ${clock(l.reset, "%d.%m в %H:%M")} (через ${Usage.formatLeft(l.reset - now)})` : "");
        let lines = [line("5 часов", this.data.session)];
        let limit = Usage.estimateLimit(this.samples);
        if (limit) {
            lines.push(`Токены за 5 часов: ≈${Usage.formatTokens(limit * this.data.session.left / 100)} из ≈${Usage.formatTokens(limit)} (оценка)`);
        }
        if (this.data.week) lines.push(line("Неделя", this.data.week));
        lines.push((this.fresh ? "Обновлено в " : "Не удалось обновить. Данные от ") + clock(this.updatedAt, "%H:%M"));
        return lines.join("\n");
    }

    _draw(area) {
        let cr = area.get_context();
        let [w, h] = area.get_surface_size();
        let side = Math.min(w, h);
        cr.translate(w / 2, h / 2);
        cr.scale(side, side);

        cr.setSourceRGBA(0.09, 0.10, 0.12, 0.78);
        cr.arc(0, 0, 0.495, 0, Math.PI * 2);
        cr.fill();

        if (this.showSkull) Skull.drawSkull(cr, this.skullOpacity / 100);

        this._ring(cr, 0.44, 0.06, this.data && this.data.session);
        if (this.showWeek) this._ring(cr, 0.375, 0.022, this.data && this.data.week);
        cr.$dispose();
    }

    _ring(cr, radius, width, limit) {
        cr.setLineWidth(width);
        cr.setSourceRGBA(1, 1, 1, 0.10);
        cr.arc(0, 0, radius, 0, Math.PI * 2);
        cr.stroke();
        if (!limit || limit.left <= 0) return;
        let [r, g, b] = this.fresh ? colorFor(limit.left) : GREY;
        cr.setSourceRGBA(r, g, b, 1);
        cr.setLineCap(limit.left < 100 ? Cairo.LineCap.ROUND : Cairo.LineCap.BUTT);
        let start = -Math.PI / 2;
        cr.arc(0, 0, radius, start, start + Math.PI * 2 * limit.left / 100);
        cr.stroke();
    }

    on_desklet_clicked(event) {
        if (event.get_button() === 1) this._openClaude();
    }

    on_desklet_removed() {
        if (this.timer) Mainloop.source_remove(this.timer);
        this.timer = 0;
        if (this.cancellable) this.cancellable.cancel();
        this.tooltip.destroy();
        this.settings.finalize();
    }
}

function main(metadata, deskletId) {
    return new ClaudeRing(metadata, deskletId);
}
