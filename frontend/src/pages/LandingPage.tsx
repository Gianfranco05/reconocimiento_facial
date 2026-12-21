import { Link } from "react-router";
import { FaceMesh } from "../components/FaceMesh";
import styles from "./LandingPage.module.css";

const FACTS = [
  { label: "Procesamiento", value: "En tu propia computadora" },
  { label: "Imágenes", value: "No se guardan" },
  { label: "Registro", value: "Entrada, salida e historial" },
];

/** Página pública: lo que ve en "/" quien no inició sesión (ver App.tsx). */
export function LandingPage() {
  return (
    <main className={styles.page}>
      <div className={styles.brand}>
        <svg width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
          <path d="M2 11V2h9M23 2h9v9M32 23v9h-9M11 32H2v-9" />
          <circle cx="17" cy="17" r="6" />
        </svg>
        <span>FaceTrack</span>
      </div>

      <div className={styles.copy}>
        <h1>La asistencia, con solo mirar.</h1>
        <p>Reconoce a cada persona y registra su entrada y su salida.</p>
        <Link to="/login" className={styles.button}>
          Ingresar
        </Link>
      </div>

      <div className={styles.face}>
        <FaceMesh className={styles.mesh} />
      </div>

      <dl className={styles.facts}>
        {FACTS.map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </main>
  );
}
