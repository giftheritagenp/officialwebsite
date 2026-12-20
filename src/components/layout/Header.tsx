"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";
import styles from "./Header.module.css";
import { announcements as fallbackAnnouncements, brand } from "@/data/home";
import { navLinks } from "@/data/site";
import { hoverSpring } from "@/lib/motion";
import { MotionLink } from "@/lib/motionLink";
import { useCart } from "@/lib/cart";

/**
 * Fixed chrome: 32px announcement marquee + 56px nav (z-10, bone bg),
 * split nav — primary links left, centered wordmark, bag right.
 * Through 1024px (tablet landscape): hamburger opens a full-screen panel.
 */
export type HeaderAnnouncement = { message: string; link?: string | null };

type HeaderProps = {
  /** Messages come from the CMS; the static list is only a build-time fallback. */
  announcements?: HeaderAnnouncement[];
  announcementEnabled?: boolean;
  announcementBehaviour?: "slide" | "marquee";
  announcementSpeed?: number;
};

export function Header({
  announcements: cmsAnnouncements,
  announcementEnabled = true,
  announcementBehaviour = "slide",
  announcementSpeed = 5,
}: HeaderProps = {}) {
  const items: HeaderAnnouncement[] =
    cmsAnnouncements && cmsAnnouncements.length > 0
      ? cmsAnnouncements
      : fallbackAnnouncements.map((message) => ({ message }));
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [slideIndex, setSlideIndex] = useState(0);
  const burgerRef = useRef<HTMLButtonElement>(null);
  const { count } = useCart();

  // The bar pages through one message at a time in "slide" mode.
  useEffect(() => {
    if (announcementBehaviour !== "slide" || items.length < 2) return;
    const timer = window.setInterval(
      () => setSlideIndex((current) => (current + 1) % items.length),
      Math.max(2, announcementSpeed) * 1000,
    );
    return () => window.clearInterval(timer);
  }, [announcementBehaviour, announcementSpeed, items.length]);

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
      {announcementEnabled && items.length > 0 ? (
        <div className={styles.announce} aria-label="Announcements" role="region">
          {announcementBehaviour === "marquee" ? (
            <div className="marquee">
              <div
                className={styles.announceTrack}
                style={{ animationDuration: `${Math.max(items.length * 8, 24)}s` }}
              >
                {[0, 1].map((i) => (
                  <span key={i} className={styles.announceGroup} aria-hidden={i === 1}>
                    {items.map((item) => (
                      <Fragment key={item.message}>
                        <span className={styles.announceItem}>{item.message}</span>
                        <span className={styles.dot}>✦</span>
                      </Fragment>
                    ))}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className={styles.announceSlide}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={slideIndex}
                  className={styles.announceSlideItem}
                  initial={{ y: "100%", opacity: 0 }}
                  animate={{ y: "0%", opacity: 1 }}
                  exit={{ y: "-100%", opacity: 0 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                >
                  {items[slideIndex % items.length].link ? (
                    <Link href={items[slideIndex % items.length].link as string}>
                      {items[slideIndex % items.length].message}
                    </Link>
                  ) : (
                    items[slideIndex % items.length].message
                  )}
                </motion.span>
              </AnimatePresence>
            </div>
          )}
        </div>
      ) : null}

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

        <Link href="/" className={styles.logo} aria-label={`${brand.name} home`}>
          {/* The uploaded brand mark, served from public/brand. */}
          <Image
            src="/brand/website-logo.svg"
            alt=""
            width={38}
            height={38}
            className={styles.logoImg}
            priority
          />
        </Link>

        <ul className={styles.linksRight}>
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

      {/* The desktop Bag link is hidden through tablet widths. Keep its live cart count
          one tap away on mobile/tablet, but never behind the open menu dialog. */}
      {!open && (
        <nav className={styles.bottomNav} aria-label="Mobile quick navigation">
          <Link href="/" className={styles.bottomLink} aria-current={pathname === "/" ? "page" : undefined}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="m3 11 9-7 9 7v9H3z" /><path d="M9 20v-6h6v6" />
            </svg>
            <span>Home</span>
          </Link>
          <Link href="/shop" className={styles.bottomLink}
            aria-current={pathname === "/shop" || pathname.startsWith("/shop/") ? "page" : undefined}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9h18l-2-5H5zM5 9v11h14V9M9 20v-7h6v7" />
            </svg>
            <span>Shop</span>
          </Link>
          <Link href="/bag" className={styles.bottomLink}
            aria-label={`Bag, ${count} ${count === 1 ? "item" : "items"}`}
            aria-current={pathname === "/bag" || pathname === "/checkout" ? "page" : undefined}>
            <span className={styles.bottomBagIcon}>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 8h16l-1 12H5zM9 9V7a3 3 0 0 1 6 0v2" />
              </svg>
              {count > 0 && <span className={styles.bottomCount} aria-hidden="true">{count > 99 ? "99+" : count}</span>}
            </span>
            <span>Bag</span>
          </Link>
        </nav>
      )}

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
              {[...navLinks, { label: "Bag", href: "/bag" }].map((item, i) => (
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
            <p className={styles.menuFoot}>{brand.name} — thoughtful gifts from Bhaktapur</p>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
