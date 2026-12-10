// ShelfTrack — Progress page
// Reads the team's published Gantt chart (Google Sheets "Publish to web") on every
// page load, so this page stays in sync with the sheet. The schedule lives in the
// sheet's cell colors, so we read the published HTML (which keeps colors) rather
// than the CSV export (which does not).

(function () {
    const SHEET_ID = '2PACX-1vROuqOxOfUsuzlnzSXDzEJpzQxNk3urLSFYEBfEMBpS6NhHQoI2QBZdLapzMCqG4hRujVRi8NfA_SaX';
    const SHEET_BASE = 'https://docs.google.com/spreadsheets/d/e/' + SHEET_ID;
    const DATA_URL = SHEET_BASE + '/pubhtml/sheet?headers=false&gid=0&single=true&range=A1:FZ150';
    const VIEW_URL = SHEET_BASE + '/pubhtml';

    const DAY = 24 * 60 * 60 * 1000;
    const WHITE = new Set(['#ffffff', '#fff', 'transparent', '']);

    const el = (tag, cls, text) => {
        const n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text != null) n.textContent = text;
        return n;
    };

    // ---- Parsing -----------------------------------------------------------

    function classColors(doc) {
        const map = {};
        const css = [...doc.querySelectorAll('style')].map(s => s.textContent).join('\n');
        const re = /\.(s\d+)\{([^}]*)\}/g;
        let m;
        while ((m = re.exec(css))) {
            const bg = m[2].match(/background-color:\s*([^;]+)/i);
            if (bg) map[m[1]] = bg[1].trim().toLowerCase();
        }
        return map;
    }

    // Expand a row into [{text, color, start, end}] using absolute column positions.
    function rowCells(tr, colors) {
        let col = 0;
        return [...tr.querySelectorAll('td')].map(td => {
            const span = parseInt(td.getAttribute('colspan') || '1', 10);
            const cls = [...td.classList].find(c => colors[c]);
            const cell = {
                text: td.textContent.replace(/\s+/g, ' ').trim(),
                color: cls ? colors[cls] : '',
                start: col,
                end: col + span - 1,
            };
            col += span;
            return cell;
        });
    }

    function parseSheet(html) {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const colors = classColors(doc);
        const rows = [...doc.querySelectorAll('table.waffle tbody tr')].map(tr => rowCells(tr, colors));

        // Start year: take it from the sheet's "Date" row (e.g. 10/27/26), else guess.
        let year = null;
        for (const r of rows) {
            if (/^date$/i.test(r[0]?.text || '')) {
                const y = (r.find((c, i) => i > 0 && c.text) || {}).text?.match(/\/(\d{2,4})\s*$/);
                if (y) year = y[1].length === 2 ? 2000 + +y[1] : +y[1];
            }
        }

        // Week columns come from the first row whose cells look like "9/14 - 9/18".
        const dateRe = /^(\d{1,2})\/(\d{1,2})\s*-\s*(\d{1,2})\/(\d{1,2})$/;
        const dateRowIdx = rows.findIndex(r => r.filter(c => dateRe.test(c.text)).length >= 3);
        if (dateRowIdx < 0) throw new Error('Could not find the week dates row in the sheet.');

        const firstMonth = +rows[dateRowIdx].find(c => dateRe.test(c.text)).text.match(dateRe)[1];
        if (!year) {
            const now = new Date();
            year = now.getMonth() + 1 >= firstMonth ? now.getFullYear() : now.getFullYear() - 1;
        }

        const weeks = [];
        let prevMonth = 0;
        let y = year;
        for (const c of rows[dateRowIdx]) {
            const m = c.text.match(dateRe);
            if (!m) continue;
            const [sm, sd, em, ed] = m.slice(1).map(Number);
            if (sm < prevMonth) y++;
            const start = new Date(y, sm - 1, sd);
            const end = new Date(em < sm ? y + 1 : y, em - 1, ed, 23, 59);
            if (em < sm) y++;
            prevMonth = em;
            weeks.push({ col: c.start, colEnd: c.end, start, end, label: c.text });
        }

        const weekAt = col => weeks.findIndex(w => col >= w.col && col <= w.colEnd);

        // Phase name = the first-column text on the dates row (e.g. "Project Conception and Initiation").
        const phase = rows[dateRowIdx][0]?.text || '';

        const tasks = [];
        for (const r of rows.slice(dateRowIdx + 1)) {
            const name = r[0]?.text;
            if (!name) continue;
            const hit = new Set();
            for (const c of r.slice(1)) {
                if (WHITE.has(c.color)) continue;
                for (let col = c.start; col <= c.end; col++) {
                    const w = weekAt(col);
                    if (w >= 0) hit.add(w);
                }
            }
            if (!hit.size) continue;
            const idx = [...hit].sort((a, b) => a - b);
            tasks.push({
                name,
                first: idx[0],
                last: idx[idx.length - 1],
                start: weeks[idx[0]].start,
                end: weeks[idx[idx.length - 1]].end,
            });
        }
        if (!tasks.length) throw new Error('No scheduled tasks found in the sheet.');
        return { phase, weeks, tasks };
    }

    // ---- Rendering ---------------------------------------------------------

    const fmt = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const fmtRange = (a, b) => (fmt(a) === fmt(b) ? fmt(a) : fmt(a) + ' – ' + fmt(b));

    function status(t, today) {
        if (today > t.end) return 'done';
        if (today >= t.start) return 'active';
        return 'upcoming';
    }

    const STATUS_LABEL = { done: 'Complete', active: 'In progress', upcoming: 'Upcoming' };

    function render(data, root) {
        const today = new Date();
        const { weeks, tasks } = data;
        tasks.forEach(t => (t.status = status(t, today)));

        const done = tasks.filter(t => t.status === 'done').length;
        const pct = Math.round((done / tasks.length) * 100);
        const active = tasks.filter(t => t.status === 'active');
        const next = tasks.filter(t => t.status === 'upcoming').sort((a, b) => a.start - b.start)[0];
        const finale = tasks[tasks.length - 1];

        root.replaceChildren();

        // Summary stats
        const stats = el('div', 'stat-grid progress-stats');
        const stat = (num, label) => {
            const s = el('div', 'stat');
            s.append(el('span', 'number', num), el('span', 'label', label));
            return s;
        };
        stats.append(
            stat(pct + '%', `of milestones complete (${done} of ${tasks.length})`),
            stat(active.length ? String(active.length) : '—',
                active.length === 1 ? 'in progress: ' + active[0].name : active.length ? 'milestones in progress this week' : 'nothing in progress this week'),
            stat(next ? fmt(next.start) : '—', next ? 'next up: ' + next.name : 'all milestones scheduled have started'),
        );
        if (finale && finale.start > today) {
            stats.append(stat(String(Math.ceil((finale.start - today) / DAY)), 'days until ' + finale.name));
        }
        root.append(stats);

        const bar = el('div', 'progress-bar');
        bar.setAttribute('role', 'progressbar');
        bar.setAttribute('aria-valuenow', pct);
        bar.setAttribute('aria-valuemin', 0);
        bar.setAttribute('aria-valuemax', 100);
        bar.setAttribute('aria-label', 'Overall progress');
        const fill = el('div', 'progress-bar-fill');
        fill.style.width = pct + '%';
        bar.append(fill);
        root.append(bar);

        // Gantt chart
        const n = weeks.length;
        const span = weeks[n - 1].end - weeks[0].start;
        const pos = d => Math.min(100, Math.max(0, ((d - weeks[0].start) / span) * 100));

        const wrap = el('div', 'gantt-wrap');
        const gantt = el('div', 'gantt');
        gantt.style.setProperty('--weeks', n);

        // Month header
        const head = el('div', 'gantt-row gantt-head');
        head.append(el('div', 'gantt-label', 'Milestone'));
        const months = el('div', 'gantt-track');
        let cur = null;
        weeks.forEach((w, i) => {
            const key = w.start.getFullYear() * 12 + w.start.getMonth();
            if (key !== cur) {
                cur = key;
                const m = el('span', 'gantt-month', w.start.toLocaleDateString('en-US', { month: 'short' }));
                m.style.left = (i / n) * 100 + '%';
                months.append(m);
            }
        });
        head.append(months);
        gantt.append(head);

        const todayPos = today >= weeks[0].start && today <= weeks[n - 1].end ? pos(today) : null;

        for (const t of tasks) {
            const row = el('div', 'gantt-row ' + t.status);
            const label = el('div', 'gantt-label');
            label.append(el('span', 'gantt-name', t.name), el('span', 'gantt-dates', fmtRange(t.start, t.end)));
            const track = el('div', 'gantt-track');
            const b = el('div', 'gantt-bar ' + t.status);
            b.style.left = (t.first / n) * 100 + '%';
            b.style.width = ((t.last - t.first + 1) / n) * 100 + '%';
            b.title = `${t.name}: ${fmtRange(t.start, t.end)} (${STATUS_LABEL[t.status]})`;
            track.append(b);
            if (todayPos != null) {
                const line = el('div', 'gantt-today');
                line.style.left = todayPos + '%';
                track.append(line);
            }
            row.append(label, track);
            gantt.append(row);
        }
        wrap.append(gantt);

        const legend = el('div', 'gantt-legend');
        for (const s of ['done', 'active', 'upcoming']) {
            const item = el('span', 'legend-item');
            item.append(el('span', 'legend-swatch ' + s), document.createTextNode(STATUS_LABEL[s]));
            legend.append(item);
        }
        if (todayPos != null) {
            const item = el('span', 'legend-item');
            item.append(el('span', 'legend-swatch today'), document.createTextNode('Today'));
            legend.append(item);
        }

        root.append(legend, wrap);
    }

    function showError(root, err) {
        root.replaceChildren();
        const box = el('div', 'highlight');
        const p = el('p', null, "We couldn't load the live schedule right now. ");
        const a = el('a', null, 'View the Gantt chart directly');
        a.href = VIEW_URL;
        a.target = '_blank';
        a.rel = 'noopener';
        p.append(a, document.createTextNode('.'));
        box.append(p);
        root.append(box);
        console.error('[ShelfTrack progress]', err);
    }

    async function init() {
        const root = document.getElementById('progress-root');
        const link = document.getElementById('sheet-link');
        if (link) link.href = VIEW_URL;
        try {
            const res = await fetch(DATA_URL, { cache: 'no-store' });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            render(parseSheet(await res.text()), root);
        } catch (err) {
            showError(root, err);
        }
    }

    // Exposed for testing.
    window.ShelfTrackProgress = { parseSheet, render };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
