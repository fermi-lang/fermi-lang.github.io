// The light and dark mode switch. Until someone uses it, the site follows the computer's setting.
{
  const root = document.documentElement, button = document.getElementById('theme');
  const system = matchMedia('(prefers-color-scheme: dark)');
  const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : system.matches;
  const label = () => { button.title = isDark() ? 'Switch to light mode' : 'Switch to dark mode'; button.setAttribute('aria-label', button.title); };
  button.addEventListener('click', () => {
    const theme = isDark() ? 'light' : 'dark';
    root.dataset.theme = theme;
    label();
    dispatchEvent(new Event('themechange'));
    try {
      // the same as the computer's setting: follow that again next time
      if ((theme === 'dark') === system.matches) localStorage.removeItem('theme');
      else localStorage.setItem('theme', theme);
    } catch {}
  });
  system.addEventListener('change', () => { label(); dispatchEvent(new Event('themechange')); });
  label();
  button.hidden = false;
}

// Tabs for the examples. Without this script, all examples are shown below each other.
{
  const tabs = [...document.querySelectorAll('[role=tab]')];
  const show = tab => tabs.forEach(t => {
    const on = t === tab;
    t.setAttribute('aria-selected', on);
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  });
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(t));
    t.addEventListener('keydown', e => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      const next = tabs[(i + step + tabs.length) % tabs.length];
      show(next);
      next.focus();
    });
  });
  if (tabs.length) { document.documentElement.classList.add('js'); show(tabs[0]); }

  const toc = document.querySelector('.toc details');
  if (toc && innerWidth <= 900) toc.open = false;
}

// The logo as a small reactor. Lengths are in units of the logo: the F is 444 wide and 560 high.
{
  const canvas = document.getElementById('pile');
  if (canvas) {
    const BRICKS = [[0, 0, 195, 98], [213, 0, 231, 98], [0, 115, 89, 98], [106, 115, 89, 98], [0, 231, 195, 98],
      [0, 346, 89, 98], [106, 346, 89, 98], [0, 462, 195, 98], [213, 231, 142, 98]];
    const URANIUM = 8, FREE_PATH = 62, SPEED = 330, MOST = 90;
    const ctx = canvas.getContext('2d');
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let w, h, scale, left, top, neutrons = [], next = 0, last = 0, visible = true;

    const brickAt = (x, y) => BRICKS.findIndex(b => x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3]);
    const inView = (x, y) => x > -left / scale - 5 && x < (w - left) / scale + 5 && y > -top / scale - 5 && y < (h - top) / scale + 5;

    // Works out the whole path of a neutron: it flies on until it hits something in a brick, or leaves the picture.
    function launch(x, y, angle, hot, born) {
      const path = [[x, y, 0]];
      let far = 0, end = 'out';
      for (let hits = 0; hits < 40;) {
        const step = -Math.log(1 - Math.random()) * FREE_PATH;
        x += Math.cos(angle) * step; y += Math.sin(angle) * step; far += step;
        if (!inView(x, y)) break;
        const brick = brickAt(x, y);
        if (brick < 0) continue;
        path.push([x, y, far]);
        hits++;
        if (brick === URANIUM && Math.random() < .6) { end = 'split'; break; }
        if (Math.random() < .05) { end = 'stop'; break; }
        angle = Math.random() * 2 * Math.PI;
      }
      if (end === 'out') path.push([x, y, far]);
      neutrons.push({ path, far, end, hot, born, done: false });
    }
    const fromRight = t => launch((w - left) / scale, 30 + Math.random() * 500, Math.PI + (Math.random() - .5) * .7, false, t);

    function step(t) {
      if (t > next && neutrons.length < MOST) { fromRight(t); next = t + .28; }
      for (const n of neutrons) {
        if (n.done || (t - n.born) * SPEED < n.far) continue;
        n.done = t;
        const [x, y] = n.path[n.path.length - 1];
        if (n.end === 'split' && neutrons.length < MOST)
          for (let i = Math.random() < .5 ? 2 : 3; i--;) launch(x, y, Math.random() * 2 * Math.PI, true, t);
      }
      neutrons = neutrons.filter(n => !n.done || t - n.done < 2.2);
    }

    function draw(t) {
      const css = getComputedStyle(canvas), ink = css.color;
      const ratio = canvas.width / w;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.translate(left, top); ctx.scale(scale, scale);
      BRICKS.forEach((b, i) => { ctx.fillStyle = i === URANIUM ? '#ff5a1f' : ink; ctx.fillRect(...b); });
      ctx.lineWidth = 1.7 / scale; ctx.lineJoin = 'round';
      for (const n of neutrons) {
        const flown = Math.min((t - n.born) * SPEED, n.far);
        ctx.globalAlpha = n.done ? Math.max(0, 1 - (t - n.done) / 2.2) : 1;
        ctx.strokeStyle = ctx.fillStyle = n.hot ? '#ff5a1f' : '#8d96a0';
        ctx.beginPath();
        let [x, y] = n.path[0];
        ctx.moveTo(x, y);
        for (let i = 1; i < n.path.length; i++) {
          const a = n.path[i - 1], b = n.path[i], part = Math.min(1, (flown - a[2]) / (b[2] - a[2] || 1));
          x = a[0] + (b[0] - a[0]) * part; y = a[1] + (b[1] - a[1]) * part;
          ctx.lineTo(x, y);
          if (part < 1) break;
        }
        ctx.stroke();
        if (!n.done || n.end === 'stop') { ctx.beginPath(); ctx.arc(x, y, 4.2 / scale, 0, 7); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
      // the tracks fade out towards the text
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const fade = ctx.createLinearGradient(0, 0, w * .16, 0);
      fade.addColorStop(0, '#000'); fade.addColorStop(1, 'transparent');
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = fade; ctx.fillRect(0, 0, w * .16, h);
      ctx.globalCompositeOperation = 'source-over';
    }

    let clock = 0;
    const run = seconds => { for (let i = 0; i < seconds * 30; i++) step(clock += 1 / 30); };
    function size() {
      const box = canvas.getBoundingClientRect(), ratio = Math.min(devicePixelRatio || 1, 2);
      if (!box.width || (w === box.width && h === box.height)) return;
      w = box.width; h = box.height;
      canvas.width = w * ratio; canvas.height = h * ratio;
      scale = Math.min(h * .86 / 560, w * .62 / 444);
      left = (w - 444 * scale) * .46; top = (h - 560 * scale) / 2;
      neutrons = []; next = clock;
      run(5);
      draw(clock);
    }
    function frame(now) {
      const dt = Math.min((now - last) / 1000, .05);
      last = now;
      if (visible && !still.matches) { step(clock += dt); draw(clock); }
      requestAnimationFrame(frame);
    }
    addEventListener('themechange', () => draw(clock));
    const resized = new ResizeObserver(size);
    resized.observe(canvas);
    const seen = new IntersectionObserver(list => { visible = list[0].isIntersecting; });
    seen.observe(canvas);
    size();
    requestAnimationFrame(frame);
  }
}
