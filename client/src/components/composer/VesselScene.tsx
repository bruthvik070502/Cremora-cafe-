'use client';

import { AnimatePresence, motion } from 'framer-motion';
import React, { useMemo } from 'react';
import type { MenuItem, OptionDef } from '@/types/cremora';
import { PizzaPhotorealStage } from './PizzaPhotorealStage';

export interface ActiveLayerItem {
  stepId: string;
  stepTitle: string;
  option: OptionDef;
  isGhost?: boolean;
  isDimmed?: boolean;
}

export interface ComputedAnnotation {
  id: string;
  label: string;
  detail: string;
  anchorY: number;
  labelY: number;
  color: string;
  isGhost?: boolean;
}

interface VesselSceneProps {
  item: MenuItem;
  layers: ActiveLayerItem[];
  activeAction: { option: OptionDef; key: number } | null;
  sizeId?: string;
  skipAnimations?: boolean;
  uid?: string;
}

export function computeLayerAnnotations(
  item: MenuItem,
  layers: ActiveLayerItem[],
): ComputedAnnotation[] {
  const isDrink =
    item.vessel === 'tall-glass' || item.vessel === 'mug' || item.vessel === 'cup-and-saucer';

  const raw: ComputedAnnotation[] = layers.map((entry, idx) => {
    const { option } = entry;
    const kind = option.layer.kind;
    let anchorY = 300;

    if (isDrink) {
      if (option.id.startsWith('ice')) anchorY = 395;
      else if (entry.stepId.includes('milk')) anchorY = 358;
      else if (
        entry.stepId.includes('pistachio') ||
        entry.stepId.includes('swirl') ||
        entry.stepId.includes('ganache') ||
        entry.stepId.includes('syrup')
      )
        anchorY = 314;
      else if (
        entry.stepId.includes('espresso') ||
        entry.stepId.includes('shot') ||
        entry.stepId.includes('matcha') ||
        entry.stepId.includes('brew')
      )
        anchorY = 250;
      else if (kind === 'foam') anchorY = 188;
      else if (option.action.type === 'sift') anchorY = 160;
      else if (option.action.type === 'sprinkle' || kind === 'topping' || kind === 'garnish')
        anchorY = 136;
      else anchorY = 360 - idx * 34;
    } else {
      anchorY = Math.max(150, 380 - idx * 42);
    }

    const detail =
      option.layer.annotationDetail ??
      [
        option.detail,
        option.priceDelta > 0
          ? `+₹${option.priceDelta / 100}`
          : option.priceDelta < 0
            ? `-₹${Math.abs(option.priceDelta) / 100}`
            : null,
      ]
        .filter(Boolean)
        .join(' · ');

    return {
      id: `${entry.stepId}:${option.id}`,
      label: option.layer.annotationLabel ?? option.label,
      detail: detail || 'Selected layer',
      anchorY,
      labelY: anchorY,
      color: option.swatchColor,
      isGhost: entry.isGhost,
    };
  });

  const sorted = [...raw].sort((a, b) => a.anchorY - b.anchorY);
  const minGap = 48;
  let prevY = 92;

  for (const ann of sorted) {
    ann.labelY = Math.max(prevY, Math.min(452, ann.anchorY));
    prevY = ann.labelY + minGap;
  }

  if (sorted.length > 0 && sorted[sorted.length - 1]!.labelY > 456) {
    let cursor = 456;
    for (let i = sorted.length - 1; i >= 0; i--) {
      sorted[i]!.labelY = Math.min(sorted[i]!.labelY, cursor);
      cursor = sorted[i]!.labelY - minGap;
    }
  }

  return sorted;
}

function getSizeTransform(
  item: MenuItem,
  sizeId?: string,
): { scaleX: number; scaleY: number; label: string } {
  const matched = item.sizes.find((s) => s.id === sizeId) ?? item.sizes[0];
  const label = matched?.volumeLabel ?? 'Regular';
  if (!sizeId) return { scaleX: 1, scaleY: 1, label };
  if (sizeId === 'grande-500') return { scaleX: 1.09, scaleY: 1.13, label };
  if (
    sizeId === 'large' ||
    sizeId === 'large-plate' ||
    sizeId === 'sharing' ||
    sizeId === 'double-cortado'
  ) {
    return { scaleX: 1.02, scaleY: 1.04, label };
  }
  return { scaleX: 0.92, scaleY: 0.92, label };
}

export function VesselScene({
  item,
  layers,
  activeAction,
  sizeId,
  skipAnimations = false,
  uid = 'main',
}: VesselSceneProps) {
  const isDrink =
    item.vessel === 'tall-glass' || item.vessel === 'mug' || item.vessel === 'cup-and-saucer';
  const isPizza = item.category === 'pizzas' || item.slug.includes('pizza');

  const sizeMetrics = getSizeTransform(item, sizeId);

  const visualState = useMemo(() => {
    const milkLayer = layers.find((l) => l.stepId.includes('milk'));
    const swirlLayer = layers.find(
      (l) =>
        l.stepId.includes('pistachio') ||
        l.stepId.includes('swirl') ||
        l.stepId.includes('ganache') ||
        l.stepId.includes('syrup'),
    );
    const espressoLayer = layers.find(
      (l) =>
        l.stepId.includes('espresso') ||
        l.stepId.includes('shot') ||
        l.stepId.includes('matcha') ||
        l.stepId.includes('brew') ||
        l.stepId.includes('chai') ||
        l.stepId.includes('cacao'),
    );
    const foamLayer = layers.find((l) => l.option.layer.kind === 'foam');
    const siftLayer = layers.find((l) => l.option.action.type === 'sift');
    const sprinkleLayers = layers.filter((l) => l.option.action.type === 'sprinkle');
    const drizzleLayers = layers.filter((l) => l.option.action.type === 'drizzle');
    const fillingLayers = layers.filter((l) => l.option.layer.kind === 'filling');
    const solidLayers = layers.filter((l) => l.option.layer.kind === 'solid');
    const garnishLayers = layers.filter((l) => l.option.layer.kind === 'garnish');
    const breadLayer = layers.find((l) => l.option.layer.kind === 'bread');
    const isTorched = layers.some((l) => l.option.action.type === 'torch');

    const explicitLayerPhoto = [...layers]
      .reverse()
      .find((l) => l.option.layer.imageUrl && l.option.layer.imageUrl.endsWith('.jpg'))
      ?.option.layer.imageUrl;

    const isTiramisuGlass =
      item.slug === 'the-tiramisu-pour' ||
      item.slug === 'custom-drink-builder' ||
      item.slug === 'pistachio-matcha';

    const drinkHeroPhoto =
      swirlLayer?.option.id.includes('ganache') || item.slug.includes('mocha')
        ? '/images/iced-mocha.jpg'
        : item.slug === 'cold-brew'
          ? '/images/cold-brew.jpg'
          : isTiramisuGlass
            ? '/images/tiramisu-5-cream.jpg'
            : item.image?.endsWith('.jpg')
              ? item.image
              : '/images/iced-latte.jpg';

    let heroPhotoClip = 'inset(100% 0 0 0)';
    let showHeroPhoto = false;
    if (foamLayer) {
      heroPhotoClip = 'inset(0% 0 0 0)';
      showHeroPhoto = true;
    } else if (espressoLayer) {
      heroPhotoClip = 'inset(33% 0 0 0)';
      showHeroPhoto = true;
    } else if (swirlLayer) {
      heroPhotoClip = 'inset(44% 0 0 0)';
      showHeroPhoto = true;
    }

    let photoFilter = 'none';
    if (espressoLayer?.option.id === 'espresso-triple') {
      photoFilter = 'contrast(1.08) brightness(0.94)';
    } else if (espressoLayer?.option.id === 'espresso-single') {
      photoFilter = 'brightness(1.05) saturate(0.95)';
    } else if (milkLayer?.option.id.includes('almond')) {
      photoFilter = 'sepia(0.08) saturate(1.04)';
    } else if (espressoLayer?.option.id.includes('matcha') || item.slug.includes('matcha')) {
      photoFilter = 'hue-rotate(14deg) saturate(1.18)';
    } else if (isTorched) {
      photoFilter = 'contrast(1.08) saturate(1.14) brightness(0.96)';
    }

    // Choose base photo for croissants/sandwiches dynamically as selections build up
    let platePhoto = item.image?.endsWith('.jpg') ? item.image : '/images/butter-croissant.jpg';
    if (explicitLayerPhoto) {
      platePhoto = explicitLayerPhoto;
    } else if (layers.length === 0 && (item.slug.includes('croissant') || item.slug.includes('sandwich'))) {
      platePhoto = '/images/butter-croissant.jpg';
    }

    return {
      milkLayer,
      swirlLayer,
      espressoLayer,
      foamLayer,
      siftLayer,
      sprinkleLayers,
      drizzleLayers,
      fillingLayers,
      solidLayers,
      garnishLayers,
      breadLayer,
      isTorched,
      drinkHeroPhoto,
      heroPhotoClip,
      showHeroPhoto,
      photoFilter,
      platePhoto,
    };
  }, [item, layers]);

  const dur = skipAnimations ? 0.12 : 0.68;
  const activeColor =
    activeAction?.option.layer.colors[0] ?? activeAction?.option.swatchColor ?? '#8FA84B';
  const isPouringStream =
    activeAction &&
    (activeAction.option.action.type === 'pour' || activeAction.option.action.type === 'drizzle');
  const isDroppingIce =
    activeAction && activeAction.option.action.type === 'drop' && isDrink;

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-visible select-none">
      {/* Live Physical Size Scaling (300/420/500ml drinks OR 8"/10"/12" pizzas!) */}
      <motion.div
        animate={{
          scaleX: sizeMetrics.scaleX,
          scaleY: sizeMetrics.scaleY,
        }}
        transition={{ type: 'spring', stiffness: 220, damping: 24 }}
        style={{ transformOrigin: isPizza ? 'center center' : 'center 84%' }}
        className="relative h-full w-full"
      >
        {/* ==================== 1. PHOTOREALISTIC RETINA CANVAS WOOD-FIRED SOURDOUGH PIZZA STAGE ==================== */}
        {isPizza ? (
          <div className="relative flex h-full w-full items-center justify-center p-2">
            <PizzaPhotorealStage layers={layers} skipAnimations={skipAnimations} />
          </div>
        ) : (
          /* ==================== 2. PHOTOREALISTIC DRINKS, CROISSANTS & SANDWICHES ==================== */
          <div
            className="relative h-full w-full overflow-hidden rounded-[2.5rem]"
            style={{
              WebkitMaskImage:
                'radial-gradient(ellipse 68% 72% at 50% 54%, #000 66%, rgba(0,0,0,0.85) 80%, transparent 99%)',
              maskImage:
                'radial-gradient(ellipse 68% 72% at 50% 54%, #000 66%, rgba(0,0,0,0.85) 80%, transparent 99%)',
            }}
          >
            {isDrink ? (
              <>
                <motion.img
                  src="/images/tiramisu-1-ice.jpg"
                  alt={`${item.name} crystal glass`}
                  animate={{ opacity: layers.length === 0 ? 0.88 : 1 }}
                  transition={{ duration: 0.35 }}
                  className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                  style={{ filter: visualState.photoFilter }}
                />

                <motion.img
                  src="/images/tiramisu-2-milk.jpg"
                  alt="Cold milk poured over crystal ice"
                  initial={false}
                  animate={{
                    opacity: visualState.milkLayer ? (visualState.milkLayer.isGhost ? 0.48 : 1) : 0,
                    clipPath: visualState.milkLayer ? 'inset(0% 0 0 0)' : 'inset(84% 0 0 0)',
                  }}
                  transition={{ duration: dur, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                  style={{ filter: visualState.photoFilter }}
                />

                <motion.img
                  src={visualState.drinkHeroPhoto}
                  alt={`${item.name} layered pour`}
                  initial={false}
                  animate={{
                    opacity: visualState.showHeroPhoto
                      ? visualState.foamLayer?.isGhost ||
                        visualState.espressoLayer?.isGhost ||
                        visualState.swirlLayer?.isGhost
                        ? 0.55
                        : 1
                      : 0,
                    clipPath: visualState.heroPhotoClip,
                  }}
                  transition={{ duration: dur, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                  style={{ filter: visualState.photoFilter }}
                />

                <AnimatePresence>
                  {visualState.siftLayer && (
                    <motion.div
                      key={`cocoa-${visualState.siftLayer.option.id}`}
                      initial={skipAnimations ? false : { opacity: 0, y: -18, scale: 0.92 }}
                      animate={{
                        opacity: visualState.siftLayer.isGhost ? 0.45 : 0.92,
                        y: 0,
                        scale: 1,
                      }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: dur }}
                      className="pointer-events-none absolute left-[31%] right-[31%] top-[22.5%] h-[11%] rounded-[50%] mix-blend-multiply"
                      style={{
                        background: `radial-gradient(ellipse 68% 62% at 50% 48%, ${
                          visualState.siftLayer.option.layer.colors[0] ?? '#432212'
                        } 0%, ${
                          visualState.siftLayer.option.layer.colors[1] ?? '#2B140A'
                        } 58%, transparent 94%)`,
                        filter: 'blur(2.5px)',
                      }}
                    />
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {visualState.sprinkleLayers.map((sprinkle) => (
                    <motion.svg
                      key={`crumble-${sprinkle.option.id}`}
                      viewBox="0 0 200 70"
                      initial={skipAnimations ? false : { opacity: 0, y: -38 }}
                      animate={{ opacity: sprinkle.isGhost ? 0.5 : 0.98, y: 0 }}
                      exit={{ opacity: 0, y: -12 }}
                      transition={{ duration: dur, ease: [0.22, 1, 0.36, 1] }}
                      className="pointer-events-none absolute left-[34%] right-[34%] top-[20.5%] h-[11%] w-[32%]"
                    >
                      {[
                        [76, 36, 10, 6, -16],
                        [88, 28, 9, 6, 22],
                        [98, 23, 11, 7, -8],
                        [110, 27, 10, 6, 18],
                        [122, 35, 9, 6, -24],
                        [84, 41, 8, 5, 32],
                        [95, 36, 10, 6, -10],
                        [107, 38, 9, 6, 14],
                        [117, 42, 8, 5, -18],
                        [92, 19, 8, 5, 8],
                        [104, 18, 9, 5, -14],
                      ].map(([x, y, w, h, rot], idx) => (
                        <g key={idx}>
                          <rect
                            x={x!}
                            y={y! + 1.5}
                            width={w!}
                            height={h!}
                            rx="2"
                            transform={`rotate(${rot!} ${x!} ${y!})`}
                            fill="rgba(26,18,12,0.34)"
                          />
                          <rect
                            x={x!}
                            y={y!}
                            width={w!}
                            height={h!}
                            rx="2"
                            transform={`rotate(${rot!} ${x!} ${y!})`}
                            fill={sprinkle.option.layer.colors[idx % sprinkle.option.layer.colors.length] ?? '#8FA84B'}
                          />
                        </g>
                      ))}
                    </motion.svg>
                  ))}
                </AnimatePresence>
              </>
            ) : (
              /* ==================== CROISSANTS & SANDWICHES: REAL PHOTO + LIVE VISIBLE ADDED ITEMS! ==================== */
              <div className="relative h-full w-full">
                <AnimatePresence mode="wait">
                  <motion.img
                    key={visualState.platePhoto}
                    src={visualState.platePhoto}
                    alt={item.name}
                    initial={skipAnimations ? false : { opacity: 0, scale: 0.96, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.42 }}
                    style={{ filter: visualState.photoFilter }}
                    className="pointer-events-none absolute inset-0 h-full w-full object-contain p-3"
                  />
                </AnimatePresence>

                {/* LIVE VISUAL INGREDIENT OVERLAYS ON CROISSANT / SANDWICH SO EVERY CLICK VISIBLY ADDS THE ITEM! */}
                <svg
                  viewBox="0 0 420 560"
                  className="pointer-events-none absolute inset-0 z-20 h-full w-full"
                >
                  {/* 1. Spread / Interior Filling Ribbon (Nutella, Pesto, Berry Jam, Butter, Truffle Aioli, Chive Cheese) */}
                  {visualState.fillingLayers
                    .filter((f) => !f.option.layer.imageUrl)
                    .map((fill, idx) => (
                      <motion.g
                        key={`ov-fill-${fill.option.id}`}
                        initial={skipAnimations ? false : { scaleX: 0, opacity: 0 }}
                        animate={{ scaleX: 1, opacity: fill.isGhost ? 0.5 : 0.92 }}
                        transition={{ duration: dur, ease: [0.22, 1, 0.36, 1] }}
                        style={{ transformOrigin: '130px 300px' }}
                      >
                        <path
                          d={`M124 ${304 - idx * 8} Q178 ${286 - idx * 8} 214 ${300 - idx * 8} T298 ${306 - idx * 8} Q262 ${326 - idx * 8} 206 ${322 - idx * 8} T124 ${304 - idx * 8} Z`}
                          fill={fill.option.layer.colors[0] ?? fill.option.swatchColor}
                          stroke={fill.option.layer.colors[1] ?? 'rgba(26,20,14,0.22)'}
                          strokeWidth="1.2"
                        />
                      </motion.g>
                    ))}

                  {/* 2. Added Cheese Melt / Protein / Avocado / Salmon Slices Dropping Into Sandwich */}
                  {visualState.solidLayers
                    .filter((s) => !s.option.layer.imageUrl)
                    .map((solid, idx) => {
                      const isCheese =
                        solid.option.id.includes('cheddar') || solid.option.id.includes('gruyere');
                      const isSalmon = solid.option.id.includes('salmon');
                      const isAvo = solid.option.id.includes('avocado');
                      return (
                        <motion.g
                          key={`ov-solid-${solid.option.id}`}
                          initial={skipAnimations ? false : { y: -55, opacity: 0 }}
                          animate={{ y: 0, opacity: solid.isGhost ? 0.5 : 0.96 }}
                          transition={{ type: 'spring', stiffness: 250, damping: 18 }}
                        >
                          {isCheese ? (
                            <path
                              d="M142 292 L278 292 L262 326 L224 312 L192 332 L154 312 Z"
                              fill={solid.option.layer.colors[0] ?? '#E8B047'}
                              stroke="#B87E20"
                              strokeWidth="1.4"
                            />
                          ) : isSalmon ? (
                            <path
                              d="M138 296 Q178 278 214 294 T286 296 Q256 318 210 314 T138 296 Z"
                              fill="#E89276"
                              stroke="#F6C5B4"
                              strokeWidth="1.8"
                              strokeDasharray="6 6"
                            />
                          ) : isAvo ? (
                            <g>
                              {[0, 1, 2, 3].map((k) => (
                                <ellipse
                                  key={k}
                                  cx={156 + k * 34}
                                  cy={298}
                                  rx="20"
                                  ry="9"
                                  transform={`rotate(-12 ${156 + k * 34} 298)`}
                                  fill="#8CA852"
                                  stroke="#587028"
                                  strokeWidth="1.2"
                                />
                              ))}
                            </g>
                          ) : (
                            <rect
                              x={148 + idx * 4}
                              y={288 - idx * 10}
                              width="124"
                              height="18"
                              rx="8"
                              fill={solid.option.layer.colors[0] ?? solid.option.swatchColor}
                              stroke="rgba(26,20,14,0.25)"
                            />
                          )}
                        </motion.g>
                      );
                    })}

                  {/* 3. Added Greens / Arugula & Heirloom Tomato Peeking Out of Sandwich */}
                  {visualState.garnishLayers
                    .filter((g) => g.option.action.type !== 'drizzle')
                    .map((g) => (
                      <motion.g
                        key={`ov-garn-${g.option.id}`}
                        initial={skipAnimations ? false : { y: -44, opacity: 0 }}
                        animate={{ y: 0, opacity: g.isGhost ? 0.5 : 0.96 }}
                        transition={{ type: 'spring', stiffness: 250, damping: 18 }}
                      >
                        {/* Crisp baby arugula leaves */}
                        {[
                          [142, 286, -24],
                          [188, 276, 12],
                          [236, 278, -14],
                          [276, 288, 28],
                        ].map(([x, y, rot], i) => (
                          <path
                            key={i}
                            d="M0 -14 C10 -8 12 8 0 14 C-12 8 -10 -8 0 -14 Z"
                            transform={`translate(${x!}, ${y!}) rotate(${rot!})`}
                            fill="#4D782B"
                            stroke="#2F5216"
                            strokeWidth="1"
                          />
                        ))}
                        {/* Juicy heirloom tomato slices */}
                        <ellipse cx="176" cy="292" rx="18" ry="8" fill="#C94132" stroke="#E5796C" strokeWidth="1.5" />
                        <ellipse cx="244" cy="294" rx="18" ry="8" fill="#C94132" stroke="#E5796C" strokeWidth="1.5" />
                      </motion.g>
                    ))}

                  {/* 4. Glossy Drizzle (Dark Chocolate / White Chocolate / Balsamic / Caramel / Maple) */}
                  {visualState.drizzleLayers.map((dr) => (
                    <motion.path
                      key={`ov-driz-${dr.option.id}`}
                      d="M142 256 Q164 218 182 266 T222 264 T262 258 T288 272"
                      fill="none"
                      stroke={dr.option.layer.colors[0] ?? dr.option.swatchColor}
                      strokeWidth="5"
                      strokeLinecap="round"
                      pathLength={1}
                      strokeDasharray="1"
                      initial={skipAnimations ? false : { strokeDashoffset: 1, opacity: 0 }}
                      animate={{ strokeDashoffset: 0, opacity: dr.isGhost ? 0.5 : 0.95 }}
                      transition={{ duration: dur }}
                    />
                  ))}

                  {/* 5. Powdered Sugar / Cocoa Snow Dusting Across Croissant or Pastry */}
                  {visualState.siftLayer && (
                    <motion.g
                      key={`ov-sift-${visualState.siftLayer.option.id}`}
                      initial={skipAnimations ? false : { opacity: 0, y: -22 }}
                      animate={{ opacity: visualState.siftLayer.isGhost ? 0.45 : 0.85, y: 0 }}
                      transition={{ duration: dur }}
                    >
                      <ellipse
                        cx="210"
                        cy="258"
                        rx="76"
                        ry="26"
                        fill={visualState.siftLayer.option.layer.colors[0] ?? '#FFFFFF'}
                        fillOpacity="0.45"
                        style={{ filter: 'blur(6px)' }}
                      />
                      {Array.from({ length: 34 }).map((_, i) => (
                        <circle
                          key={i}
                          cx={146 + ((i * 37) % 128)}
                          cy={236 + ((i * 23) % 44)}
                          r={1.3 + (i % 3) * 0.6}
                          fill={visualState.siftLayer?.option.layer.colors[0] ?? '#FFFFFF'}
                        />
                      ))}
                    </motion.g>
                  )}

                  {/* 6. Sprinkled Almond Flakes / Crushed Pistachio / Sea Salt / Capers */}
                  {visualState.sprinkleLayers.map((sp) => (
                    <motion.g
                      key={`ov-spr-${sp.option.id}`}
                      initial={skipAnimations ? false : { y: -42, opacity: 0 }}
                      animate={{ y: 0, opacity: sp.isGhost ? 0.5 : 0.98 }}
                      transition={{ duration: dur, ease: 'easeOut' }}
                    >
                      {[
                        [164, 248, 10, 5, -22],
                        [184, 238, 9, 5, 18],
                        [204, 232, 11, 6, -8],
                        [224, 236, 10, 5, 26],
                        [244, 246, 9, 5, -16],
                        [176, 260, 8, 4, 34],
                        [198, 254, 10, 5, -12],
                        [220, 256, 9, 5, 14],
                        [238, 264, 8, 4, -24],
                        [256, 258, 8, 5, 22],
                      ].map(([x, y, w, h, rot], idx) => (
                        <rect
                          key={idx}
                          x={x!}
                          y={y!}
                          width={w!}
                          height={h!}
                          rx="2"
                          transform={`rotate(${rot!} ${x!} ${y!})`}
                          fill={sp.option.layer.colors[idx % sp.option.layer.colors.length] ?? '#8FA84B'}
                          stroke="rgba(26,20,14,0.22)"
                          strokeWidth="0.6"
                        />
                      ))}
                    </motion.g>
                  ))}
                </svg>
              </div>
            )}

            {/* Glossy Liquid Pour Stream descending cleanly from top edge */}
            <AnimatePresence>
              {isPouringStream && !skipAnimations && (
                <motion.svg
                  key={`stream-${activeAction.key}`}
                  viewBox="0 0 420 560"
                  className="pointer-events-none absolute inset-0 z-30 h-full w-full"
                >
                  <defs>
                    <linearGradient id={`stream-grad-${uid}`} x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor={activeColor} stopOpacity="0.92" />
                      <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.48" />
                      <stop offset="100%" stopColor={activeColor} stopOpacity="0.96" />
                    </linearGradient>
                  </defs>
                  <motion.path
                    d="M210 -10 Q207 135 210 295"
                    fill="none"
                    stroke={`url(#stream-grad-${uid})`}
                    strokeWidth={Math.max(8, activeAction.option.action.streamWidth * 1.15)}
                    strokeLinecap="round"
                    pathLength={1}
                    strokeDasharray="1"
                    initial={{ strokeDashoffset: 1, opacity: 0.95 }}
                    animate={{ strokeDashoffset: [1, 0, 0, -1], opacity: [0.95, 1, 0.95, 0] }}
                    transition={{
                      duration: Math.max(0.65, activeAction.option.action.durationMs / 1000),
                      ease: 'easeInOut',
                    }}
                  />
                  <motion.ellipse
                    cx="210"
                    cy="290"
                    rx="14"
                    ry="5"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeOpacity="0.7"
                    strokeWidth="2"
                    initial={{ scale: 0.4, opacity: 0.9 }}
                    animate={{ scale: 3.4, opacity: 0 }}
                    transition={{ duration: 0.65, delay: 0.2 }}
                    style={{ transformOrigin: '210px 290px' }}
                  />
                </motion.svg>
              )}
            </AnimatePresence>

            {/* Crystal Ice Cubes Dropping One-by-One Into the Glass */}
            <AnimatePresence>
              {isDroppingIce && !skipAnimations && (
                <motion.svg
                  key={`ice-drop-${activeAction.key}`}
                  viewBox="0 0 420 560"
                  className="pointer-events-none absolute inset-0 z-30 h-full w-full"
                >
                  {[0, 1, 2, 3, 4].map((idx) => (
                    <motion.rect
                      key={idx}
                      x={182 + (idx % 3) * 18}
                      y={-40}
                      width="32"
                      height="32"
                      rx="7"
                      fill="rgba(248,252,255,0.68)"
                      stroke="rgba(255,255,255,0.95)"
                      strokeWidth="1.6"
                      initial={{ y: -20, opacity: 0.9, rotate: -18 }}
                      animate={{
                        y: 390,
                        opacity: [0.9, 1, 0],
                        rotate: 14 * (idx % 2 === 0 ? 1 : -1),
                      }}
                      transition={{ duration: 0.56, delay: idx * 0.08, ease: [0.55, 0, 1, 0.45] }}
                    />
                  ))}
                </motion.svg>
              )}
            </AnimatePresence>

            {/* Subtle Rising Steam on Hot Items */}
            {item.isHot && !skipAnimations && (
              <svg
                viewBox="0 0 420 560"
                className="pointer-events-none absolute inset-0 z-20 h-full w-full opacity-35"
              >
                <path
                  d="M190 155 Q178 122 194 94"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="4"
                  strokeLinecap="round"
                  className="animate-steam-1"
                />
                <path
                  d="M230 150 Q242 116 226 86"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  className="animate-steam-2"
                />
              </svg>
            )}
          </div>
        )}
      </motion.div>

      {/* Live Physical Size Measurement Gauge (300/420/500ml OR 8"/10"/12" Pizza!) */}
      {sizeId && (isDrink || isPizza) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-1 top-1/2 hidden -translate-y-1/2 flex-col items-center gap-1.5 sm:flex"
        >
          <span className="h-12 w-[1px] bg-ink/20" />
          <motion.span
            key={sizeId}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-full border border-[var(--hairline)] bg-[var(--surface-strong)] px-2.5 py-0.5 tabular-nums text-[10px] font-medium text-ink shadow-xs"
          >
            {sizeMetrics.label}
          </motion.span>
          <span className="h-12 w-[1px] bg-ink/20" />
        </div>
      )}
    </div>
  );
}
