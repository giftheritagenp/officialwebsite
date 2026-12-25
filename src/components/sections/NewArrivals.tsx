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
 * New arrivals as the reference's "sliding cards" — an infinite horizontal
 * slider whose strip is driven by scroll (with drag / horizontal wheel as
 * secondary input), exactly like the scroll-triggered sliding-card animation
 * on the Framer reference: seamless wrap-around, heavy smoothing, and a glass
 * caption overlay per card that fades out while the strip is moving and
 * returns once it settles.
 */

/** Scroll-to-strip coupling: one page-scroll pixel slides the strip this much. */
const SCROLL_FACTOR = 1.15;

/** Per-frame lerp of the strip toward its target (frame-rate normalized). */
const SLIDE_EASE = 0.1;

/** Velocity (px per frame of lag) that counts as "fully moving" for the overlay. */
const MOVING_RANGE = 40;

/**
 * Minimum slides needed for a seamless wrap. Two identical sets cover the
 * viewport even on a 1920px desktop (a set is ~2200–4400px wide), so a longer
 * track only adds raster memory: on iOS the repeated strip is one huge
 * composited layer, and every megapixel of it costs GPU memory.
 */
const MIN_SLIDES = 10;

export function NewArrivals({ products }: { products: Product[] }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const setRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const track = trackRef.current;
    const set = setRef.current;
    if (!root || !track || !set) return;
    // Narrowed aliases: the animation callbacks below are declared separately
    // and cannot hold the guard's narrowing.
    const rootEl = root;
    const trackEl = track;

    // Reduced motion: leave the strip static and let the viewport scroll
    // horizontally (see the `[data-reduced]` rules in the stylesheet).
    const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduceQuery.matches) {
      root.dataset.reduced = "true";
      return;
    }

    let setWidth = set.getBoundingClientRect().width || 1;
    const measure = () => {
      setWidth = set.getBoundingClientRect().width || 1;
      requestTick();
    };
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(set);

    // Start at the first card, aligned with the section heading. The stage's
    // responsive inset supplies the shared wrap gutter without narrowing the
    // full-width slider viewport or changing its right edge.
    let target = 0;
    let current = target;
    let moving = 0;
    let lastScrollY = window.scrollY;
    let active = false;
    let dragging = false;
    let dragX = 0;
    let dragVel = 0;
    let dragMoved = 0;

    const visibility = new IntersectionObserver(
      ([entry]) => {
        active = entry.isIntersecting;
        if (!active) lastScrollY = window.scrollY;
        else if (!settled()) requestTick();
      },
      { rootMargin: "12% 0px" },
    );
    visibility.observe(root);

    // The strip only needs frames while it is visible or still catching up with
    // its target. Running rAF forever (as this used to) keeps a phone's main
    // thread and compositor awake for the whole visit — scroll jank, heat and
    // battery drain on iOS even when the section is far below the fold.
    let frame = 0;
    let lastTime = performance.now();
    let lastTransform = "";
    let lastMoving = -1;

    function settled() {
      return Math.abs(target - current) < 0.05 && Math.abs(moving) < 0.005;
    }

    function tick(time: number) {
      frame = 0;
      const dt = Math.min(64, time - lastTime);
      lastTime = time;
      const k = 1 - Math.pow(1 - SLIDE_EASE, dt / 16.667);

      current += (target - current) * k;

      // Wrap within a single set period: identical sets make the wrap
      // invisible, and keeping the offset in (-setWidth, 0] guarantees the
      // track always covers the viewport.
      if (current <= -setWidth) {
        current += setWidth;
        target += setWidth;
      } else if (current > 0) {
        current -= setWidth;
        target -= setWidth;
      }

      const speed = Math.min(1, Math.abs(target - current) / MOVING_RANGE);
      moving += (speed - moving) * (1 - Math.pow(1 - 0.14, dt / 16.667));

      // Only touch the DOM when a value actually changed: each write to the
      // transform or the CSS variable invalidates style/composite work.
      const transform = `translate3d(${current.toFixed(2)}px, 0, 0)`;
      if (transform !== lastTransform) {
        trackEl.style.transform = transform;
        lastTransform = transform;
      }
      // Quantise the custom property: every write invalidates style for all
      // slide overlays, so only cross a meaningful threshold.
      if (Math.abs(moving - lastMoving) > 0.02) {
        rootEl.style.setProperty("--slider-moving", moving.toFixed(2));
        lastMoving = moving;
      }

      // Keep animating only while there is motion left to resolve. Once the
      // strip has settled the loop stops and the page goes idle.
      if (document.visibilityState === "visible" && !settled()) requestTick();
    }

    function requestTick() {
      if (frame) return;
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    }

    const onScroll = () => {
      const y = window.scrollY;
      const dy = y - lastScrollY;
      lastScrollY = y;
      if (active && !dragging) {
        target -= dy * SCROLL_FACTOR;
        requestTick();
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    // Horizontal trackpad swipes / shift-wheel nudge the strip directly.
    const onWheel = (event: WheelEvent) => {
      if (!active || dragging) return;
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        target -= event.deltaX;
        requestTick();
      }
    };
    window.addEventListener("wheel", onWheel, { passive: true });

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      dragging = true;
      dragMoved = 0;
      dragX = event.clientX;
      dragVel = 0;
      root.dataset.dragging = "true";
      requestTick();
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!dragging) return;
      const dx = event.clientX - dragX;
      dragX = event.clientX;
      dragMoved += Math.abs(dx);
      dragVel = dragVel * 0.7 + dx * 0.3;
      target += dx;
    };

    const onPointerUp = () => {
      if (!dragging) return;
      dragging = false;
      root.dataset.dragging = "false";
      target += dragVel * 12; // momentum carry
      requestTick();
    };

    track.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);

    // A drag must not follow its ending link.
    const onClickCapture = (event: MouseEvent) => {
      if (dragMoved > 6) {
        event.preventDefault();
        event.stopPropagation();
      }
      dragMoved = 0;
    };
    track.addEventListener("click", onClickCapture, true);

    // Coming back to a backgrounded tab must not resume a stalled slide.
    const onVisibility = () => {
      if (document.visibilityState === "visible" && !settled()) requestTick();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      visibility.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", onWheel);
      track.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      track.removeEventListener("click", onClickCapture, true);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  if (products.length === 0) return null;

  // Repeat the set only as far as a seamless wrap requires: two sets are
  // enough whenever one set is wider than the viewport, and a short edit gets
  // extra copies so the strip still spans the screen.
  const copies = Math.max(2, Math.ceil(MIN_SLIDES / products.length));

  return (
    <section id="shop" className={styles.section} aria-label="New arrivals">
      <div className="wrap">
        <SectionHead label="( Just landed )" title="New arrivals" cta="View all" ctaHref="/shop?filter=new" bold />
        <p className={styles.description}>
          Fresh from the atelier—handcrafted pieces that just joined the catalogue, ready to gift across Nepal.
        </p>
      </div>

      <motion.div
        className={styles.sliderRoot}
        ref={rootRef}
        variants={enterContainer}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-80px" }}
      >
        <motion.div variants={enterItem} className={styles.sliderViewport}>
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
                    <li key={`${copy}-${product.slug}`} className={styles.slide}>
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
      </motion.div>
    </section>
  );
}
