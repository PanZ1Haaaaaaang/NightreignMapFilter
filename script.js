'use strict';

const byId = id => document.getElementById(id);

function setupHeader() {
    byId('current-year').textContent = new Date().getFullYear();
    const help = byId('help-modal');
    byId('help-btn').addEventListener('click', () => help.showModal());
    byId('close-help').addEventListener('click', () => help.close());
    help.addEventListener('click', event => {
        if (event.target !== help) return;
        const rect = help.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) help.close();
    });

    let opened;
    function closePopover() {
        if (!opened) return;
        byId(opened.getAttribute('aria-controls')).hidden = true;
        opened.setAttribute('aria-expanded', 'false');
        opened = null;
    }
    document.addEventListener('click', event => {
        if (event.target.closest('.popover')) return;
        const button = event.target.closest('.top-actions button[aria-expanded]');
        const shouldOpen = button && button !== opened;
        closePopover();
        if (!shouldOpen) return;
        opened = button;
        opened.setAttribute('aria-expanded', 'true');
        byId(opened.getAttribute('aria-controls')).hidden = false;
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && opened) {
            opened.focus();
            closePopover();
        }
    });
}

// 一个视图只保留一个在途请求。快速切换时，过期的解码结果不能覆盖新图或触发原图回退。
class MapImage {
    status = byId('image-status');
    retry = byId('retry-btn');
    revision = 0;

    cancel() {
        this.revision++;
        clearTimeout(this.timer);
        if (this.pending) {
            this.pending.removeAttribute('src');
            this.pending = null;
        }
        this.status.hidden = true;
        this.retry.onclick = null;
    }

    show(img, preview, original, delay = 0) {
        this.cancel();
        const revision = this.revision;
        this.pending = img;
        img.hidden = true;
        this.status.hidden = false;
        this.status.querySelector('span').textContent = '正在载入地图…';
        this.retry.hidden = true;
        const load = async () => {
            for (const url of [preview, original]) {
                img.src = url;
                try {
                    await img.decode();
                } catch {
                    if (revision !== this.revision) return;
                    continue;
                }
                if (revision !== this.revision) return;
                this.pending = null;
                img.hidden = false;
                this.status.hidden = true;
                return;
            }
            this.status.querySelector('span').textContent = '地图加载失败';
            this.retry.hidden = false;
            this.retry.onclick = () => this.show(img, preview, original);
        };
        if (delay) this.timer = setTimeout(load, delay);
        else load();
    }
}

function pointIcon(type, point) {
    const img = new Image();
    img.alt = '';
    img.decoding = 'async';
    const index = point.options.length > WIDE_MENU_LIMIT ? MENU_ICON_TYPES.indexOf(type) : -1;
    if (index >= 0 && MENU_ICON_TYPES.length > 1) {
        // 方形视口内，第一格顶对齐、最后一格底对齐。
        img.style.objectFit = 'cover';
        img.style.objectPosition = `center ${100 * index / (MENU_ICON_TYPES.length - 1)}%`;
        img.onerror = loadSingle;
        img.src = 'assets/previews/menu/points.webp';
    } else {
        loadSingle();
    }
    function loadSingle() {
        img.removeAttribute('style');
        img.onerror = () => {
            img.onerror = null;
            img.src = TYPE_INFO[type].icon;
        };
        img.src = `assets/previews/icons/${type}.webp`;
    }
    return img;
}

const pointLabels = { empty: '该点位没有建筑', unknown: '其他兴趣点', dot: '取消标记' };

class SeedFilter {
    nightlord = null;
    map = null;
    poiEnabled = false;
    states = {};
    seeds = [];
    index = -1;
    image = new MapImage();
    grid = byId('possible-seeds-grid');
    menu = byId('poi-context-menu');
    toggle = byId('toggle-poi-filter-btn');

    constructor() {
        document.querySelector('.filters').addEventListener('click', event => {
            const button = event.target.closest('button');
            if (!button) return;
            const { nightlord, map } = button.dataset;
            if (nightlord) {
                this.nightlord = this.nightlord === nightlord ? null : nightlord;
            } else {
                if (map) {
                    this.map = this.map === map ? null : map;
                } else {
                    this.map = null;
                    this.nightlord = null;
                }
                this.states = {};
                if (!this.map) this.poiEnabled = false;
            }
            this.filter();
        });
        this.toggle.addEventListener('click', () => {
            if (this.poiEnabled && this.index !== -1) {
                this.showPoints();
                return;
            }
            this.poiEnabled = !this.poiEnabled;
            this.states = {};
            this.filter();
        });
        byId('clear-poi-btn').addEventListener('click', () => {
            this.states = {};
            this.filter();
        });
        this.grid.addEventListener('click', event => {
            const button = event.target.closest('.seed-item');
            if (button) this.select(Number(button.dataset.index));
        });
        byId('previous-seed').addEventListener('click', () => this.select(this.index - 1));
        byId('next-seed').addEventListener('click', () => this.select(this.index + 1));
        document.addEventListener('keydown', event => this.navigate(event));
        this.setupPoints();
        this.filter();
    }

    filter() {
        this.closeMenu();
        for (const key of ['nightlord', 'map']) {
            const current = this[key];
            const buttons = document.querySelectorAll('.' + key + '-btn');
            for (const button of buttons) {
                const active = button.dataset[key] === current;
                button.setAttribute('aria-pressed', String(active));
                if (active) byId('chosen-' + key).textContent = button.title || button.textContent;
            }
            if (!current) byId('chosen-' + key).textContent = '全部';
        }
        this.toggle.disabled = !this.map;
        this.toggle.title = this.map ? '' : '请先选择特殊地形';
        this.toggle.setAttribute('aria-pressed', String(this.poiEnabled));
        byId('clear-poi-btn').hidden = !this.poiEnabled;
        byId('clear-poi-btn').disabled = !Object.keys(this.states).length;

        this.seeds = getFilteredSeeds(this.nightlord, this.map, this.states);
        this.index = -1;
        byId('seed-count').textContent = this.seeds.length;
        byId('no-results').hidden = this.seeds.length > 0;
        this.grid.hidden = !this.seeds.length;
        this.grid.replaceChildren(...this.seeds.map((seed, index) => {
            const button = document.createElement('button');
            button.className = 'seed-item';
            button.dataset.index = index;
            button.textContent = seed.seedNumber;
            button.tabIndex = index === 0 ? 0 : -1;
            return button;
        }));
        this.grid.scrollTop = 0;

        if (this.poiEnabled && !(this.nightlord && this.seeds.length === 1)) {
            this.showPoints();
        } else if ((this.map || this.nightlord) && this.seeds.length) {
            this.select(0);
        } else {
            this.image.cancel();
            this.view('empty', '地图预览', this.seeds.length
                ? '选择特殊地形后可开启兴趣点筛选。'
                : '当前条件没有匹配的地图，请调整筛选条件。');
        }
    }

    view(mode, heading, hint) {
        byId('view-heading').textContent = heading;
        byId('map-hint').textContent = hint;
        byId('selection-overlay').hidden = mode !== 'empty';
        byId('seed-image-container').hidden = mode !== 'seed';
        byId('seed-controls').hidden = mode !== 'seed';
        byId('map-canvas').hidden = mode !== 'points';
        this.toggle.textContent = !this.poiEnabled ? '兴趣点筛选'
            : mode === 'seed' ? '返回标记' : '关闭筛选';
    }

    navigate(event) {
        if (event.key === 'Escape') this.closeMenu(true);
        if (event.altKey || event.ctrlKey || event.metaKey || !this.menu.hidden
            || byId('help-modal').open || document.querySelector('.popover:not([hidden])')) return;
        const offset = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
        if (!offset || !this.seeds.length || byId('map-canvas').contains(event.target)) return;
        event.preventDefault();
        const next = Math.max(0, this.index + offset);
        // 连按时编号立即变更，只加载停下来的那张图。
        this.select(next, 90);
    }

    select(index, delay = 0) {
        if (!this.seeds[index] || this.index === index) return;
        this.closeMenu();
        const buttons = this.grid.children;
        const old = buttons[Math.max(0, this.index)];
        old.removeAttribute('aria-current');
        old.tabIndex = -1;
        this.index = index;
        const current = buttons[index];
        current.setAttribute('aria-current', 'true');
        current.tabIndex = 0;
        if (this.grid.contains(document.activeElement)) current.focus({ preventScroll: true });
        const top = current.offsetTop;
        const bottom = top + current.offsetHeight;
        if (top < this.grid.scrollTop) this.grid.scrollTop = top;
        else if (bottom > this.grid.scrollTop + this.grid.clientHeight) {
            this.grid.scrollTop = bottom - this.grid.clientHeight;
        }
        const { seedNumber, mapType, nightlord } = this.seeds[index];
        const name = document.querySelector(`[data-nightlord="${nightlord}"]`).textContent;
        this.view('seed', `种子 ${seedNumber}`, `${name} · ${MAP_NAME_ZH[mapType]}　点击地图查看原图`);
        byId('previous-seed').disabled = index === 0;
        byId('next-seed').disabled = index === this.seeds.length - 1;
        const id = String(seedNumber).padStart(3, '0');
        const original = `assets/pattern-zh-CN/${id}.jpg`;
        const link = byId('seed-image-container');
        link.href = original;
        link.setAttribute('aria-label', `打开种子 ${seedNumber} 原图`);
        const img = byId('seed-image');
        img.alt = `种子 ${seedNumber}，${name}，${MAP_NAME_ZH[mapType]}`;
        this.image.show(img, `assets/previews/seeds/${id}.avif`, original, delay);
    }

    setupPoints() {
        const points = byId('poi-points');
        points.addEventListener('click', event => {
            const button = event.target.closest('.point');
            if (button) this.openMenu(button);
        });
        points.addEventListener('contextmenu', event => {
            event.preventDefault();
            const button = event.target.closest('.point');
            if (button) this.mark(button, 'dot');
        });
        points.addEventListener('mousedown', event => {
            if (event.button !== 1) return;
            event.preventDefault();
            const button = event.target.closest('.point');
            if (button) this.mark(button, 'unknown');
        });
        this.menu.addEventListener('click', event => {
            const button = event.target.closest('[data-type]');
            if (button) this.mark(this.anchor, button.dataset.type);
        });
        document.addEventListener('pointerdown', event => {
            if (!this.menu.contains(event.target)) this.closeMenu();
        });
        this.menu.addEventListener('focusout', event => {
            if (event.relatedTarget && !this.menu.contains(event.relatedTarget)) this.closeMenu();
        });
        window.addEventListener('resize', () => this.closeMenu());
        window.addEventListener('scroll', () => this.closeMenu(), { passive: true });
    }

    showPoints() {
        const sameMap = !byId('map-canvas').hidden && this.displayedMap === this.map;
        if (this.index !== -1) {
            this.grid.children[this.index].removeAttribute('aria-current');
            this.grid.children[this.index].tabIndex = -1;
            this.grid.firstElementChild.tabIndex = 0;
        }
        this.index = -1;
        this.view('points', MAP_NAME_ZH[this.map] + ' · 兴趣点', '点击橙色点标记建筑，右键或再次点开可取消标记。');
        if (!sameMap) {
            this.displayedMap = this.map;
            const original = MAP_IMAGES[this.map];
            const file = original.split('/').pop().replace('.png', '.avif');
            const img = byId('poi-image');
            img.alt = MAP_NAME_ZH[this.map] + '兴趣点底图';
            this.image.show(img, 'assets/previews/maps/' + file, original);
        }

        // 点位与底图共用正方形容器，缩放时始终按原始 768 坐标系定位。
        byId('poi-points').replaceChildren(...POIS_BY_MAP[this.map].map(point => {
            const state = this.states[point.id];
            const button = document.createElement('button');
            button.className = 'point';
            button.dataset.id = point.id;
            button.style.left = (100 * point.x / 768) + '%';
            button.style.top = (100 * point.y / 768) + '%';
            const label = TYPE_INFO[state]?.label || pointLabels[state] || '未标记';
            button.title = `点位 ${point.id} · ${label}`;
            button.setAttribute('aria-label', button.title);
            if (TYPE_INFO[state]) button.append(pointIcon(state, point));
            else if (state) button.textContent = state === 'empty' ? '×' : '?';
            return button;
        }));
    }

    mark(button, type) {
        const id = button.dataset.id;
        if (type === 'dot') delete this.states[id];
        else this.states[id] = type;
        this.filter();
        const target = this.index === -1 ? document.querySelector(`.point[data-id="${id}"]`) : this.toggle;
        target.focus({ preventScroll: true });
    }

    openMenu(anchor) {
        const { id } = anchor.dataset;
        const point = POIS_BY_MAP[this.map].find(p => p.id === Number(id));
        const types = [...point.options, 'empty'];
        if (this.states[id]) types.unshift('dot');
        this.anchor = anchor;
        this.menu.replaceChildren(...types.map(type => {
            const button = document.createElement('button');
            button.className = 'context-menu-item';
            button.dataset.type = type;
            button.setAttribute('aria-pressed', String(this.states[id] === type));
            if (TYPE_INFO[type]) button.append(pointIcon(type, point));
            button.append(TYPE_INFO[type]?.label || pointLabels[type]);
            return button;
        }));
        this.menu.classList.toggle('wide', point.options.length > WIDE_MENU_LIMIT);
        this.menu.hidden = false;
        this.menu.scrollTop = 0;
        const rect = anchor.getBoundingClientRect();
        const left = Math.min(rect.right, window.innerWidth - this.menu.offsetWidth - 8);
        const top = Math.min(rect.top, window.innerHeight - this.menu.offsetHeight - 8);
        this.menu.style.left = Math.max(8, left) + 'px';
        this.menu.style.top = Math.max(8, top) + 'px';
        this.menu.firstElementChild.focus({ preventScroll: true });
    }

    closeMenu(restoreFocus = false) {
        if (this.menu.hidden) return;
        this.menu.hidden = true;
        if (restoreFocus) this.anchor.focus({ preventScroll: true });
    }
}

setupHeader();
try {
    new SeedFilter();
    document.querySelector('.filters').inert = false;
    document.querySelector('main').setAttribute('aria-busy', 'false');
    byId('loading-section').hidden = true;
} catch (error) {
    byId('loading-section').querySelector('span').textContent = '地图数据载入失败。';
    console.error(error);
}
