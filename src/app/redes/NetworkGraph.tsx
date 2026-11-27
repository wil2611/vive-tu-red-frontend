"use client";

import { useId, useLayoutEffect, useRef, useState, type Ref } from "react";
import { getRelationColor, getRelationLabel, NodeIcon, relationTypes, supportLabels, type SupportFunctions } from "./redes.data";
import { contactLabels, graphLayout, networkPairs, pairKey, summarize, supportCount, type NetworkDraft, type NetworkPerson } from "./network-model";
import ui from "./visualizer.module.css";

const supportLegend = "Cuantos más tipos de apoyo marcaste, más grande y más cerca de ti aparece el nodo.";

function centerViewport(viewport: HTMLDivElement, onSelection: boolean) {
  const svg = viewport.querySelector("svg");
  const target = (onSelection && svg?.querySelector('g[aria-pressed="true"] > circle')) || svg;
  if (!target) return;
  const area = viewport.getBoundingClientRect();
  const bounds = target.getBoundingClientRect();
  viewport.scrollLeft += bounds.left + bounds.width / 2 - area.left - viewport.clientLeft - viewport.clientWidth / 2;
  viewport.scrollTop += bounds.top + bounds.height / 2 - area.top - viewport.clientTop - viewport.clientHeight / 2;
}

function describe(person: NetworkPerson) {
  const labels = supportLabels.filter((s) => person.supportFunctions[s.key]).map((s) => s.short);
  return labels.length ? labels.join(", ") + (person.supportReviewed ? "" : " · pendiente de confirmar") : person.supportReviewed ? "Sin apoyos seleccionados" : "Apoyos pendientes";
}

function wrap(text: string, limit: number) {
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    // Long unbroken names must not overflow the exported image.
    for (let start = 0; start < word.length; start += limit) {
      const part = word.slice(start, start + limit);
      if (lines.length && lines[lines.length - 1].length + part.length + 1 <= limit) lines[lines.length - 1] += ` ${part}`;
      else lines.push(part);
    }
  }
  return lines;
}

export function NetworkSvg({ draft, people, svgRef, onSelect, selected, exportLegend = false }: {
  draft: NetworkDraft; people: NetworkPerson[]; svgRef?: Ref<SVGSVGElement>;
  onSelect?: (id: string, trigger: SVGElement) => void; selected?: string; exportLegend?: boolean;
}) {
  const titleId = useId();
  const descId = useId();
  const { size, center, positions, guides } = graphLayout(draft.people);
  const index = new Map(draft.people.map((p, i) => [p.id, i]));
  const names = contactLabels(draft.people);
  const stats = exportLegend ? summarize(draft) : null;
  const lines = stats ? [
    "MI RED PERSONAL · #ViveTuRed",
    `${draft.people.length} ${draft.people.length === 1 ? "persona" : "personas"} + tú · ${stats.known} conexiones confirmadas entre ellas`,
    `${stats.pendingSupports} personas con apoyos pendientes · ${stats.pendingPairs} relaciones pendientes · ${stats.unknown} sin certeza`,
    "Cómo leerla: color e icono = tipo de relación; aro punteado = apoyos por confirmar.",
    "Línea continua hacia ti = contacto registrado. Línea discontinua entre personas = se conocen.",
    supportLegend,
    "La distancia representa apoyos registrados. No mide cercanía emocional ni calidad del vínculo.",
    "Pareja: ocre/corazón · Pariente: verde/casa · Amigo: verde azulado/personas",
    "Conocido: terracota/persona · Otra: arena/punto · Sin indicar: gris verdoso/punto",
    "", "PERSONAS Y APOYOS (número en la gráfica)",
    ...draft.people.map((p, i) => `${i + 1}. ${p.name} · ${getRelationLabel(p)} · ${describe(p)}`),
    "", "Esta red refleja tus respuestas. Es una herramienta educativa, no un diagnóstico.",
  ].flatMap((line) => line ? wrap(line, Math.floor((size - 50) / 7)) : [""]) : [];
  const height = size + (exportLegend ? lines.length * 22 + 30 : 0);

  return <svg ref={svgRef} viewBox={`0 0 ${size} ${height}`} xmlns="http://www.w3.org/2000/svg" role={onSelect ? "group" : "img"} aria-labelledby={`${titleId} ${descId}`}>
    <title id={titleId}>{`Red personal: ${people.length} ${people.length === 1 ? "persona" : "personas"} y tú`}</title>
    <desc id={descId}>{supportLegend} Las líneas continuas conectan tus contactos contigo. Las líneas discontinuas entre contactos indican que se conocen. Un aro discontinuo alrededor de un contacto indica apoyos por confirmar.</desc>
    <rect width={size} height={height} fill="#ffffff" />
    <rect width={size} height={size} rx="16" fill="#f6f9f6" />
    {guides.map((r) => <circle key={r} cx={center} cy={center} r={r} fill="none" stroke="#bdcec2" strokeDasharray="2 6" aria-hidden="true" />)}
    {networkPairs(people).filter(({ key }) => draft.connections[key] === "yes").map(({ a, b, key }) => {
      const p = positions[index.get(a.id)!]; const q = positions[index.get(b.id)!];
      const segment = { x: q.x - p.x, y: q.y - p.y };
      const segmentLengthSquared = segment.x ** 2 + segment.y ** 2;
      const t = Math.max(0, Math.min(1, ((center - p.x) * segment.x + (center - p.y) * segment.y) / segmentLengthSquared));
      const closest = { x: p.x + t * segment.x, y: p.y + t * segment.y };
      const crossesCenter = Math.hypot(closest.x - center, closest.y - center) <= 38;
      const highlighted = selected === a.id || selected === b.id;
      const edgeStyle = {
        stroke: highlighted ? "#00555a" : "#4f6a74",
        strokeWidth: highlighted ? 2.75 : 1.75,
        strokeDasharray: "5 5",
        opacity: selected ? highlighted ? 1 : .12 : .56,
      };
      if (!crossesCenter) {
        return <line key={key} x1={p.x} y1={p.y} x2={q.x} y2={q.y} {...edgeStyle} />;
      }
      const length = Math.sqrt(segmentLengthSquared);
      const normal = { x: -segment.y / length, y: segment.x / length };
      const offset = (closest.x - center) * normal.x + (closest.y - center) * normal.y;
      const bend = offset < -0.01 ? -120 : 120;
      const control = { x: (p.x + q.x) / 2 + normal.x * bend, y: (p.y + q.y) / 2 + normal.y * bend };
      return <path key={key} d={`M ${p.x} ${p.y} Q ${control.x} ${control.y} ${q.x} ${q.y}`} fill="none" strokeLinecap="round" {...edgeStyle} />;
    })}
    {people.map((p) => {
      const position = positions[index.get(p.id)!];
      return <line key={p.id} x1={center} y1={center} x2={position.x} y2={position.y} stroke={selected === p.id ? "#00555a" : "#a8baae"} strokeWidth={selected === p.id ? 3 : 1.5} opacity={selected && selected !== p.id ? .25 : .85} />;
    })}
    <circle cx={center} cy={center} r="38" fill="#e1eee7" />
    <circle cx={center} cy={center} r="30" fill="#00555A" />
    <text x={center} y={center + 5} textAnchor="middle" fill="#fff" fontSize="15" fontWeight="700" fontFamily="Arial, sans-serif">TÚ</text>
    {people.map((p) => {
      const i = index.get(p.id)!;
      const pos = positions[i];
      const color = getRelationColor(p.relationType);
      const name = Array.from(p.name);
      const nameLimit = draft.people.length > 15 ? 9 : 13;
      const truncated = name.length > nameLimit;
      const label = truncated ? `${name.slice(0, nameLimit - 1).join("")}…` : p.name;
      const accessibleName = names.get(p.id) ?? p.name;
      const ordinal = exportLegend || truncated || accessibleName !== p.name ? `${i + 1}. ` : "";
      return <g key={p.id} role={onSelect ? "button" : undefined} tabIndex={onSelect ? 0 : undefined}
        aria-label={onSelect ? `${accessibleName}: ${describe(p)}. Ver detalles` : undefined} aria-pressed={onSelect ? selected === p.id : undefined}
        className={onSelect ? ui.svgNode : undefined}
        onClick={onSelect ? (e) => onSelect(p.id, e.currentTarget) : undefined}
        onKeyDown={onSelect ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(p.id, e.currentTarget); } } : undefined}>
        <title>{`${accessibleName}: ${describe(p)}`}</title>
        <circle cx={pos.x} cy={pos.y} r={pos.radius + 5} fill="white" stroke={selected === p.id ? color : p.supportReviewed ? "transparent" : "#64748b"} strokeWidth="3" strokeDasharray={!p.supportReviewed ? "3 3" : undefined} />
        <circle cx={pos.x} cy={pos.y} r={pos.radius} fill={color} />
        <NodeIcon relation={p.relationType} x={pos.x} y={pos.y} />
        <text x={pos.x} y={pos.y + pos.radius + 18} textAnchor="middle" fontSize="14" fontWeight="700" fontFamily="Arial, sans-serif" fill="#1D3E2A" paintOrder="stroke" stroke="#f6f9f6" strokeWidth="4">{ordinal}{label}</text>
      </g>;
    })}
    {lines.map((line, i) => <text key={i} x="24" y={size + 25 + i * 22} fontSize="13" fontFamily="Arial, sans-serif" fill="#1D3E2A">{line}</text>)}
  </svg>;
}

export default function NetworkGraph({ draft, onEdit }: { draft: NetworkDraft; onEdit: (id: string) => void }) {
  const [view, setView] = useState<"graph" | "list">("graph");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState("");
  const [zoom, setZoom] = useState(1);
  const MIN_ZOOM = 0.5;
  const MAX_ZOOM = 5;
  const ZOOM_STEP = 0.25;
  const [notice, setNotice] = useState("");
  const [exporting, setExporting] = useState(false);
  const exportRef = useRef<SVGSVGElement>(null);
  const detailRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLElement | SVGElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const filterRef = useRef<HTMLSelectElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const hasPeople = draft.people.length > 0;
  useLayoutEffect(() => {
    if (viewportRef.current) centerViewport(viewportRef.current, zoom !== 1);
  }, [filter, hasPeople, view, zoom]);

  function resetZoom() {
    if (zoom === 1 && viewportRef.current) centerViewport(viewportRef.current, false);
    else setZoom(1);
  }

  function selectPerson(id: string, trigger: HTMLElement | SVGElement) {
    triggerRef.current = trigger;
    setSelected(id);
    requestAnimationFrame(() => {
      detailRef.current?.focus({ preventScroll: true });
      detailRef.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
    });
  }
  function closeDetail() {
    setSelected("");
    const trigger = triggerRef.current;
    if (trigger?.isConnected) trigger.focus();
    else toolbarRef.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus();
  }
  function changeFilter(value: string) {
    setFilter(value);
    setSelected("");
  }
  const names = contactLabels(draft.people);
  const people = draft.people.filter((p) => filter === "all" || (filter === "pending" ? !p.supportReviewed : p.supportFunctions[filter as keyof SupportFunctions]));
  const person = people.find((p) => p.id === selected);
  const knownContacts = person ? draft.people.filter((p) => p.id !== person.id && draft.connections[pairKey(p.id, person.id)] === "yes") : [];
  const visibleConnections = networkPairs(people).filter(({ key }) => draft.connections[key] === "yes").length;

  async function download() {
    const svg = exportRef.current;
    if (!svg) return;
    setExporting(true); setNotice("");
    let url = "";
    try {
      const clone = svg.cloneNode(true) as SVGSVGElement;
      const { width, height } = svg.viewBox.baseVal;
      clone.setAttribute("width", String(width)); clone.setAttribute("height", String(height));
      url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml;charset=utf-8" }));
      const img = new Image();
      await new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = () => reject(new Error("image")); img.src = url; });
      const canvas = document.createElement("canvas"); canvas.width = width * 2; canvas.height = height * 2;
      const context = canvas.getContext("2d"); if (!context) throw new Error("canvas");
      context.scale(2, 2); context.drawImage(img, 0, 0, width, height);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => b ? resolve(b) : reject(new Error("png")), "image/png"));
      const pngUrl = URL.createObjectURL(blob); const a = document.createElement("a");
      a.download = "mi-red-personal.png"; a.href = pngUrl; a.click();
      setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
      setNotice("Imagen preparada con toda tu red, nombres y leyenda. Revisa tus descargas.");
    } catch { setNotice("No se pudo preparar la imagen. Intenta de nuevo o guarda tus respuestas en un archivo."); }
    finally { if (url) URL.revokeObjectURL(url); setExporting(false); }
  }

  return <>
    <div className={ui.graphHeading}><h2>Tu gráfica</h2>{draft.people.length > 0 && <span className={ui.badge}>{draft.people.length} {draft.people.length === 1 ? "persona" : "personas"}</span>}</div>
    {draft.people.length === 0 ? <div className={ui.empty}><span aria-hidden="true">Tú</span><h3>Tu red empieza contigo</h3><p>Agrega un nombre o apodo en «Mis personas» y lo verás aquí.</p></div> : <>
      <div ref={toolbarRef} className={ui.toolbar}>
        <div className={ui.actions} role="group" aria-label="Vista de tu red"><button type="button" aria-pressed={view === "graph"} onClick={() => setView("graph")}>Gráfica</button><button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}>Lista de personas</button></div>
        <label className={ui.field}>Filtrar por apoyo<select ref={filterRef} value={filter} onChange={(e) => changeFilter(e.target.value)}><option value="all">Todas las personas</option><option value="pending">Apoyos pendientes</option>{supportLabels.map((s) => <option value={s.key} key={s.key}>{s.short}</option>)}</select></label>
      </div>
      <div className={ui.graphControls}>
        <p role="status">{filter !== "all" && `${people.length} de ${draft.people.length} personas · `}{visibleConnections} {visibleConnections === 1 ? "conexión entre contactos" : "conexiones entre contactos"}</p>
        {view === "graph" && people.length > 0 && <div className={ui.actions} role="group" aria-label="Tamaño de la gráfica"><button type="button" aria-label="Reducir gráfica" disabled={zoom <= MIN_ZOOM} onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - ZOOM_STEP))}>−</button><button type="button" aria-label="Ampliar gráfica" disabled={zoom >= MAX_ZOOM} onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + ZOOM_STEP))}>+</button><span aria-live="polite">{Math.round(zoom * 100)} %</span><button type="button" onClick={resetZoom}>Ajustar vista</button></div>}
      </div>
      {view === "graph" && people.length > 0 && <>
        <div ref={viewportRef} className={ui.graphViewport} tabIndex={0} role="region" aria-label="Gráfica desplazable"><div style={{ width: `${zoom * 100}%`, maxWidth: `${680 * zoom}px`, margin: "auto" }}><NetworkSvg draft={draft} people={people} onSelect={selectPerson} selected={selected} /></div></div>
        <div className={ui.lineLegend} aria-label="Leyenda de conexiones"><span><i aria-hidden="true" />Contigo</span><span><i aria-hidden="true" />Se conocen entre sí</span></div>
        <p className={ui.hint}>{supportLegend}</p>
      </>}
      {people.length === 0 && <div className={ui.callout}><p>Nadie coincide con este filtro.</p><button type="button" onClick={() => { changeFilter("all"); filterRef.current?.focus(); }}>Mostrar todas las personas</button></div>}
      {view === "list" && <ul className={ui.personList}>{people.map((p) => <li key={p.id}><button type="button" className={ui.personSelect} onClick={(e) => selectPerson(p.id, e.currentTarget)} aria-pressed={selected === p.id}><strong>{names.get(p.id)}</strong><span>{describe(p)}</span></button></li>)}</ul>}
      {person && <section ref={detailRef} tabIndex={-1} className={ui.detail} aria-label={`Detalles de ${names.get(person.id)}`}>
        <div className={ui.split}><h3>{names.get(person.id)}</h3><button type="button" onClick={closeDetail} aria-label="Cerrar detalle">Cerrar</button></div>
        {(person.relationType || person.residence) && <p>{[person.relationType && getRelationLabel(person), person.residence].filter(Boolean).join(" · ")}</p>}
        <p><strong>Apoyos marcados ({supportCount(person)})</strong> · {describe(person)}</p>
        <p><strong>Conexiones confirmadas</strong> · {knownContacts.length ? knownContacts.map((p) => names.get(p.id)).join(", ") : "Ninguna registrada"}</p>
        <button type="button" onClick={() => onEdit(person.id)}>Revisar sus apoyos</button>
      </section>}
      {view === "graph" && people.length > 0 && <details className={ui.legend}>
        <summary>Cómo leer tu gráfica</summary>
        <p>El color y el icono indican el tipo de relación. El aro punteado alrededor de una persona marca apoyos por confirmar. La distancia y el tamaño representan la cantidad de tipos de apoyo marcados.</p>
        <div className={ui.legendItems}>{[...relationTypes.map(({ value }) => value), ""].map((value) => <span key={value}>
          <svg width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill={getRelationColor(value)} /><NodeIcon relation={value} x={12} y={12} /></svg>
          {getRelationLabel({ relationType: value, relationOther: "" })}
        </span>)}</div>
      </details>}
      <div className={ui.graphExport}>
        <button type="button" disabled={exporting} onClick={() => void download()}>{exporting ? "Preparando imagen…" : "Descargar imagen con leyenda"}</button>
        <p>La imagen incluye toda la red, con los nombres y apoyos que ingresaste.</p>
      </div>
    </>}
    <p role="status" className={ui.graphNotice}>{notice}</p>
    <div hidden aria-hidden="true"><NetworkSvg draft={draft} people={draft.people} svgRef={exportRef} exportLegend /></div>
  </>;
}
