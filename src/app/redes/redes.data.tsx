export interface GeneralInfo {
  sex: string;
  age: string;
  institution: string;
  occupation: string;
  academicProgram: string;
}

export interface SupportFunctions {
  A: boolean;
  B: boolean;
  C: boolean;
  D: boolean;
  E: boolean;
  F: boolean;
  G: boolean;
}

export interface Person {
  name: string;
  age: string;
  sex: string;
  relationType: string;
  relationOther: string;
  residence: string;
  universityContext: boolean | null;
  supportFunctions: SupportFunctions;
}

export const MAX_PEOPLE = 30;

export const supportLabels: { key: keyof SupportFunctions; short: string; label: string; icon: string }[] = [
  { key: "A", short: "Asuntos personales", label: "Hablar de temas privados o expresar lo que sientes", icon: "💬" },
  { key: "B", short: "Ayuda material", label: "Pedir dinero o algún otro tipo de ayuda material", icon: "💰" },
  { key: "C", short: "Consejo", label: "Consejo, orientación o ayuda para tomar decisiones", icon: "🧭" },
  { key: "D", short: "Comprensión", label: "Comparten tu forma de pensar y te sientes comprendido/a", icon: "🤝" },
  { key: "E", short: "Colaboración", label: "Ayuda en el trabajo o en el estudio para realizar tareas", icon: "📚" },
  { key: "F", short: "Compañía", label: "Compartir el tiempo libre, salir o hacer planes", icon: "🎉" },
  { key: "G", short: "Apoyo por motivos de género", label: "A quién acudir si vives una situación de vulnerabilidad relacionada con tu género", icon: "🛡️" },
];

// Cuestionario de Redes Personales, Anexo 3 de la propuesta de Vive Tu Red.
export const supportQuestions: Record<keyof SupportFunctions, string> = {
  A: "¿Con qué personas tratas asuntos privados, íntimos, o cuestiones muy personales? Expresar los propios sentimientos.",
  B: "¿A qué personas podrías pedir dinero o algún otro tipo de ayuda material? Ayuda tangible.",
  C: "¿Qué personas te podrían dar consejo u orientación o te podrían ayudar a tomar una decisión? Consejo y apoyo informativo.",
  D: "¿Qué personas comparten tu forma de pensar y puedes recurrir a ellas para sentirte comprendido? Feedback positivo.",
  E: "¿Qué personas te pueden echar una mano en el trabajo o en el estudio? Es decir, qué personas pueden ayudarte a realizar una tarea, del tipo que sea.",
  F: "¿Con qué personas pasas tu tiempo libre, ya sea para ir al cine, salir a tomar algo, tener compañía, etcétera? Participación social y compañía.",
  G: "¿A qué personas podrías acudir en una situación de vulnerabilidad asociada a tu condición de género?",
};

export const relationTypes = [
  { value: "Pareja", icon: "/pareja.png" },
  { value: "Familia", icon: "/familia.png" },
  { value: "Amigo", icon: "/amigos.png" },
  { value: "Conocido", icon: "/conocidos.png" },
  { value: "Otra", icon: "/otro.png" },
];

const relationColorMap: Record<string, string> = {
  Pareja: "#DCA15D",
  Familia: "#1D3E2A",
  Amigo: "#00555A",
  Conocido: "#C96A4A",
  Otra: "#9C8D70",
};

export const getRelationColor = (relation: string) => relationColorMap[relation] || "#5a7d66";

export function getRelationLabel(person: Pick<Person, "relationType" | "relationOther">) {
  if (person.relationType === "Familia") return "Pariente";
  if (person.relationType === "Otra") return person.relationOther.trim() || "Otra relación";
  return person.relationType || "Sin indicar";
}

export const defaultSupportFunctions: SupportFunctions = {
  A: false,
  B: false,
  C: false,
  D: false,
  E: false,
  F: false,
  G: false,
};

export const createInitialSupportFunctions = (): SupportFunctions => ({ ...defaultSupportFunctions });

export const createInitialGeneralInfo = (): GeneralInfo => ({
  sex: "",
  age: "",
  institution: "",
  occupation: "",
  academicProgram: "",
});

interface NodeIconProps {
  relation: string;
  x: number;
  y: number;
}

export function NodeIcon({ relation, x, y }: NodeIconProps) {
  const size = 14;
  const dx = x - size / 2;
  const dy = y - size / 2;
  const smallIconTransform = `translate(${x},${y}) scale(0.82) translate(${-size / 2},${-size / 2})`;

  switch (relation) {
    case "Familia":
      return (
        <g transform={smallIconTransform}>
          <path d="M7 1L1 6h2v6h3V9h2v3h3V6h2L7 1z" fill="white" />
        </g>
      );
    case "Amigo":
      return (
        <g transform={smallIconTransform}>
          <circle cx="4.5" cy="4" r="2.5" fill="white" />
          <circle cx="9.5" cy="4" r="2.5" fill="white" />
          <path d="M1 12c0-2.5 2-4 3.5-4s2.5.8 2.5.8S8.5 8 10.5 8 14 9.5 14 12H1z" fill="white" />
        </g>
      );
    case "Pareja":
      return (
        <g transform={smallIconTransform}>
          <path d="M7 13l-5.5-5.5a3.2 3.2 0 010-4.5 3.2 3.2 0 014.5 0L7 4.1l1-1.1a3.2 3.2 0 014.5 0 3.2 3.2 0 010 4.5L7 13z" fill="white" />
        </g>
      );
    case "Conocido":
      return (
        <g transform={`translate(${dx},${dy})`}>
          <circle cx="7" cy="4" r="3" fill="white" />
          <path d="M2 13c0-3 2.2-5 5-5s5 2 5 5H2z" fill="white" />
        </g>
      );
    default:
      return <circle cx={x} cy={y} r="5" fill="white" />;
  }
}
