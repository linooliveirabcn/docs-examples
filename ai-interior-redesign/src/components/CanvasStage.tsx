"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Stage, Layer, Image as KonvaImage, Line, Rect, Circle } from "react-konva";
import type Konva from "konva";
import type { KonvaEventObject } from "konva/lib/Node";
import { AnnotationShape, ToolMode } from "@/types";

const MIN_SCALE = 0.05;
const MAX_SCALE = 8;
const HIGHLIGHT_STROKE = "rgba(220, 38, 38, 0.9)";
const HIGHLIGHT_FILL = "rgba(220, 38, 38, 0.35)";

interface Point {
  x: number;
  y: number;
}

function distanceBetween(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function midpointOf(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

interface CanvasStageProps {
  imageDataUrl: string;
  imageWidth: number;
  imageHeight: number;
  tool: ToolMode;
  brushSize: number;
  disabled?: boolean;
  pendingShape: AnnotationShape | null;
  fitToken: number;
  onShapeComplete: (shape: AnnotationShape, anchorScreen: Point) => void;
  onZoomChange?: (scale: number) => void;
}

export default function CanvasStage({
  imageDataUrl,
  imageWidth,
  imageHeight,
  tool,
  brushSize,
  disabled,
  pendingShape,
  fitToken,
  onShapeComplete,
  onZoomChange,
}: CanvasStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);

  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const [scale, setScale] = useState(1);
  const [pos, setPos] = useState<Point>({ x: 0, y: 0 });
  const [imageObj, setImageObj] = useState<HTMLImageElement | null>(null);
  const [isSpaceDown, setIsSpaceDown] = useState(false);

  const [brushPoints, setBrushPoints] = useState<number[] | null>(null);
  const [rectStart, setRectStart] = useState<Point | null>(null);
  const [rectCurrent, setRectCurrent] = useState<Point | null>(null);
  const [lassoPoints, setLassoPoints] = useState<number[]>([]);
  const [lassoCursor, setLassoCursor] = useState<Point | null>(null);

  // Estado do gesto de pinça (dois dedos): distância e centro do gesto anterior.
  const pinchDistRef = useRef<number | null>(null);
  const pinchCenterRef = useRef<Point | null>(null);

  const isDrawingTool = tool === "brush" || tool === "rect" || tool === "lasso";
  const canDraw = isDrawingTool && !disabled && !pendingShape && !isSpaceDown;

  // Redimensiona o stage com o container
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setStageSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(el);
    setStageSize({ width: el.clientWidth, height: el.clientHeight });
    return () => observer.disconnect();
  }, []);

  // Carrega a imagem atual
  useEffect(() => {
    if (!imageDataUrl) return;
    let cancelled = false;
    const img = new window.Image();
    img.onload = () => {
      if (!cancelled) setImageObj(img);
    };
    img.src = imageDataUrl;
    return () => {
      cancelled = true;
    };
  }, [imageDataUrl]);

  const fitToScreen = useCallback(() => {
    if (!stageSize.width || !stageSize.height || !imageWidth || !imageHeight) return;
    const padding = 32;
    const scaleX = (stageSize.width - padding) / imageWidth;
    const scaleY = (stageSize.height - padding) / imageHeight;
    const newScale = Math.min(scaleX, scaleY, MAX_SCALE);
    const newPos = {
      x: (stageSize.width - imageWidth * newScale) / 2,
      y: (stageSize.height - imageHeight * newScale) / 2,
    };
    setScale(newScale);
    setPos(newPos);
  }, [stageSize, imageWidth, imageHeight]);

  useEffect(() => {
    // Recentra/reajusta o zoom ao redimensionar o container, trocar de versão ou
    // clicar em "ajustar à tela" — reação a mudanças externas, não estado derivável no render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fitToScreen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageSize.width, stageSize.height, imageWidth, imageHeight, fitToken]);

  useEffect(() => {
    onZoomChange?.(scale);
  }, [scale, onZoomChange]);

  // Barra de espaço para modo "mover"
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      const tag = el?.tagName?.toLowerCase();
      return tag === "input" || tag === "textarea";
    };
    const down = (e: KeyboardEvent) => {
      if (e.code === "Space" && !isTypingTarget(e.target)) {
        e.preventDefault();
        setIsSpaceDown(true);
      }
      if (e.code === "Escape") {
        setBrushPoints(null);
        setRectStart(null);
        setRectCurrent(null);
        setLassoPoints([]);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") setIsSpaceDown(false);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  // Reseta desenho em progresso ao trocar de ferramenta
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBrushPoints(null);
    setRectStart(null);
    setRectCurrent(null);
    setLassoPoints([]);
    setLassoCursor(null);
  }, [tool]);

  const toImagePoint = useCallback(
    (pointer: Point): Point => ({
      x: (pointer.x - pos.x) / scale,
      y: (pointer.y - pos.y) / scale,
    }),
    [pos, scale]
  );

  const toScreenPoint = useCallback(
    (image: Point): Point => ({
      x: image.x * scale + pos.x,
      y: image.y * scale + pos.y,
    }),
    [pos, scale]
  );

  const handleWheel = (e: KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    const oldScale = scale;
    const mousePointTo = {
      x: (pointer.x - pos.x) / oldScale,
      y: (pointer.y - pos.y) / oldScale,
    };
    const direction = e.evt.deltaY > 0 ? -1 : 1;
    const scaleBy = 1.08;
    let newScale = direction > 0 ? oldScale * scaleBy : oldScale / scaleBy;
    newScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, newScale));

    setScale(newScale);
    setPos({
      x: pointer.x - mousePointTo.x * newScale,
      y: pointer.y - mousePointTo.y * newScale,
    });
  };

  const finishShape = (shape: AnnotationShape, lastImagePoint: Point) => {
    const anchor = toScreenPoint(lastImagePoint);
    onShapeComplete(shape, anchor);
    setBrushPoints(null);
    setRectStart(null);
    setRectCurrent(null);
    setLassoPoints([]);
    setLassoCursor(null);
  };

  const handleMouseDown = () => {
    if (!canDraw) return;
    const stage = stageRef.current;
    const pointer = stage?.getPointerPosition();
    if (!pointer) return;
    const imgPt = toImagePoint(pointer);

    if (tool === "brush") {
      setBrushPoints([imgPt.x, imgPt.y]);
    } else if (tool === "rect") {
      setRectStart(imgPt);
      setRectCurrent(imgPt);
    } else if (tool === "lasso") {
      setLassoPoints((prev) => [...prev, imgPt.x, imgPt.y]);
    }
  };

  const handleMouseMove = () => {
    const stage = stageRef.current;
    const pointer = stage?.getPointerPosition();
    if (!pointer) return;
    const imgPt = toImagePoint(pointer);

    if (tool === "brush" && brushPoints) {
      setBrushPoints((prev) => (prev ? [...prev, imgPt.x, imgPt.y] : prev));
    } else if (tool === "rect" && rectStart) {
      setRectCurrent(imgPt);
    } else if (tool === "lasso" && lassoPoints.length > 0) {
      setLassoCursor(imgPt);
    }
  };

  const handleMouseUp = () => {
    if (tool === "brush" && brushPoints && brushPoints.length >= 2) {
      const shape: AnnotationShape = { type: "brush", points: brushPoints, strokeWidth: brushSize };
      finishShape(shape, { x: brushPoints[brushPoints.length - 2], y: brushPoints[brushPoints.length - 1] });
    } else if (tool === "rect" && rectStart && rectCurrent) {
      const x0 = Math.min(rectStart.x, rectCurrent.x);
      const y0 = Math.min(rectStart.y, rectCurrent.y);
      const x1 = Math.max(rectStart.x, rectCurrent.x);
      const y1 = Math.max(rectStart.y, rectCurrent.y);
      if (x1 - x0 > 2 && y1 - y0 > 2) {
        const shape: AnnotationShape = { type: "rect", points: [x0, y0, x1, y0, x1, y1, x0, y1] };
        finishShape(shape, rectCurrent);
      } else {
        setRectStart(null);
        setRectCurrent(null);
      }
    }
  };

  const closeLasso = () => {
    if (tool === "lasso" && lassoPoints.length >= 6) {
      const shape: AnnotationShape = { type: "lasso", points: lassoPoints };
      finishShape(shape, { x: lassoPoints[lassoPoints.length - 2], y: lassoPoints[lassoPoints.length - 1] });
    }
  };

  // --- Toque -----------------------------------------------------------------
  // Um dedo desenha (ou arrasta, na ferramenta "Mover"); dois dedos sempre
  // fazem zoom/pan por pinça, qualquer que seja a ferramenta ativa.

  const cancelInProgressDrawing = () => {
    setBrushPoints(null);
    setRectStart(null);
    setRectCurrent(null);
  };

  const touchPointsOf = (evt: TouchEvent): Point[] => {
    const stage = stageRef.current;
    if (!stage) return [];
    const rect = stage.container().getBoundingClientRect();
    return Array.from(evt.touches).map((t) => ({
      x: t.clientX - rect.left,
      y: t.clientY - rect.top,
    }));
  };

  const handleTouchStart = (e: KonvaEventObject<TouchEvent>) => {
    if (e.evt.touches.length >= 2) {
      cancelInProgressDrawing();
      return;
    }
    handleMouseDown();
  };

  const handleTouchMove = (e: KonvaEventObject<TouchEvent>) => {
    if (e.evt.touches.length >= 2) {
      e.evt.preventDefault();
      cancelInProgressDrawing();

      const [p1, p2] = touchPointsOf(e.evt);
      if (!p1 || !p2) return;

      const newCenter = midpointOf(p1, p2);
      const dist = distanceBetween(p1, p2);
      const lastDist = pinchDistRef.current;
      const lastCenter = pinchCenterRef.current;

      if (lastDist && lastCenter && lastDist > 0) {
        const newScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale * (dist / lastDist)));
        // Mantém sob os dedos o mesmo ponto da imagem que estava sob o centro anterior.
        const anchor = { x: (lastCenter.x - pos.x) / scale, y: (lastCenter.y - pos.y) / scale };
        setScale(newScale);
        setPos({ x: newCenter.x - anchor.x * newScale, y: newCenter.y - anchor.y * newScale });
      }

      pinchDistRef.current = dist;
      pinchCenterRef.current = newCenter;
      return;
    }
    handleMouseMove();
  };

  const handleTouchEnd = (e: KonvaEventObject<TouchEvent>) => {
    // Só finaliza quando o último dedo sai da tela.
    if (e.evt.touches.length > 0) return;

    const wasPinching = pinchDistRef.current !== null;
    pinchDistRef.current = null;
    pinchCenterRef.current = null;

    // Ao fim de uma pinça não há traço a fechar — o desenho já foi cancelado.
    if (wasPinching) return;
    handleMouseUp();
  };

  const stageDraggable = tool === "pan" || isSpaceDown;

  let cursor = "default";
  if (stageDraggable) cursor = "grab";
  else if (canDraw) cursor = "crosshair";

  // touch-none impede o navegador de rolar/dar zoom na página durante os gestos no canvas.
  return (
    <div
      ref={containerRef}
      className="relative h-full w-full touch-none overflow-hidden bg-neutral-100"
      style={{ cursor }}
    >
      <Stage
        ref={stageRef}
        width={stageSize.width || 1}
        height={stageSize.height || 1}
        x={pos.x}
        y={pos.y}
        scaleX={scale}
        scaleY={scale}
        draggable={stageDraggable}
        onDragMove={(e) => {
          if (e.target === stageRef.current) {
            setPos({ x: e.target.x(), y: e.target.y() });
          }
        }}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onDblClick={closeLasso}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <Layer listening={false}>
          {imageObj && <KonvaImage image={imageObj} width={imageWidth} height={imageHeight} listening={false} />}
        </Layer>

        <Layer listening={false}>
          {brushPoints && (
            <Line
              points={brushPoints}
              stroke={HIGHLIGHT_FILL}
              strokeWidth={brushSize}
              lineCap="round"
              lineJoin="round"
              tension={0}
            />
          )}

          {rectStart && rectCurrent && (
            <Rect
              x={Math.min(rectStart.x, rectCurrent.x)}
              y={Math.min(rectStart.y, rectCurrent.y)}
              width={Math.abs(rectCurrent.x - rectStart.x)}
              height={Math.abs(rectCurrent.y - rectStart.y)}
              fill={HIGHLIGHT_FILL}
              stroke={HIGHLIGHT_STROKE}
              strokeWidth={2 / scale}
            />
          )}

          {lassoPoints.length > 0 && (
            <>
              <Line
                points={lassoCursor ? [...lassoPoints, lassoCursor.x, lassoCursor.y] : lassoPoints}
                stroke={HIGHLIGHT_STROKE}
                strokeWidth={2 / scale}
                closed={false}
              />
              {Array.from({ length: lassoPoints.length / 2 }).map((_, i) => (
                <Circle
                  key={i}
                  x={lassoPoints[i * 2]}
                  y={lassoPoints[i * 2 + 1]}
                  radius={4 / scale}
                  fill={HIGHLIGHT_STROKE}
                />
              ))}
            </>
          )}

          {pendingShape && pendingShape.type === "brush" && (
            <Line
              points={pendingShape.points}
              stroke={HIGHLIGHT_FILL}
              strokeWidth={pendingShape.strokeWidth || brushSize}
              lineCap="round"
              lineJoin="round"
              tension={0}
            />
          )}
          {pendingShape && pendingShape.type !== "brush" && (
            <Line
              points={pendingShape.points}
              closed
              fill={HIGHLIGHT_FILL}
              stroke={HIGHLIGHT_STROKE}
              strokeWidth={2 / scale}
            />
          )}
        </Layer>
      </Stage>

      {tool === "lasso" && lassoPoints.length > 0 && (
        <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-lg bg-black/75 px-2 py-1.5 text-xs text-white">
          <span>{lassoPoints.length / 2} ponto(s)</span>
          <button
            type="button"
            onClick={closeLasso}
            disabled={lassoPoints.length < 6}
            className="rounded bg-white px-2 py-1 font-medium text-neutral-900 disabled:opacity-40"
          >
            Fechar marcação
          </button>
          <button
            type="button"
            onClick={() => {
              setLassoPoints([]);
              setLassoCursor(null);
            }}
            className="rounded px-1.5 py-1 underline"
          >
            limpar
          </button>
        </div>
      )}
    </div>
  );
}
