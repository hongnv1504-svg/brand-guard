"use client";

import { useEffect } from "react";
import { motion, useSpring, useTransform } from "framer-motion";

interface Props { score: number }

function scoreColor(score: number) {
  if (score >= 90) return "#10b981";
  if (score >= 70) return "#f59e0b";
  return "#ef4444";
}

/**
 * Animated SVG donut chart driven by Framer Motion useSpring.
 * Arc and centre number both animate from 0 → score on mount.
 *
 * Geometry: r=67, strokeWidth=18, circumference≈421
 * SVG rotated -90° so the arc starts at 12 o'clock.
 */
export default function ScoreDonut({ score }: Props) {
  const cx = 88;
  const cy = 88;
  const r = 67;
  const sw = 18;
  const circ = 2 * Math.PI * r;   // ≈ 421.0

  // Spring animates the filled arc length from 0 → target
  const filledSpring = useSpring(0, {
    stiffness: 60,
    damping: 18,
    mass: 1.2,
  });

  // Derive strokeDasharray string directly from the spring value
  const dashArray = useTransform(
    filledSpring,
    (val) => `${Math.max(0, val)} ${Math.max(0, circ - val)}`,
  );

  // Count-up number in the centre, stays in sync with the arc
  const displayScore = useTransform(
    filledSpring,
    (val) => String(Math.round((val / circ) * 100)),
  );

  useEffect(() => {
    // Small delay so the animation is visible after first paint
    const t = setTimeout(() => {
      filledSpring.set((score / 100) * circ);
    }, 150);
    return () => clearTimeout(t);
  }, [score, circ, filledSpring]);

  return (
    <div className="relative w-44 h-44">
      {/* SVG rotated so arc starts at 12 o'clock */}
      <svg
        width="176"
        height="176"
        viewBox="0 0 176 176"
        style={{ transform: "rotate(-90deg)" }}
        aria-hidden="true"
      >
        {/* Background track */}
        <circle
          cx={cx} cy={cy} r={r}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth={sw}
        />
        {/* Animated score arc */}
        <motion.circle
          cx={cx} cy={cy} r={r}
          fill="none"
          stroke="#1338E8"
          strokeWidth={sw}
          strokeDasharray={dashArray}
          strokeLinecap="butt"
        />
      </svg>

      {/* Centre label — counter stays in sync with arc spring */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <motion.span className="text-4xl font-extrabold text-slate-900 leading-none">
          {displayScore}
        </motion.span>
        <span className="text-xs font-medium text-slate-400 mt-0.5">/ 100</span>
      </div>
    </div>
  );
}
