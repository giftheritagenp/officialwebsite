"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import styles from "./NewArrivals.module.css";
import { SectionHead } from "@/components/ui/SectionHead";
import { newArrivalShowcase } from "@/data/home";
import { enterContainer, enterItem } from "@/lib/motion";

/**
 * New arrivals as the reference's "sliding cards" — an infinite horizontal
 * slider whose strip is driven by scroll (with drag / horizontal wheel as
 * secondary input), exactly like the scroll-triggered sliding-card animation
 * on the Framer reference: seamless wrap-around, heavy smoothing, and a glass
 * caption overlay per card that fades out while the strip is moving and
 * returns once it settles.
 */

/** How many times the product set is repeated in the track (reference ships 8). */
const COPIES = 4;

/** Scroll-to-strip coupling: one page-scroll pixel slides the strip this much. */
const SCROLL_FACTOR = 1.15;

/** Per-frame lerp of the strip toward its target (frame-rate normalized). */
const SLIDE_EASE = 0.1;

/** Velocity (px per frame of lag) that counts as "fully moving" for the overlay. */
const MOVING_RANGE = 40;

export function NewArrivals() {
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const setRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const track = trackRef.current;
    const set = setRef.current;
    if (!root || !track || !set) return;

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
    };
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(set);

    // Start mid-card so the very first frame already reads as an endless strip.
    let target = -setWidth * 0.32;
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
      },
      { rootMargin: "12% 0px" },
    );
    visibility.observe(root);

    const onScroll = () => {
      const y = window.scrollY;
      const dy = y - lastScrollY;
      lastScrollY = y;
      if (active && !dragging) target -= dy * SCROLL_FACTOR;
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    // Horizontal trackpad swipes / shift-wheel nudge the strip directly.
    const onWheel = (event: WheelEvent) => {
      if (!active || dragging) return;
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) target -= event.deltaX;
    };
    window.addEventListener("wheel", onWheel, { passive: true });

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      dragging = true;
      dragMoved = 0;
      dragX = event.clientX;
      dragVel = 0;
      root.dataset.dragging = "true";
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

    let frame = 0;
    let lastTime = performance.now();
    const tick = (time: number) => {
      const dt = Math.min(64, time - lastTime);
      lastTime = time;
      const k = 1 - Math.pow(1 - SLIDE_EASE, dt / 16.667);

      current += (target - current) * k;

      // Keep the offset bounded: identical sets make the wrap invisible.
      if (current <= -setWidth * 2) {
        current += setWidth * 2;
        target += setWidth * 2;
      } else if (current >= setWidth * 2) {
        current -= setWidth * 2;
        target -= setWidth * 2;
      }

      const speed = Math.min(1, Math.abs(target - current) / MOVING_RANGE);
      moving += (speed - moving) * (1 - Math.pow(1 - 0.14, dt / 16.667));

      track.style.transform = `translate3d(${current.toFixed(2)}px, 0, 0)`;
      root.style.setProperty("--slider-moving", moving.toFixed(3));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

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
    };
  }, []);
import { ProductCard } from "@/components/ui/ProductCard";
import type { Product } from "@/data/home";
import { motion } from "framer-motion";
import { enterContainer, enterItem } from "@/lib/motion";

/** One editorial feature next to four smaller cards, from the live catalogue. */
export function NewArrivals({ products }: { products: Product[] }) {
  const [featured, ...moreArrivals] = products;
  if (!featured) return null;

  return (
    <section id="shop" className={styles.section} aria-label="New arrivals">
      <div className="wrap">
        <SectionHead label="( Just landed )" title="New arrivals" cta="View all" ctaHref="/shop?filter=new" bold />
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
              {Array.from({ length: COPIES }, (_, copy) => (
                <ul
                  key={copy}
                  ref={copy === 0 ? setRef : undefined}
                  className={styles.set}
                  aria-hidden={copy === 0 ? undefined : true}
                >
                  {newArrivalShowcase.map((product, index) => (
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
                            alt={
                              product.imagePending
                                ? `Photo coming soon for ${product.name}`
                                : product.conceptImage
                                  ? `Illustrative concept for ${product.name}`
                                  : product.name
                            }
                            fill
                            sizes="(max-width: 767px) 72vw, (max-width: 1023px) 38vw, 24vw"
                            priority={copy === 0 && index < 3}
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
