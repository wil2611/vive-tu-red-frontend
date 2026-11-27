import type { GeneralInfo, Person, SupportFunctions } from "./redes.data";

export const SUPPORT_KEYS = ["A", "B", "C", "D", "E", "F", "G"] as const;
export type PairAnswer = "yes" | "no" | "unknown";
export type NetworkPerson = Person & { id: string; supportReviewed: boolean };
export type NetworkDraft = {
  version: 1;
  generalInfo: GeneralInfo;
  generalReviewed: boolean;
  people: NetworkPerson[];
  connections: Record<string, PairAnswer>;
};

export function emptyDraft(): NetworkDraft {
  return { version: 1, generalInfo: { sex: "", age: "", institution: "", occupation: "", academicProgram: "" }, generalReviewed: false, people: [], connections: {} };
}

export function pairKey(a: string, b: string): string {
  return [a, b].sort().join(":");
}

export function networkPairs(people: NetworkPerson[]) {
  return people.flatMap((a, i) => people.slice(i + 1).map((b) => ({ a, b, key: pairKey(a.id, b.id) })));
}

export function supportCount(person: NetworkPerson): number {
  return SUPPORT_KEYS.filter((key) => person.supportFunctions[key]).length;
}

export function contactLabels(people: NetworkPerson[]) {
  const normalize = (name: string) => name.trim().toLowerCase();
  const counts = new Map<string, number>();
  people.forEach(({ name }) => {
    const key = normalize(name);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });
  return new Map(people.map(({ id, name }, index) => [
    id, (counts.get(normalize(name)) ?? 0) > 1 ? `${name} (${index + 1})` : name,
  ]));
}

export function summarize(draft: NetworkDraft) {
  const pairs = networkPairs(draft.people);
  const answered = pairs.filter(({ key }) => draft.connections[key] !== undefined).length;
  const known = pairs.filter(({ key }) => draft.connections[key] === "yes").length;
  const unknown = pairs.filter(({ key }) => draft.connections[key] === "unknown").length;
  const pendingSupports = draft.people.filter((p) => !p.supportReviewed).length;
  const counts = Object.fromEntries(SUPPORT_KEYS.map((key) => [key, draft.people.filter((p) => p.supportFunctions[key]).length])) as Record<keyof SupportFunctions, number>;
  const complete = [draft.generalReviewed, draft.people.length > 0, draft.people.length > 0 && pendingSupports === 0, draft.people.length > 0 && answered === pairs.length];
  return { pairs: pairs.length, answered, known, unknown, pendingPairs: pairs.length - answered, pendingSupports, counts, complete, finished: complete.every(Boolean) };
}

export function removePerson(draft: NetworkDraft, id: string): NetworkDraft {
  const people = draft.people.filter((p) => p.id !== id);
  const valid = new Set(networkPairs(people).map((p) => p.key));
  return { ...draft, people, connections: Object.fromEntries(Object.entries(draft.connections).filter(([key]) => valid.has(key))) };
}

export function graphLayout(people: NetworkPerson[]) {
  const innerDistance = Math.max(88, people.length * 96 / (2 * Math.PI));
  const distanceFor = (count: number) => innerDistance + (SUPPORT_KEYS.length - count) * 14;
  const size = Math.ceil(distanceFor(0) * 2 + 156);
  const center = size / 2;
  const positions = people.map((person, i) => {
    const count = supportCount(person);
    const angle = 2 * Math.PI * i / people.length - Math.PI / 2;
    const distance = distanceFor(count);
    return { x: center + Math.cos(angle) * distance, y: center + Math.sin(angle) * distance, distance, radius: 19 + count * 1.5 };
  });
  return { size, center, positions, guides: [0, 3, SUPPORT_KEYS.length].map(distanceFor) };
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function stringValue(value: unknown, max = 200): value is string {
  return typeof value === "string" && value.length <= max;
}
function readAge(value: string, min: number, max: number) {
  if (value === "") return "";
  if (!/^(?:\d+|\d*\.\d+)(?:e[+-]?\d+)?$/i.test(value)) return null;
  const age = Number(value);
  return Number.isInteger(age) && age >= min && age <= max ? String(age) : null;
}

/** Validate a local file completely before replacing any answers. Never trust its shape. */
export function parseDraft(text: string): NetworkDraft {
  if (text.length > 1_000_000) throw new Error("El archivo supera el tamaño permitido (1 MB).");
  let value: unknown;
  try { value = JSON.parse(text); } catch { throw new Error("El archivo no contiene una red válida. Usa un archivo guardado desde esta herramienta."); }
  const fail = () => { throw new Error("El archivo de red es incompatible o contiene respuestas inválidas."); };
  if (!record(value) || value.version !== 1 || !record(value.generalInfo) || !Array.isArray(value.people) || value.people.length > 30 || !record(value.connections) || typeof value.generalReviewed !== "boolean") return fail();
  const general = value.generalInfo;
  for (const field of ["sex", "age", "institution", "occupation", "academicProgram"]) if (!stringValue(general[field])) return fail();
  const generalAge = readAge(general.age as string, 10, 99);
  if (!["", "Masculino", "Femenino", "Otro"].includes(general.sex as string) || generalAge === null) return fail();
  const ids = new Set<string>();
  const people: NetworkPerson[] = value.people.map((raw: unknown) => {
    if (!record(raw) || !stringValue(raw.id, 80) || !/^[a-zA-Z0-9-]+$/.test(raw.id) || ids.has(raw.id)) return fail();
    ids.add(raw.id);
    for (const field of ["name", "age", "sex", "relationType", "relationOther", "residence"]) if (!stringValue(raw[field])) return fail();
    const age = readAge(raw.age as string, 1, 120);
    if (!(raw.name as string).trim() || age === null || !["", "Hombre", "Mujer", "Otro"].includes(raw.sex as string) || !["", "Pareja", "Familia", "Amigo", "Conocido", "Otra"].includes(raw.relationType as string) || !["", "Barranquilla", "Otra ciudad", "Otro país"].includes(raw.residence as string) || (raw.universityContext !== null && typeof raw.universityContext !== "boolean") || typeof raw.supportReviewed !== "boolean" || !record(raw.supportFunctions)) return fail();
    const supportFunctions = {} as SupportFunctions;
    for (const key of SUPPORT_KEYS) {
      if (typeof raw.supportFunctions[key] !== "boolean") return fail();
      supportFunctions[key] = raw.supportFunctions[key] as boolean;
    }
    return { id: raw.id, name: (raw.name as string).trim(), age, sex: raw.sex as string, relationType: raw.relationType as string, relationOther: raw.relationOther as string, residence: raw.residence as string, universityContext: raw.universityContext, supportReviewed: raw.supportReviewed, supportFunctions };
  });
  const keys = new Set(networkPairs(people).map((p) => p.key));
  const connections: Record<string, PairAnswer> = {};
  for (const [key, answer] of Object.entries(value.connections)) {
    if (!keys.has(key) || typeof answer !== "string" || !["yes", "no", "unknown"].includes(answer)) return fail();
    connections[key] = answer as PairAnswer;
  }
  return { version: 1, generalInfo: { sex: general.sex as string, age: generalAge, institution: general.institution as string, occupation: general.occupation as string, academicProgram: general.academicProgram as string }, generalReviewed: value.generalReviewed, people, connections };
}
