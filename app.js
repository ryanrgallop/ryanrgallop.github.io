(function () {
  let projects = [];
  let activeFilter = "all";

  const workGrid = document.getElementById("workGrid");
  const notesGrid = document.getElementById("notesGrid");

  function setTitleContent(el, title) {
    const match = /^(.*?)(\s*\([^)]+\))$/.exec(title);
    if (!match) {
      el.textContent = title;
      return;
    }
    el.append(document.createTextNode(match[1]));
    const span = document.createElement("span");
    span.className = "nowrap";
    span.textContent = match[2];
    el.append(span);
  }

  function renderWork(filter) {
    if (!workGrid || !projects.length) return;
    activeFilter = filter;
    const items = filter === "all" ? projects : projects.filter((p) => p.category === filter);
    workGrid.textContent = "";

    items.forEach((p, idx) => {
      const isFeat = filter === "all" && p.featured && idx === 0;
      const article = document.createElement("article");
      article.className = isFeat ? "work-card work-card--featured" : "work-card";

      const media = document.createElement("div");
      media.className = "work-media";
      const img = document.createElement("img");
      img.src = p.image;
      img.alt = p.alt;
      img.loading = "lazy";
      media.append(img);

      const body = document.createElement("div");
      body.className = "work-body";

      const meta = document.createElement("div");
      meta.className = "work-meta-row";
      const cat = document.createElement("span");
      cat.textContent = p.categoryLabel;
      meta.append(cat);

      const h3 = document.createElement("h3");
      h3.className = "work-title";
      setTitleContent(h3, p.title);

      const summary = document.createElement("p");
      summary.className = "work-summary";
      summary.textContent = p.summary;

      const foot = document.createElement("div");
      foot.className = "work-foot";

      const tagRow = document.createElement("div");
      tagRow.className = "tag-row";
      (p.tags || []).forEach((t) => {
        const tag = document.createElement("span");
        tag.className = "tag";
        tag.textContent = t;
        tagRow.append(tag);
      });

      const link = document.createElement("a");
      link.className = "work-link";
      link.href = p.href;
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = p.linkLabel;

      foot.append(tagRow, link);
      body.append(meta, h3, summary, foot);
      article.append(media, body);
      workGrid.append(article);
    });
  }

  function renderNotes(notes) {
    if (!notesGrid || !notes.length) return;
    notesGrid.textContent = "";

    notes.forEach((n) => {
      const card = document.createElement("a");
      card.className = "note-card";
      card.href = n.href;
      card.target = "_blank";
      card.rel = "noopener";

      const top = document.createElement("div");
      top.className = "note-card-top";

      const date = document.createElement("span");
      date.className = "note-date";
      date.textContent = n.date;

      const h3 = document.createElement("h3");
      h3.textContent = n.title;

      const p = document.createElement("p");
      p.textContent = n.summary;

      top.append(date, h3, p);

      const read = document.createElement("span");
      read.className = "note-read";
      read.textContent = "Read Market Note ↗";

      card.append(top, read);
      notesGrid.append(card);
    });
  }

  document.querySelectorAll(".filter-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".filter-pill").forEach((b) => b.setAttribute("aria-pressed", "false"));
      btn.setAttribute("aria-pressed", "true");
      renderWork(btn.dataset.filter);
    });
  });

  fetch("data/projects.json")
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.statusText))))
    .then((data) => {
      if (Array.isArray(data) && data.length) {
        projects = data;
        renderWork(activeFilter);
      }
    })
    .catch(() => {});

  fetch("data/notes.json")
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.statusText))))
    .then((data) => {
      if (Array.isArray(data) && data.length) {
        renderNotes(data);
      }
    })
    .catch(() => {});

  const topbar = document.getElementById("topbar");
  if (topbar) {
    const syncTopbar = () => topbar.classList.toggle("scrolled", window.scrollY > 24);
    syncTopbar();
    window.addEventListener("scroll", syncTopbar, { passive: true });
  }

  const form = document.getElementById("contactForm");
  const statusEl = document.getElementById("formStatus");
  if (form && statusEl) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const submitBtn = form.querySelector('button[type="submit"]');
      statusEl.className = "form-status";
      statusEl.textContent = "Sending...";
      if (submitBtn) submitBtn.disabled = true;

      try {
        const res = await fetch(form.action, {
          method: "POST",
          body: new FormData(form),
          headers: { Accept: "application/json" }
        });

        if (res.ok) {
          form.reset();
          statusEl.textContent = "Message sent. Thanks for reaching out.";
        } else {
          const data = await res.json().catch(() => null);
          const msg = data && Array.isArray(data.errors) && data.errors.length
            ? data.errors.map((err) => err.message).join(" ")
            : "Could not send right now. Email ryan.gallop@reinventing.dev directly.";
          statusEl.className = "form-status form-status--error";
          statusEl.textContent = msg;
        }
      } catch {
        statusEl.className = "form-status form-status--error";
        statusEl.textContent = "Network error. Email ryan.gallop@reinventing.dev directly.";
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  const canvas = document.getElementById("glHorizon");
  if (!canvas) return;
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const vsSource = `
    attribute vec2 aPos;
    void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
  `;

  const fsSource = `
    precision highp float;
    uniform vec2 uRes;
    uniform float uTime;
    uniform vec2 uMouse;
    uniform vec2 uCursor;
    uniform float uHover;
    uniform float uScroll;

    float hash(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 34.5);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p *= 2.02;
        a *= 0.5;
      }
      return v;
    }

    float sdSegment(vec2 p, vec2 a, vec2 b) {
      vec2 pa = p - a;
      vec2 ba = b - a;
      float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.00001), 0.0, 1.0);
      return length(pa - ba * h);
    }

    float simplePier(vec2 p, float horizon, float xTip) {
      float deckY = horizon + 0.036;
      float m = 0.0;
      if (p.x >= xTip) {
        if (abs(p.y - deckY) < 0.0068) m = 1.0;
        if (abs(p.y - (deckY + 0.0115)) < 0.0017) m = max(m, 0.78);
        if (p.y <= deckY && p.y >= horizon - 0.004) {
          float dx = p.x - xTip;
          if (dx < 0.008) m = 1.0;
          float cell = abs(fract(dx * 13.5) - 0.5);
          if (cell < 0.075) m = 1.0;
        }
      }
      return m;
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / uRes;
      float aspect = uRes.x / max(uRes.y, 1.0);
      vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

      float portrait = clamp((1.05 - aspect) / 0.58, 0.0, 1.0);
      float sceneScale = mix(1.0, clamp(aspect * 1.18, 0.54, 0.88), portrait);

      vec2 cam = (uMouse - 0.5) * vec2(0.08 * (1.0 - portrait * 0.5), 0.03 * (1.0 - portrait * 0.5));
      float horizon = mix(-0.115, 0.065, portrait) - cam.y * 0.4 - uScroll * 0.045;

      vec3 skyTop = vec3(0.035, 0.072, 0.135);
      vec3 skyMid = vec3(0.095, 0.175, 0.275);
      vec3 skyBand = vec3(0.270, 0.315, 0.375);
      vec3 skyLow = vec3(0.640, 0.430, 0.310);
      vec3 skyGlow = vec3(0.960, 0.710, 0.420);

      float skyT = clamp((p.y - horizon) * mix(1.55, 2.25, portrait), 0.0, 1.0);
      vec3 col = mix(skyLow, skyBand, smoothstep(0.0, 0.24, skyT));
      col = mix(col, skyMid, smoothstep(0.18, 0.54, skyT));
      col = mix(col, skyTop, smoothstep(0.46, 0.96, skyT));
      col += skyGlow * exp(-abs(p.y - horizon) * 10.5) * 0.34;

      float sunX = mix(-0.34 * min(aspect, 1.45), -0.22 * aspect, portrait);
      vec2 sunPos = vec2(sunX - cam.x * 0.28, horizon + (0.088 - uScroll * 0.038) * sceneScale);
      float sunR = 0.145 * sceneScale;

      if (p.y > horizon + 0.12) {
        vec2 starUv = vec2(uv.x, uv.y + uScroll * 0.06);
        vec2 cell = floor(starUv * vec2(120.0, 72.0));
        float r = hash(cell);
        if (r > 0.993) {
          vec2 off = fract(starUv * vec2(120.0, 72.0)) - 0.5;
          float st = smoothstep(0.22, 0.02, length(off));
          float tw = 0.68 + 0.32 * sin(uTime * 1.6 + r * 55.0);
          col += vec3(0.9, 0.92, 0.96) * st * tw * smoothstep(horizon + 0.12, 0.45, p.y) * 0.48;
        }
      }

      if (p.y > horizon) {
        float gridFadeY = smoothstep(horizon + 0.015, horizon + 0.20, p.y)
                        * smoothstep(0.54, 0.16, p.y);
        vec2 curP = (vec2(uCursor.x, 1.0 - uCursor.y) - 0.5) * vec2(aspect, 1.0);

        vec2 dSun = p - sunPos;
        float rSun = length(dSun);
        float sunLens = (0.055 * sceneScale) * exp(-pow(rSun / (0.30 * sceneScale), 2.0)) / (rSun + 0.14 * sceneScale);
        vec2 warpSun = dSun * sunLens;

        vec2 dCur = p - curP;
        float rCur = length(dCur);
        float curLens = uHover * (0.020 * sceneScale) * exp(-pow(rCur / (0.25 * sceneScale), 2.0)) / (rCur + 0.14 * sceneScale);
        vec2 warpCur = dCur * curLens;

        vec2 drift = vec2(uTime * 0.0045, uTime * 0.0018) * sceneScale;
        vec2 gp = p - warpSun - warpCur - drift + vec2(0.0, uScroll * 0.11);
        float spacing = 0.088 * sceneScale;
        vec2 f = abs(fract(gp / spacing + 0.5) - 0.5) * spacing;
        float lw = 0.00115 * sceneScale;
        float gridLine = max(
          smoothstep(lw * 1.45, lw * 0.25, f.x),
          smoothstep(lw * 1.45, lw * 0.25, f.y)
        );

        float sunCatch = exp(-pow(rSun / (0.44 * sceneScale), 2.0));
        float curCatch = uHover * exp(-pow(rCur / (0.26 * sceneScale), 2.0));
        vec3 gridCol = mix(vec3(0.58, 0.76, 0.88), vec3(0.96, 0.78, 0.50), sunCatch * 0.72);
        gridCol = mix(gridCol, vec3(0.76, 0.88, 0.96), curCatch * 0.38);

        float alpha = (0.060 + sunCatch * 0.072 + curCatch * 0.045) * gridFadeY;
        float outsideCore = smoothstep(sunR * 0.88, sunR * 1.18, rSun);
        col += gridCol * gridLine * alpha * outsideCore;
      }

      float rInner = 0.344 * sceneScale;
      float rOuter = 0.569 * sceneScale;
      float rot = 0.24 + uTime * 0.075;
      float sunDist = length(p - sunPos);

      col += vec3(0.960, 0.740, 0.440) * exp(-sunDist * (3.8 / sceneScale)) * 0.42;
      col += vec3(0.820, 0.480, 0.300) * exp(-sunDist * (1.9 / sceneScale)) * 0.22;

      if (p.y >= horizon && sunDist < rOuter + 0.11 * sceneScale) {
        float innerSpokeAcc = 0.0;
        float hexPerimAcc = 0.0;
        float outerSpokeAcc = 0.0;
        float innerNodeAcc = 0.0;
        float outerNodeAcc = 0.0;

        float waveR = sunR + fract(uTime * 0.18) * (rOuter - sunR + 0.12 * sceneScale);
        float radialBoost = exp(-pow((sunDist - waveR) * (14.0 / sceneScale), 2.0));

        for (int k = 0; k < 6; k++) {
          float a0 = 1.5707963 - rot - float(k) * 1.04719755;
          float a1 = a0 - 1.04719755;
          vec2 d0 = vec2(cos(a0), sin(a0));
          vec2 d1 = vec2(cos(a1), sin(a1));

          vec2 pCoreEnd = sunPos + d0 * (sunR + 0.026 * sceneScale);
          vec2 pIn = sunPos + d0 * rInner;
          vec2 pInNext = sunPos + d1 * rInner;
          vec2 pOutStart = sunPos + d0 * (rInner + 0.026 * sceneScale);
          vec2 pOut = sunPos + d0 * rOuter;

          float dIS = sdSegment(p, pCoreEnd, pIn - d0 * (0.018 * sceneScale));
          innerSpokeAcc = max(innerSpokeAcc, (smoothstep(0.0044 * sceneScale, 0.0013 * sceneScale, dIS) + exp(-dIS * (85.0 / sceneScale)) * 0.24) * (1.0 + radialBoost * 0.6));

          float dHP = sdSegment(p, pIn, pInNext);
          hexPerimAcc = max(hexPerimAcc, (smoothstep(0.0032 * sceneScale, 0.001 * sceneScale, dHP) + exp(-dHP * (110.0 / sceneScale)) * 0.15) * (1.0 + radialBoost * 0.45));

          float dOS = sdSegment(p, pOutStart, pOut - d0 * (0.014 * sceneScale));
          outerSpokeAcc = max(outerSpokeAcc, (smoothstep(0.0028 * sceneScale, 0.0009 * sceneScale, dOS) + exp(-dOS * (120.0 / sceneScale)) * 0.14) * (1.0 + radialBoost * 0.7));

          float dIN = length(p - pIn);
          float pulseIn = 0.85 + 0.15 * sin(uTime * 1.3 + float(k)) + radialBoost * 0.5;
          innerNodeAcc = max(innerNodeAcc, (smoothstep(0.014 * sceneScale, 0.0075 * sceneScale, dIN) + exp(-dIN * (52.0 / sceneScale)) * 0.42) * pulseIn);

          float dON = length(p - pOut);
          float pulseOut = 0.78 + 0.22 * sin(uTime * 1.1 + float(k) * 1.7 + 1.0) + radialBoost * 0.6;
          outerNodeAcc = max(outerNodeAcc, (smoothstep(0.0094 * sceneScale, 0.0046 * sceneScale, dON) + exp(-dON * (70.0 / sceneScale)) * 0.36) * pulseOut);
        }

        float horFade = smoothstep(horizon, horizon + 0.018, p.y);
        col += vec3(0.92, 0.73, 0.42) * innerSpokeAcc * 0.46 * horFade;
        col += vec3(0.880, 0.760, 0.620) * hexPerimAcc * 0.34 * horFade;
        col += vec3(0.620, 0.800, 0.890) * outerSpokeAcc * 0.36 * horFade;
        col += vec3(0.98, 0.86, 0.62) * innerNodeAcc * 0.76 * horFade;
        col += vec3(0.620, 0.800, 0.890) * outerNodeAcc * 0.68 * horFade;

        float coreMask = smoothstep(sunR + 0.0028, sunR - 0.0028, sunDist);
        if (coreMask > 0.001) {
          float sy = clamp((p.y - (sunPos.y - sunR)) / (2.0 * sunR), 0.0, 1.0);
          vec3 coreCol = mix(vec3(0.900, 0.520, 0.300), vec3(0.990, 0.890, 0.620), pow(sy, 0.82));
          float stripe = sin(sy * 28.0 - uTime * 0.3);
          float cut = sy < 0.52 ? smoothstep(-0.18, 0.22, stripe + sy * 1.25 - 0.32) : 1.0;
          col = mix(col, coreCol, coreMask * cut * 0.96);
        }
      }

      vec2 sp = vec2(p.x + cam.x * 0.4, p.y);
      float hillStartFar = mix(0.14 * min(aspect, 1.4), 0.08 * aspect, portrait);
      if (p.y >= horizon && p.y < horizon + 0.24 * sceneScale && sp.x > hillStartFar) {
        float hillStartNear = mix(0.34 * min(aspect, 1.4), 0.22 * aspect, portrait);
        float hillSpan = mix(0.68, 0.42 * aspect, portrait);

        float mFar = smoothstep(hillStartFar, hillStartFar + hillSpan, sp.x);
        float hillFar = horizon
          + 0.175 * sceneScale * mFar * (0.48 + 0.52 * fbm(vec2(sp.x * (1.7 / sceneScale) + 2.1, 1.4)))
          + 0.03 * sceneScale * mFar * sin(sp.x * (4.5 / sceneScale));

        if (p.y < hillFar) {
          float hg = clamp((hillFar - p.y) * (6.0 / sceneScale), 0.0, 1.0);
          vec3 cFar = mix(vec3(0.082, 0.120, 0.175), vec3(0.045, 0.066, 0.096), hg);
          float rim = exp(-abs(p.y - hillFar) * 165.0);
          cFar += vec3(0.920, 0.640, 0.420) * rim * 0.48;
          col = cFar;
        }
        if (sp.x > hillStartNear && p.y < horizon + 0.14 * sceneScale) {
          float mNear = smoothstep(hillStartNear, hillStartNear + hillSpan * 0.82, sp.x);
          float hillNear = horizon
            + 0.105 * sceneScale * mNear * (0.52 + 0.48 * fbm(vec2(sp.x * (2.4 / sceneScale) + 6.8, 4.2)));
          if (p.y < hillNear) {
            vec3 cNear = vec3(0.038, 0.062, 0.092);
            float rim = exp(-abs(p.y - hillNear) * 190.0);
            cNear += vec3(0.640, 0.780, 0.840) * rim * 0.36;
            col = cNear;
          }
        }
      }

      float pierTip = mix(0.03 * min(aspect, 1.35), 0.02 * aspect, portrait);

      if (p.y < horizon) {
        float dy = max(horizon - p.y, 0.0014);
        float z = 0.22 / dy;
        float gx = (p.x + cam.x * 0.6) * z;
        float swell = sin(z * 2.6 - uTime * 1.15 + sin(gx * 0.45) * 1.4) * 0.5
                    + sin(z * 5.2 - uTime * 1.7 - gx * 0.3) * 0.3;
        float horRipples = smoothstep(0.15, 0.92, swell * 0.5 + 0.5);

        vec3 oceanDeep = vec3(0.025, 0.052, 0.082);
        vec3 ocean = mix(oceanDeep, vec3(0.085, 0.145, 0.200), exp(-dy * 5.5));

        float spread = 0.11 + dy * 0.42;
        float sunColMask = exp(-pow((p.x - sunPos.x + swell * 0.012) / spread, 2.0));
        vec3 reflTone = mix(vec3(0.850, 0.500, 0.310), vec3(0.980, 0.800, 0.500), exp(-dy * 6.5));
        ocean += reflTone * sunColMask * (0.24 * exp(-dy * 3.2) + horRipples * 0.52 * exp(-dy * 2.4));
        ocean += vec3(0.620, 0.800, 0.890) * horRipples * 0.07 * exp(-dy * 3.8);

        vec2 reflP = vec2(sp.x + swell * 0.006, horizon + (horizon - p.y) * 1.1);
        float pierRefl = simplePier(reflP, horizon, pierTip);
        ocean = mix(ocean, oceanDeep * 0.7, pierRefl * 0.52 * exp(-dy * 5.0));

        col = mix(vec3(0.820, 0.560, 0.380), ocean, smoothstep(0.0, 0.016, dy));
      }

      float pier = simplePier(sp, horizon, pierTip);
      if (pier > 0.01) {
        vec3 pierCol = vec3(0.024, 0.036, 0.068);
        float deckRim = exp(-abs(sp.y - (horizon + 0.0425)) * 240.0);
        float tipRim = exp(-abs(sp.x - pierTip) * 180.0) * step(horizon, sp.y);
        pierCol += vec3(0.96, 0.68, 0.44) * deckRim * 0.8;
        pierCol += vec3(0.98, 0.76, 0.46) * tipRim * 0.85;
        col = mix(col, pierCol, pier);
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }

  const vs = compile(gl.VERTEX_SHADER, vsSource);
  const fs = compile(gl.FRAGMENT_SHADER, fsSource);
  if (!vs || !fs) return;

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(prog, "uRes");
  const uTime = gl.getUniformLocation(prog, "uTime");
  const uMouse = gl.getUniformLocation(prog, "uMouse");
  const uCursor = gl.getUniformLocation(prog, "uCursor");
  const uHover = gl.getUniformLocation(prog, "uHover");
  const uScroll = gl.getUniformLocation(prog, "uScroll");

  let visible = true;
  let mx = 0.5;
  let my = 0.48;
  let tx = 0.5;
  let ty = 0.48;
  let cx = 0.5;
  let cy = 0.45;
  let tcx = 0.5;
  let tcy = 0.45;
  let hover = 0.0;
  let thover = 0.0;
  let scrollP = 0.0;
  let tscroll = 0.0;
  let heroWidth = Math.max(1, canvas.clientWidth);
  let heroHeight = Math.max(1, canvas.clientHeight);
  const start = performance.now();

  function syncScroll() {
    tscroll = Math.max(0, Math.min(1, window.scrollY / heroHeight));
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.25 : 1.5);
    heroWidth = Math.max(1, canvas.clientWidth);
    heroHeight = Math.max(1, canvas.clientHeight);
    canvas.width = Math.max(1, Math.floor(heroWidth * dpr));
    canvas.height = Math.max(1, Math.floor(heroHeight * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
    syncScroll();
    if (reduceMotion) {
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, 1.5);
      gl.uniform2f(uMouse, 0.5, 0.48);
      gl.uniform2f(uCursor, 0.5, 0.45);
      gl.uniform1f(uHover, 0.0);
      gl.uniform1f(uScroll, 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }
  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("scroll", syncScroll, { passive: true });

  window.addEventListener("pointermove", (e) => {
    tx = e.clientX / Math.max(1, window.innerWidth);
    ty = e.clientY / Math.max(1, window.innerHeight);
    if (e.pointerType !== "touch") {
      const yInHero = e.clientY + window.scrollY;
      if (yInHero >= 0 && yInHero <= heroHeight) {
        tcx = e.clientX / heroWidth;
        tcy = yInHero / heroHeight;
        thover = 1.0;
      } else {
        thover = 0.0;
      }
    }
  }, { passive: true });

  document.addEventListener("pointerleave", () => {
    thover = 0.0;
  });

  const io = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
  }, { threshold: 0.01 });
  io.observe(canvas);

  function frame(now) {
    if (visible) {
      mx += (tx - mx) * 0.05;
      my += (ty - my) * 0.05;
      cx += (tcx - cx) * 0.08;
      cy += (tcy - cy) * 0.08;
      hover += (thover - hover) * 0.06;
      scrollP += (tscroll - scrollP) * 0.22;
      const elapsed = reduceMotion ? 1.5 : (now - start) * 0.001;
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, elapsed);
      gl.uniform2f(uMouse, mx, my);
      gl.uniform2f(uCursor, cx, cy);
      gl.uniform1f(uHover, hover);
      gl.uniform1f(uScroll, scrollP);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (!reduceMotion) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
