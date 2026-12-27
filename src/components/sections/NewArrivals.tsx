"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import styles from "./NewArrivals.module.css";
import { SectionHead } from "@/components/ui/SectionHead";
import type { Product } from "@/data/home";
import { enterContainer, enterItem } from "@/lib/motion";

/**
 * New arrivals as a pinned, scroll-driven strip.
 *
 * The section sticks under the fixed header inside a tall spacer, so page
 * scroll is spent sliding the cards sideways instead of moving the page: the
 * whole block holds still until the last card has arrived, and only then does
 * the next section scroll in. The travel length (`--pin-run`) is measured from
 * the strip itself, so the pin always lasts exactly as long as the slide.
 *
 * Short panels (landscape phones, very short windows) and visitors who ask for
 * reduced motion skip the pin: the section stays in normal flow and the cards
 * become a plain swipeable strip.
 */

/** Vertical scroll spent per pixel of horizontal travel ("medium" pacing). */
const RUN_PER_TRAVEL = 1.3;

/** Guard rails: the pin never lasts less than 0.9 or more than 2.6 screens. */
const MIN_RUN_VH = 0.9;
const MAX_RUN_VH = 2.6;

/** Per-frame lerp of the strip toward its scroll-mapped position. */
const SLIDE_EASE = 0.45;

/** Lag (px) that counts as "fully moving" for the caption overlay fade. */
const MOVING_RANGE = 40;

/** Free height below which the pin is dropped for a swipeable strip. */
const MIN_RAIL_H = 280;

/** Room kept around the cards for the hover lift and its shadow. */
const RAIL_BREATHING_ROOM = 28;

/** Start with no travel: the earliest frames before measurement shift nothing. */
const MIN_TRAVEL = 40;

/**
 * How much shorter than the cards' natural height the free space may become
 * before the supporting description is dropped to buy it back. Measured
 * against the cards themselves, so a phone (where the cards are naturally
 * short) keeps its copy while a short laptop panel gives it up.
 */
const TIGHT_SLACK = 24;

export function NewArrivals({ products }: { products: Product[] }) {
  const sectionRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const sliderRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const sizerRef = useRef<HTMLSpanElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const setRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const panel = panelRef.current;
    const slider = sliderRef.current;
    const rail = railRef.current;
    const sizer = sizerRef.current;
    const viewport = viewportRef.current;
    const strip = trackRef.current;
    const set = setRef.current;
    if (!section || !panel || !slider || !rail || !sizer || !viewport || !strip || !set) return;

    // Narrowed aliases: the animation callbacks below are declared separately
    // and cannot hold the guard's narrowing.
    const sectionEl = section;
    const panelEl = panel;
    const setEl = set;
    const sliderEl = slider;
    const railEl = rail;
    const sizerEl = sizer;
    const viewportEl = viewport;
    const stripEl = strip;

    const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    let pinned = false;
    let inView = true;
    /** Horizontal distance the strip travels from its first to its last card. */
    let travel = 0;
    /** Vertical scroll the pin consumes before releasing the page. */
    let run = 1;
    /** Stage gutter, read from the stylesheet rather than duplicated here. */
    let inset = 0;
    /** Sticky offset of the panel (the fixed header's height). */
    let stickyTop = 0;

    let targetX = 0;
    let currentX = 0;
    let moving = 0;
    let frame = 0;
    let lastTime = 0;
    let lastTransform = "";
    let lastMoving = -1;

    const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

    function settled() {
      return Math.abs(targetX - currentX) < 0.05 && moving < 0.005;
    }

    function tick(time: number) {
      frame = 0;
      const dt = Math.min(64, Math.max(1, time - lastTime));
      lastTime = time;
      const k = 1 - Math.pow(1 - SLIDE_EASE, dt / 16.667);

      currentX += (targetX - currentX) * k;
      if (Math.abs(targetX - currentX) < 0.08) currentX = targetX;

      // The caption overlay fades while the strip is catching up with the
      // scroll position, and returns once it settles.
      const speed = Math.min(1, Math.abs(targetX - currentX) / MOVING_RANGE);
      moving += (speed - moving) * (1 - Math.pow(1 - 0.16, dt / 16.667));

      // Only touch the DOM when a value actually changed: each write to the
      // transform or the CSS variable invalidates style/composite work.
      const transform = `translate3d(${currentX.toFixed(2)}px, 0, 0)`;
      if (transform !== lastTransform) {
        stripEl.style.transform = transform;
        lastTransform = transform;
      }
      // Quantise the custom property: every write invalidates style for all
      // slide overlays, so only cross a meaningful threshold.
      if (Math.abs(moving - lastMoving) > 0.02) {
        sliderEl.style.setProperty("--slider-moving", moving.toFixed(2));
        lastMoving = moving;
      }

      // Keep animating only while there is motion left to resolve. Once the
      // strip has settled the loop stops and the page goes idle.
      if (!settled() && inView && document.visibilityState === "visible") requestTick();
    }

    function requestTick() {
      if (frame) return;
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    }

    /**
     * Document position at which the panel sticks. Progress is measured from
     * here so the slide starts the moment the section pins and finishes the
     * moment the pin releases — the browser un-sticks a `top: header` element
     * one header height before the bottom of its tall container.
     */
    function pinOrigin() {
      return sectionEl.getBoundingClientRect().top + window.scrollY - stickyTop;
    }

    /** Map the current scroll position onto the strip and start easing to it. */
    function sync() {
      if (!pinned) return;
      const progress = clamp((window.scrollY - pinOrigin()) / run, 0, 1);
      targetX = -progress * travel;
      // The pin releases exactly at 0 and 1; snap there so the strip is never
      // caught mid-slide as the section scrolls away.
      if (progress === 0 || progress === 1) currentX = targetX;
      requestTick();
    }

    /** Card sizing in the pinned panel depends on the height it leaves free. */
    function measure() {
      // Always measure in the stuck layout, even when the section is currently
      // in its static fallback: a window grown tall enough must pin again.
      sectionEl.dataset.mode = "pinned";
      stickyTop = parseFloat(getComputedStyle(panelEl).top) || 0;

      // Cards need height; when the panel cannot give them their natural size,
      // the supporting description is the cheapest thing to give up (the
      // heading and the strip always stay). Always measure from the "shown"
      // state so the decision cannot depend on the previous one.
      sectionEl.dataset.tight = "false";
      let room = railEl.clientHeight;
      const natural = sizerEl.offsetHeight;
      if (natural && room - RAIL_BREATHING_ROOM < natural - TIGHT_SLACK) {
        sectionEl.dataset.tight = "true";
        room = railEl.clientHeight;
      }

      sliderEl.style.setProperty(
        "--slide-room",
        `${Math.max(0, room - RAIL_BREATHING_ROOM)}px`,
      );

      const stage = viewportEl.firstElementChild as HTMLElement | null;
      inset = stage ? parseFloat(getComputedStyle(stage).paddingLeft) || 0 : 0;

      const viewWidth = railEl.clientWidth;
      const stripWidth = (setEl.offsetWidth || 1) * (stripEl.childElementCount || 1);
      // Stop once the strip's last card sits on the right-hand gutter, so the
      // slide finishes flush instead of trailing blank space.
      const nextTravel = Math.max(0, stripWidth + inset * 2 - viewWidth);
      const nextRun = clamp(
        nextTravel * RUN_PER_TRAVEL,
        window.innerHeight * MIN_RUN_VH,
        window.innerHeight * MAX_RUN_VH,
      );
      const canPin = !reduceQuery.matches && room >= MIN_RAIL_H && nextTravel > MIN_TRAVEL;

      if (!canPin) {
        pinned = false;
        sectionEl.dataset.mode = "static";
        delete sectionEl.dataset.tight;
        sectionEl.style.removeProperty("--pin-run");
        sliderEl.style.removeProperty("--slide-room");
        sliderEl.style.removeProperty("--slider-moving");
        targetX = 0;
        currentX = 0;
        moving = 0;
        lastMoving = -1;
        stripEl.style.transform = "";
        lastTransform = "";
        return;
      }

      travel = nextTravel;
      run = nextRun;
      pinned = true;
      sectionEl.style.setProperty("--pin-run", `${Math.round(run)}px`);
      sync();
    }

    // ---- scroll → strip -----------------------------------------------------
    const onScroll = () => {
      if (pinned && inView) sync();
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    // Only run frames while the section is near the viewport.
    const visibility = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        if (inView) sync();
      },
      { rootMargin: "25% 0px" },
    );
    visibility.observe(sectionEl);

    // ---- geometry changes ---------------------------------------------------
    let measureFrame = 0;
    const scheduleMeasure = () => {
      if (measureFrame) return;
      measureFrame = requestAnimationFrame(() => {
        measureFrame = 0;
        measure();
      });
    };
    const panelObserver = new ResizeObserver(scheduleMeasure);
    panelObserver.observe(panel);
    // Web fonts change the heading's height, and with it the room left over for
    // the strip — so re-measure the head block too.
    const head = panelEl.firstElementChild;
    if (head) panelObserver.observe(head);
    // Late font swaps can land before the observer is attached to a resized box.
    document.fonts?.ready.then(scheduleMeasure).catch(() => {});
    window.addEventListener("resize", scheduleMeasure);
    reduceQuery.addEventListener("change", scheduleMeasure);

    // Coming back to a backgrounded tab must not resume a stalled slide.
    const onVisibility = () => {
      if (document.visibilityState === "visible") sync();
    };
    document.addEventListener("visibilitychange", onVisibility);

    // ---- keyboard reachability ---------------------------------------------
    // Cards outside the visible band are clipped, so tabbing to one scrolls the
    // pin forward just enough to bring it into view.
    const onFocusIn = (event: FocusEvent) => {
      if (!pinned || !travel) return;
      const slide = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-slide]");
      if (!slide) return;

      const card = slide.getBoundingClientRect();
      const band = viewportEl.getBoundingClientRect();
      const left = band.left + inset;
      if (card.left >= left - 1 && card.right <= band.right + 1) return;

      // Bring the card to the nearer edge of the band.
      const delta = card.right > band.right ? left - card.left : band.right - card.right;
      const nextX = clamp(currentX + delta, -travel, 0);
      window.scrollTo({ top: pinOrigin() + (-nextX / travel) * run, behavior: "auto" });
    };
    stripEl.addEventListener("focusin", onFocusIn);

    measure();

    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(measureFrame);
      visibility.disconnect();
      panelObserver.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", scheduleMeasure);
      window.removeEventListener("visibilitychange", onVisibility);
      reduceQuery.removeEventListener("change", scheduleMeasure);
      stripEl.removeEventListener("focusin", onFocusIn);
      // Leave the DOM as it was rendered so a remount starts clean.
      delete sectionEl.dataset.mode;
      delete sectionEl.dataset.tight;
      sectionEl.style.removeProperty("--pin-run");
      sliderEl.style.removeProperty("--slide-room");
      sliderEl.style.removeProperty("--slider-moving");
      stripEl.style.transform = "";
    };
    // `set` is only read inside the effect; the ref is stable for the
    // component's lifetime.
  }, []);

  if (products.length === 0) return null;

  // The pinned strip travels once through its cards, so the repeat set is only
  // there to keep the left edge filled as the strip slides: two sets cover the
  // viewport at every size while keeping the composite layer small. Short edits
  // get extra copies, capped so the track never grows into an unmanageable
  // (and, on iOS, GPU-heavy) layer.
  const copies = Math.min(4, Math.max(2, Math.ceil(10 / products.length)));

  return (
    <section id="shop" ref={sectionRef} className={styles.section} aria-label="New arrivals">
      <div className={styles.panel} ref={panelRef}>
        <div className={`wrap ${styles.head}`}>
          <SectionHead label="( Just landed )" title="New arrivals" cta="View all" ctaHref="/shop?filter=new" bold />
          <p className={styles.description}>
            Fresh from the atelier—handcrafted pieces that just joined the catalogue, ready to gift across Nepal.
          </p>
        </div>

        <motion.div
          className={styles.sliderRoot}
          ref={sliderRef}
          variants={enterContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
        >
          {/* Reports the cards' natural height at the current breakpoint. */}
          <span className={styles.sizer} ref={sizerRef} aria-hidden="true" />
          <div className={styles.rail} ref={railRef}>
            <motion.div variants={enterItem} className={styles.sliderViewport} ref={viewportRef}>
              <div className={styles.sliderStage}>
                <div className={styles.sliderTrack} ref={trackRef}>
                  {Array.from({ length: copies }, (_, copy) => (
                    <ul
                      key={copy}
                      ref={copy === 0 ? setRef : undefined}
                      className={styles.set}
                      aria-hidden={copy === 0 ? undefined : true}
                    >
                      {products.map((product) => (
                        <li key={`${copy}-${product.slug}`} className={styles.slide} data-slide="">
                          <Link
                            href={`/shop/${product.slug}`}
                            className={styles.slideLink}
                            tabIndex={copy === 0 ? undefined : -1}
                            draggable={false}
                          >
                            <div className={styles.slideMedia}>
                              <Image
                                className={styles.slideImg}
                                src={product.img}
                                alt={product.imagePending ? `Photo coming soon for ${product.name}` : product.name}
                                fill
                                sizes="(max-width: 767px) 72vw, (max-width: 1023px) 38vw, 24vw"
                                // This rail sits below the hero on phones. Preloading
                                // its photos competed with the hero's LCP image and
                                // pulled several megapixels of decode work forward.
                                loading="lazy"
                                draggable={false}
                              />
                              <div className={styles.slideOverlay} aria-hidden="true">
                                <h3 className={styles.slideName}>{product.name}</h3>
                                <p className={styles.slideMeta}>
                                  {product.category} · {product.price}
                                </p>
                              </div>
                            </div>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
