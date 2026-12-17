(() => {
  const canvas = document.getElementById('meadow-trail');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const sheet = new Image();
  // Source rectangles in meadow.png, in pixels (left, top, width, height).
  const sprites = {
    turtle0: [0, 0, 40, 34],
    windmill: [80, 0, 33, 36],
    flowers: [0, 36, 24, 25],
    cottage: [80, 72, 33, 32],
    butterfly: [80, 36, 18, 15],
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
    brookWidth,
    turtle,
    paths,
    start,
    total,
    height,
    steps;
  let request = 0;
  function measure() {
    width = canvas.clientWidth;
    viewportHeight = canvas.clientHeight;
    // The bridge uses the full gutter. The rest of the trail stays near the edges.
    brookWidth = parseFloat(getComputedStyle(document.body).paddingLeft);
    if (!width || !viewportHeight || !brookWidth) return;
    lane = brookWidth * (width <= 720 ? 0.79 : 0.7);
    rightEdge = width - lane;
    const ratio = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(viewportHeight * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.lineJoin = ctx.lineCap = 'round';
    scale = Math.min(1.13, lane / 190, viewportHeight / 535);
    turtle = Math.min(48, Math.max(24, 74 * scale), lane * 0.6);
    height = viewportHeight + range();
    total = 0;
    steps = [];
    // Mix vertical progress with arc length so the turtle slows into horizontal turns.
    // Each leg uses absolute coordinates in a 200 by 1000 margin.
    function leg(d, x, span = lane) {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      let index = 0;
      const data = d.replace(/[0-9.]+/g, (n) =>
        String(index++ % 2 ? (n * height) / 1000 : x + (n * span) / 200),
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
      leg('M105 0 C108 68 177 72 135 122 S32 160 55 226 Q82 311 200 311', rightEdge),
      leg(
        'M0 311 C67 311 129 340 96 391 C80 416 25 427 46 440 C58 453 102 446 102 459 L102 541 C102 607 124 665 92 729 Q70 779 0 779',
        0,
        brookWidth,
      ),
      leg('M200 779 C62 779 17 824 70 858 S172 897 108 929 Q34 965 74 970', rightEdge),
    ];
    start = steps.find((p) => p.y >= viewportHeight * 0.205).d;
    draw();
  }
  function stamp(key, x, y, size = 1, mirror = false, width = 0) {
    const [sx, sy, sw, sh] = sprites[key];
    const w = Math.round(width || sw * 2 * size),
      h = Math.round((w * sh) / sw);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (mirror) ctx.scale(-1, 1);
    ctx.drawImage(sheet, sx, sy, sw, sh, -Math.round(w / 2), -Math.round(h / 2), w, h);
    ctx.restore();
  }
  function brook(t, traveled) {
    const scale = Math.min(1.13, brookWidth / 190, viewportHeight / 535);
    const waterHeight = Math.min(brookWidth * 0.78, viewportHeight * 0.174, height * 0.082);
    const y = height / 2,
      x = brookWidth * 0.51;
    ctx.save();
    ctx.translate(0, y);
    ctx.scale(brookWidth / 200, waterHeight / 112);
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
    stamp('koi', brookWidth * (0.135 + 0.077 * t), y - waterHeight * 0.065, 0.79 * scale);
    stamp('lily', brookWidth * 0.796, y + waterHeight * 0.082, 0.95 * scale);
    stamp('reeds', brookWidth * 0.26, y - waterHeight * 0.41, 0.9 * scale);
    stamp('butterfly', brookWidth * 0.76, y - waterHeight * 0.66, 0.89 * scale);
    const w = Math.min(brookWidth * 0.38, 70 * scale),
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

    // Continue the scroll progress across the planks at the bridge's scale.
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - w / 2, top, w, waterHeight);
    ctx.clip();
    ctx.strokeStyle = '#9d9362';
    ctx.lineWidth = 5.4 * scale;
    ctx.setLineDash([14 * scale, 14 * scale]);
    ctx.stroke(traveled);
    ctx.restore();
  }
  function draw() {
    const t = reduced.matches ? 1 : clamp(scrollY / range());
    const distance = start + (total - start) * t;
    let i = steps.findIndex((p) => p.d >= distance - 0.001);
    if (i < 0) i = steps.length - 1;
    const tip = steps[i],
      strokeScale = Math.max(0.46, scale);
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
    // The dashes follow the turtle along the pale road.
    for (const part of paths) {
      trace(part, '#f2ecde', 21);
      trace(part, '#fcf9f2', 18);
    }
    ctx.setLineDash([11 * strokeScale, 15 * strokeScale]);
    trace(traveled, '#b8b491', 3.8);
    ctx.setLineDash([]);
    brook(t, traveled);
    function mark(key, right, x, y, size = 1) {
      stamp(key, (right ? rightEdge : 0) + (x * lane) / 200, (y * height) / 1000, size * scale);
    }
    ctx.save();
    ctx.globalAlpha = 0.76;
    mark('windmill', true, 48, 78, 0.87);
    mark('flowers', false, 46, 605, 0.92);
    mark('cottage', true, 161, 967, 0.96);
    ctx.restore();
    // Face the next bend regardless of which way the reader scrolls.
    const facingLeft =
      (tip.y > 0.105 * height && tip.y < 0.196 * height) ||
      (tip.y > 0.366 * height && tip.y < 0.434 * height) ||
      (tip.y > 0.664 * height && tip.y < 0.834 * height) ||
      (tip.y > 0.903 * height && tip.y < 0.963 * height);
    const y = tip.y - turtle * 0.136;
    ctx.globalAlpha = 0.9;
    const crossing =
      Math.min(Math.abs(tip.y - height * 0.311), Math.abs(tip.y - height * 0.779)) < height * 0.035;
    const center = crossing ? tip.x : Math.min(width - turtle / 2, Math.max(turtle / 2, tip.x));
    for (const x of [center, center - width, center + width]) {
      if (x + turtle * 0.5 > 0 && x - turtle * 0.5 < width)
        stamp('turtle0', x, y, 1, facingLeft, turtle);
    }
    ctx.restore();
  }
  function schedule() {
    if (paths && !request) request = requestAnimationFrame(update);
  }
  function update() {
    request = 0;
    draw();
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
