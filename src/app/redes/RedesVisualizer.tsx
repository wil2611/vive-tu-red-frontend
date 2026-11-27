"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { createInitialSupportFunctions, getRelationColor, getRelationLabel, MAX_PEOPLE, relationTypes, supportLabels, supportQuestions, type GeneralInfo, type Person } from "./redes.data";
import { contactLabels, emptyDraft, networkPairs, parseDraft, removePerson, summarize, supportCount, type NetworkDraft, type NetworkPerson, type PairAnswer } from "./network-model";
import NetworkGraph from "./NetworkGraph";
import { recordInteraction } from "@/lib/analytics/tracker";
import ui from "./visualizer.module.css";

const freshPerson = (): Person => ({ name: "", age: "", sex: "", relationType: "", relationOther: "", residence: "", universityContext: null, supportFunctions: createInitialSupportFunctions() });
type Confirmation = { title: string; message: string; button: string; action: () => void };
type HistoryDraft = {
  draft: NetworkDraft;
  step: number;
  personForm: Person;
  editingId: string | null;
  formDirty: boolean;
  supportId: string;
  connectionId: string;
  pendingOnly: boolean;
  saved: string;
  tracked: boolean;
};

// Keep unfinished work in the current document's memory across client-side navigation.
const historyDrafts = new Map<string, HistoryDraft>();
const stepNames = ["Información general", "Mis personas", "Cómo me apoyan", "Quiénes se conocen", "Mi resultado"];
const stepLabels = ["Sobre ti", "Personas", "Apoyos", "Conexiones", "Resultado"];
const connectionAnswers = [
  { value: "yes", label: "Sí" },
  { value: "no", label: "No" },
  { value: "unknown", label: "No lo sé" },
  { value: "", label: "Pendiente" },
] as const;

type Choice = { value: string; label: string; color?: string };
const unspecified = { value: "", label: "Sin indicar" };
const relationChoices: Choice[] = [
  ...relationTypes.map(({ value }) => ({ value, label: value === "Otra" ? value : getRelationLabel({ relationType: value, relationOther: "" }), color: getRelationColor(value) })),
  unspecified,
];
const generalSexChoices = [...["Masculino", "Femenino", "Otro"].map((value) => ({ value, label: value })), unspecified];
const residenceChoices = [...["Barranquilla", "Otra ciudad", "Otro país"].map((value) => ({ value, label: value })), unspecified];
const universityChoices = [{ value: "true", label: "Sí" }, { value: "false", label: "No" }, unspecified];

function ChoiceGroup({ name, label, value, options, onChange }: {
  name: string; label: string; value: string; options: Choice[]; onChange: (value: string) => void;
}) {
  return <fieldset className={ui.fieldset}>
    <legend>{label}</legend>
    <div className={ui.optionGroup}>{options.map((option) => (
      <label key={option.value} data-answer={option.value}>
        <input className={ui.srOnly} type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} />
        {option.color && <span className={ui.relationDot} style={{ backgroundColor: option.color }} />}
        {option.label}
      </label>
    ))}</div>
  </fieldset>;
}

function ConfirmDialog({ confirmation, onClose }: { confirmation: Confirmation | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (confirmation && !ref.current?.open) ref.current?.showModal();
    if (!confirmation && ref.current?.open) ref.current?.close();
  }, [confirmation]);
  return <dialog ref={ref} className={ui.dialog} aria-labelledby="confirmation-title" aria-describedby="confirmation-description" onCancel={onClose} onClose={onClose}>
    {confirmation && <><h2 id="confirmation-title">{confirmation.title}</h2><p id="confirmation-description">{confirmation.message}</p><div className={ui.actions}><button type="button" autoFocus onClick={onClose}>Cancelar</button><button type="button" className={ui.primary} onClick={() => { const action = confirmation.action; onClose(); action(); }}>{confirmation.button}</button></div></>}
  </dialog>;
}

export default function RedesVisualizer({ showIntro = true }: { showIntro?: boolean }) {
  const [draft, setDraft] = useState<NetworkDraft>(emptyDraft);
  const [step, setStep] = useState(1);
  const [personForm, setPersonForm] = useState<Person>(freshPerson);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formDirty, setFormDirty] = useState(false);
  const [supportId, setSupportId] = useState("");
  const [connectionId, setConnectionId] = useState("");
  const [pendingOnly, setPendingOnly] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [nameError, setNameError] = useState("");
  const [saved, setSaved] = useState("");
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [graphVersion, setGraphVersion] = useState(0);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const graphRef = useRef<HTMLElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const generalAgeRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const hasTracked = useRef(false);
  const restorationReady = useRef(false);
  const route = showIntro ? "/redes" : "/visualizador";
  const stats = summarize(draft);
  const serialized = JSON.stringify(draft);
  const hasData = draft.people.length > 0 || draft.generalReviewed || Object.values(draft.generalInfo).some(Boolean);
  const dirty = formDirty || (hasData && saved !== serialized);
  const names = contactLabels(draft.people);
  const supportPerson = draft.people.find((p) => p.id === supportId) ?? draft.people.find((p) => !p.supportReviewed) ?? draft.people[0];
  const nextSupportPerson = draft.people.find((p) => p.id !== supportPerson?.id && !p.supportReviewed);
  const nextAfterSupport = nextSupportPerson ? 3 : stats.pendingPairs > 0 ? 4 : 5;
  const connectionPerson = draft.people.find((p) => p.id === connectionId) ?? draft.people[0];
  const pairs = networkPairs(draft.people);
  const connectionPairs = pairs.filter(({ a, b }) => a.id === connectionPerson?.id || b.id === connectionPerson?.id);
  const pendingPairs = pairs.filter(({ key }) => !draft.connections[key]);
  const pendingByPerson = new Map<string, number>();
  for (const { a, b } of pendingPairs) {
    pendingByPerson.set(a.id, (pendingByPerson.get(a.id) ?? 0) + 1);
    pendingByPerson.set(b.id, (pendingByPerson.get(b.id) ?? 0) + 1);
  }
  const pendingForPerson = connectionPairs.filter(({ key }) => !draft.connections[key]);
  const nextPending = pendingForPerson[0] ?? pendingPairs[0];
  const resumeStep = stats.complete.findIndex((complete) => !complete) + 1;
  const hasConnectionsStep = draft.people.length > 1;
  const singlePair = stats.pairs === 1;

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      restorationReady.current = true;
      const current = historyDrafts.get(route);
      if (!current) return;
      setDraft(current.draft);
      setStep(current.step);
      setPersonForm(current.personForm);
      setEditingId(current.editingId);
      setFormDirty(current.formDirty);
      setSupportId(current.supportId);
      setConnectionId(current.connectionId);
      setPendingOnly(current.pendingOnly);
      setSaved(current.saved);
      hasTracked.current = current.tracked;
      setNotice("Recuperamos tu borrador en esta pestaña.");
    });
    return () => cancelAnimationFrame(frame);
  }, [route]);

  useLayoutEffect(() => {
    if (!restorationReady.current) return;
    if (!dirty) {
      historyDrafts.delete(route);
      return;
    }
    historyDrafts.set(route, { draft, step, personForm, editingId, formDirty, supportId, connectionId, pendingOnly, saved, tracked: hasTracked.current });
  }, [route, dirty, draft, step, personForm, editingId, formDirty, supportId, connectionId, pendingOnly, saved]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    function guardLink(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || link.download || (link.target && link.target !== "_self")) return;
      const url = new URL(link.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      if (window.confirm("Tienes cambios sin guardar en tu red. ¿Quieres salir de todos modos?")) {
        historyDrafts.delete(route);
      } else {
        event.preventDefault();
      }
    }
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", guardLink, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", guardLink, true);
    };
  }, [dirty, route]);

  function resetPersonForm() { setPersonForm(freshPerson()); setEditingId(null); setFormDirty(false); setNameError(""); }
  function focusStep(next: number) {
    setStep(next); setError("");
    requestAnimationFrame(() => { titleRef.current?.focus({ preventScroll: true }); titleRef.current?.scrollIntoView({ block: "start", behavior: "instant" }); });
  }
  function goTo(next: number) {
    if (step === next || (step === 1 && generalAgeRef.current?.reportValidity() === false)) return;
    const navigate = () => {
      const current = step === 1 && !draft.generalReviewed ? { ...draft, generalReviewed: true } : draft;
      if (current !== draft) setDraft(current);
      if (next === 5) showResult(current);
      else focusStep(next);
    };
    if (step === 2 && formDirty) {
      setConfirmation({ title: "Hay una persona sin guardar", message: "Puedes cancelar y guardar sus datos. Si continúas, se descartarán solo los cambios de este formulario.", button: "Descartar y continuar", action: () => { resetPersonForm(); navigate(); } });
    } else navigate();
  }
  function updateGeneral(field: keyof GeneralInfo, value: string) {
    setDraft((d) => ({ ...d, generalReviewed: false, generalInfo: { ...d.generalInfo, [field]: value } }));
  }
  function updatePerson<K extends keyof Person>(field: K, value: Person[K]) {
    setPersonForm((p) => ({ ...p, [field]: value })); setFormDirty(true);
    if (field === "name") setNameError("");
  }
  function savePerson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setNameError("");
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const continueToSupports = submitter instanceof HTMLButtonElement && submitter.value === "supports";
    if (continueToSupports && !formDirty) {
      resetPersonForm();
      setSupportId("");
      focusStep(3);
      return;
    }
    if (!personForm.name.trim()) { setNameError("Escribe un nombre o apodo."); nameRef.current?.focus(); return; }
    if (!editingId && draft.people.length >= MAX_PEOPLE) { setError("Ya registraste 30 personas. Puedes editar o eliminar una antes de agregar otra."); return; }
    const existing = draft.people.find((p) => p.id === editingId);
    const person: NetworkPerson = { ...personForm, name: personForm.name.trim(), id: existing?.id ?? crypto.randomUUID(), supportFunctions: existing?.supportFunctions ?? createInitialSupportFunctions(), supportReviewed: existing?.supportReviewed ?? false };
    setDraft((d) => ({ ...d, people: existing ? d.people.map((p) => p.id === person.id ? person : p) : [...d.people, person] }));
    resetPersonForm();
    setNotice(existing ? `Cambios guardados para ${person.name}.` : `${person.name} se agregó a tu red.`);
    if (continueToSupports) {
      setSupportId("");
      focusStep(3);
    } else nameRef.current?.focus();
  }
  function editPerson(person: NetworkPerson) {
    const edit = () => { setPersonForm({ ...person }); setEditingId(person.id); setFormDirty(false); setNameError(""); focusStep(2); requestAnimationFrame(() => nameRef.current?.focus()); };
    if (formDirty) setConfirmation({ title: "Cambiar de persona", message: "Los cambios sin guardar de este formulario se descartarán.", button: "Continuar", action: edit });
    else edit();
  }
  function answerSupport(id: string, key: keyof Person["supportFunctions"], checked: boolean) {
    setDraft((d) => ({ ...d, people: d.people.map((p) => p.id === id ? { ...p, supportReviewed: false, supportFunctions: { ...p.supportFunctions, [key]: checked } } : p) }));
  }
  function confirmSupports() {
    if (!supportPerson) return;
    const updated = { ...draft, people: draft.people.map((p) => p.id === supportPerson.id ? { ...p, supportReviewed: true } : p) };
    setDraft(updated);
    if (nextSupportPerson) setSupportId(nextSupportPerson.id);
    else if (pendingPairs.length) setConnectionId(pendingPairs[0].a.id);
    if (nextAfterSupport === 5) showResult(updated);
    else focusStep(nextAfterSupport);
    setNotice(`Apoyos de ${supportPerson.name} confirmados.`);
  }
  function setConnection(key: string, answer: PairAnswer | "") {
    setDraft((d) => { const connections = { ...d.connections }; if (answer) connections[key] = answer; else delete connections[key]; return { ...d, connections }; });
  }
  function focusConnection(key: string) {
    requestAnimationFrame(() => {
      const row = document.getElementById(`connection-${key}`);
      row?.querySelector<HTMLInputElement>("input:checked")?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: "center", behavior: "instant" });
    });
  }
  function goToPendingConnection() {
    if (!nextPending) return;
    if (!pendingForPerson.length) setConnectionId(nextPending.a.id);
    focusConnection(nextPending.key);
  }
  function showResult(result = draft) {
    focusStep(5);
    const summary = summarize(result);
    if (summary.finished && !hasTracked.current) {
      hasTracked.current = true;
      void recordInteraction({ type: "network_created", targetType: "network", metadata: { nodes: result.people.length + 1, edges: result.people.length + summary.known } });
    }
  }
  function saveFile() {
    if (formDirty) { setError("Guarda o cancela primero los cambios de la persona que estás editando. Luego guarda el archivo de tu red."); return; }
    if (generalAgeRef.current?.reportValidity() === false) return;
    let contents: string;
    try {
      contents = JSON.stringify(parseDraft(serialized));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron guardar las respuestas.");
      return;
    }
    const url = URL.createObjectURL(new Blob([contents], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = "mi-red-personal.json"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setSaved(serialized); setError(""); setNotice("Archivo preparado. Revisa tus descargas; podrás abrirlo aquí para continuar. Contiene tus nombres y respuestas.");
  }
  async function loadFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = ""; if (!file) return;
    try {
      if (file.size > 1_000_000) throw new Error("El archivo supera el tamaño permitido (1 MB).");
      const imported = parseDraft(await file.text());
      const apply = () => {
        const firstIncomplete = summarize(imported).complete.indexOf(false);
        setDraft(imported);
        setSaved(JSON.stringify(imported));
        resetPersonForm();
        setSupportId("");
        setConnectionId(networkPairs(imported.people).find(({ key }) => !imported.connections[key])?.a.id ?? "");
        setPendingOnly(false);
        setGraphVersion((v) => v + 1);
        hasTracked.current = firstIncomplete === -1;
        setNotice("Red cargada.");
        focusStep(firstIncomplete === -1 ? 5 : firstIncomplete + 1);
      };
      if (hasData || formDirty) setConfirmation({ title: "Reemplazar la red actual", message: "El archivo es válido. Al abrirlo se reemplazarán tus respuestas actuales. Cancela si necesitas guardarlas primero.", button: "Abrir archivo", action: apply });
      else apply();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo leer el archivo."); }
  }
  function restart() {
    setConfirmation({ title: "¿Reiniciar toda la red?", message: "Se borrarán de esta página los datos generales, las personas y sus respuestas. Los archivos que ya descargaste se conservan.", button: "Reiniciar red", action: () => { setDraft(emptyDraft()); resetPersonForm(); setSupportId(""); setConnectionId(""); setPendingOnly(false); setSaved(""); setGraphVersion((v) => v + 1); hasTracked.current = false; setNotice("Puedes empezar una nueva red."); focusStep(1); } });
  }
  function viewGraph() { graphRef.current?.focus({ preventScroll: true }); graphRef.current?.scrollIntoView({ behavior: "instant", block: "start" }); }
  function reviewPersonSupports(id: string) {
    if (step === 1 && generalAgeRef.current?.reportValidity() === false) return;
    if (step === 1) setDraft((current) => ({ ...current, generalReviewed: true }));
    const review = () => { setSupportId(id); focusStep(3); };
    if (step === 2 && formDirty) {
      setConfirmation({ title: "Hay datos sin guardar", message: "Guarda los datos de la persona antes de revisar sus apoyos o descarta esos cambios.", button: "Descartar y revisar", action: () => { resetPersonForm(); review(); } });
    } else review();
  }

  return <section className={showIntro ? `${ui.workspace} ${ui.embedded}` : ui.workspace} aria-label="Cuestionario de redes personales">
      <div className={ui.shell}>
        <header className={ui.intro}>
          <div><span className={ui.eyebrow}>Vive Tu Red · Cuestionario de redes personales</span><h1>Construye tu red de apoyo</h1><p>Agrega personas, identifica cómo te apoyan y descubre cómo se conectan.</p></div>
          <div className={ui.fileTools}>
            <button type="button" onClick={() => fileRef.current?.click()}>Abrir red guardada</button>
            {hasData && (step !== 5 || !draft.people.length) && <button type="button" onClick={saveFile}>Guardar respuestas</button>}
            <input ref={fileRef} type="file" accept=".json,application/json" hidden aria-label="Abrir archivo de red" onChange={(e) => void loadFile(e)} />
          </div>
        </header>
        <nav className={ui.steps} aria-label="Pasos del cuestionario">
          {stepLabels.map((label, index) => (
            <button key={label} type="button" aria-current={step === index + 1 ? "step" : undefined} disabled={index === 3 ? !hasConnectionsStep : index >= 2 && !draft.people.length} onClick={() => goTo(index + 1)}>
              <span className={ui.stepNumber} aria-hidden="true">{index === 4 ? "◎" : stats.complete[index] ? "✓" : index + 1}</span>
              <span>{label}{stats.complete[index] && <span className={ui.srOnly}>, revisado</span>}</span>
            </button>
          ))}
        </nav>
        <div className={ui.feedback}><p role="status">{notice}</p>{error && <p role="alert" className={ui.error}>{error}</p>}</div>
        <div className={ui.layout}>
          <section className={ui.formPanel} aria-labelledby="question-title">
            <div className={ui.stepHeader}>
              {step <= 4 && <p className={ui.progress}>Paso {step} de 4</p>}
              {step <= 4 && draft.people.length > 0 && <button className={ui.mobileGraphLink} type="button" onClick={viewGraph}>Ver gráfica ↓</button>}
            </div>
            <h2 id="question-title" ref={titleRef} tabIndex={-1} className={ui.stepTitle}>{stepNames[step - 1]}</h2>
            {step === 1 && <form onSubmit={(e) => { e.preventDefault(); setDraft((d) => ({ ...d, generalReviewed: true })); focusStep(2); }}>
              <p className={ui.hint}>Estos datos son opcionales. Puedes continuar sin completarlos.</p>
              <ChoiceGroup name="general-sex" label="Sexo" value={draft.generalInfo.sex} onChange={(value) => updateGeneral("sex", value)} options={generalSexChoices} />
              <div className={ui.fieldRow}>
                <label className={ui.field} htmlFor="general-age">Edad<input ref={generalAgeRef} id="general-age" type="number" min={10} max={99} step={1} value={draft.generalInfo.age} onChange={(e) => updateGeneral("age", e.target.value)} placeholder="Ej. 22" /></label>
                <label className={ui.field} htmlFor="general-occupation">Ocupación principal<input id="general-occupation" maxLength={200} value={draft.generalInfo.occupation} onChange={(e) => updateGeneral("occupation", e.target.value)} placeholder="Ej. Estudiante" /></label>
              </div>
              <label className={ui.field} htmlFor="general-institution">Institución de Educación Superior<input id="general-institution" maxLength={200} value={draft.generalInfo.institution} onChange={(e) => updateGeneral("institution", e.target.value)} placeholder="Nombre de la institución" /></label>
              <label className={ui.field} htmlFor="general-program">Programa académico (si es estudiante)<input id="general-program" maxLength={200} value={draft.generalInfo.academicProgram} onChange={(e) => updateGeneral("academicProgram", e.target.value)} placeholder="Nombre del programa" /></label>
              <button className={ui.primary} type="submit">Continuar a personas →</button>
            </form>}
            {step === 2 && <>
              <p className={ui.hint}>Agrega a quienes te apoyan o a personas con las que tuviste contacto el último mes. Basta con su nombre o apodo.</p>
              <form id="person-entry" onSubmit={savePerson} className={ui.personForm}>
                {editingId && <h3>Editar persona</h3>}
                <label className={ui.field} htmlFor="person-name">Nombre o apodo<input ref={nameRef} id="person-name" autoComplete="off" required maxLength={120} aria-invalid={Boolean(nameError)} aria-describedby={nameError ? "person-name-error" : undefined} value={personForm.name} onChange={(e) => updatePerson("name", e.target.value)} placeholder="Ej. Ana" /></label>
                {nameError && <p className={ui.fieldError} id="person-name-error" role="alert">{nameError}</p>}
                <details key={editingId ?? draft.people.length} open={editingId ? true : undefined} className={ui.contactDetails} onInvalidCapture={(event) => { event.currentTarget.open = true; }}>
                  <summary><span>Datos de la persona</span><span className={ui.optional}>Opcional</span></summary>
                  <div className={ui.detailsBody}>
                    <div className={ui.fieldRow}>
                      <label className={ui.field} htmlFor="person-age">Edad<input id="person-age" type="number" min={1} max={120} step={1} value={personForm.age} onChange={(e) => updatePerson("age", e.target.value)} /></label>
                      <label className={ui.field} htmlFor="person-sex">Sexo<select id="person-sex" value={personForm.sex} onChange={(e) => updatePerson("sex", e.target.value)}><option value="">Sin indicar</option>{["Hombre", "Mujer", "Otro"].map((value) => <option key={value}>{value}</option>)}</select></label>
                    </div>
                    <ChoiceGroup name="person-relation" label="Tipo de relación" value={personForm.relationType} onChange={(value) => updatePerson("relationType", value)} options={relationChoices} />
                    {personForm.relationType === "Otra" && <label className={ui.field} htmlFor="person-other">Especifica la relación<input id="person-other" maxLength={200} value={personForm.relationOther} onChange={(e) => updatePerson("relationOther", e.target.value)} /></label>}
                    <ChoiceGroup name="person-residence" label="¿Dónde vive?" value={personForm.residence} onChange={(value) => updatePerson("residence", value)} options={residenceChoices} />
                    <ChoiceGroup name="person-university" label="¿Han tenido contacto en el contexto universitario?" value={personForm.universityContext === null ? "" : String(personForm.universityContext)} onChange={(value) => updatePerson("universityContext", value === "" ? null : value === "true")} options={universityChoices} />
                  </div>
                </details>
                <div className={ui.actions}>
                  <button type="submit" disabled={!editingId && draft.people.length >= MAX_PEOPLE}>{editingId ? "Guardar cambios" : "Agregar persona"}</button>
                  {(editingId || formDirty) && <button className={ui.quietButton} type="button" onClick={() => { resetPersonForm(); setNotice("Cambios del formulario descartados."); }}>Cancelar</button>}
                </div>
              </form>
              <h3 className={ui.listHeading}>Personas agregadas <span className={ui.badge}>{draft.people.length}</span></h3>
              {draft.people.length > 0 && <ul className={ui.personList}>{draft.people.map((p) => (
                <li key={p.id} className={ui.personItem}>
                  <div><strong><span className={ui.relationDot} style={{ backgroundColor: getRelationColor(p.relationType) }} />{names.get(p.id)}</strong><p>{p.relationType ? `${getRelationLabel(p)} · ` : ""}{p.supportReviewed ? `${supportCount(p)} tipos de apoyo` : "Apoyos por revisar"}</p></div>
                  <div className={ui.actions}>
                    <button type="button" aria-label={`Editar a ${names.get(p.id)}`} onClick={() => editPerson(p)}>Editar</button>
                    <button className={ui.quietButton} type="button" aria-label={`Eliminar a ${names.get(p.id)}`} onClick={() => setConfirmation({ title: `¿Eliminar a ${names.get(p.id)}?`, message: "Se eliminarán esta persona, sus apoyos y sus conexiones. El resto de tu red se conservará.", button: "Eliminar persona", action: () => { setDraft((d) => removePerson(d, p.id)); if (editingId === p.id) resetPersonForm(); setNotice(`${p.name} se eliminó de tu red.`); } })}>Eliminar</button>
                  </div>
                </li>
              ))}</ul>}
              <div className={ui.navigation}>
                <button type="button" onClick={() => goTo(1)}>← Anterior</button>
                <button type="submit" form="person-entry" value="supports" formNoValidate={!formDirty} className={ui.primary} disabled={draft.people.length === 0 && !personForm.name.trim()}>
                  {formDirty && personForm.name.trim() ? "Guardar y pasar a apoyos →" : "Continuar a apoyos →"}
                </button>
              </div>
            </>}
            {step === 3 && <>
              {supportPerson ? <>
                <div className={ui.sectionProgress}>
                  <span>{draft.people.length - stats.pendingSupports} de {draft.people.length} personas revisadas</span>
                  <progress max={draft.people.length} value={draft.people.length - stats.pendingSupports} aria-label="Personas con apoyos revisados" />
                </div>
                {draft.people.length > 1 && <label className={ui.field} htmlFor="support-person">Revisar apoyos de<select id="support-person" value={supportPerson.id} onChange={(e) => setSupportId(e.target.value)}>{draft.people.map((p) => <option key={p.id} value={p.id}>{names.get(p.id)}{p.supportReviewed ? " · revisado" : ""}</option>)}</select></label>}
                <fieldset className={ui.fieldset}>
                  <legend>¿Para qué puedes contar con {names.get(supportPerson.id)}?</legend>
                  <p className={ui.hint}>Marca los apoyos que recibes de esta persona. Si ninguno aplica, puedes seguir sin marcar.</p>
                  <div className={ui.supportCards}>{supportLabels.map((s) => (
                    <label key={s.key} className={ui.supportCard}>
                      <input type="checkbox" checked={supportPerson.supportFunctions[s.key]} onChange={(e) => answerSupport(supportPerson.id, s.key, e.target.checked)} />
                      <span><strong>{s.short}</strong><span>{s.label}</span></span>
                    </label>
                  ))}</div>
                </fieldset>
                <div className={ui.navigation}>
                  <button type="button" onClick={() => goTo(2)}>← Anterior</button>
                  <button type="button" className={ui.primary} onClick={confirmSupports}>{nextAfterSupport === 5 ? "Guardar y ver mi red →" : nextAfterSupport === 4 ? "Guardar y pasar a conexiones →" : "Guardar y seguir →"}</button>
                </div>
                <details className={ui.legend}><summary>Ver preguntas del cuestionario original</summary>{supportLabels.map((s) => <p key={s.key}><strong>{s.key}.</strong> {supportQuestions[s.key]}</p>)}</details>
                {stats.pendingSupports > 0 && <button className={ui.quietButton} type="button" onClick={() => goTo(stats.pendingPairs > 0 ? 4 : 5)}>Dejar apoyos para después</button>}
              </> : <div className={ui.callout}><p>Agrega primero una persona para indicar sus apoyos.</p><button type="button" onClick={() => goTo(2)}>Agregar una persona</button></div>}
            </>}
            {step === 4 && <>
              <p className={ui.hint}>Indica si se conocen entre sí. Usa «No lo sé» si tienes dudas o «Pendiente» para responder después.</p>
              {stats.pairs > 1 && <div className={ui.sectionProgress}>
                <span>{stats.answered} de {stats.pairs} {stats.pairs === 1 ? "par respondido" : "pares respondidos"}</span>
                <progress max={stats.pairs} value={stats.answered} aria-label="Pares respondidos" />
              </div>}
              {draft.people.length < 2 ? <div className={ui.callout}>
                {draft.people.length === 1 ? <p>Con una persona puedes ver tu red. Agrega otra si quieres registrar si se conocen entre sí.</p> : <p>Agrega personas antes de responder sus conexiones.</p>}
                <button type="button" onClick={() => goTo(2)}>Agregar una persona</button>
              </div> : <>
                {!singlePair && <><label className={ui.field} htmlFor="connection-person">Revisar conexiones de
                  <select id="connection-person" value={connectionPerson.id} onChange={(e) => setConnectionId(e.target.value)}>
                    {draft.people.map((p) => {
                      const pending = pendingByPerson.get(p.id) ?? 0;
                      return <option key={p.id} value={p.id}>{names.get(p.id)} · {pending === 1 ? "1 pendiente" : `${pending} pendientes`}</option>;
                    })}
                  </select>
                </label>
                <h3>¿A quién conoce {names.get(connectionPerson.id)}?</h3>
                <div className={ui.connectionTools}>
                  <label className={ui.checkOption}><input type="checkbox" checked={pendingOnly} onChange={(e) => setPendingOnly(e.target.checked)} /> Solo pendientes</label>
                  {pendingForPerson.length > 0 && <button type="button" onClick={goToPendingConnection}>Ir al próximo pendiente</button>}
                  {pendingForPerson.length > 1 && <button className={ui.quietButton} type="button" onClick={() => setConfirmation({ title: "Marcar pendientes como «No»", message: `Se marcarán como «No se conocen» los ${pendingForPerson.length} pares pendientes de ${names.get(connectionPerson.id)}.`, button: "Confirmar", action: () => setDraft((d) => ({ ...d, connections: { ...d.connections, ...Object.fromEntries(pendingForPerson.filter(({ key }) => !d.connections[key]).map(({ key }) => [key, "no" as const])) } })) })}>Marcar pendientes como «No»</button>}
                </div></>}
                {!singlePair && pendingOnly && !pendingForPerson.length && <p className={ui.hint}>Esta persona ya tiene todas sus conexiones respondidas.</p>}
                <div className={!singlePair && pendingOnly ? `${ui.connectionCards} ${ui.pendingOnly}` : ui.connectionCards}>
                  {connectionPairs.map(({ a, b, key }) => {
                    const other = a.id === connectionPerson.id ? b : a;
                    return <fieldset className={ui.connectionCard} key={key} id={`connection-${key}`} data-answered={Boolean(draft.connections[key])}>
                      <legend>{singlePair ? `¿${names.get(connectionPerson.id)} y ${names.get(other.id)} se conocen?` : <><span className={ui.srOnly}>¿{names.get(connectionPerson.id)} y </span>{names.get(other.id)}<span className={ui.srOnly}> se conocen?</span></>}</legend>
                      <div className={ui.connectionChoices}>{connectionAnswers.map(({ value, label }) => (
                        <label key={value} data-answer={value}><input type="radio" name={`pair-${key}`} checked={(draft.connections[key] ?? "") === value} onChange={() => setConnection(key, value)} />{label}</label>
                      ))}</div>
                    </fieldset>;
                  })}
                </div>
              </>}
              <div className={ui.navigation}>
                <button type="button" onClick={() => goTo(3)}>← Anterior</button>
                {nextPending && !pendingForPerson.length && <button type="button" className={ui.primary} onClick={goToPendingConnection}>Seguir con la siguiente persona →</button>}
                <button type="button" className={stats.pendingPairs ? ui.quietButton : ui.primary} disabled={!draft.people.length} onClick={() => showResult()}>{stats.pendingPairs ? "Ver mi red por ahora" : "Ver mi red →"}</button>
              </div>
            </>}
            {step === 5 && (draft.people.length === 0 ? <div className={ui.callout}>
              <p>Agrega una persona para ver el resultado de tu red.</p>
              <button className={ui.primary} type="button" onClick={() => goTo(2)}>Agregar una persona</button>
            </div> : <>
              {!stats.finished && <p className={ui.hint}>Resultado provisional. Puedes explorar la gráfica y completar tus respuestas después.</p>}
              <div className={ui.summaryCounts}><div><strong>{draft.people.length}</strong><span>{hasConnectionsStep ? "personas registradas" : "persona registrada"}</span></div>{hasConnectionsStep && <div><strong>{stats.known}</strong><span>conexiones confirmadas entre ellas</span></div>}</div>
              <div className={ui.actions}><button type="button" className={ui.primary} onClick={viewGraph}>Explorar mi gráfica</button><button type="button" onClick={saveFile}>Guardar respuestas</button></div>
              {!stats.finished && <div className={ui.callout}>
                <h3>Te falta revisar</h3>
                <p>{[!stats.complete[0] && "tus datos generales", stats.pendingSupports > 0 && (stats.pendingSupports === 1 ? "los apoyos de una persona" : `los apoyos de ${stats.pendingSupports} personas`), stats.pendingPairs > 0 && (stats.pendingPairs === 1 ? "una conexión" : `${stats.pendingPairs} conexiones`)].filter(Boolean).join(" · ")}</p>
                <button type="button" onClick={() => { if (resumeStep === 3) setSupportId(""); if (resumeStep === 4 && pendingPairs[0]) setConnectionId(pendingPairs[0].a.id); goTo(resumeStep); }}>Continuar donde quedé →</button>
              </div>}
              <h3>Personas por tipo de apoyo</h3>
              <ul className={ui.supportSummary}>{supportLabels.map(({ key, short }) => (
                <li key={key}><span>{short}</span><strong>{stats.counts[key]}</strong><span className={ui.countBar} aria-hidden="true"><span style={{ width: `${100 * stats.counts[key] / Math.max(1, draft.people.length)}%` }} /></span></li>
              ))}</ul>
              <p className={ui.hint}>Cada barra muestra cuántas de las {draft.people.length} personas marcaste para ese apoyo.</p>
              {stats.unknown > 0 && <p className={ui.hint}>Indicaste “No lo sé” en {stats.unknown} relaciones. No se dibujan como conexiones confirmadas.</p>}
              <p className={ui.hint}>Esta herramienta es educativa. No establece diagnósticos ni califica tu red como buena o mala.</p>
              <button className={ui.quietButton} type="button" onClick={() => goTo(2)}>← Revisar mis personas</button>
            </>)}
            <details className={ui.privacy}><summary>Privacidad y cómo conservar tus respuestas</summary><p>Los nombres y las respuestas se procesan en este navegador y no se envían como parte de las estadísticas de uso. Se pueden registrar visitas y cantidades de personas y conexiones con un identificador de sesión.</p><p>Puedes recuperar tu borrador si vuelves a esta página en la misma pestaña usando el historial. Si cierras o recargas la pestaña, usa «Guardar respuestas» antes de salir y «Abrir red guardada» para continuar. El archivo y la imagen contienen los datos que ingresaste.</p></details>
            {hasData && <button type="button" className={ui.textButton} onClick={restart}>Reiniciar toda la red</button>}
          </section>
          <section ref={graphRef} tabIndex={-1} className={ui.graphPanel} aria-label="Vista de tu red"><NetworkGraph key={graphVersion} draft={draft} onEdit={reviewPersonSupports} /><button className={ui.mobileGraph} type="button" onClick={() => focusStep(step)}>↑ Volver al cuestionario</button></section>
        </div>
        <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
      </div>
    </section>;
}
