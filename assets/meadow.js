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
    lotus: [64, 108, 28, 24],
    reeds: [40, 108, 24, 26],
    tower: [160, 0, 33, 36],
    sails: [196, 0, 33, 31],
    swimming: [160, 72, 27, 15],
    door: [0, 144, 33, 32],
    bloom: [0, 179, 34, 39],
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
  let trailOffset = scrollY;
  let position;
  const sampleSpacing = 2; // CSS pixels along the path
  const fullTripMs = 2400;
  const easeMs = 95;
  let butterfly, flight;
  const targets = new Map();
  let pointerY;
  let hovered = null,
    lastFrame = 0;
  let spin = 0,
    speed = 0,
    door = 0,
    bloom = 0,
    lotus = 0,
    ripple = 1,
    swim = 0,
    hideUntil = 0;
  const lightbox = document.getElementById('lightbox');
  const flightDuration = 1150;

  function measure() {
    clearHover();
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
      const count = Math.ceil(length / sampleSpacing);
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
        'M0 311 C67 311 129 365 96 445 C80 479 25 487 46 500 C58 513 102 506 102 519 L102 601 C102 648 124 696 92 743 Q70 779 0 779',
        0,
        brookWidth,
      ),
      leg('M200 779 C62 779 17 824 70 858 S172 897 108 929 Q34 965 74 970', rightEdge),
    ];
    start = steps.find((p) => p.y >= viewportHeight * 0.205).d;
    // A resize (including a mobile toolbar change) should preserve an in-progress trip.
    position = indexAt(clamp(trailOffset / range()));
    draw();
  }
  function stamp(key, x, y, size = 1, mirror = false, width = 0, frame = 0) {
    const [sx, sy, sw, sh] = sprites[key];
    const w = Math.round(width || sw * 2 * size),
      h = Math.round((w * sh) / sw);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (mirror) ctx.scale(-1, 1);
    ctx.drawImage(sheet, sx + frame * sw, sy, sw, sh, -Math.round(w / 2), -Math.round(h / 2), w, h);
    ctx.restore();
  }

  // Keep the canvas click-through and use the same positions for drawing and hit testing.
  function target(key, x, y, size) {
    const [, , w, h] = sprites[key];
    targets.set(key, { x, y, rx: w * size + 4, ry: h * size + 4 });
  }

  function clearHover() {
    if (hovered) {
      hovered = null;
      schedule();
    }
  }

  function hover(event) {
    if (event.pointerType === 'touch' || event.buttons || reduced.matches || lightbox.open) {
      clearHover();
      return;
    }
    pointerY = event.clientY;
    let next = null;
    for (const [key, spot] of targets) {
      const dy = event.clientY + trailOffset - spot.y;
      const growth = key === 'flowers' ? spot.ry * bloom : key === 'lily' ? spot.ry * lotus * 0.4 : 0;
      if (
        Math.abs(event.clientX - spot.x) <= spot.rx + growth * 0.3 &&
        dy >= -spot.ry - growth &&
        dy <= spot.ry
      ) {
        next = key;
        break;
      }
    }
    if (next === hovered) return;
    hovered = next;
    if (next === 'lily') ripple = 0;
    if (next === 'koi') hideUntil = performance.now() + 950;
    if (next === 'butterfly' && !flight) {
      const { y } = butterfly;
      const trip = { start: performance.now(), screenY: y - trailOffset };
      flight = trip;
      // Sleep while offscreen, then fade back in at the bridge.
      setTimeout(() => {
        if (flight !== trip) return;
        trip.returnAt = performance.now();
        schedule();
      }, flightDuration + 2500);
    }
    schedule();
  }

  function animateLandmarks(now, dt) {
    function advance(value, active, duration) {
      const next = clamp(value + (active ? dt : -dt) / duration);
      if (next !== value) schedule();
      return next;
    }
    speed = advance(speed, hovered === 'windmill', 260);
    if (speed) {
      spin = (spin + (dt * speed * Math.PI) / 1600) % (2 * Math.PI);
      schedule();
    }
    door = advance(door, hovered === 'cottage', 360);
    bloom = advance(bloom, hovered === 'flowers', 580);
    lotus = advance(lotus, hovered === 'lily', 560);
    ripple = advance(ripple, true, 1050);
    const hiding = hovered === 'koi' || now < hideUntil;
    swim = advance(swim, hiding, hiding ? 520 : 740);
    if (swim === 1 && hovered !== 'koi' && hiding) schedule();
  }

  function drawMill(x, y, size) {
    if (!spin) {
      stamp('windmill', x, y, size);
      return;
    }
    stamp('tower', x, y, size);
    // Rotate just the four blades around their shared wooden hub.
    const w = Math.round(33 * 2 * size);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y) - (w * 2.5) / 33);
    ctx.rotate(spin);
    ctx.drawImage(sheet, ...sprites.sails, -w / 2, (-w * 15.5) / 33, w, (w * 31) / 33);
    ctx.restore();
  }

  function drawButterfly() {
    const { x, y, size } = butterfly;
    ctx.save();
    if (flight && !reduced.matches) {
      const elapsed = performance.now() - flight.start;
      const t = elapsed / flightDuration;
      if (t < 1) {
        // Lift off in two shallow arcs, independent of any scrolling during flight.
        const drift = Math.sin(t * Math.PI * 3) * size * 0.48 * (1 - t);
        const lift = size * (4.2 * t + 0.46 * Math.sin(t * Math.PI * 4));
        ctx.translate(x - (x + size) * t ** 1.35 + drift, flight.screenY + trailOffset - lift);
        ctx.rotate(-0.65 * Math.sin(t * Math.PI * 0.7));
        const flap = Math.sin(t * Math.PI * 6) ** 2;
        ctx.scale(1 - 0.65 * flap, 1);
        stamp('butterfly', 0, 0, 1, false, size);
        ctx.restore();
        schedule();
        return;
      }
      if (!flight.returnAt) {
        ctx.restore();
        return;
      }
      ctx.globalAlpha = clamp((performance.now() - flight.returnAt) / 320);
      if (ctx.globalAlpha === 1) flight = null;
      else schedule();
    } else {
      flight = null;
    }
    stamp('butterfly', x, y, 1, false, size);
    ctx.restore();
  }

  function brook(t, traveled) {
    const scale = Math.min(1.13, brookWidth / 190, viewportHeight / 535);
    const waterHeight = Math.min(brookWidth * 0.78, viewportHeight * 0.174, height * 0.082);
    const y = height * 0.56,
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
    if (ripple < 1) {
      // Keep the expanding rings on the water and behind the bridge and lily pad.
      ctx.clip(bank);
      for (const delay of [0, 0.22]) {
        const p = (ripple - delay) / 0.78;
        if (p <= 0 || p >= 1) continue;
        ctx.globalAlpha = 0.92 * Math.sin(Math.PI * p);
        ctx.strokeStyle = '#fffef3';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(159, 17, 19 + p * 36, 6 + p * 17, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
    // The koi keeps its original hover area while it hides behind the planks.
    const fishX = brookWidth * (0.135 + 0.077 * t);
    const fishY = y - waterHeight * 0.065;
    target('koi', fishX, fishY, 0.79 * scale);
    if (swim < 1) {
      const progress = swim * swim * (3 - 2 * swim);
      const tail = Math.sin(swim * Math.PI * 6);
      const moving = Math.abs(tail) > 0.45;
      const returning = swim > 0 && hovered !== 'koi' && performance.now() >= hideUntil;
      stamp(
        moving ? 'swimming' : 'koi',
        fishX + (x - fishX) * progress,
        fishY + waterHeight * 0.06 * Math.sin(progress * Math.PI),
        0.79 * scale,
        returning,
        0,
        tail > 0 && moving ? 1 : 0,
      );
    }
    const lotusX = brookWidth * 0.796;
    const lotusY = y + waterHeight * 0.082;
    const lotusScale = 0.95 * scale;
    target('lily', lotusX, lotusY, lotusScale);
    const frame = Math.round(lotus * 6);
    if (frame) {
      // Extra pixels at the top let the petals unfold without shifting the pad.
      stamp('lotus', lotusX, lotusY - 4 * lotusScale, lotusScale, false, 0, frame - 1);
    } else {
      stamp('lily', lotusX, lotusY, lotusScale);
    }
    stamp('reeds', brookWidth * 0.26, y - waterHeight * 0.41, 0.9 * scale);
    butterfly = {
      x: brookWidth * 0.76,
      y: y - waterHeight * 0.66,
      size: sprites.butterfly[2] * 2 * 0.89 * scale,
    };
    target('butterfly', butterfly.x, butterfly.y, 0.89 * scale);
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
  function indexAt(progress) {
    const distance = start + (total - start) * progress;
    const index = steps.findIndex((p) => p.d >= distance - 0.001);
    return index < 0 ? steps.length - 1 : index;
  }

  function advanceTrail(dt) {
    const scrollRange = range();
    const progress = clamp(scrollY / scrollRange);
    const goal = indexAt(progress);
    const remaining = goal - position;
    if (reduced.matches || Math.abs(remaining) < 0.5) {
      position = goal;
      trailOffset = scrollY;
      return;
    }

    // Samples are evenly spaced along the curves. Cap their rate on fast swipes,
    // and ease into the latest target so reversing direction never queues a replay.
    const limit = steps.length * dt / fullTripMs;
    const ease = Math.abs(remaining) * (1 - Math.exp(-dt / easeMs));
    position += Math.sign(remaining) * Math.min(limit, ease);

    // Move the margins with the turtle so a page jump cannot leave it offscreen.
    const i = Math.floor(position);
    const distance = steps[i].d + (steps[i + 1].d - steps[i].d) * (position - i);
    trailOffset = scrollRange * clamp((distance - start) / (total - start));
    schedule();
  }

  function draw() {
    const now = performance.now();
    const dt = Math.min(40, now - lastFrame);
    lastFrame = now;
    advanceTrail(dt);
    // A landmark can glide past a stationary pointer after a fast scroll.
    if (hovered) {
      const spot = targets.get(hovered);
      if (Math.abs(pointerY + trailOffset - spot.y) > spot.ry * 2) clearHover();
    }
    animateLandmarks(now, dt);
    const t = reduced.matches ? 1 : clamp(trailOffset / range());
    const i = reduced.matches ? steps.length - 1 : Math.round(position);
    const tip = steps[i],
      strokeScale = Math.max(0.46, scale);
    ctx.clearRect(0, 0, width, viewportHeight);
    ctx.save();
    ctx.translate(0, -trailOffset);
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
    drawButterfly();
    function mark(key, right, x, y, size = 1) {
      const px = (right ? rightEdge : 0) + (x * lane) / 200;
      const py = (y * height) / 1000;
      const factor = size * scale;
      target(key, px, py, factor);
      const frame = Math.round((key === 'flowers' ? bloom : door) * 7);
      if (key === 'windmill') drawMill(px, py, factor);
      else if (!frame) stamp(key, px, py, factor);
      else if (key === 'cottage') stamp('door', px, py, factor, false, 0, frame - 1);
      else stamp('bloom', px, py - 6 * factor, factor, false, 0, frame - 1);
    }
    ctx.save();
    ctx.globalAlpha = 0.76;
    mark('windmill', true, 48, 78, 0.87);
    mark('flowers', false, 46, 665, 0.92);
    mark('cottage', true, 161, 967, 0.96);
    ctx.restore();
    // Face the next bend regardless of which way the reader scrolls.
    const facingLeft =
      (tip.y > 0.105 * height && tip.y < 0.196 * height) ||
      (tip.y > 0.401 * height && tip.y < 0.494 * height) ||
      (tip.y > 0.686 * height && tip.y < 0.834 * height) ||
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
    trailOffset = scrollY;
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('pageshow', schedule);
    window.addEventListener(
      'scroll',
      () => {
        clearHover();
        schedule();
      },
      { passive: true },
    );
    window.addEventListener('pointermove', hover, { passive: true });
    document.addEventListener('pointerleave', clearHover);
    window.addEventListener('blur', clearHover);
    lightbox.addEventListener('beforetoggle', clearHover);
    reduced.addEventListener('change', () => {
      clearHover();
      speed = spin = door = bloom = lotus = swim = hideUntil = 0;
      ripple = 1;
      flight = null;
      schedule();
    });
    new ResizeObserver(() => {
      if (height !== canvas.clientHeight + range()) measure();
    }).observe(document.body);
  };
  sheet.src = 'assets/meadow.png?v=meadow-hover';
})();
