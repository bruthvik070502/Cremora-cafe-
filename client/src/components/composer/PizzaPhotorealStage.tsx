'use client';

import React, { useEffect, useRef } from 'react';
import type { ActiveLayerItem } from './VesselScene';

interface PizzaPhotorealStageProps {
  layers: ActiveLayerItem[];
  skipAnimations?: boolean;
  compact?: boolean;
}

// Deterministic pseudo-random helper so every pizza layer stays rock-steady without flicker
function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

interface ToppingSpec {
  id: string;
  x: number;
  y: number;
  rot: number;
  scale: number;
  delayMs: number;
}

function generateScatter(seed: number, count: number, minR: number, maxR: number): ToppingSpec[] {
  const rand = seededRandom(seed);
  const out: ToppingSpec[] = [];
  for (let i = 0; i < count; i++) {
    // Golden-angle spiral distribution for natural artisanal placement (never clumped)
    const angle = i * 2.39996 + (rand() - 0.5) * 0.45;
    const t = (i + 0.5) / count;
    const r = minR + Math.sqrt(t) * (maxR - minR) + (rand() - 0.5) * 14;
    out.push({
      id: `${seed}-${i}`,
      x: 420 + Math.cos(angle) * r,
      y: 420 + Math.sin(angle) * r,
      rot: rand() * Math.PI * 2,
      scale: 0.86 + rand() * 0.28,
      delayMs: i * 48,
    });
  }
  return out;
}

const MOZZ_SPOTS = generateScatter(101, 12, 24, 218);
const MUSHROOM_SPOTS = generateScatter(202, 13, 38, 224);
const PEPPERONI_SPOTS = generateScatter(303, 13, 30, 222);
const OLIVE_SPOTS = generateScatter(404, 15, 42, 228);
const ONION_SPOTS = generateScatter(505, 13, 34, 222);
const JALAPENO_SPOTS = generateScatter(606, 13, 40, 224);
const HALLOUMI_SPOTS = generateScatter(707, 11, 44, 214);
const BASIL_SPOTS = generateScatter(808, 8, 26, 195);
const PARM_SPOTS = generateScatter(909, 130, 12, 255);

// Pre-render photorealistic textured wood-fired crust + stone platter once onto an offscreen canvas
function buildCrustCanvas(crustId: string, torched: boolean): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = 840;
  off.height = 840;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  const rand = seededRandom(crustId === 'crust-multigrain' ? 77 : crustId === 'crust-romana' ? 44 : 19);

  // 1. Soft directional sunlight shadow under stoneware platter
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(438, 446, 356, 352, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(34, 26, 18, 0.16)';
  ctx.filter = 'blur(22px)';
  ctx.fill();
  ctx.restore();

  // 2. Warm pale matte travertine stone pizza platter
  const plateGrad = ctx.createRadialGradient(350, 340, 40, 420, 420, 365);
  plateGrad.addColorStop(0, '#F6F1E9');
  plateGrad.addColorStop(0.72, '#E9E2D7');
  plateGrad.addColorStop(0.95, '#D7CEBF');
  plateGrad.addColorStop(1, '#C6BCAE');
  ctx.beginPath();
  ctx.arc(420, 420, 358, 0, Math.PI * 2);
  ctx.fillStyle = plateGrad;
  ctx.fill();

  // Subtle natural mineral stone flecks on platter
  for (let i = 0; i < 420; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 352;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(130,118,104,0.09)' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(420 + Math.cos(a) * r, 420 + Math.sin(a) * r, 0.8 + rand() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rim specular highlight on stone plate
  ctx.beginPath();
  ctx.arc(420, 420, 356, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // 3. Pizza crust contact shadow on platter
  ctx.save();
  ctx.beginPath();
  ctx.arc(432, 434, 316, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(28, 18, 10, 0.28)';
  ctx.filter = 'blur(16px)';
  ctx.fill();
  ctx.restore();

  // 4. Organic hand-stretched uneven sourdough crust silhouette (NOT a geometric circle!)
  const baseRadius = crustId === 'crust-romana' ? 306 : 316;
  const ringPts: [number, number][] = [];
  const segs = 72;
  for (let i = 0; i < segs; i++) {
    const theta = (i / segs) * Math.PI * 2;
    const wobble =
      Math.sin(theta * 5 + 0.6) * 5.5 +
      Math.cos(theta * 9 - 0.4) * 3.8 +
      Math.sin(theta * 14 + 1.2) * 2.2;
    const r = baseRadius + wobble;
    ringPts.push([420 + Math.cos(theta) * r, 420 + Math.sin(theta) * r]);
  }

  const drawOrganicPath = () => {
    ctx.beginPath();
    ringPts.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
  };

  // Baked golden sourdough cornicione gradient
  const cLight =
    crustId === 'crust-multigrain' ? '#C79B68' : crustId === 'crust-romana' ? '#DFB377' : '#E7BE84';
  const cMid =
    crustId === 'crust-multigrain' ? '#9C6F40' : crustId === 'crust-romana' ? '#BC8446' : '#C98E4E';
  const cEdge = torched ? '#5C3114' : '#7D4A1F';

  const crustGrad = ctx.createRadialGradient(395, 390, 210, 420, 420, 326);
  crustGrad.addColorStop(0, '#F0D5A6');
  crustGrad.addColorStop(0.76, cLight);
  crustGrad.addColorStop(0.91, cMid);
  crustGrad.addColorStop(1, cEdge);

  drawOrganicPath();
  ctx.fillStyle = crustGrad;
  ctx.fill();

  // Clip inside crust for 3D puffed cornicione rim shading, blisters & flour dusting
  ctx.save();
  drawOrganicPath();
  ctx.clip();

  // Puffed airy rim highlight ring (gives 3D wood-fired puff depth!)
  const rimRing = ctx.createRadialGradient(412, 410, 238, 420, 420, 316);
  rimRing.addColorStop(0, 'rgba(130,78,34,0.22)');
  rimRing.addColorStop(0.32, 'rgba(255,235,198,0.44)');
  rimRing.addColorStop(0.72, 'rgba(176,108,46,0.34)');
  rimRing.addColorStop(1, 'rgba(62,32,12,0.55)');
  ctx.fillStyle = rimRing;
  ctx.fillRect(80, 80, 680, 680);

  // Realistic baked bread micro-grain & toasted flour speckles across crust
  for (let i = 0; i < 1600; i++) {
    const a = rand() * Math.PI * 2;
    const r = 242 + rand() * 76;
    const px = 420 + Math.cos(a) * r;
    const py = 420 + Math.sin(a) * r;
    const bright = rand() > 0.45;
    ctx.fillStyle = bright
      ? `rgba(252, 240, 216, ${0.08 + rand() * 0.18})`
      : `rgba(110, 62, 24, ${0.08 + rand() * 0.22})`;
    ctx.beginPath();
    ctx.arc(px, py, 1 + rand() * 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Authentic Neapolitan leopard wood-fired char blisters (soft radial burns, NOT flat dots!)
  const blisterCount = crustId === 'crust-romana' ? 20 : 34;
  for (let i = 0; i < blisterCount; i++) {
    const a = (i / blisterCount) * Math.PI * 2 + (rand() - 0.5) * 0.16;
    const r = 264 + rand() * 38;
    const bx = 420 + Math.cos(a) * r;
    const by = 420 + Math.sin(a) * r;
    const rad = 10 + rand() * 22;

    // Puffed blister highlight
    const puff = ctx.createRadialGradient(bx - 3, by - 3, 1, bx, by, rad * 1.15);
    puff.addColorStop(0, 'rgba(255,238,205,0.45)');
    puff.addColorStop(0.55, 'rgba(165,98,38,0.22)');
    puff.addColorStop(1, 'rgba(165,98,38,0)');
    ctx.fillStyle = puff;
    ctx.beginPath();
    ctx.arc(bx, by, rad * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Dark leopard char core
    if (rand() > 0.28) {
      const charGrad = ctx.createRadialGradient(bx, by, 1, bx, by, rad * 0.72);
      charGrad.addColorStop(0, `rgba(38, 19, 8, ${torched ? 0.85 : 0.72})`);
      charGrad.addColorStop(0.55, `rgba(74, 36, 14, ${torched ? 0.55 : 0.42})`);
      charGrad.addColorStop(1, 'rgba(74, 36, 14, 0)');
      ctx.fillStyle = charGrad;
      ctx.beginPath();
      ctx.ellipse(bx, by, rad * 0.85, rad * 0.55, a + Math.PI / 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Semolina/flax dusting on multigrain crust
  if (crustId === 'crust-multigrain') {
    for (let i = 0; i < 160; i++) {
      const a = rand() * Math.PI * 2;
      const r = 258 + rand() * 52;
      ctx.save();
      ctx.translate(420 + Math.cos(a) * r, 420 + Math.sin(a) * r);
      ctx.rotate(rand() * Math.PI);
      ctx.fillStyle = i % 2 === 0 ? '#3F2A18' : '#E8D5B0';
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.2, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
  return off;
}

// Pre-render richly textured crushed San Marzano / Pistachio Pesto / Truffle Bianca sauce
function buildSauceCanvas(sauceId: string): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = 840;
  off.height = 840;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  const rand = seededRandom(sauceId === 'sauce-pistachio-pesto' ? 512 : sauceId === 'sauce-truffle-cream' ? 612 : 412);

  // Uneven organic hand-ladled sauce perimeter
  ctx.beginPath();
  for (let i = 0; i <= 72; i++) {
    const theta = (i / 72) * Math.PI * 2;
    const r = 254 + Math.sin(theta * 6) * 5 + Math.cos(theta * 11) * 3.5;
    const x = 420 + Math.cos(theta) * r;
    const y = 420 + Math.sin(theta) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  const grad = ctx.createRadialGradient(400, 395, 24, 420, 420, 260);
  if (sauceId === 'sauce-pistachio-pesto') {
    grad.addColorStop(0, '#789A3F');
    grad.addColorStop(0.75, '#5E7E2D');
    grad.addColorStop(1, '#445F1D');
  } else if (sauceId === 'sauce-truffle-cream') {
    grad.addColorStop(0, '#F7F0E2');
    grad.addColorStop(0.75, '#E7DBC5');
    grad.addColorStop(1, '#CEBE9F');
  } else {
    // Rich glossy San Marzano crushed plum tomato
    grad.addColorStop(0, '#C73422');
    grad.addColorStop(0.72, '#A92416');
    grad.addColorStop(1, '#7D170D');
  }
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.clip();

  // Concentric hand-ladle swirl texture
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(420, 420, 36 + i * 38, 0, Math.PI * 1.85);
    ctx.strokeStyle =
      sauceId === 'sauce-truffle-cream'
        ? 'rgba(255,255,255,0.22)'
        : 'rgba(255,220,190,0.08)';
    ctx.lineWidth = 10;
    ctx.stroke();
  }

  // Organic crushed pulp / basil-pistachio bits / black truffle flecks
  for (let i = 0; i < 1400; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 252;
    const x = 420 + Math.cos(a) * r;
    const y = 420 + Math.sin(a) * r;
    if (sauceId === 'sauce-pistachio-pesto') {
      ctx.fillStyle =
        rand() > 0.55
          ? `rgba(176, 198, 108, ${0.22 + rand() * 0.25})`
          : `rgba(42, 62, 18, ${0.2 + rand() * 0.28})`;
    } else if (sauceId === 'sauce-truffle-cream') {
      ctx.fillStyle =
        rand() > 0.82
          ? `rgba(42, 32, 24, ${0.45 + rand() * 0.35})` // Real black truffle specks!
          : `rgba(255, 252, 246, ${0.15 + rand() * 0.22})`;
    } else {
      ctx.fillStyle =
        rand() > 0.85
          ? 'rgba(246, 206, 128, 0.35)' // Tiny tomato seeds
          : rand() > 0.45
            ? `rgba(225, 86, 56, ${0.15 + rand() * 0.2})`
            : `rgba(92, 16, 8, ${0.18 + rand() * 0.22})`;
    }
    ctx.beginPath();
    ctx.arc(x, y, 1 + rand() * 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  return off;
}

// Detailed studio-shaded drawing routines for each real topping piece
function drawMozzarellaBlob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number, smoked: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  // Soft cheese melt shadow
  ctx.beginPath();
  ctx.ellipse(3, 5, r * 1.15, r * 0.88, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(42, 16, 8, 0.22)';
  ctx.fill();

  // Organic torn stretched mozzarella shape
  ctx.beginPath();
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rad = r * (0.88 + Math.sin(a * 3) * 0.14 + Math.cos(a * 5) * 0.08);
    const px = Math.cos(a) * rad * 1.14;
    const py = Math.sin(a) * rad * 0.92;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r * 1.15);
  if (smoked) {
    grad.addColorStop(0, '#FFF5DA');
    grad.addColorStop(0.65, '#E9C375');
    grad.addColorStop(1, '#C18B34');
  } else {
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.68, '#FAF3E3');
    grad.addColorStop(1, '#DFCFAF');
  }
  ctx.fillStyle = grad;
  ctx.fill();

  // Golden wood-fired browned cheese bubble spot
  const blister = ctx.createRadialGradient(r * 0.18, -r * 0.1, 1, r * 0.18, -r * 0.1, r * 0.34);
  blister.addColorStop(0, 'rgba(176, 108, 36, 0.58)');
  blister.addColorStop(1, 'rgba(176, 108, 36, 0)');
  ctx.fillStyle = blister;
  ctx.beginPath();
  ctx.arc(r * 0.18, -r * 0.1, r * 0.34, 0, Math.PI * 2);
  ctx.fill();

  // Glossy melted highlight
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.26, -r * 0.22, r * 0.26, r * 0.12, -0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawBurrataOrb(ctx: CanvasRenderingContext2D, progress: number) {
  const dropY = (1 - progress) * -90;
  const scale = 0.85 + 0.15 * progress;
  ctx.save();
  ctx.translate(420, 420 + dropY);
  ctx.scale(scale, scale);

  // Creamy stracciatella pool around orb
  const pool = ctx.createRadialGradient(0, 0, 45, 0, 0, 108);
  pool.addColorStop(0, 'rgba(255,252,244,0.88)');
  pool.addColorStop(0.65, 'rgba(246,238,220,0.55)');
  pool.addColorStop(1, 'rgba(246,238,220,0)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.arc(0, 0, 108, 0, Math.PI * 2);
  ctx.fill();

  // Ground shadow
  ctx.beginPath();
  ctx.ellipse(8, 12, 82, 76, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(40, 22, 12, 0.24)';
  ctx.filter = 'blur(8px)';
  ctx.fill();
  ctx.filter = 'none';

  // Whole Pugliese Burrata orb
  const orbGrad = ctx.createRadialGradient(-22, -24, 10, 0, 0, 84);
  orbGrad.addColorStop(0, '#FFFFFF');
  orbGrad.addColorStop(0.62, '#FBF6EA');
  orbGrad.addColorStop(0.92, '#E5D8BF');
  orbGrad.addColorStop(1, '#CEBE9F');
  ctx.beginPath();
  ctx.ellipse(0, 0, 80, 74, 0.15, 0, Math.PI * 2);
  ctx.fillStyle = orbGrad;
  ctx.fill();

  // Hand-knotted top pleats
  ctx.strokeStyle = 'rgba(182, 164, 134, 0.55)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
    ctx.quadraticCurveTo(Math.cos(a + 0.3) * 26, Math.sin(a + 0.3) * 24, Math.cos(a) * 38, Math.sin(a) * 34);
    ctx.stroke();
  }

  // Glossy specular highlight
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-26, -24, 24, 12, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawMushroom(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, s: number, p: number) {
  const lift = (1 - p) * 110;
  ctx.save();
  ctx.translate(x, y - lift);
  ctx.rotate(rot + (1 - p) * 0.6);
  ctx.scale(s * (1 + (1 - p) * 0.25), s * (1 + (1 - p) * 0.25));

  // Shadow
  ctx.fillStyle = `rgba(28, 16, 8, ${0.28 * p})`;
  ctx.beginPath();
  ctx.ellipse(4, 6 + lift * 0.25, 22, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sliced cremini mushroom cap & stem silhouette
  ctx.beginPath();
  ctx.moveTo(-22, 2);
  ctx.bezierCurveTo(-24, -18, 24, -18, 22, 2);
  ctx.quadraticCurveTo(12, 6, 8, 18);
  ctx.quadraticCurveTo(0, 22, -8, 18);
  ctx.quadraticCurveTo(-12, 6, -22, 2);
  ctx.closePath();

  const capGrad = ctx.createLinearGradient(0, -16, 0, 20);
  capGrad.addColorStop(0, '#6A4B35');
  capGrad.addColorStop(0.45, '#B89B82');
  capGrad.addColorStop(1, '#DFCBB7');
  ctx.fillStyle = capGrad;
  ctx.fill();

  // Dark gill underside crescents
  ctx.fillStyle = '#4B3322';
  ctx.beginPath();
  ctx.ellipse(-11, 2, 7, 3.5, 0.2, 0, Math.PI * 2);
  ctx.ellipse(11, 2, 7, 3.5, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Roasted caramelized cap rim
  ctx.strokeStyle = '#4A2F1C';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-21, 1);
  ctx.bezierCurveTo(-22, -16, 22, -16, 21, 1);
  ctx.stroke();

  ctx.restore();
}

function drawPepperoni(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, s: number, p: number) {
  const lift = (1 - p) * 120;
  ctx.save();
  ctx.translate(x, y - lift);
  ctx.rotate(rot);
  ctx.scale(s * (1 + (1 - p) * 0.24), s * (1 + (1 - p) * 0.24));

  // Crisp cupped shadow
  ctx.fillStyle = `rgba(26, 8, 4, ${0.34 * p})`;
  ctx.beginPath();
  ctx.arc(4, 6 + lift * 0.25, 31, 0, Math.PI * 2);
  ctx.fill();

  // Pepperoni body with charred cupped rim
  const grad = ctx.createRadialGradient(-6, -6, 4, 0, 0, 31);
  grad.addColorStop(0, '#C43B29');
  grad.addColorStop(0.72, '#9E2417');
  grad.addColorStop(0.92, '#6A140B');
  grad.addColorStop(1, '#3D0B05');
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Authentic artisanal fat marbling flecks
  ctx.fillStyle = 'rgba(244, 182, 146, 0.58)';
  [[-9, -6, 3], [8, -8, 2.5], [11, 6, 3.2], [-6, 10, 2.6], [1, 1, 2.4], [-14, 4, 2]].forEach(([fx, fy, fr]) => {
    ctx.beginPath();
    ctx.arc(fx!, fy!, fr!, 0, Math.PI * 2);
    ctx.fill();
  });

  // Glossy rendered spice-oil sheen inside cup
  ctx.fillStyle = 'rgba(255, 226, 196, 0.26)';
  ctx.beginPath();
  ctx.ellipse(-8, -9, 11, 5, -0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawOlive(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, s: number, p: number) {
  const lift = (1 - p) * 95;
  ctx.save();
  ctx.translate(x, y - lift);
  ctx.rotate(rot);
  ctx.scale(s, s);

  ctx.strokeStyle = `rgba(22, 12, 18, ${0.3 * p})`;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(2, 4, 13, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#2B1928';
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.stroke();

  // Curved purple-plum specular shine
  ctx.strokeStyle = 'rgba(176, 136, 174, 0.58)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, 14, -2.2, -0.7);
  ctx.stroke();

  ctx.restore();
}

function drawOnion(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, s: number, p: number) {
  const lift = (1 - p) * 95;
  ctx.save();
  ctx.translate(x, y - lift);
  ctx.rotate(rot);
  ctx.scale(s, s);

  ctx.strokeStyle = 'rgba(116, 36, 74, 0.88)';
  ctx.lineWidth = 7.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 14, 24, Math.PI * 1.18, Math.PI * 1.82);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(242, 206, 224, 0.65)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 14, 22, Math.PI * 1.22, Math.PI * 1.78);
  ctx.stroke();

  ctx.restore();
}

function drawJalapeno(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, s: number, p: number) {
  const lift = (1 - p) * 95;
  ctx.save();
  ctx.translate(x, y - lift);
  ctx.rotate(rot);
  ctx.scale(s, s);

  ctx.fillStyle = 'rgba(180, 212, 132, 0.85)';
  ctx.strokeStyle = '#33621E';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#EFE6AC';
  [[-4, -2], [4, 2], [0, 4], [-2, -5]].forEach(([sx, sy]) => {
    ctx.beginPath();
    ctx.arc(sx!, sy!, 1.8, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
}

function drawHalloumi(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, s: number, p: number) {
  const lift = (1 - p) * 105;
  ctx.save();
  ctx.translate(x, y - lift);
  ctx.rotate(rot);
  ctx.scale(s, s);

  ctx.fillStyle = `rgba(38, 22, 10, ${0.28 * p})`;
  ctx.beginPath();
  ctx.roundRect(-15, -10, 34, 26, 6);
  ctx.fill();

  const grad = ctx.createLinearGradient(-16, -12, 16, 12);
  grad.addColorStop(0, '#F5DFA9');
  grad.addColorStop(1, '#CC984B');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(-17, -13, 34, 26, 6);
  ctx.fill();

  // Charred grill sear marks
  ctx.strokeStyle = 'rgba(92, 46, 14, 0.68)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-12, -6);
  ctx.lineTo(12, -2);
  ctx.moveTo(-12, 4);
  ctx.lineTo(12, 8);
  ctx.stroke();

  ctx.restore();
}

function drawBasilLeaf(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, s: number, p: number) {
  const lift = (1 - p) * 85;
  const flutter = Math.sin(p * Math.PI * 2) * (1 - p) * 14;
  ctx.save();
  ctx.translate(x + flutter, y - lift);
  ctx.rotate(rot + (1 - p) * 0.5);
  ctx.scale(s, s);

  // Leaf shadow
  ctx.fillStyle = `rgba(18, 28, 10, ${0.28 * p})`;
  ctx.beginPath();
  ctx.ellipse(4, 7, 16, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cupped basil leaf silhouette
  ctx.beginPath();
  ctx.moveTo(0, -28);
  ctx.bezierCurveTo(22, -16, 24, 14, 0, 28);
  ctx.bezierCurveTo(-24, 14, -22, -16, 0, -28);
  ctx.closePath();

  const grad = ctx.createLinearGradient(-16, -24, 18, 24);
  grad.addColorStop(0, '#5E9634');
  grad.addColorStop(0.55, '#3E7220');
  grad.addColorStop(1, '#264B11');
  ctx.fillStyle = grad;
  ctx.fill();

  // Central & lateral leaf veins + sunlit gloss
  ctx.strokeStyle = 'rgba(154, 206, 106, 0.62)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -23);
  ctx.lineTo(0, 23);
  ctx.moveTo(0, -8);
  ctx.lineTo(10, -14);
  ctx.moveTo(0, -6);
  ctx.lineTo(-10, -12);
  ctx.moveTo(0, 6);
  ctx.lineTo(11, 0);
  ctx.moveTo(0, 8);
  ctx.lineTo(-11, 2);
  ctx.stroke();

  ctx.restore();
}

export function PizzaPhotorealStage({
  layers,
  skipAnimations = false,
  compact = false,
}: PizzaPhotorealStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startTimesRef = useRef<Map<string, number>>(new Map());
  const crustCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const sauceCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());

  const layerKey = layers.map((l) => `${l.stepId}:${l.option.id}:${l.isGhost ? 'g' : 'c'}`).join('|');

  useEffect(() => {
    const now = performance.now();
    const activeIds = new Set(layers.map((l) => `${l.stepId}:${l.option.id}`));
    for (const id of activeIds) {
      if (!startTimesRef.current.has(id)) {
        startTimesRef.current.set(id, now);
      }
    }
    for (const oldId of Array.from(startTimesRef.current.keys())) {
      if (!activeIds.has(oldId)) {
        startTimesRef.current.delete(oldId);
      }
    }
  }, [layerKey, layers]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const crustLayer = layers.find((l) => l.stepId === 'pizza-crust');
    const sauceLayer = layers.find((l) => l.stepId === 'pizza-sauce');
    const cheeseLayer = layers.find((l) => l.stepId === 'pizza-cheese');
    const toppings = layers.filter((l) => l.stepId === 'pizza-toppings');
    const finishes = layers.filter((l) => l.stepId === 'pizza-finish');
    const torched = cheeseLayer?.option.id === 'cheese-smoked-scamorza';

    const crustId = crustLayer?.option.id ?? 'crust-neapolitan';
    const crustCacheKey = `${crustId}-${torched ? 't' : 'n'}`;
    let crustImg = crustCacheRef.current.get(crustCacheKey);
    if (!crustImg) {
      crustImg = buildCrustCanvas(crustId, torched);
      crustCacheRef.current.set(crustCacheKey, crustImg);
    }

    let sauceImg: HTMLCanvasElement | null = null;
    if (sauceLayer) {
      sauceImg = sauceCacheRef.current.get(sauceLayer.option.id) ?? null;
      if (!sauceImg) {
        sauceImg = buildSauceCanvas(sauceLayer.option.id);
        sauceCacheRef.current.set(sauceLayer.option.id, sauceImg);
      }
    }

    let rafId = 0;

    const easeOutBack = (t: number) => {
      const c1 = 1.35;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    };

    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

    const drawFrame = (now: number) => {
      ctx.clearRect(0, 0, 840, 840);
      let stillAnimating = false;

      const getLayerProgress = (id: string, durationMs: number, delayMs = 0) => {
        if (skipAnimations || compact) return 1;
        const start = startTimesRef.current.get(id) ?? now;
        const elapsed = now - start - delayMs;
        if (elapsed <= 0) {
          stillAnimating = true;
          return 0;
        }
        const p = Math.min(1, elapsed / durationMs);
        if (p < 1) stillAnimating = true;
        return p;
      };

      // 1. Stoneware Platter & Wood-Fired Sourdough Crust
      const crustP = crustLayer
        ? easeOutBack(getLayerProgress(`pizza-crust:${crustLayer.option.id}`, 460))
        : 1;
      ctx.save();
      ctx.globalAlpha = layers.length === 0 ? 0.65 : crustLayer?.isGhost ? 0.55 : 1;
      ctx.translate(420, 420);
      const cs = 0.92 + 0.08 * Math.min(1.03, crustP);
      ctx.scale(cs, cs);
      ctx.drawImage(crustImg!, -420, -420);
      ctx.restore();

      // 2. Ladle-Spiraling Sauce Spread (expanding circular reveal!)
      if (sauceLayer && sauceImg) {
        const sp = easeOutCubic(getLayerProgress(`pizza-sauce:${sauceLayer.option.id}`, 680));
        ctx.save();
        ctx.globalAlpha = sauceLayer.isGhost ? 0.48 : 1;
        ctx.beginPath();
        ctx.arc(420, 420, 265 * sp, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(sauceImg, 0, 0);
        ctx.restore();
      }

      // 3. Artisanal Cheese (Fior di Latte / Whole Burrata / Smoked Scamorza)
      if (cheeseLayer) {
        ctx.save();
        ctx.globalAlpha = cheeseLayer.isGhost ? 0.5 : 1;
        const cid = `pizza-cheese:${cheeseLayer.option.id}`;
        if (cheeseLayer.option.id === 'cheese-burrata') {
          MOZZ_SPOTS.slice(0, 6).forEach((m, idx) => {
            const p = easeOutCubic(getLayerProgress(cid, 440, idx * 35));
            if (p > 0) drawMozzarellaBlob(ctx, m.x, m.y, 34 * p, m.rot, false);
          });
          const bp = easeOutBack(getLayerProgress(cid, 580, 120));
          if (bp > 0) drawBurrataOrb(ctx, Math.min(1, bp));
        } else {
          const smoked = cheeseLayer.option.id === 'cheese-smoked-scamorza';
          MOZZ_SPOTS.forEach((m, idx) => {
            const p = easeOutCubic(getLayerProgress(cid, 480, idx * 38));
            if (p > 0) {
              drawMozzarellaBlob(ctx, m.x, m.y, 44 * m.scale * (0.4 + 0.6 * p), m.rot, smoked);
            }
          });
        }
        ctx.restore();
      }

      // 4. Gourmet Toppings — EVERY SINGLE PIECE FALLS FROM ABOVE WITH SHADOW & GRAVITY!
      for (const top of toppings) {
        const tid = `pizza-toppings:${top.option.id}`;
        ctx.save();
        ctx.globalAlpha = top.isGhost ? 0.5 : 1;

        if (top.option.id === 'top-mushrooms') {
          MUSHROOM_SPOTS.forEach((s) => {
            const p = easeOutCubic(getLayerProgress(tid, 460, s.delayMs));
            if (p > 0) drawMushroom(ctx, s.x, s.y, s.rot, s.scale, p);
          });
        } else if (top.option.id === 'top-pepperoni') {
          PEPPERONI_SPOTS.forEach((s) => {
            const p = easeOutCubic(getLayerProgress(tid, 460, s.delayMs));
            if (p > 0) drawPepperoni(ctx, s.x, s.y, s.rot, s.scale, p);
          });
        } else if (top.option.id === 'top-olives') {
          OLIVE_SPOTS.forEach((s) => {
            const p = easeOutCubic(getLayerProgress(tid, 420, s.delayMs));
            if (p > 0) drawOlive(ctx, s.x, s.y, s.rot, s.scale, p);
          });
        } else if (top.option.id === 'top-red-onions') {
          ONION_SPOTS.forEach((s) => {
            const p = easeOutCubic(getLayerProgress(tid, 440, s.delayMs));
            if (p > 0) drawOnion(ctx, s.x, s.y, s.rot, s.scale, p);
          });
        } else if (top.option.id === 'top-jalapenos') {
          JALAPENO_SPOTS.forEach((s) => {
            const p = easeOutCubic(getLayerProgress(tid, 420, s.delayMs));
            if (p > 0) drawJalapeno(ctx, s.x, s.y, s.rot, s.scale, p);
          });
        } else if (top.option.id === 'top-halloumi') {
          HALLOUMI_SPOTS.forEach((s) => {
            const p = easeOutCubic(getLayerProgress(tid, 460, s.delayMs));
            if (p > 0) drawHalloumi(ctx, s.x, s.y, s.rot, s.scale, p);
          });
        }

        ctx.restore();
      }

      // 5. Wood-Fired Finish (Fresh Sweet Basil, Glossy Chili Honey Spiral, Parmigiano Snow)
      for (const fin of finishes) {
        const fid = `pizza-finish:${fin.option.id}`;
        ctx.save();
        ctx.globalAlpha = fin.isGhost ? 0.5 : 1;

        if (fin.option.id === 'pfin-basil') {
          BASIL_SPOTS.forEach((s) => {
            const p = easeOutCubic(getLayerProgress(fid, 540, s.delayMs * 1.1));
            if (p > 0) drawBasilLeaf(ctx, s.x, s.y, s.rot, s.scale, p);
          });
        } else if (fin.option.id === 'pfin-chili-honey') {
          const hp = easeOutCubic(getLayerProgress(fid, 740));
          const steps = Math.floor(140 * hp);
          if (steps > 2) {
            ctx.beginPath();
            for (let i = 0; i <= steps; i++) {
              const t = i / 140;
              const angle = t * Math.PI * 6.5;
              const r = 24 + t * 212;
              const hx = 420 + Math.cos(angle) * r;
              const hy = 420 + Math.sin(angle) * r;
              if (i === 0) ctx.moveTo(hx, hy);
              else ctx.lineTo(hx, hy);
            }
            ctx.strokeStyle = 'rgba(218, 134, 24, 0.82)';
            ctx.lineWidth = 7.5;
            ctx.lineCap = 'round';
            ctx.stroke();

            ctx.strokeStyle = 'rgba(255, 232, 166, 0.55)';
            ctx.lineWidth = 2.4;
            ctx.stroke();
          }
        } else if (fin.option.id === 'pfin-parmigiano') {
          const pp = easeOutCubic(getLayerProgress(fid, 720));
          PARM_SPOTS.forEach((s, idx) => {
            const localP = Math.max(0, Math.min(1, pp * 1.4 - (idx / PARM_SPOTS.length) * 0.4));
            if (localP <= 0) return;
            const driftY = (1 - localP) * -45;
            ctx.fillStyle = `rgba(255, 250, 235, ${0.88 * localP})`;
            ctx.beginPath();
            ctx.ellipse(s.x, s.y + driftY, 3.6 * s.scale, 1.8 * s.scale, s.rot, 0, Math.PI * 2);
            ctx.fill();
          });
        }

        ctx.restore();
      }

      if (stillAnimating && !document.hidden) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [layerKey, layers, skipAnimations, compact]);

  return (
    <canvas
      ref={canvasRef}
      width={840}
      height={840}
      aria-label="Wood-fired sourdough pizza live composition"
      className="h-full w-full object-contain"
    />
  );
}
