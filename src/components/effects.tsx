import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type CSSProperties, type ImgHTMLAttributes, type ReactNode } from "react";
import { Heart } from "lucide-react";

/* Small, dependency-free effects for House of Annyflora.
   Everything here is phone-first: touch feedback instead of hover, light on battery,
   and switched off for people who prefer reduced motion. */

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A tiny buzz on Android. iPhones ignore it, which is fine. */
export function haptic(ms = 12) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(ms);
  } catch {
    /* not supported */
  }
}

/* ───────────── scroll reveal ───────────── */

type RevealTag = "div" | "section" | "h1" | "h2" | "h3" | "p" | "article" | "li";

export function Reveal({ children, className = "", delay = 0, as = "div" }: { children: ReactNode; className?: string; delay?: number; as?: RevealTag }) {
  const ref = useRef<HTMLElement | null>(null);
  const [state, setState] = useState<"idle" | "armed" | "in">("idle");

  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion() || !("IntersectionObserver" in window)) return;
    // Anything already on screen is left alone, so nothing flashes.
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return;
    setState("armed");
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setState("in");
          io.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const Tag = as as any;
  const cls = state === "armed" ? "reveal" : state === "in" ? "reveal in" : "";
  return (
    <Tag ref={ref} className={`${className} ${cls}`.trim()} style={delay ? { transitionDelay: `${delay}ms` } : undefined}>
      {children}
    </Tag>
  );
}

/* ───────────── images with a shimmer placeholder ───────────── */

export function FadeImg({ className = "", wrapperClassName = "", onLoad, ...rest }: ImgHTMLAttributes<HTMLImageElement> & { wrapperClassName?: string }) {
  const [loaded, setLoaded] = useState(false);
  const ref = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth > 0) setLoaded(true);
  }, []);

  return (
    <span className={`img-skel ${loaded ? "is-loaded" : ""} ${wrapperClassName}`.trim()}>
      <img
        ref={ref}
        loading="lazy"
        decoding="async"
        {...rest}
        onLoad={(e) => {
          setLoaded(true);
          onLoad?.(e);
        }}
        className={`img-fade ${className}`.trim()}
      />
    </span>
  );
}

export function ProductSkeleton() {
  return (
    <div className="min-w-0" aria-hidden="true">
      <div className="img-skel aspect-[4/5]" />
      <div className="skel-bar mt-4 h-3 w-1/3" />
      <div className="skel-bar mt-3 h-6 w-3/4" />
      <div className="skel-bar mt-3 h-4 w-1/4" />
    </div>
  );
}

/* ───────────── numbers ───────────── */

export function CountUp({ value, duration = 900 }: { value: number; duration?: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (reducedMotion()) {
      setN(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setN(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <span className="inline-block tabular-nums">{n}</span>;
}

/* ───────────── parallax ───────────── */

export function ParallaxLayer({ speed = 0.2, fade = false, className = "", children }: { speed?: number; fade?: boolean; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = Math.min(window.scrollY, 1400);
      el.style.transform = `translate3d(0, ${(y * speed).toFixed(1)}px, 0)`;
      if (fade) el.style.opacity = String(Math.max(0, 1 - y / 560));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [speed, fade]);
  return (
    <div ref={ref} className={className} style={{ willChange: "transform" }}>
      {children}
    </div>
  );
}

/* ───────────── desktop-only tilt ───────────── */

export function Tilt({ children, className = "", max = 5 }: { children: ReactNode; className?: string; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const fine = useRef(false);
  useEffect(() => {
    fine.current = window.matchMedia("(hover: hover) and (pointer: fine)").matches && !reducedMotion();
  }, []);
  return (
    <div
      ref={ref}
      className={`tilt ${className}`.trim()}
      onPointerMove={(e) => {
        const el = ref.current;
        if (!fine.current || e.pointerType !== "mouse" || !el) return;
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(900px) rotateY(${(px * max).toFixed(2)}deg) rotateX(${(-py * max).toFixed(2)}deg)`;
      }}
      onPointerLeave={() => {
        if (ref.current) ref.current.style.transform = "";
      }}
    >
      {children}
    </div>
  );
}

/* ───────────── liquid "venom" button ───────────── */

export function GooFilter() {
  return (
    <svg aria-hidden="true" focusable="false" style={{ position: "absolute", width: 0, height: 0 }}>
      <defs>
        <filter id="goo">
          <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="blur" />
          <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -8" result="goo" />
          <feBlend in="SourceGraphic" in2="goo" />
        </filter>
      </defs>
    </svg>
  );
}

/** Put inside a link or button that has the class "venom" (or "venom venom-outline"). */
export function Venom({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const host = ref.current?.parentElement;
    if (!host) return;
    let t: ReturnType<typeof setTimeout>;
    const press = () => {
      host.classList.add("is-hot");
      clearTimeout(t);
      t = setTimeout(() => host.classList.remove("is-hot"), 700);
    };
    host.addEventListener("pointerdown", press);
    return () => {
      host.removeEventListener("pointerdown", press);
      clearTimeout(t);
      host.classList.remove("is-hot");
    };
  }, []);
  return (
    <>
      <span ref={ref} className="venom-blobs" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span className="venom-label">{children}</span>
    </>
  );
}

/* ───────────── small feedback pieces ───────────── */

export function CheckDraw({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path className="check-path" d="M4 12.5l5 5L20 6.5" />
    </svg>
  );
}

export function LikeHeart({ active, className = "" }: { active: boolean; className?: string }) {
  const prev = useRef(active);
  const [pop, setPop] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    if (active && !prev.current) {
      haptic(10);
      setPop(true);
      t = setTimeout(() => setPop(false), 650);
    }
    prev.current = active;
    return () => {
      if (t) clearTimeout(t);
    };
  }, [active]);
  return (
    <span className="relative inline-flex items-center justify-center">
      <Heart className={`${className} ${active ? "fill-primary text-primary" : ""} ${pop ? "heart-pop" : ""}`.trim()} />
      {pop && <span className="heart-ring" aria-hidden="true" />}
    </span>
  );
}

export function GoldBurst({ onDone }: { onDone?: () => void }) {
  useEffect(() => {
    const t = setTimeout(() => onDone?.(), 1500);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <div className="burst" aria-hidden="true">
      {Array.from({ length: 18 }).map((_, i) => (
        <i key={i} style={{ "--a": `${(360 / 18) * i}deg`, "--d": `${90 + ((i * 37) % 70)}px`, animationDelay: `${(i % 3) * 45}ms` } as CSSProperties} />
      ))}
    </div>
  );
}

/* ───────────── particle logo intro ───────────── */

export function ParticleLogo({ src, size = 176 }: { src: string; size?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) {
      setSettled(true);
      return;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    let raf = 0;
    let cancelled = false;
    const img = new Image();
    img.onerror = () => setSettled(true);
    img.onload = () => {
      if (cancelled) return;
      const off = document.createElement("canvas");
      off.width = size;
      off.height = size;
      const octx = off.getContext("2d", { willReadFrequently: true });
      if (!octx) {
        setSettled(true);
        return;
      }
      octx.drawImage(img, 0, 0, size, size);
      const data = octx.getImageData(0, 0, size, size).data;
      const step = 2;
      const found: { x: number; y: number }[] = [];
      for (let y = 0; y < size; y += step) {
        for (let x = 0; x < size; x += step) {
          const i = (y * size + x) * 4;
          if (data[i + 3] > 128 && (data[i] + data[i + 1] + data[i + 2]) / 3 > 150) found.push({ x, y });
        }
      }
      const stride = Math.max(1, Math.ceil(found.length / 1000));
      const parts = found
        .filter((_, i) => i % stride === 0)
        .map((t) => ({ tx: t.x, ty: t.y, sx: Math.random() * size * 1.7 - size * 0.35, sy: Math.random() * size * 1.7 - size * 0.35, d: Math.random() * 0.28 }));

      const start = performance.now();
      const dur = 1600;
      const frame = (now: number) => {
        const t = Math.min(1, (now - start) / dur);
        ctx.clearRect(0, 0, size, size);
        ctx.fillStyle = "#d8bd82";
        for (const p of parts) {
          const k = Math.min(1, Math.max(0, (t - p.d) / (1 - p.d)));
          const e = 1 - Math.pow(1 - k, 3);
          ctx.fillRect(p.sx + (p.tx - p.sx) * e, p.sy + (p.ty - p.sy) * e, 2, 2);
        }
        if (t < 1) raf = requestAnimationFrame(frame);
        else setSettled(true);
      };
      raf = requestAnimationFrame(frame);
    };
    img.src = src;
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [src, size]);

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <canvas ref={canvasRef} style={{ width: size, height: size }} className={`absolute inset-0 transition-opacity duration-700 ${settled ? "opacity-0" : "opacity-100"}`} />
      <img src={src} alt="" className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-700 ${settled ? "opacity-100" : "opacity-0"}`} />
    </div>
  );
}

/* ───────────── before / after slider ───────────── */

export function BeforeAfter({ before, after, alt, onReady }: { before: string; after: string; alt: string; onReady?: () => void }) {
  const [pos, setPos] = useState(50);
  const [failed, setFailed] = useState(false);
  const [loadedCount, setLoadedCount] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  useEffect(() => {
    if (loadedCount >= 2) onReady?.();
  }, [loadedCount, onReady]);

  const move = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    setPos(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)));
  };

  if (failed) return null;
  return (
    <div
      ref={box}
      className="ba relative aspect-[4/5] w-full select-none overflow-hidden bg-muted"
      style={{ touchAction: "pan-y" }}
      role="slider"
      tabIndex={0}
      aria-label={`${alt}: drag to compare before and after`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pos)}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") setPos((p) => Math.max(0, p - 5));
        if (e.key === "ArrowRight") setPos((p) => Math.min(100, p + 5));
      }}
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e.clientX);
      }}
      onPointerMove={(e) => {
        if (dragging.current) move(e.clientX);
      }}
      onPointerUp={() => {
        dragging.current = false;
      }}
      onPointerCancel={() => {
        dragging.current = false;
      }}
    >
      <img src={after} alt={`${alt}, after`} draggable={false} onLoad={() => setLoadedCount((n) => n + 1)} onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover" />
      <img
        src={before}
        alt={`${alt}, before`}
        draggable={false}
        onLoad={() => setLoadedCount((n) => n + 1)}
        onError={() => setFailed(true)}
        className="absolute inset-0 h-full w-full object-cover"
        style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
      />
      <span className="ba-tag left-3">Before</span>
      <span className="ba-tag right-3">After</span>
      <div className="ba-line" style={{ left: `${pos}%` }}>
        <span className="ba-grip" aria-hidden="true">
          ‹ ›
        </span>
      </div>
    </div>
  );
}

/* ───────────── "shop the look" exploded view ───────────── */

export type LookItem = { id: string; name: string; price: string; image: string };

const LOOK_SPOTS = [
  { dx: -62, dy: -48, r: -6 },
  { dx: 62, dy: -34, r: 5 },
  { dx: -50, dy: 48, r: 4 },
  { dx: 58, dy: 50, r: -5 },
];

export function ExplodedLook({ items }: { items: LookItem[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reducedMotion()) {
      el.style.setProperty("--p", "1");
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (vh * 0.5)));
      el.style.setProperty("--p", p.toFixed(3));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={ref} className="xv relative mx-auto aspect-square w-full max-w-md md:aspect-[16/9] md:max-w-4xl" style={{ "--p": 0 } as CSSProperties}>
      {items.slice(0, 4).map((it, i) => {
        const s = LOOK_SPOTS[i];
        return (
          <Link
            key={it.id}
            to="/shop/$productId"
            params={{ productId: it.id }}
            className="xv-item press"
            style={{ "--dx": s.dx, "--dy": s.dy, "--r": s.r, zIndex: 4 - i } as CSSProperties}
          >
            <span className="block aspect-[4/5] overflow-hidden bg-muted">
              <FadeImg src={it.image} alt={it.name} className="h-full w-full object-cover" />
            </span>
            <span className="xv-label">
              <span className="block truncate font-display text-base leading-tight">{it.name}</span>
              <span className="text-xs text-primary">{it.price}</span>
            </span>
          </Link>
        );
      })}
    </div>
  );
}

/* ───────────── image accordion ───────────── */

export type Panel = { title: string; label: string; image: string; to: string };

export function ImageAccordion({ panels }: { panels: Panel[] }) {
  const [active, setActive] = useState(0);
  return (
    <div className="xa flex h-[560px] flex-col gap-2 md:h-[580px] md:flex-row">
      {panels.map((p, i) => {
        const on = i === active;
        return (
          <div
            key={p.to}
            role="button"
            tabIndex={0}
            aria-expanded={on}
            onClick={() => setActive(i)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") setActive(i);
            }}
            className={`xa-panel relative cursor-pointer overflow-hidden ${on ? "is-on" : ""}`}
          >
            <FadeImg src={p.image} alt={p.label} wrapperClassName="absolute inset-0" className="h-full w-full object-cover" />
            <div className="tile-shade absolute inset-0" />
            <div className="absolute inset-x-6 bottom-6">
              <p className="editorial-label mb-2">{p.label}</p>
              <h3 className="text-3xl leading-tight">{p.title}</h3>
              <Link to={p.to} className={`xa-cta mt-4 inline-flex items-center gap-2 border-b border-primary pb-1 text-sm text-primary ${on ? "is-visible" : ""}`} tabIndex={on ? 0 : -1} onClick={(e) => e.stopPropagation()}>
                Explore →
              </Link>
            </div>
          </div>
        );
      })}
    </div>
  );
}
