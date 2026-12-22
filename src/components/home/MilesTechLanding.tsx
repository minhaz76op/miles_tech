import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../../context/StoreContext';
import '../../styles/milesLanding.css';

interface MilesTechLandingProps {
  onExploreCatalog: () => void;
}

interface LenisInstance {
  raf: (time: number) => void;
  scrollTo: (target: number | HTMLElement | string, opts?: { offset?: number }) => void;
  destroy: () => void;
}

declare global {
  interface Window {
    Lenis?: new (opts?: {
      lerp?: number;
      wheelMultiplier?: number;
      smoothWheel?: boolean;
    }) => LenisInstance;
    __loops?: LoopPair[];
  }
}

const FEATURED_BRANDS = ['Soundcore', 'SoundPEATS', 'Edifier', 'Baseus', 'UGREEN'] as const;

const SLIDE_CURVE = [
  0.0, 0.165, 0.312, 0.44, 0.55, 0.644, 0.722, 0.787, 0.84, 0.883, 0.916,
  0.942, 0.962, 0.977, 0.987, 0.994, 0.998, 1.0,
];

const RISE_CURVE = [
  0.0, 0.215, 0.39, 0.532, 0.646, 0.737, 0.808, 0.863, 0.905, 0.936, 0.958,
  0.974, 0.985, 0.992, 0.996, 0.999, 1.0,
];

const VS_SRC = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = a_pos * 0.5 + 0.5;
    v_uv.y = 1.0 - v_uv.y;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

const FS_SRC = `
  precision mediump float;
  uniform sampler2D u_texA;
  uniform sampler2D u_texB;
  uniform float u_mix;
  uniform float u_tile;
  uniform vec3 bg;
  varying vec2 v_uv;

  void main() {
    vec2 uv = vec2((v_uv.x + u_tile) / 3.0, v_uv.y);
    vec3 colA = texture2D(u_texA, uv).rgb;
    vec3 colB = texture2D(u_texB, uv).rgb;
    vec3 col = mix(colA, colB, u_mix);
    float d = length(col - bg);
    float alpha = smoothstep(0.032, 0.098, d);
    float edge = smoothstep(0.012, 0.045, min(min(v_uv.x, 1.0 - v_uv.x), min(v_uv.y, 1.0 - v_uv.y)));
    alpha *= edge;
    vec3 clean = alpha > 0.01 ? clamp((col - bg * (1.0 - alpha)) / max(alpha, 0.22), 0.0, 1.0) : vec3(0.0);
    gl_FragColor = vec4(clean * alpha, alpha);
  }
`;

class LoopPair {
  E: number;
  X: number;
  rate: number;
  a: HTMLVideoElement;
  b: HTMLVideoElement;
  active: HTMLVideoElement;
  standby: HTMLVideoElement;
  fading = false;
  mix = 0;
  domOpacity: boolean;
  ready = false;
  reducedMotion: boolean;
  private onCanPlayBound: () => void;

  constructor(
    videoA: HTMLVideoElement,
    videoB: HTMLVideoElement,
    srcUrl: string,
    opts: {
      E?: number;
      X?: number;
      playbackRate?: number;
      domOpacity?: boolean;
      reducedMotion?: boolean;
    } = {}
  ) {
    this.E = opts.E ?? 4.0;
    this.X = opts.X ?? 0.2;
    this.rate = opts.playbackRate ?? 1.04;
    this.a = videoA;
    this.b = videoB;
    this.active = videoA;
    this.standby = videoB;
    this.domOpacity = Boolean(opts.domOpacity);
    this.reducedMotion = Boolean(opts.reducedMotion);

    [this.a, this.b].forEach((v) => {
      v.muted = true;
      v.playsInline = true;
      v.playbackRate = this.rate;
      v.src = srcUrl;
      v.load();
    });

    this.onCanPlayBound = () => {
      if (this.ready || this.reducedMotion) return;
      this.ready = true;
      this.active.currentTime = 0;
      this.active.playbackRate = this.rate;
      const p = this.active.play();
      if (p && p.catch) p.catch(() => {});
      if (this.domOpacity) {
        this.active.style.opacity = '1';
        this.standby.style.opacity = '0';
      }
    };

    if (!this.reducedMotion) {
      this.a.addEventListener('canplay', this.onCanPlayBound, { once: true });
      if (this.a.readyState >= 3) this.onCanPlayBound();
    }
  }

  tick() {
    if (this.reducedMotion || !this.ready) return;
    const t = this.active.currentTime;
    if (!this.fading && t >= this.E - this.X) {
      this.fading = true;
      this.standby.currentTime = 0;
      this.standby.playbackRate = this.rate;
      const p = this.standby.play();
      if (p && p.catch) p.catch(() => {});
    }
    if (this.fading) {
      const progress = Math.min(1, Math.max(0, (t - (this.E - this.X)) / this.X));
      this.mix = progress;
      if (this.domOpacity) {
        this.active.style.opacity = String(1 - progress);
        this.standby.style.opacity = String(progress);
      }
      if (progress >= 1 || this.active.ended) {
        this.active.pause();
        this.active.currentTime = 0;
        if (this.domOpacity) {
          this.active.style.opacity = '0';
          this.standby.style.opacity = '1';
        }
        const prev = this.active;
        this.active = this.standby;
        this.standby = prev;
        this.fading = false;
        this.mix = 0;
      }
    } else {
      this.mix = 0;
      if (this.domOpacity) {
        this.active.style.opacity = '1';
        this.standby.style.opacity = '0';
      }
    }
  }

  destroy() {
    this.a.removeEventListener('canplay', this.onCanPlayBound);
    this.a.pause();
    this.b.pause();
  }
}

interface CardIconRenderer {
  draw: (
    srcA: TexImageSource | null,
    srcB: TexImageSource | null,
    mixVal: number
  ) => void;
}

function createCardWebGL(canvas: HTMLCanvasElement, tileIndex: number): CardIconRenderer {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: true,
    powerPreference: 'default',
  });

  if (!gl) {
    const ctx2d = canvas.getContext('2d');
    return {
      draw(srcA) {
        if (!ctx2d || !srcA) return;
        const imgOrVid = srcA as HTMLVideoElement & HTMLImageElement;
        const sw = (imgOrVid.videoWidth || imgOrVid.naturalWidth || 960) / 3;
        const sh = imgOrVid.videoHeight || imgOrVid.naturalHeight || 320;
        if (!sw || !sh) return;
        ctx2d.clearRect(0, 0, canvas.width, canvas.height);
        ctx2d.drawImage(imgOrVid, tileIndex * sw, 0, sw, sh, 0, 0, canvas.width, canvas.height);
        const imgData = ctx2d.getImageData(0, 0, canvas.width, canvas.height);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const dr = d[i] / 255 - 0.031;
          const dg = d[i + 1] / 255 - 0.031;
          const db = d[i + 2] / 255 - 0.039;
          const dist = Math.sqrt(dr * dr + dg * dg + db * db);
          const a = Math.max(0, Math.min(1, (dist - 0.032) / (0.098 - 0.032)));
          d[i + 3] = Math.round(a * 255);
        }
        ctx2d.putImageData(imgData, 0, 0);
      },
    };
  }

  const compile = (type: number, src: string) => {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };

  const prog = gl.createProgram();
  const vs = compile(gl.VERTEX_SHADER, VS_SRC);
  const fs = compile(gl.FRAGMENT_SHADER, FS_SRC);
  if (!prog || !vs || !fs) {
    return { draw: () => {} };
  }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW
  );
  const posLoc = gl.getAttribLocation(prog, 'a_pos');
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  const makeTex = (unit: number) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return tex;
  };

  const texA = makeTex(0);
  const texB = makeTex(1);

  gl.uniform1i(gl.getUniformLocation(prog, 'u_texA'), 0);
  gl.uniform1i(gl.getUniformLocation(prog, 'u_texB'), 1);
  gl.uniform1f(gl.getUniformLocation(prog, 'u_tile'), tileIndex);
  gl.uniform3f(gl.getUniformLocation(prog, 'bg'), 0.031, 0.031, 0.039);
  const mixLoc = gl.getUniformLocation(prog, 'u_mix');

  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(0, 0, 0, 0);

  return {
    draw(srcA, srcB, mixVal) {
      if (!srcA) return;
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texA);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcA);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texB);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        srcB || srcA
      );

      gl.uniform1f(mixLoc, mixVal || 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}

const ArrowIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M5 12h13M13 6l6 6-6 6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const MilesTechLanding: React.FC<MilesTechLandingProps> = ({
  onExploreCatalog,
}) => {
  const navigate = useNavigate();
  const { isBangla, setLanguage, isDark, setThemeMode } = useStore();

  const rootRef = useRef<HTMLDivElement | null>(null);
  const heroVidARef = useRef<HTMLVideoElement | null>(null);
  const heroVidBRef = useRef<HTMLVideoElement | null>(null);
  const iconsVidARef = useRef<HTMLVideoElement | null>(null);
  const iconsVidBRef = useRef<HTMLVideoElement | null>(null);
  const marqueeTrackRef = useRef<HTMLDivElement | null>(null);

  const partnersPanelRef = useRef<HTMLElement | null>(null);
  const partnersTitleRef = useRef<HTMLDivElement | null>(null);
  const partnersDescRef = useRef<HTMLParagraphElement | null>(null);
  const partnersCtaRef = useRef<HTMLButtonElement | null>(null);

  const servicesPanelRef = useRef<HTMLElement | null>(null);
  const servicesTitleRef = useRef<HTMLDivElement | null>(null);
  const servicesDescRef = useRef<HTMLParagraphElement | null>(null);
  const servicesCtaRef = useRef<HTMLButtonElement | null>(null);

  const cardRefs = useRef<(HTMLElement | null)[]>([null, null, null]);
  const canvasRefs = useRef<(HTMLCanvasElement | null)[]>([null, null, null]);
  const lenisRef = useRef<LenisInstance | null>(null);

  const [activeTouchCard, setActiveTouchCard] = useState<number | null>(null);

  const scrollToTarget = (target: number | string) => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { offset: -12 });
      return;
    }
    if (typeof target === 'number') {
      window.scrollTo({ top: target, behavior: reduced ? 'auto' : 'smooth' });
      return;
    }
    const el = document.querySelector(target);
    el?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };

  useEffect(() => {
    const rootEl = rootRef.current;
    if (!rootEl) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let unitPx = 1;
    const updateUnit = () => {
      const w = document.documentElement.clientWidth || window.innerWidth;
      unitPx = w > 820 ? w / 1440 : Math.min(w / 390, 1.5);
      rootEl.style.setProperty('--u', `${unitPx}px`);
    };
    updateUnit();
    window.addEventListener('resize', updateUnit, { passive: true });

    // Seamless LoopPair instances for Hero + 3-tile Category Icon sheet
    const heroLoop =
      heroVidARef.current && heroVidBRef.current
        ? new LoopPair(
            heroVidARef.current,
            heroVidBRef.current,
            '/assets/landing/hero-loop.mp4',
            { E: 4.0, X: 0.2, playbackRate: 1.04, domOpacity: true, reducedMotion }
          )
        : null;

    const iconsLoop =
      iconsVidARef.current && iconsVidBRef.current
        ? new LoopPair(
            iconsVidARef.current,
            iconsVidBRef.current,
            '/assets/landing/icons-loop.mp4',
            { E: 4.0, X: 0.2, playbackRate: 1.04, domOpacity: false, reducedMotion }
          )
        : null;

    window.__loops = [heroLoop, iconsLoop].filter(Boolean) as LoopPair[];

    // WebGL difference matting for the 3 category cards
    const cardRenderers = canvasRefs.current.map((canvas, idx) =>
      canvas ? createCardWebGL(canvas, idx) : null
    );

    const iconPosterImg = new Image();
    iconPosterImg.decoding = 'async';
    iconPosterImg.src = '/assets/landing/icons-poster.webp';
    let posterDrawn = false;
    const drawPoster = () => {
      cardRenderers.forEach((r) => r?.draw(iconPosterImg, iconPosterImg, 0));
      posterDrawn = true;
    };
    iconPosterImg.addEventListener('load', drawPoster);
    if (iconPosterImg.complete && iconPosterImg.naturalWidth) drawPoster();

    // Measure marquee set width (first 5 brand cards)
    let marqueeOffset = 0;
    let marqueeSetWidth = 0;
    const measureMarquee = () => {
      const track = marqueeTrackRef.current;
      if (!track) return;
      const first = track.children[0] as HTMLElement | undefined;
      const nextSet = track.children[FEATURED_BRANDS.length] as HTMLElement | undefined;
      if (first && nextSet) {
        marqueeSetWidth = nextSet.offsetLeft - first.offsetLeft;
      }
    };
    measureMarquee();
    window.addEventListener('resize', measureMarquee, { passive: true });

    // Measured WAAPI scroll reveal curves
    const revealEls = [
      partnersTitleRef.current,
      partnersDescRef.current,
      partnersCtaRef.current,
      servicesTitleRef.current,
      servicesDescRef.current,
      servicesCtaRef.current,
      ...cardRefs.current,
    ].filter(Boolean) as HTMLElement[];

    if (!reducedMotion) {
      revealEls.forEach((el) => el.classList.add('mt-reveal-ready'));
    }

    const animateSlide = (el: HTMLElement | null, delayMs: number) => {
      if (!el || typeof el.animate !== 'function') return;
      const startX = (window.innerWidth > 820 ? -491 : -140) * unitPx;
      const frames = SLIDE_CURVE.map((p) => ({
        transform: `translate3d(${(startX * (1 - p)).toFixed(2)}px, 0, 0)`,
      }));
      const anim = el.animate(frames, {
        duration: 530,
        delay: delayMs,
        fill: 'both',
        easing: 'linear',
      });
      anim.onfinish = () => {
        el.classList.remove('mt-reveal-ready');
        el.style.transform = 'none';
      };
    };

    const animateFade = (el: HTMLElement | null, delayMs: number) => {
      if (!el || typeof el.animate !== 'function') return;
      const anim = el.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 420,
        delay: delayMs,
        fill: 'both',
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      });
      anim.onfinish = () => {
        el.classList.remove('mt-reveal-ready');
        el.style.opacity = '1';
      };
    };

    const animateRise = (el: HTMLElement | null, delayMs: number) => {
      if (!el || typeof el.animate !== 'function') return;
      const startY = (window.innerWidth > 820 ? 448 : 120) * unitPx;
      const frames = RISE_CURVE.map((p) => ({
        transform: `translate3d(0, ${(startY * (1 - p)).toFixed(2)}px, 0)`,
        opacity: Math.min(1, p * 2.4),
      }));
      const anim = el.animate(frames, {
        duration: 550,
        delay: delayMs,
        fill: 'both',
        easing: 'linear',
      });
      anim.onfinish = () => {
        el.classList.remove('mt-reveal-ready');
        el.style.transform = 'none';
        el.style.opacity = '1';
      };
    };

    let partnersRevealed = false;
    let servicesRevealed = false;

    const checkReveals = () => {
      if (reducedMotion) return;
      const vh = window.innerHeight;
      const triggerRatio = window.innerWidth > 820 ? 0.82 : 0.88;

      if (
        !partnersRevealed &&
        partnersPanelRef.current &&
        partnersPanelRef.current.getBoundingClientRect().top <= vh * triggerRatio
      ) {
        partnersRevealed = true;
        animateSlide(partnersTitleRef.current, 0);
        animateFade(partnersDescRef.current, 330);
        animateFade(partnersCtaRef.current, 450);
      }

      if (
        !servicesRevealed &&
        servicesPanelRef.current &&
        servicesPanelRef.current.getBoundingClientRect().top <= vh * triggerRatio
      ) {
        servicesRevealed = true;
        animateRise(cardRefs.current[0], 0);
        animateSlide(servicesTitleRef.current, 270);
        animateFade(servicesDescRef.current, 270 + 330);
        animateFade(servicesCtaRef.current, 270 + 450);
        animateRise(cardRefs.current[1], 333);
        animateRise(cardRefs.current[2], 667);
      }
    };

    // Lenis 1.1.13 smooth scroll (lerp: 0.067, wheelMultiplier: 1, smoothWheel: true)
    let lenis: LenisInstance | null = null;
    if (!reducedMotion && typeof window.Lenis === 'function') {
      lenis = new window.Lenis({
        lerp: 0.067,
        wheelMultiplier: 1,
        smoothWheel: true,
      });
      lenisRef.current = lenis;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const raf = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      if (lenis) lenis.raf(now);

      if (!reducedMotion && marqueeSetWidth > 0 && marqueeTrackRef.current) {
        marqueeOffset += 90 * unitPx * dt;
        if (marqueeOffset >= marqueeSetWidth) {
          marqueeOffset -= marqueeSetWidth;
        }
        marqueeTrackRef.current.style.transform = `translate3d(${(-marqueeOffset).toFixed(2)}px, 0, 0)`;
      }

      heroLoop?.tick();
      iconsLoop?.tick();

      if (!reducedMotion && iconsLoop && iconsLoop.ready && iconsLoop.active.readyState >= 2) {
        const srcA = iconsLoop.active;
        const srcB =
          iconsLoop.fading && iconsLoop.standby.readyState >= 2
            ? iconsLoop.standby
            : srcA;
        const mixVal = iconsLoop.fading ? iconsLoop.mix : 0;
        for (let i = 0; i < cardRenderers.length; i++) {
          cardRenderers[i]?.draw(srcA, srcB, mixVal);
        }
      } else if (!posterDrawn && iconPosterImg.complete && iconPosterImg.naturalWidth) {
        drawPoster();
      }

      checkReveals();
      rafId = requestAnimationFrame(raf);
    };

    checkReveals();
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateUnit);
      window.removeEventListener('resize', measureMarquee);
      iconPosterImg.removeEventListener('load', drawPoster);
      heroLoop?.destroy();
      iconsLoop?.destroy();
      if (lenis) {
        lenis.destroy();
        lenisRef.current = null;
      }
      window.__loops = [];
    };
  }, []);

  const cards = [
    {
      num: '/01',
      titleEn: 'Wireless Earbuds',
      titleBn: 'ওয়্যারলেস ইয়ারবাডস',
      descEn: 'Adaptive ANC, LDAC audio and crisp call clarity from top audio brands.',
      descBn: 'শীর্ষ অডিও ব্র্যান্ডের অ্যাডাপ্টিভ ANC, LDAC সাউন্ড এবং পরিষ্কার কল কোয়ালিটি।',
      route: '/search?category=audio',
      twoLine: false,
    },
    {
      num: '/02',
      titleEn: 'Smartwatches',
      titleEnLine2: '& Wearables',
      titleBn: 'স্মার্টওয়াচ',
      titleBnLine2: 'ও ওয়্যারেবলস',
      descEn: 'AMOLED displays, health tracking and long battery life built for daily wear.',
      descBn: 'প্রতিদিনের ব্যবহারে AMOLED ডিসপ্লে, হেলথ ট্র্যাকিং ও দীর্ঘ ব্যাটারি লাইফ।',
      route: '/search?category=wearables',
      twoLine: true,
    },
    {
      num: '/03',
      titleEn: 'Power Banks',
      titleBn: 'পাওয়ার ব্যাংক',
      descEn: 'High-speed PD charging and compact cells ready for travel and work.',
      descBn: 'ভ্রমণ ও কাজের জন্য হাই-স্পিড PD চার্জিং এবং কমপ্যাক্ট পাওয়ার সেল।',
      route: '/search?category=powerbanks',
      twoLine: false,
    },
  ];

  const handleCardActivate = (index: number, route: string) => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(hover: none)').matches &&
      activeTouchCard !== index
    ) {
      setActiveTouchCard(index);
      return;
    }
    navigate(route);
  };

  return (
    <div
      ref={rootRef}
      className="mt-landing"
      data-mt-theme={isDark ? 'dark' : 'light'}
      data-mt-lang={isBangla ? 'bn' : 'en'}
    >
      {/* =====================================================================
          SECTION 1: HERO
          ===================================================================== */}
      <header className="mt-hero">
        {/* Cut-out tabs (desktop) */}
        <div className="mt-tab mt-tab-logo" aria-hidden="true" />
        <div className="mt-tab mt-tab-right" aria-hidden="true" />
        <div className="mt-tab mt-tab-mode" aria-hidden="true" />

        {/* Six concave fillets (desktop) */}
        <div className="mt-fillet mt-f1" aria-hidden="true" />
        <div className="mt-fillet mt-f2" aria-hidden="true" />
        <div className="mt-fillet mt-f3" aria-hidden="true" />
        <div className="mt-fillet mt-f4" aria-hidden="true" />
        <div className="mt-fillet mt-f5" aria-hidden="true" />
        <div className="mt-fillet mt-f6" aria-hidden="true" />

        {/* Logo */}
        <button
          type="button"
          className="mt-brand-logo"
          onClick={() => scrollToTarget(0)}
          aria-label="Miles TECH home"
        >
          <span className="mt-brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path
                d="M3.5 24.5L7.6 7.5H11.5L14.2 16.4L19.6 7.5H20.8L14.5 19.6L11.8 11.7L9.3 24.5H3.5Z"
                fill="#ffffff"
              />
              <path
                d="M18.6 7.5H29L27.1 11.4H24.2L21.3 24.5H17.1L20 11.4H16.6L18.6 7.5Z"
                fill="#e8262b"
              />
            </svg>
          </span>
          <span>MILES TECH</span>
        </button>

        {/* Nav pill */}
        <nav className="mt-nav-pill" aria-label="Main">
          <a
            href="#services"
            onClick={(e) => {
              e.preventDefault();
              scrollToTarget('#services');
            }}
          >
            {isBangla ? 'ক্যাটাগরি' : 'Categories'}
          </a>
          <a
            href="#partners"
            onClick={(e) => {
              e.preventDefault();
              scrollToTarget('#partners');
            }}
          >
            {isBangla ? 'ব্র্যান্ড' : 'Brands'}
          </a>
          <button type="button" onClick={onExploreCatalog}>
            {isBangla ? 'স্টোর' : 'Shop'}
          </button>
          <a
            href="https://www.facebook.com/milestech.bd"
            target="_blank"
            rel="noopener noreferrer"
          >
            {isBangla ? 'ফেসবুক' : 'Facebook'}
          </a>
        </nav>

        {/* Right tab actions */}
        <div className="mt-right-actions">
          <button
            type="button"
            className="mt-pill-btn mt-pill-lang"
            aria-pressed={isBangla}
            aria-label="Switch language between English and Bangla"
            onClick={() => setLanguage(isBangla ? 'en' : 'bn')}
          >
            <span>{isBangla ? 'বাংলা / EN' : 'English / বাংলা'}</span>
            <svg className="mt-chev" viewBox="0 0 10 10" fill="none" aria-hidden="true">
              <path
                d="M2 3.5l3 3 3-3"
                stroke="#ffffff"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          <button
            type="button"
            className="mt-pill-btn mt-pill-shop"
            onClick={onExploreCatalog}
          >
            <span className="mt-arrow-circle" aria-hidden="true">
              <ArrowIcon />
            </span>
            <span>{isBangla ? 'শপ করুন' : 'Shop Now'}</span>
          </button>
        </div>

        {/* Pale grey stage */}
        <div className="mt-stage">
          <div className="mt-hero-media" aria-hidden="true">
            <img
              className="mt-hero-poster"
              src="/assets/landing/hero-poster.webp"
              alt=""
              decoding="async"
            />
            <video
              ref={heroVidARef}
              className="mt-hero-vid"
              muted
              playsInline
              preload="auto"
              crossOrigin="anonymous"
            />
            <video
              ref={heroVidBRef}
              className="mt-hero-vid"
              muted
              playsInline
              preload="auto"
              crossOrigin="anonymous"
            />
          </div>

          <div className="mt-hero-copy">
            <h1
              aria-label={
                isBangla ? 'খাঁটি সাউন্ড, প্রতিদিনের টেক।' : 'Pure Sound, Everyday Tech.'
              }
            >
              <span>{isBangla ? 'খাঁটি সাউন্ড,' : 'Pure Sound,'}</span>
              <span className="mt-hero-h1-line2">
                <svg
                  className="mt-layers-icon"
                  viewBox="0 0 75 80"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient
                      id="mtSlabBot"
                      x1="2"
                      y1="58"
                      x2="73"
                      y2="58"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop offset="0%" stopColor="#262934" />
                      <stop offset="100%" stopColor="#14151a" />
                    </linearGradient>
                    <linearGradient
                      id="mtSlabMid"
                      x1="2"
                      y1="42"
                      x2="73"
                      y2="42"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop offset="0%" stopColor="#e5e7eb" />
                      <stop offset="100%" stopColor="#cbd5e1" />
                    </linearGradient>
                    <linearGradient
                      id="mtSlabTop"
                      x1="2"
                      y1="22"
                      x2="73"
                      y2="22"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop offset="0%" stopColor="#f43f5e" />
                      <stop offset="100%" stopColor="#e8262b" />
                    </linearGradient>
                  </defs>
                  <polygon
                    points="2,58 37.5,72 73,58 73,64 37.5,78 2,64"
                    fill="#0d0e12"
                  />
                  <polygon points="37.5,44 73,58 37.5,72 2,58" fill="url(#mtSlabBot)" />
                  <polygon
                    points="2,42 37.5,56 73,42 73,48 37.5,62 2,48"
                    fill="#94a3b8"
                  />
                  <polygon points="37.5,28 73,42 37.5,56 2,42" fill="url(#mtSlabMid)" />
                  <polygon
                    points="2,22 37.5,36 73,22 73,28 37.5,42 2,28"
                    fill="#be123c"
                  />
                  <polygon points="37.5,8 73,22 37.5,36 2,22" fill="url(#mtSlabTop)" />
                </svg>
                <span>{isBangla ? 'প্রতিদিনের টেক।' : 'Everyday Tech.'}</span>
              </span>
            </h1>

            <a
              href="https://www.facebook.com/milestech.bd"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-hero-contact-row"
            >
              <span className="mt-arrow-circle" aria-hidden="true">
                <ArrowIcon />
              </span>
              <span>{isBangla ? 'ফেসবুকে মেসেজ দিন' : 'Message on Facebook'}</span>
              <span className="mt-hero-short-rule" aria-hidden="true" />
            </a>

            <div className="mt-hero-full-rule" aria-hidden="true" />

            <p className="mt-hero-desc">
              {isBangla
                ? 'Miles TECH নিয়ে আসছে অরিজিনাল ওয়্যারলেস ইয়ারবাডস, স্মার্টওয়াচ, স্মার্ট গ্লাস এবং ফাস্ট পাওয়ার ব্যাংক—প্রতিদিনের নির্ভরযোগ্য পারফরম্যান্সের জন্য।'
                : 'Miles TECH delivers authentic wireless earbuds, smartwatches, smart glasses and fast power banks built for everyday performance.'}
            </p>
          </div>
        </div>

        {/* Bottom-left Dark mode toggle */}
        <div className="mt-mode-toggle">
          <span className="mt-mode-label" id="mtDarkModeLabel">
            {isBangla ? 'ডার্ক মোড' : 'Dark mode'}
          </span>
          <div className="mt-mode-group" role="group" aria-labelledby="mtDarkModeLabel">
            <button
              type="button"
              className="mt-mode-btn"
              aria-pressed={isDark}
              onClick={() => setThemeMode('dark')}
            >
              {isBangla ? 'চালু' : 'On'}
            </button>
            <button
              type="button"
              className="mt-mode-btn"
              aria-pressed={!isDark}
              onClick={() => setThemeMode('light')}
            >
              {isBangla ? 'বন্ধ' : 'Off'}
            </button>
          </div>
        </div>
      </header>

      {/* =====================================================================
          SECTION 2: BRANDS MARQUEE
          ===================================================================== */}
      <section
        ref={partnersPanelRef}
        className="mt-panel mt-panel-partners"
        id="partners"
        aria-labelledby="mtPartnersHeading"
      >
        <div ref={partnersTitleRef} className="mt-partners-title" data-reveal="slide">
          <h2 id="mtPartnersHeading">
            {isBangla ? 'বিশ্বস্ত ব্র্যান্ডসমূহ' : 'Trusted Brands'}
          </h2>
        </div>
        <div className="mt-partners-hairline" aria-hidden="true" />
        <p ref={partnersDescRef} className="mt-partners-desc" data-reveal="fade">
          {isBangla
            ? 'বিশ্বসেরা টেক ব্র্যান্ডের আসল অডিও ও ওয়্যারেবল গ্যাজেট আমরা বাছাই করি—যাতে বাংলাদেশে পান নিশ্চিত পারফরম্যান্স, অফিশিয়াল ওয়ারেন্টি ও সঠিক মূল্য।'
            : 'We curate genuine audio and wearable hardware from global tech leaders so you get reliable performance, official warranty support and sharp pricing in Bangladesh.'}
        </p>
        <button
          ref={partnersCtaRef}
          type="button"
          id="contact"
          className="mt-panel-cta mt-partners-cta"
          data-reveal="fade"
          onClick={onExploreCatalog}
        >
          <span className="mt-arrow-circle" aria-hidden="true">
            <ArrowIcon />
          </span>
          <span>{isBangla ? 'স্টোর দেখুন' : 'Explore Store'}</span>
        </button>

        <div className="mt-marquee" aria-label="Featured partner brands">
          <div ref={marqueeTrackRef} className="mt-marquee-track">
            {[0, 1, 2, 3].map((setIdx) =>
              FEATURED_BRANDS.map((brand) => (
                <div
                  key={`${setIdx}-${brand}`}
                  className="mt-brand-card"
                  aria-hidden={setIdx > 0 ? 'true' : undefined}
                >
                  <span className="mt-brand-wordmark">{brand}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 3: CATEGORIES / HIGHLIGHTS
          ===================================================================== */}
      <section
        ref={servicesPanelRef}
        className="mt-panel mt-panel-services"
        id="services"
        aria-labelledby="mtServicesHeading"
      >
        <div ref={servicesTitleRef} className="mt-services-title" data-reveal="slide">
          <h2 id="mtServicesHeading">
            {isBangla ? 'আপনি কী খুঁজছেন?' : 'What are you looking for?'}
          </h2>
        </div>
        <div className="mt-services-hairline" aria-hidden="true" />
        <p ref={servicesDescRef} className="mt-services-desc" data-reveal="fade">
          {isBangla
            ? 'অ্যাক্টিভ নয়েজ-ক্যানসেলিং ইয়ারবাডস থেকে শুরু করে স্মার্টওয়াচ ও হাই-ওয়াট পাওয়ার ব্যাংক—স্পষ্ট স্পেসিফিকেশন ও স্বচ্ছ ৳ মূল্যে আসল গ্যাজেট খুঁজে নিন।'
            : 'From active noise-cancelling earbuds to everyday smartwatches and high-wattage power banks, discover verified hardware with clean specs and transparent ৳ pricing.'}
        </p>
        <button
          ref={servicesCtaRef}
          type="button"
          className="mt-panel-cta mt-services-cta"
          data-reveal="fade"
          onClick={() => navigate('/search')}
        >
          <span className="mt-arrow-circle" aria-hidden="true">
            <ArrowIcon />
          </span>
          <span>{isBangla ? 'সব প্রোডাক্ট দেখুন' : 'View All Products'}</span>
        </button>

        <div className="mt-cards-grid">
          {cards.map((card, idx) => {
            const titleNode = card.twoLine ? (
              <>
                {isBangla ? card.titleBn : card.titleEn}
                <br />
                {isBangla ? card.titleBnLine2 : card.titleEnLine2}
              </>
            ) : isBangla ? (
              card.titleBn
            ) : (
              card.titleEn
            );

            return (
              <article
                key={card.num}
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                className={`mt-card${card.twoLine ? ' mt-card--two-line' : ''}${
                  activeTouchCard === idx ? ' on' : ''
                }`}
                tabIndex={0}
                data-reveal="rise"
                aria-label={`${isBangla ? card.titleBn : card.titleEn} — ${
                  isBangla ? 'এখনই কিনুন' : 'Shop now'
                }`}
                onClick={() => handleCardActivate(idx, card.route)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(card.route);
                  }
                }}
              >
                <div className="mt-card-face mt-face-base">
                  <div className="mt-card-num">{card.num}</div>
                  <h3 className="mt-card-title">{titleNode}</h3>
                  <span className="mt-card-shop" aria-hidden="true">
                    <span className="mt-arrow-circle">
                      <ArrowIcon />
                    </span>
                    <span>{isBangla ? 'এখনই কিনুন' : 'Shop now'}</span>
                  </span>
                </div>

                <div className="mt-card-face mt-face-fill" aria-hidden="true">
                  <div className="mt-card-num">{card.num}</div>
                  <h3 className="mt-card-title">{titleNode}</h3>
                  <p className="mt-card-desc">
                    {isBangla ? card.descBn : card.descEn}
                  </p>
                  <span className="mt-card-shop">
                    <span className="mt-arrow-circle">
                      <ArrowIcon />
                    </span>
                    <span>{isBangla ? 'এখনই কিনুন' : 'Shop now'}</span>
                  </span>
                </div>

                <canvas
                  ref={(el) => {
                    canvasRefs.current[idx] = el;
                  }}
                  className="mt-card-icon"
                  width={320}
                  height={320}
                  aria-hidden="true"
                />
              </article>
            );
          })}
        </div>
      </section>

      {/* Offscreen video pair for WebGL difference-matted card icons */}
      <div className="mt-sr-videos" aria-hidden="true">
        <video
          ref={iconsVidARef}
          muted
          playsInline
          preload="auto"
          crossOrigin="anonymous"
        />
        <video
          ref={iconsVidBRef}
          muted
          playsInline
          preload="auto"
          crossOrigin="anonymous"
        />
      </div>
    </div>
  );
};
