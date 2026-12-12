/**
 * Interactive SQS figure: the dual graph (left) and the primal quadrangulation
 * (right) of one skeletal joint on the unit sphere, drawn with a 2D canvas in
 * the publication's thumbnail box, in place of the teaser image.
 *
 * The camera is a perspective camera CAMERA_DISTANCE sphere radii from the
 * centre, like the Polyscope render of the teaser. A point p on the unit sphere
 * faces the camera exactly when p . c > 1 / CAMERA_DISTANCE (c: unit vector
 * toward the camera), so the back elements are drawn first, the sphere over
 * them, then the front elements. Both spheres share one camera.
 *
 * Clicking and dragging turns the figure as if pushing its near surface, and
 * the pose stays where it is let go. A touch drags sideways only, so the page
 * still scrolls. The arrow keys turn it too; double-click, Home or Escape
 * returns to the rest pose.
 */

const ARC_SAMPLES = 48;
const CAMERA_DISTANCE = 2.66;
const HORIZON = 1 / CAMERA_DISTANCE;
// Focal length, in sphere radii, that projects the silhouette to the drawn radius.
const LENS = Math.sqrt(CAMERA_DISTANCE ** 2 - 1);
const SPHERE_FILL = 0.86;
const BACK_VEIL = 0.62;
const MAX_PITCH = (80 * Math.PI) / 180;
const KEY_STEP = Math.PI / 12;
const FOLLOW_MS = 60;
const RETURN_MS = 260;
// Backing-store scale while printing, so the printed figure is not the screen bitmap.
const PRINT_DPR = 4;

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

const toRadians = (degrees) => (degrees * Math.PI) / 180;
const clampPitch = (pitch) => Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pitch));
const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Samples of the minor great-circle arc from a to b, flattened as x, y, z triples. */
function sampleArc(a, b) {
  const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const omega = Math.acos(dot);
  const sinOmega = Math.sin(omega);
  const out = new Float64Array((ARC_SAMPLES + 1) * 3);
  for (let i = 0; i <= ARC_SAMPLES; i += 1) {
    const t = i / ARC_SAMPLES;
    const wa = sinOmega < 1e-9 ? 1 - t : Math.sin((1 - t) * omega) / sinOmega;
    const wb = sinOmega < 1e-9 ? t : Math.sin(t * omega) / sinOmega;
    out[i * 3] = wa * a[0] + wb * b[0];
    out[i * 3 + 1] = wa * a[1] + wb * b[1];
    out[i * 3 + 2] = wa * a[2] + wb * b[2];
  }
  return out;
}

// Keep the sampled geometry and its screen-space buffers for the life of the panel.
function graphPanel({ vertices, edges }, edgeToken, vertexToken) {
  if (!Array.isArray(vertices) || !vertices.length || !Array.isArray(edges) || !edges.length) {
    throw new Error('Missing SQS graph vertices or edges');
  }
  for (const point of vertices) {
    if (
      !Array.isArray(point) ||
      point.length !== 3 ||
      !point.every(Number.isFinite) ||
      Math.abs(Math.hypot(...point) - 1) > 1e-3
    ) {
      throw new Error('Expected an SQS vertex on the unit sphere');
    }
  }
  const arcs = edges.map(([i, j]) => {
    if (!Number.isInteger(i) || !Number.isInteger(j) || !vertices[i] || !vertices[j] || i === j) {
      throw new Error('Invalid SQS edge endpoints');
    }
    return sampleArc(vertices[i], vertices[j]);
  });
  return {
    vertices: new Float64Array(vertices.flat()),
    arcs,
    screenVertices: new Float64Array(vertices.length * 3),
    screenArcs: arcs.map((arc) => new Float64Array(arc.length)),
    edgeToken,
    vertexToken,
  };
}

// Screen right r, screen up u and toward-camera c form a right-handed basis (z up).
function cameraBasis({ yaw, pitch }) {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  return {
    r: [-sinY, cosY, 0],
    u: [-sinP * cosY, -sinP * sinY, cosP],
    c: [cosP * cosY, cosP * sinY, sinP],
  };
}

function projectPanel(panel, { r, u, c }, cx, cy, radius) {
  function project(points, out) {
    for (let i = 0; i < points.length; i += 3) {
      const x = points[i];
      const y = points[i + 1];
      const z = points[i + 2];
      const depth = x * c[0] + y * c[1] + z * c[2];
      const scale = (radius * LENS) / (CAMERA_DISTANCE - depth);
      out[i] = cx + scale * (x * r[0] + y * r[1] + z * r[2]);
      out[i + 1] = cy - scale * (x * u[0] + y * u[1] + z * u[2]);
      out[i + 2] = depth;
    }
  }
  project(panel.vertices, panel.screenVertices);
  panel.arcs.forEach((arc, i) => project(arc, panel.screenArcs[i]));
}

const parseRgb = (value) => (value.match(/[\d.]+/g) ?? ['0', '0', '0']).slice(0, 3).map(Number);
const rgba = ([r, g, b], alpha = 1) => `rgba(${r}, ${g}, ${b}, ${alpha})`;
const mix = (color, other, t) => color.map((v, i) => Math.round(v + (other[i] - v) * t));
const WHITE = [255, 255, 255];
const BLACK = [0, 0, 0];

function setupFigure(figure) {
  const dataNode = figure.querySelector('.sqs-data');
  const box = figure.querySelector('.pub-media');
  if (!dataNode || !box) return;

  const data = JSON.parse(dataNode.textContent);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.className = 'sqs-canvas';
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', figure.dataset.sqsLabel ?? '');

  const panels = [
    graphPanel(data.dual, '--fig-dual', '--fig-dual-vertex'),
    graphPanel(data.primal, '--fig-primal', '--fig-primal-vertex'),
  ];

  const rest = {
    yaw: toRadians(Number(figure.dataset.sqsYaw ?? 40)),
    pitch: toRadians(Number(figure.dataset.sqsPitch ?? 20)),
  };
  if (!Number.isFinite(rest.yaw) || !Number.isFinite(rest.pitch)) {
    throw new Error('Invalid SQS camera angles');
  }
  const view = { ...rest };

  // Resolved colours: custom properties are read through a probe's computed colour.
  const colors = {};
  const probe = document.createElement('span');
  probe.hidden = true;
  // Keep the diagram's colours consistent with the legend in forced-colors mode.
  probe.style.forcedColorAdjust = 'none';
  figure.append(probe);
  for (const token of ['--fig-sphere', '--fig-dual', '--fig-dual-vertex', '--fig-primal', '--fig-primal-vertex']) {
    probe.style.color = `var(${token})`;
    colors[token] = parseRgb(getComputedStyle(probe).color);
  }
  probe.remove();

  let width = 0;
  let height = 0;
  let dpr = 1;
  let printing = false;
  const sphereRadius = () => Math.min(width / 4, height / 2) * SPHERE_FILL;

  function strokeArcs(projected, front, color, lineWidth) {
    ctx.beginPath();
    for (const arc of projected) {
      let penDown = false;
      for (let i = 3; i < arc.length; i += 3) {
        const midDepth = (arc[i - 1] + arc[i + 2]) / 2;
        if ((midDepth >= HORIZON) === front) {
          if (!penDown) ctx.moveTo(arc[i - 3], arc[i - 2]);
          ctx.lineTo(arc[i], arc[i + 1]);
          penDown = true;
        } else {
          penDown = false;
        }
      }
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }

  function drawVertices(projected, front, color, radius) {
    const rim = rgba(mix(color, BLACK, 0.35), 0.9);
    for (let i = 0; i < projected.length; i += 3) {
      const depth = projected[i + 2];
      if ((depth >= HORIZON) !== front) continue;
      const x = projected[i];
      const y = projected[i + 1];
      // Perspective size: full radius at the nearest point of the sphere.
      const r = (radius * (CAMERA_DISTANCE - 1)) / (CAMERA_DISTANCE - depth);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = rgba(color);
      ctx.fill();
      if (front && r >= 3) {
        ctx.lineWidth = 1;
        ctx.strokeStyle = rim;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.fill();
      }
    }
  }

  function fillSphere(cx, cy, radius, alpha) {
    const base = colors['--fig-sphere'];
    const shade = ctx.createRadialGradient(
      cx - radius * 0.3, cy - radius * 0.35, 0, cx, cy, radius * 1.05,
    );
    shade.addColorStop(0, rgba(mix(base, WHITE, 0.08), alpha));
    shade.addColorStop(0.7, rgba(mix(base, BLACK, 0.04), alpha));
    shade.addColorStop(1, rgba(mix(base, BLACK, 0.16), alpha));
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = shade;
    ctx.fill();
  }

  function draw() {
    if (!width || !height) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const camera = cameraBasis(view);
    const radius = sphereRadius();
    const frontWidth = Math.max(1.25, radius * 0.028);
    const vertexRadius = Math.max(1.75, radius * 0.034);

    panels.forEach((panel, index) => {
      const cx = (width * (2 * index + 1)) / 4;
      const cy = height / 2;
      projectPanel(panel, camera, cx, cy, radius);
      const edgeColor = rgba(colors[panel.edgeToken]);
      const vertexColor = colors[panel.vertexToken];

      fillSphere(cx, cy, radius, 1);
      strokeArcs(panel.screenArcs, false, edgeColor, frontWidth * 0.6);
      drawVertices(panel.screenVertices, false, vertexColor, vertexRadius);
      fillSphere(cx, cy, radius, BACK_VEIL);
      strokeArcs(panel.screenArcs, true, edgeColor, frontWidth);
      drawVertices(panel.screenVertices, true, vertexColor, vertexRadius);
    });
  }

  function resize() {
    if (!width || !height) return;
    dpr = printing ? PRINT_DPR : Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    if (!canvas.width || !canvas.height || ctx.isContextLost?.()) return;
    try {
      draw();
    } catch (error) {
      console.warn('Could not draw SQS figure', error);
      return;
    }
    if (canvas.parentNode) return;
    box.replaceChildren(canvas);
    const hint = figure.querySelector('.sqs-hint');
    if (hint) hint.hidden = false;
  }

  bindControls(canvas, rest, view, sphereRadius, draw);
  // Size the detached canvas from the box so the teaser survives a failed first draw.
  new ResizeObserver(([entry]) => {
    width = entry.contentRect.width;
    height = entry.contentRect.height;
    resize();
  }).observe(box);
  window.addEventListener('beforeprint', () => {
    printing = true;
    resize();
  });
  window.addEventListener('afterprint', () => {
    printing = false;
    resize();
  });
}

function bindControls(canvas, rest, view, sphereRadius, draw) {
  // Exponential follow toward the target view; frames run only while moving.
  const target = { ...rest };
  let frame = 0;
  let lastTime = 0;
  let timeConstant = FOLLOW_MS;

  function tick(now) {
    const dt = lastTime ? Math.min(64, now - lastTime) : 16;
    lastTime = now;
    const k = 1 - Math.exp(-dt / timeConstant);
    const dYaw = wrapAngle(target.yaw - view.yaw);
    const dPitch = target.pitch - view.pitch;
    if (Math.abs(dYaw) < 1e-4 && Math.abs(dPitch) < 1e-4) {
      view.yaw = target.yaw;
      view.pitch = target.pitch;
      frame = 0;
      lastTime = 0;
    } else {
      view.yaw = wrapAngle(view.yaw + dYaw * k);
      view.pitch += dPitch * k;
      frame = requestAnimationFrame(tick);
    }
    draw();
  }

  function turnTo(yaw, pitch, ms) {
    target.yaw = wrapAngle(yaw);
    target.pitch = clampPitch(pitch);
    timeConstant = ms;
    if (reduceMotion.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
      view.yaw = target.yaw;
      view.pitch = target.pitch;
      draw();
      return;
    }
    if (!frame) frame = requestAnimationFrame(tick);
  }

  // A drag turns the figure from the pose it had when pressed, at the rate that
  // keeps the nearest point of the sphere under the pointer. The pointer is
  // captured, so the drag continues outside the canvas until it is let go.
  let drag = null;
  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const touch = event.pointerType === 'touch';
    // Keeps a mouse drag from selecting text; touch keeps the browser's panning.
    if (!touch) event.preventDefault();
    drag = { id: event.pointerId, touch, x: event.clientX, y: event.clientY, ...target };
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add('is-dragging');
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const radius = sphereRadius();
    if (!radius) return;
    const perPixel = (CAMERA_DISTANCE - 1) / (radius * LENS);
    const yaw = drag.yaw - (event.clientX - drag.x) * perPixel;
    const pitch = drag.touch ? drag.pitch : drag.pitch + (event.clientY - drag.y) * perPixel;
    turnTo(yaw, pitch, FOLLOW_MS);
  });
  const endDrag = (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    drag = null;
    canvas.classList.remove('is-dragging');
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', endDrag);
  canvas.addEventListener('dblclick', () => turnTo(rest.yaw, rest.pitch, RETURN_MS));

  canvas.addEventListener('keydown', (event) => {
    const moves = {
      ArrowLeft: [KEY_STEP, 0],
      ArrowRight: [-KEY_STEP, 0],
      ArrowUp: [0, -KEY_STEP],
      ArrowDown: [0, KEY_STEP],
    };
    if (event.key in moves) {
      event.preventDefault();
      const [dYaw, dPitch] = moves[event.key];
      turnTo(target.yaw + dYaw, target.pitch + dPitch, FOLLOW_MS);
    } else if (event.key === 'Home' || event.key === 'Escape') {
      event.preventDefault();
      turnTo(rest.yaw, rest.pitch, RETURN_MS);
    }
  });
}

for (const figure of document.querySelectorAll('[data-sqs-figure]')) {
  try {
    setupFigure(figure);
  } catch (error) {
    console.warn('Keeping static SQS teaser', error);
  }
}
