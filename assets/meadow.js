(() => {
  const canvas = document.getElementById('meadow-trail');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const sheet = new Image();
  // Source rectangles in meadow.png, in pixels (left, top, width, height).
  const sprites = {
    turtle0: [0, 0, 40, 34],
    turtle1: [40, 0, 40, 34],
    windmill: [80, 0, 33, 36],
    fence: [120, 0, 36, 18],
    flowers: [0, 36, 24, 25],
    appleTree: [40, 36, 29, 32],
    butterfly: [80, 36, 18, 15],
    mushroom: [120, 36, 27, 20],
    tulips: [0, 72, 26, 27],
    hill: [40, 72, 34, 34],
    cottage: [80, 72, 33, 32],
    koi: [120, 72, 27, 15],
    lily: [0, 108, 28, 20],
    reeds: [40, 108, 24, 26],
  };
  const clamp = (t) => Math.max(0, Math.min(1, t));
  const range = () => Math.max(1, document.documentElement.scrollHeight - innerHeight);
  let width,
    viewportHeight,
    lane,
    rightEdge,
    scale,
    waterHeight,
    plankWidth,
    turtle,
    paths,
    start,
    total,
    height,
    steps;
  let fraction = 0,
    direction = 1,
    request = 0,
    last = 0;
  function measure() {
    width = canvas.clientWidth;
    viewportHeight = canvas.clientHeight;
    lane = parseFloat(getComputedStyle(document.body).paddingLeft);
    if (!width || !viewportHeight || !lane) return;
    rightEdge = width - lane;
    const ratio = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(viewportHeight * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.lineJoin = ctx.lineCap = 'round';
    scale = Math.min(1.13, lane / 190, viewportHeight / 535);
    waterHeight = Math.min(lane * 0.78, viewportHeight * 0.174);
    plankWidth = Math.min(lane * 0.38, 70 * scale);
    turtle = Math.min(78, Math.max(34, 80 * scale), lane * 0.65);
    height = viewportHeight + range();
    total = 0;
    steps = [];
    // Mix vertical progress with arc length so the turtle slows into horizontal turns.
    // Each leg uses absolute coordinates in a 200 by 1000 margin.
    function leg(d, x) {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      let index = 0;
      const data = d.replace(/[0-9.]+/g, (n) =>
        String(index++ % 2 ? (n * height) / 1000 : x + (n * lane) / 200),
      );
      path.setAttribute('d', data);
      const length = path.getTotalLength();
      const count = Math.ceil(length / 2);
      for (let i = 0; i <= count; i++) {
        const arc = (length * i) / count,
          p = path.getPointAtLength(arc);
        const prev = steps.at(-1);
        if (i) total += (0.32 * length) / count + 0.68 * (p.y - prev.y);
        steps.push({ x: p.x, y: p.y, d: total, cut: i === 0 });
      }
      return new Path2D(data);
    }
    paths = [
      leg(
        'M95 0 C95 50 178 48 152 90 C129 127 24 98 44 162 C62 211 185 172 153 236 C137 270 44 250 49 291 Q54 325 200 325',
        rightEdge,
      ),
      leg(
        'M0 325 C98 325 175 345 151 383 C128 419 21 397 46 440 C56 457 102 446 102 464 L102 536 C102 564 183 549 157 591 C133 625 28 598 46 642 Q54 670 0 670',
        0,
      ),
      leg(
        'M200 670 C117 670 24 679 48 738 C67 784 173 744 154 804 C143 842 57 815 45 855 C33 894 138 856 134 900 C131 934 44 916 44 950 Q44 970 73 970',
        rightEdge,
      ),
    ];
    start = steps.find((p) => p.y >= viewportHeight * 0.205).d;
    fraction = clamp(scrollY / range());
    draw();
  }
  function stamp(key, x, y, size = 1, mirror = false, width = 0) {
    const [sx, sy, sw, sh] = sprites[key];
    const w = Math.round(width || sw * 2 * scale * size),
      h = Math.round((w * sh) / sw);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (mirror) ctx.scale(-1, 1);
    ctx.drawImage(sheet, sx, sy, sw, sh, -Math.round(w / 2), -Math.round(h / 2), w, h);
    ctx.restore();
  }
  function brook(t) {
    const y = height / 2,
      x = lane * 0.51;
    ctx.save();
    ctx.translate(0, y);
    ctx.scale(lane / 200, waterHeight / 112);
    // The brook widens into a pool on the far side of the bridge.
    const bank = new Path2D(
      'M-10 -48 C40 -48 51 -21 95 -31 S158 -54 184 -23 C205 11 175 49 136 39 C96 28 64 44 26 28 Q9 20 -10 20 Z',
    );
    ctx.fillStyle = '#c7e5df';
    ctx.fill(bank);
    ctx.strokeStyle = '#e4efd6';
    ctx.lineWidth = 11;
    ctx.stroke(bank);
    ctx.strokeStyle = '#a9cfc3';
    ctx.lineWidth = 2;
    ctx.stroke(bank);
    ctx.strokeStyle = '#f6fffc';
    ctx.lineWidth = 2.6;
    ctx.stroke(
      new Path2D(
        'M5 -29 Q17 -28 25 -24 M19 7 Q28 11 40 11 M47 19 l14 2 M135 -23 q15 -6 24 0 M157 24 q8 0 13 -5',
      ),
    );
    ctx.restore();
    stamp('koi', lane * (0.135 + 0.077 * t), y - waterHeight * 0.065, 0.79);
    stamp('lily', lane * 0.796, y + waterHeight * 0.082, 0.95);
    stamp('reeds', lane * 0.26, y - waterHeight * 0.41, 0.9);
    const w = plankWidth,
      top = y - waterHeight / 2;
    const count = Math.min(11, Math.max(6, Math.round(waterHeight / (12 * scale))));
    const step = waterHeight / count;
    function rect(a, b, c, d, color) {
      ctx.fillStyle = color;
      ctx.fillRect(a, b, c, d);
    }
    rect(x - w * 0.46, top + 2, w * 0.92, waterHeight + 1, '#866d4b');
    for (let j = 0; j < count; j++) {
      const a = x - w / 2 + Math.sin(j * 2) * 1.55 * scale,
        b = top + j * step;
      rect(a, b, w, step + 0.7, '#886f4b');
      rect(
        a + 2 * scale,
        b + 1.4 * scale,
        w - 4 * scale,
        step - 1.6 * scale,
        j % 3 ? '#dab47c' : '#e7c28d',
      );
      rect(a + 2 * scale, b + 1.4 * scale, w - 4 * scale, 2 * scale, '#fae1aa');
      for (const p of [0.09, 0.86]) rect(a + p * w, b + step * 0.44, 3 * scale, 3 * scale, '#896e47');
    }
  }
  function draw() {
    const still = reduced.matches,
      t = still ? 1 : fraction;
    const distance = start + (total - start) * t;
    let i = steps.findIndex((p) => p.d >= distance - 0.001);
    if (i < 0) i = steps.length - 1;
    const tip = steps[i],
      strokeScale = Math.max(0.46, scale),
      dash = 14 * strokeScale;
    ctx.clearRect(0, 0, width, viewportHeight);
    ctx.save();
    ctx.translate(0, -scrollY);
    const traveled = new Path2D();
    for (let j = 0; j <= i; j++) {
      const p = steps[j];
      if (p.cut) traveled.moveTo(p.x, p.y);
      else traveled.lineTo(p.x, p.y);
    }
    function trace(path, ink, width) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = width * strokeScale;
      ctx.stroke(path);
    }
    // A faint country lane comes into view ahead of the turtle. Its dashes fill in behind.
    for (const part of paths) {
      trace(part, '#f1ebd7', 33);
      trace(part, '#fcf8ed', 29);
    }
    trace(traveled, '#e4d9b9', 33);
    trace(traveled, '#faf3e0', 29);
    brook(t);
    ctx.setLineDash([dash, dash]);
    trace(traveled, '#9d9362', 5.4);
    ctx.setLineDash([]);
    function mark(key, right, x, y, size = 1) {
      stamp(key, (right ? rightEdge : 0) + (x * lane) / 200, (y * height) / 1000, size);
    }
    mark('windmill', true, 46, 61);
    mark('fence', true, 150, 149, 0.91);
    mark('flowers', true, 51, 229, 0.96);
    mark('appleTree', false, 48, 381);
    mark('butterfly', false, 152, 450, 0.89);
    mark('mushroom', false, 45, 565);
    mark('tulips', false, 130, 651, 0.9);
    mark('hill', true, 143, 724, 0.94);
    mark('fence', true, 46, 800, 0.9);
    mark('flowers', true, 158, 845, 0.86);
    mark('cottage', true, 163, 966);
    const back = steps[Math.max(i - 4, 0)],
      ahead = steps[Math.min(i + 4, steps.length - 1)];
    const dx = Math.abs(ahead.x - back.x) > width / 2 ? (tip.y < height / 2 ? 1 : -1) : ahead.x - back.x;
    const facingLeft = (Math.abs(dx) < 0.1 ? tip.y > height / 2 : dx < 0) !== (direction < 0 && !still);
    const stride = distance / (15 * strokeScale),
      frame = still ? 0 : Math.floor(stride) % 2;
    const y = tip.y - turtle * 0.136 + (still ? 0 : Math.sin(Math.PI * stride) * 1.6 * strokeScale);
    const crossing =
      Math.min(Math.abs(tip.y - height * 0.325), Math.abs(tip.y - height * 0.67)) < height * 0.035;
    const center = crossing ? tip.x : Math.min(width - turtle / 2, Math.max(turtle / 2, tip.x));
    for (const x of [center, center - width, center + width]) {
      if (x + turtle * 0.5 > 0 && x - turtle * 0.5 < width)
        stamp('turtle' + frame, x, y, 1, facingLeft, turtle);
    }
    ctx.restore();
  }
  function schedule() {
    if (paths && !request) request = requestAnimationFrame(update);
  }
  function update(now) {
    request = 0;
    const target = clamp(scrollY / range()),
      diff = target - fraction;
    if (Math.abs(diff) > 0.0003) direction = Math.sign(diff);
    fraction =
      Math.abs(diff) < 0.0003 || reduced.matches
        ? target
        : fraction + diff * (1 - Math.exp(-Math.min(50, now - last) / 53));
    last = now;
    draw();
    if (target !== fraction) schedule();
  }
  // Load the decoration independently so the rest of the page stays usable.
  sheet.onload = () => {
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('pageshow', schedule);
    window.addEventListener('scroll', schedule, { passive: true });
    reduced.addEventListener('change', schedule);
    new ResizeObserver(() => {
      if (height !== canvas.clientHeight + range()) measure();
    }).observe(document.body);
  };
  sheet.src = 'assets/meadow.png';
})();
