import { useEffect, useRef } from "react";
import { TRIANGLES, VERTICES, type Vec3 } from "./faceMeshData";

/** Giro del rostro (radianes): hacia el texto y apenas inclinado. */
const YAW = -0.52;
const PITCH = 0.1;
/** Distancia de la cámara en unidades de la malla: define la perspectiva. */
const CAMERA = 62;
const LIGHT: Vec3 = [-0.62, 0.42, 0.66];

/** Tamaños en unidades de la malla, para que acompañen la escala del rostro. */
const LINE_WIDTH = 0.0227;
const DOT_RADIUS = 0.0394;

interface Point {
  /** Posición proyectada en el plano del dibujo (y hacia abajo). */
  px: number;
  py: number;
  /** Posición girada, para calcular la orientación de cada cara. */
  position: Vec3;
}

interface Face {
  points: [Point, Point, Point];
  fill: string;
  stroke: string;
  depth: number;
}

function project([x, y, z]: Vec3): Point {
  const turnedX = x * Math.cos(YAW) + z * Math.sin(YAW);
  const turnedZ = -x * Math.sin(YAW) + z * Math.cos(YAW);
  const turnedY = y * Math.cos(PITCH) - turnedZ * Math.sin(PITCH);
  const depth = y * Math.sin(PITCH) + turnedZ * Math.cos(PITCH);
  const perspective = CAMERA / (CAMERA - depth);
  return { px: turnedX * perspective, py: -turnedY * perspective, position: [turnedX, turnedY, depth] };
}

function normal([ax, ay, az]: Vec3, [bx, by, bz]: Vec3, [cx, cy, cz]: Vec3): Vec3 {
  const [ux, uy, uz] = [bx - ax, by - ay, bz - az];
  const [vx, vy, vz] = [cx - ax, cy - ay, cz - az];
  const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const length = Math.hypot(nx, ny, nz) || 1;
  return [nx / length, ny / length, nz / length];
}

/** Colores de una cara según la luz que recibe, con un leve brillo en el contorno. */
function shade([nx, ny, nz]: Vec3): { fill: string; stroke: string } {
  const light = Math.pow(Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]), 1.7);
  const rim = Math.pow(1 - nz, 2.2) * 34;
  const mix = (dark: number, bright: number) => Math.round(dark + (bright - dark) * Math.min(1, light * 1.05) + rim);
  return {
    fill: `rgb(${mix(9, 120)}, ${mix(24, 168)}, ${mix(62, 255)})`,
    stroke: `rgba(170, 205, 255, ${0.16 + light * 0.4})`,
  };
}

/** Caras visibles, de la más lejana a la más cercana. */
function buildFaces(): Face[] {
  const points = VERTICES.map(project);
  return TRIANGLES.flatMap(([i, j, k]): Face[] => {
    const [a, b, c] = [points[i], points[j], points[k]];
    if (!a || !b || !c) return [];
    const direction = normal(a.position, b.position, c.position);
    if (direction[2] <= 0) return [];
    const depth = (a.position[2] + b.position[2] + c.position[2]) / 3;
    return [{ points: [a, b, c], depth, ...shade(direction) }];
  }).sort((first, second) => first.depth - second.depth);
}

// El rostro es fijo: la geometría se calcula una sola vez y al cambiar de
// tamaño solo se vuelve a dibujar.
const FACES = buildFaces();
const DOTS = [...new Set(FACES.flatMap((face) => face.points))];
const LEFT = Math.min(...DOTS.map((dot) => dot.px)) - DOT_RADIUS;
const RIGHT = Math.max(...DOTS.map((dot) => dot.px)) + DOT_RADIUS;
const TOP = Math.min(...DOTS.map((dot) => dot.py)) - DOT_RADIUS;
const BOTTOM = Math.max(...DOTS.map((dot) => dot.py)) + DOT_RADIUS;

/** Dibuja el rostro centrado y lo más grande que entre en el canvas. */
function draw(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D) {
  // Píxeles reales de la pantalla, no de CSS: así se ve nítido en alta densidad.
  const ratio = window.devicePixelRatio || 1;
  const width = Math.round(canvas.clientWidth * ratio);
  const height = Math.round(canvas.clientHeight * ratio);
  canvas.width = width;
  canvas.height = height;
  if (width === 0 || height === 0) return;

  const scale = Math.min(width / (RIGHT - LEFT), height / (BOTTOM - TOP));
  const x = (point: Point) => width / 2 + (point.px - (LEFT + RIGHT) / 2) * scale;
  const y = (point: Point) => height / 2 + (point.py - (TOP + BOTTOM) / 2) * scale;

  context.lineJoin = "round";
  context.lineWidth = LINE_WIDTH * scale;
  for (const { points, fill, stroke } of FACES) {
    const [a, b, c] = points;
    context.beginPath();
    context.moveTo(x(a), y(a));
    context.lineTo(x(b), y(b));
    context.lineTo(x(c), y(c));
    context.closePath();
    context.fillStyle = fill;
    context.fill();
    context.strokeStyle = stroke;
    context.stroke();
  }

  context.fillStyle = "#dbe8ff";
  for (const dot of DOTS) {
    context.beginPath();
    context.arc(x(dot), y(dot), DOT_RADIUS * scale, 0, Math.PI * 2);
    context.fill();
  }
}

/** Rostro de malla poligonal. Es decorativo: el tamaño lo define `className`. */
export function FaceMesh({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const redraw = () => draw(canvas, context);
    const observer = new ResizeObserver(redraw);
    observer.observe(canvas); // también avisa al empezar: es el primer dibujo
    // El zoom o pasar a otro monitor cambian la densidad sin cambiar el tamaño en CSS.
    window.addEventListener("resize", redraw);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", redraw);
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
