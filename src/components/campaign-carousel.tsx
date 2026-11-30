"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ArrowLeft, ArrowRight, Gift, Pause, Play, Sparkles } from "lucide-react";
import { campaignIndex, type CampaignSlide } from "@/lib/campaigns";
import { ProductArt } from "./product-art";

export function CampaignCarousel({ slides }: { slides: CampaignSlide[] }) {
  const [activeId, setActiveId] = useState(slides[0]?.id ?? "");
  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const index = Math.max(0, slides.findIndex((slide) => slide.id === activeId));
  const active = slides[index];
  useEffect(() => {
    if (!playing || hovered || focused || slides.length < 2) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;
    function schedule() {
      window.clearInterval(timer);
      if (motion.matches || document.visibilityState !== "visible") return;
      timer = window.setInterval(() => {
        setActiveId((id) => {
          const previous = Math.max(0, slides.findIndex((slide) => slide.id === id));
          return slides[campaignIndex(previous, 1, slides.length)].id;
        });
      }, 7500);
    }
    schedule();
    motion.addEventListener("change", schedule);
    document.addEventListener("visibilitychange", schedule);
    return () => {
      window.clearInterval(timer);
      motion.removeEventListener("change", schedule);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [playing, hovered, focused, slides, activeId]);
  function go(direction: number) { setActiveId(slides[campaignIndex(index, direction, slides.length)].id); }
  function keyDown(event: KeyboardEvent<HTMLElement>) {
    swiped.current = false;
    if (slides.length < 2 || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); go(event.key === "ArrowLeft" ? -1 : 1); }
  }
  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    swiped.current = false;
    if (event.pointerType !== "touch" && event.pointerType !== "pen") return;
    touch.current = { x: event.clientX, y: event.clientY };
  }
  function pointerUp(event: PointerEvent<HTMLDivElement>) {
    if (!touch.current || slides.length < 2) return;
    const dx = event.clientX - touch.current.x; const dy = event.clientY - touch.current.y; touch.current = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { swiped.current = true; go(dx > 0 ? -1 : 1); }
  }
  if (!active) return null;
  return <section className="container campaign-carousel" id="navidad" role="region" aria-roledescription="carrusel" aria-label="Campañas de Órbita"
    onKeyDown={keyDown} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
    onFocusCapture={() => setFocused(true)}
    onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    {slides.length > 1 && <button type="button" className="campaign-play sr-only" aria-label={playing ? "Pausar campañas" : "Reproducir campañas automáticamente"} aria-pressed={playing} onClick={() => setPlaying((value) => !value)}>
      {playing ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}<span>{playing ? "Pausar campañas" : "Reproducir campañas"}</span></button>}
    <div className="campaign-viewport" onPointerDown={pointerDown} onPointerUp={pointerUp} onPointerCancel={() => { touch.current = null; }}
      onClickCapture={(event) => { if (swiped.current) { event.preventDefault(); event.stopPropagation(); swiped.current = false; } }}>
      <article className={`hero campaign-slide campaign-slide--${active.palette}`} key={active.id} role="group" aria-roledescription="diapositiva" aria-label={`${index + 1} de ${slides.length}: ${active.title} ${active.emphasis}`}>
        <div className="hero-copy"><span className="hero-eyebrow"><Sparkles size={16} aria-hidden="true" />{active.eyebrow}</span>
          <h1>{active.title} <em>{active.emphasis}</em></h1><p>{active.description}</p>
          <Link href={active.href} className="button button-light">{active.buttonText}<ArrowRight size={16} aria-hidden="true" /></Link>
          <div className="hero-caption"><span className="fine-line" />{active.caption}</div>
        </div>
        <div className="hero-scene" aria-hidden="true"><div className="scene-orbit" /><span className="scene-star star-one">✦</span><span className="scene-star star-two">✧</span>
          <div className="scene-textile"><ProductArt kind={active.scene[0]} tone="#d2dcd0" /></div>
          <div className="scene-plate"><ProductArt kind={active.scene[1]} tone="#d9cdb7" /></div>
          <div className="scene-glass"><ProductArt kind={active.scene[2]} tone="#d2dbcf" /></div>
          <div className="scene-cutlery"><ProductArt kind={active.scene[3]} tone="#e6dbc5" /></div>
          <div className="hero-tag"><Gift size={20} /><strong>{active.tag}</strong></div><span className="scene-label">ILUSTRACIÓN DE COLECCIÓN</span>
        </div>
      </article>
      {slides.length > 1 && <>
        <button type="button" className="campaign-arrow campaign-arrow--previous" aria-label="Campaña anterior" onClick={() => go(-1)}><ArrowLeft size={18} aria-hidden="true" /></button>
        <button type="button" className="campaign-arrow campaign-arrow--next" aria-label="Campaña siguiente" onClick={() => go(1)}><ArrowRight size={18} aria-hidden="true" /></button>
      </>}
    </div>
    {slides.length > 1 && <div className="campaign-controls" role="group" aria-label="Controles de campañas">
      <div className="campaign-pagination"><span className="campaign-counter" aria-hidden="true">{String(index + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}</span>
        {slides.map((slide, number) => <button key={slide.id} type="button" className="campaign-dot" aria-label={`Mostrar campaña ${number + 1}: ${slide.title} ${slide.emphasis}`} aria-pressed={index === number}
          onClick={() => setActiveId(slide.id)}><span /></button>)}
      </div>
    </div>}
    <p className="sr-only" role="status" aria-live={playing ? "off" : "polite"}>Campaña {index + 1} de {slides.length}: {active.title} {active.emphasis}</p>
  </section>;
}
