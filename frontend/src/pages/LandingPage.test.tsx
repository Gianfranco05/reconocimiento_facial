import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { FaceMesh } from "../components/FaceMesh";
import { LandingPage } from "./LandingPage";

const TITLE = "La asistencia, con solo mirar.";
const USER = { id: "1", username: "ana", role: "ADMIN", last_login_at: null };

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

/** Solo responde la sesión: los datos de cada página fallan y muestran su aviso de error. */
function mockSession(user: typeof USER | null) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    if (!String(input).startsWith("/api/auth/me")) return json(500, { detail: "sin datos", code: "error" });
    return user ? json(200, user) : json(401, { detail: "Iniciá sesión", code: "unauthenticated" });
  });
}

function openApp(path: string) {
  window.history.replaceState(null, "", path);
  return render(<App />);
}

beforeEach(() => {
  // jsdom no implementa canvas: se fija su respuesta (null) para que no ensucie la salida.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('"/" según la sesión', () => {
  it("sin sesión muestra la página de inicio", async () => {
    mockSession(null);
    openApp("/");
    expect(await screen.findByRole("heading", { level: 1, name: TITLE })).toBeTruthy();
    expect(window.location.pathname).toBe("/");
  });

  it("con sesión muestra el dashboard", async () => {
    mockSession(USER);
    openApp("/");
    expect(await screen.findByRole("heading", { level: 1, name: "Dashboard" })).toBeTruthy();
    expect(screen.queryByText(TITLE)).toBeNull();
  });

  it("mientras verifica la sesión solo muestra el estado de carga", () => {
    vi.spyOn(globalThis, "fetch").mockReturnValue(new Promise(() => undefined));
    openApp("/");
    expect(screen.getByText("Verificando sesión…")).toBeTruthy();
    expect(screen.queryByText(TITLE)).toBeNull();
  });

  it("las demás rutas siguen redirigiendo al login", async () => {
    mockSession(null);
    openApp("/historial?page=2");
    expect(await screen.findByLabelText("Usuario")).toBeTruthy();
    expect(window.location.pathname + window.location.search).toBe("/login?next=%2Fhistorial%3Fpage%3D2");
  });
});

describe("LandingPage", () => {
  it("tiene un solo h1 y un enlace para ingresar", () => {
    render(<LandingPage />, { wrapper: MemoryRouter });
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Ingresar" }).getAttribute("href")).toBe("/login");
  });
});

describe("FaceMesh", () => {
  it("es decorativo y no falla si el navegador no ofrece canvas", () => {
    const { container } = render(<FaceMesh />);
    expect(container.querySelector("canvas")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("dibuja con la densidad de la pantalla y deja de observar al desmontarse", () => {
    const context = { beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), closePath: vi.fn(), arc: vi.fn(), fill: vi.fn(), stroke: vi.fn() };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as null);
    vi.spyOn(HTMLCanvasElement.prototype, "clientWidth", "get").mockReturnValue(300);
    vi.spyOn(HTMLCanvasElement.prototype, "clientHeight", "get").mockReturnValue(400);
    vi.stubGlobal("devicePixelRatio", 2);
    const disconnect = vi.fn();
    let notify = () => {};
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          notify = callback;
        }
        observe() {
          notify();
        }
        disconnect = disconnect;
      },
    );

    const { container, unmount } = render(<FaceMesh />);
    const canvas = container.querySelector("canvas");
    expect([canvas?.width, canvas?.height]).toEqual([600, 800]);
    const dots = context.arc.mock.calls.length;
    expect(dots).toBeGreaterThan(0);

    window.dispatchEvent(new Event("resize"));
    expect(context.arc.mock.calls.length).toBe(dots * 2);

    unmount();
    window.dispatchEvent(new Event("resize"));
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(context.arc.mock.calls.length).toBe(dots * 2);
  });
});
