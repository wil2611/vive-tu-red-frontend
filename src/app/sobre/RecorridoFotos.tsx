"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import styles from "./recorrido.module.css";

type Foto = {
  src: string;
  alt: string;
  caption: string;
};

export default function RecorridoFotos({ fotos }: { fotos: readonly Foto[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [fotoActiva, setFotoActiva] = useState<Foto | null>(null);

  return (
    <>
      <div className={styles.fotos}>
        {fotos.map((foto) => (
          <figure key={foto.src}>
            <button
              type="button"
              className={styles.fotoMiniatura}
              aria-label={`Ampliar foto: ${foto.caption}`}
              aria-haspopup="dialog"
              onClick={() => {
                setFotoActiva(foto);
                dialog.current?.showModal();
              }}
            >
              <Image src={foto.src} alt={foto.alt} fill sizes="(max-width: 640px) 50vw, 260px" />
            </button>
            <figcaption>{foto.caption}</figcaption>
          </figure>
        ))}
      </div>
      <dialog ref={dialog} className={styles.fotoDialogo} aria-label="Foto ampliada" onClose={() => setFotoActiva(null)}>
        <form method="dialog">
          <button type="submit" className={styles.cerrarFoto}>Cerrar</button>
        </form>
        {fotoActiva && (
          <figure>
            <div className={styles.fotoAmpliada}>
              <Image src={fotoActiva.src} alt={fotoActiva.alt} fill sizes="(max-width: 860px) 92vw, 820px" />
            </div>
            <figcaption>{fotoActiva.caption}</figcaption>
          </figure>
        )}
      </dialog>
    </>
  );
}
