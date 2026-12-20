'use client';

import { memo } from 'react';
import { useBoardStore } from '@/store/useBoardStore';
import { useTranslation } from '@/store/useLanguageStore';

interface RemoteCursorsOverlayProps {
  stagePos: { x: number; y: number };
  scale: number;
}

const RemoteCursorsOverlay = memo(function RemoteCursorsOverlay({
  stagePos,
  scale,
}: RemoteCursorsOverlayProps) {
  const cursors = useBoardStore((state) => state.cursors);
  const { t } = useTranslation();

  const entries = Object.entries(cursors);
  if (entries.length === 0) return null;

  return (
    <>
      {entries.map(([socketId, cursor]) => {
        const screenX = cursor.x * scale + stagePos.x;
        const screenY = cursor.y * scale + stagePos.y;

        return (
          <div
            key={socketId}
            className="absolute top-0 left-0 z-50 pointer-events-none flex flex-col items-center will-change-transform"
            style={{
              transform: `translate3d(${screenX}px, ${screenY}px, 0)`,
              transition: 'transform 0.05s linear',
            }}
          >
            <svg
              width="24"
              height="36"
              viewBox="0 0 24 36"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              style={{ filter: 'drop-shadow(2px 2px 2px rgba(0,0,0,0.2))' }}
            >
              <path
                d="M5.65376 2.15376C5.40183 1.56586 4.59817 1.56586 4.34624 2.15376L0.26477 11.6766C0.0384261 12.2047 0.536768 12.7535 1.07663 12.5701L5 11.2384L8.92337 12.5701C9.46323 12.7535 9.96157 12.2047 9.73523 11.6766L5.65376 2.15376Z"
                fill={cursor.color}
                stroke="white"
                strokeWidth="1.5"
                transform="scale(2) rotate(-15) translate(0, 0)"
              />
            </svg>
            <div
              className="px-2 py-0.5 rounded text-white text-xs font-semibold whitespace-nowrap"
              style={{ backgroundColor: cursor.color, marginTop: '-5px', marginLeft: '20px' }}
            >
              {!cursor.username || cursor.username === 'Misafir' || cursor.username === 'Guest'
                ? t.common.guest
                : cursor.username}
            </div>
          </div>
        );
      })}
    </>
  );
});

export default RemoteCursorsOverlay;
