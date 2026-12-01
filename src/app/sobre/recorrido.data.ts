export const recorridoId = "lo-que-hemos-hecho";
export const recorridoHref = `/sobre#${recorridoId}`;

export const tallerFotos = [
  {
    src: "/recorrido/foto-1.webp",
    alt: "Hojas de colores organizadas sobre una mesa alrededor de varios temas",
    caption: "Mesa de trabajo con la metodología KETSO.",
  },
  {
    src: "/recorrido/foto-2.webp",
    alt: "Tablero con hojas verdes que tienen anotaciones del taller",
    caption: "Las hojas representan situaciones, espacios e interacciones del campus.",
  },
  {
    src: "/recorrido/investigadora-taller.webp",
    alt: "La moderadora del taller junto a una proyección del logotipo de Vive Tu Red",
    caption: "Investigadora principal moderando uno de los talleres de ViveTuRed",
  },
] as const;

export const redesFotos = [
  {
    src: "/recorrido/foto-4.webp",
    alt: "Manos organizando piezas LEGO y completando fichas sobre una mesa",
    caption: "Construyendo redes de apoyo con piezas LEGO.",
  },
  {
    src: "/recorrido/foto-5.webp",
    alt: "Figuras LEGO conectadas con cuerdas, cadenas y arcos sobre una base azul",
    caption: "Red de apoyo con piezas LEGO terminada",
  },
] as const;

export const recorridoPreviews = [
  {
    id: "talleres",
    icon: "/lupa-investigacion.png",
    title: "Riesgos en el campus",
    description: "La comunidad universitaria identificó riesgos de violencia basada en género con KETSO.",
  },
  {
    id: "redes-personales",
    icon: "/nodo.png",
    title: "Redes de apoyo con LEGO",
    description: "Cada participante mostró con quién cuenta en la universidad.",
  },
];
