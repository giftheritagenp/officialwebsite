"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";
import styles from "./Header.module.css";
import { brand } from "@/data/home";
import { navLinks, navLinksRight } from "@/data/site";
import { hoverSpring } from "@/lib/motion";
import { MotionLink } from "@/lib/motionLink";
import { useCart } from "@/lib/cart";

/**
 * Fixed chrome: 32px announcement marquee + 56px nav (z-10, bone bg),
 * split nav — left links, centered wordmark, right links + bag.
 * Below 810px: hamburger opens a full-screen menu panel.
 */
export function Header() {
  const [open, setOpen] = useState(false);
  const burgerRef = useRef<HTMLButtonElement>(null);
  const { count } = useCart();

  // Escape closes the menu, page scroll is locked while it is open, and focus
  // returns to the trigger rather than being lost off the removed panel.
  useEffect(() => {
    if (!open) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        burgerRef.current?.focus();
      }
    };

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header className={styles.header}>
      <div className={styles.announce} aria-label="Announcements">
        <div className="marquee">
          <div className={styles.announceTrack} style={{ animationDuration: "40s" }}>
            {[0, 1].map((i) => (
              <span key={i} className={styles.announceGroup} aria-hidden={i === 1}>
                <span className={styles.announceItem}>Free UK shipping on orders over £150</span>
                <span className={styles.dot}>✦</span>
                <span className={styles.announceItem}>Drop 01 — Core Batch — lands Friday 10:00 GMT</span>
                <span className={styles.dot}>✦</span>
                <span className={styles.announceItem}>Garment-dyed in small batches</span>
                <span className={styles.dot}>✦</span>
                <span className={styles.announceItem}>30-day returns, no questions</span>
                <span className={styles.dot}>✦</span>
                <span className={styles.announceItem}>Join the list for early access</span>
                <span className={styles.dot}>✦</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      <nav className={styles.nav} aria-label="Primary">
        <ul className={styles.linksLeft}>
          {navLinks.map((item) => (
            <li key={item.label}>
              <MotionLink
                href={item.href}
                className={styles.navLink}
                initial={false}
                whileHover="hover"
                transition={hoverSpring}
              >
                {item.label}
                <motion.span
                  className={styles.underline}
                  variants={{ hover: { scaleX: 1 } }}
                  style={{ originX: 0 }}
                  transition={hoverSpring}
                />
              </MotionLink>
            </li>
          ))}
        </ul>

        <Link href="/" className={`mona ${styles.logo}`} aria-label={`${brand.name} home`}>
          {brand.wordmark}
        </Link>

        <ul className={styles.linksRight}>
          {navLinksRight.map((item) => (
            <li key={item.label}>
              <MotionLink
                href={item.href}
                className={styles.navLink}
                initial={false}
                whileHover="hover"
                transition={hoverSpring}
              >
                {item.label}
                <motion.span
                  className={styles.underline}
                  variants={{ hover: { scaleX: 1 } }}
                  style={{ originX: 0 }}
                  transition={hoverSpring}
                />
              </MotionLink>
            </li>
          ))}
          <li>
            <Link href="/bag" className={cn(styles.navLink, styles.bag)}>
              Bag <span className={styles.bagCount}>({count})</span>
            </Link>
          </li>
        </ul>

        <button
          ref={burgerRef}
          type="button"
          className={styles.burger}
          aria-expanded={open}
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          <span className={cn(styles.burgerLine, open && styles.burgerLineOpen)} />
          <span className={cn(styles.burgerLine, open && styles.burgerLineOpen)} />
        </button>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            className={styles.menu}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25, ease: [0, 0, 0.58, 1] }}
          >
            <ul className={styles.menuList}>
              {[...navLinks, ...navLinksRight, { label: "Bag", href: "/bag" }].map((item, i) => (
                <motion.li
                  key={item.label}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 + i * 0.04, duration: 0.3 }}
                >
                  <Link
                    href={item.href}
                    className={`mona ${styles.menuLink}`}
                    onClick={() => setOpen(false)}
                  >
                    {item.label}
                    {item.href === "/bag" && count > 0 ? ` (${count})` : ""}
                  </Link>
                </motion.li>
              ))}
            </ul>
            <p className={styles.menuFoot}>{brand.name} — garment-dyed streetwear</p>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
