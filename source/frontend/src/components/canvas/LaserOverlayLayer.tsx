'use client';

import { memo, useEffect, useState } from 'react';
import { Layer, Group, Line, Circle } from 'react-konva';
import { useBoardStore } from '@/store/useBoardStore';

interface LaserOverlayLayerProps {
  scale: number;
}

const LaserOverlayLayer = memo(function LaserOverlayLayer({ scale }: LaserOverlayLayerProps) {
  const laserStrokes = useBoardStore((state) => state.laserStrokes);
  const [laserNow, setLaserNow] = useState(0);

  const hasActiveLaser = laserStrokes.length > 0;
  useEffect(() => {
    if (!hasActiveLaser) return;
    let rafId = 0;
    const tick = () => {
      const now = Date.now();
      setLaserNow(now);
      useBoardStore.getState().pruneLaserStrokes(now, 1500);
      if (useBoardStore.getState().laserStrokes.length > 0) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [hasActiveLaser]);

  if (!hasActiveLaser) return null;

  return (
    <Layer listening={false}>
      {laserStrokes.map((stroke) => {
        const pts = stroke.points;
        if (pts.length === 0) return null;
        const tip = pts[pts.length - 1];
        const now = Math.max(laserNow, tip.t);
        const tipAlpha = Math.max(0, 1 - (now - tip.t) / 1500);

        return (
          <Group key={stroke.id} listening={false}>
            {pts.length >= 2 &&
              pts.slice(0, -1).map((p0, idx) => {
                const p1 = pts[idx + 1];
                const age = now - p1.t;
                const alpha = Math.max(0, 1 - age / 1500);
                if (alpha <= 0.02) return null;
                return (
                  <Group key={`${stroke.id}-${idx}`} listening={false}>
                    <Line
                      points={[p0.x, p0.y, p1.x, p1.y]}
                      stroke={stroke.color}
                      strokeWidth={(7 * (0.4 + 0.6 * alpha)) / scale}
                      lineCap="round"
                      lineJoin="round"
                      opacity={alpha * 0.45}
                      perfectDrawEnabled={false}
                      listening={false}
                    />
                    <Line
                      points={[p0.x, p0.y, p1.x, p1.y]}
                      stroke="#ffffff"
                      strokeWidth={(2.4 * (0.4 + 0.6 * alpha)) / scale}
                      lineCap="round"
                      lineJoin="round"
                      opacity={alpha * 0.95}
                      perfectDrawEnabled={false}
                      listening={false}
                    />
                  </Group>
                );
              })}
            {tipAlpha > 0.7 && (
              <Circle
                x={tip.x}
                y={tip.y}
                radius={5 / scale}
                fill="#ffffff"
                stroke={stroke.color}
                strokeWidth={2.5 / scale}
                opacity={tipAlpha}
                perfectDrawEnabled={false}
                listening={false}
              />
            )}
          </Group>
        );
      })}
    </Layer>
  );
});

export default LaserOverlayLayer;
