import Link from "next/link";
import RecorridoFotos from "./RecorridoFotos";
import styles from "./recorrido.module.css";
import { recorridoId, recorridoPreviews, redesFotos, tallerFotos } from "./recorrido.data";

const cifras = [
  [2, "Rondas de talleres: piloto y segunda jornada"],
  [16, "Participantes entre estudiantes, docentes y funcionarios"],
  [54, "Situaciones, espacios e interacciones de riesgo identificados"],
  [80, "Conexiones entre esos riesgos y formas de violencia"],
] as const;

const aprendizajes = [
  ["La violencia se vive en lugares concretos", "Pasillos en cambio de clase, ascensores, baños, zonas oscuras en la noche y el transporte alrededor del campus aparecieron una y otra vez."],
  ["El aula también es un escenario", "Más de la mitad de lo que señalaron los estudiantes ocurre en clases, laboratorios y evaluaciones: a quién se le pregunta si entendió, quién toma nota, quién lidera."],
  ["Lo digital amplifica", "Las páginas anónimas y los grupos de mensajería hacen que una agresión se multiplique."],
  ["Nombrar importa", "Las categorías formales no siempre coinciden con las palabras que usa la comunidad. Por eso apostamos por un cuento: para hablar en el lenguaje de quien lo vive."],
] as const;

export default function RecorridoSection() {
  const [talleres, redes] = recorridoPreviews;

  return (
    <section className={styles.recorrido} aria-labelledby="recorrido-titulo">
      <div className={`container ${styles.content}`}>
        <div className={styles.opening}>
          <header className={styles.openingHeader} id={recorridoId} tabIndex={-1} aria-labelledby="recorrido-titulo">
            <div>
              <p className={styles.introLabel}>Nuestro recorrido</p>
              <h2 id="recorrido-titulo" className={styles.title}>Lo que hemos hecho</h2>
            </div>
            <p className={styles.intro}>
              En #ViveTuRed desarrollamos una investigación sobre Violencias de Género en el contexto
              de la educación superior, junto con la comunidad universitaria, no solo para ella.
              Tuvimos espacios con estudiantes, docentes y funcionarios de la Universidad del Norte
              para escuchar cómo se vive y se nombra la violencia basada en género en la universidad,
              y con quién contamos cuando algo sucede.
            </p>
          </header>

          <ul className={styles.stats} role="list" aria-label="Cifras del proyecto">
            {cifras.map(([number, label]) => (
              <li key={label}><strong>{number}</strong><span>{label}</span></li>
            ))}
          </ul>
        </div>

        <div className={styles.activities}>
          <h3 className={styles.subheading}>Actividades</h3>
          <div>
            <article className={styles.activity}>
              <h4>Diseño de la metodología</h4>
              <p>
                El equipo de investigación se reunió cinco veces para diseñar dos talleres: uno con
                la metodología KETSO para mapear riesgos de violencias basadas en género en el
                contexto universitario, y otro con piezas LEGO para que cada participante
                construyera su propia red de apoyo.
              </p>
            </article>
            <article id={talleres.id} className={styles.activity} tabIndex={-1} aria-labelledby="talleres-titulo">
              <h4 id="talleres-titulo">Cuatro talleres de investigación-creación</h4>
              <p>
                Realizamos dos rondas de talleres en la Universidad del Norte. En cada ronda
                participó un grupo distinto de estudiantes, docentes y funcionarios, y cada grupo
                vivió dos talleres complementarios.
              </p>
              <ol className={styles.workshops}>
                <li>
                  <strong>Mapeo de riesgos con KETSO</strong>
                  Los participantes identificaron
                  situaciones, espacios e interacciones del campus donde ocurre o podría ocurrir
                  violencia basada en género, y las relacionaron con las formas de violencia que
                  reconoce el protocolo de la universidad, como el acoso sexual o la discriminación.
                </li>
                <li>
                  <strong>Redes personales con LEGO</strong>
                  Cada participante usó piezas de construcción para representar su red de apoyo.
                </li>
              </ol>
              <p>
                En la primera ronda participaron 4 personas. En la segunda participaron 12:
                estudiantes de programas como diseño gráfico e industrial, comunicación social y
                relaciones internacionales, junto con docentes y funcionarios. En esta ronda los
                talleres se desarrollaron en tres momentos, con rotaciones entre mesas y una
                plenaria final.
              </p>
              <RecorridoFotos fotos={tallerFotos} />
            </article>
            <article id={redes.id} className={styles.activity} tabIndex={-1} aria-labelledby="redes-personales-titulo">
              <h4 id="redes-personales-titulo">Mapeo de redes personales con LEGO</h4>
              <p>
                Con piezas de construcción, cada participante representó a las personas e
                instituciones con las que cuenta en la universidad. Esta dinámica convirtió la
                recolección de información en una conversación sobre quién nos acompaña y quién
                falta en nuestra red.
              </p>
              <RecorridoFotos fotos={redesFotos} />
            </article>
            <article className={styles.activity}>
              <h4>Del taller al cuento</h4>
              <p>
                A partir de los hallazgos de los talleres, el equipo escribirá textos narrativos o
                cuentos sobre cómo se manifiesta la violencia basada en género en la universidad y
                cómo las redes personales influyen en esa vivencia.
              </p>
            </article>
          </div>
        </div>

        <div>
          <h3 className={styles.subheading}>Lo que aprendimos</h3>
          <ul className={styles.learnings} role="list">
            {aprendizajes.map(([title, description]) => (
              <li key={title}>
                <h4>{title}</h4>
                <p>{description}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.next}>
          <div>
            <h3>Lo que viene</h3>
            <p>
              Próximamente llevaremos los talleres a la Universidad del Atlántico y publicaremos
              aquí la serie narrativa #ViveTuRed. Mientras tanto, puedes explorar tu propia red en
              el visualizador.
            </p>
          </div>
          <Link className="btn btn-secondary" href="/redes">Visualiza tu red</Link>
        </div>
      </div>
    </section>
  );
}
