'use client';

import { useEffect, useRef, useState } from 'react';
import { Image as KonvaImage } from 'react-konva';
import Konva from 'konva';
import { BoardElement } from '@/store/useBoardStore';

interface CanvasImageProps {
  element: BoardElement;
  opacity: number;
  draggable: boolean;
  onDragStart: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onDragMove: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onClick: (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => void;
  onTransformStart: () => void;
  onTransform: (e: Konva.KonvaEventObject<Event>) => void;
  onTransformEnd: (e: Konva.KonvaEventObject<Event>) => void;
}

export default function CanvasImage({
  element,
  opacity,
  draggable,
  onDragStart,
  onDragMove,
  onDragEnd,
  onClick,
  onTransformStart,
  onTransform,
  onTransformEnd,
}: CanvasImageProps) {
  const src = (element.src as string) || '';
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const imageRef = useRef<Konva.Image>(null);

  useEffect(() => {
    if (!src) return;
    let cancelled = false;
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!cancelled) {
        setImage(img);
        imageRef.current?.getLayer()?.batchDraw();
      }
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  const width = Math.max(20, Math.abs((element.width as number) || 240));
  const height = Math.max(20, Math.abs((element.height as number) || 180));

  return (
    <KonvaImage
      ref={imageRef}
      id={element.id}
      image={image ?? undefined}
      x={(element.x as number) || 0}
      y={(element.y as number) || 0}
      width={width}
      height={height}
      scaleX={1}
      scaleY={1}
      rotation={element.rotation || 0}
      opacity={opacity}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onClick={onClick}
      onTap={onClick}
      onTransformStart={onTransformStart}
      onTransform={onTransform}
      onTransformEnd={onTransformEnd}
    />
  );
}
