"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
import { cn } from "@/lib/utils";
import styles from "./Header.module.css";
import { announcements as fallbackAnnouncements, brand } from "@/data/home";
import { footerColumns, navLinks } from "@/data/site";
import { useCart } from "@/lib/cart";

/** Social destinations for the phone/tablet menu, taken from the footer
 * "Follow" column so the menu and footer can never drift apart. */
type MenuSocialName = "Facebook" | "Instagram" | "TikTok";
type MenuSocialLink = { name: MenuSocialName; href: string };

const menuSocialLinks: MenuSocialLink[] = (["Facebook", "Instagram", "TikTok"] as const).flatMap(
  (name) => {
    const label = name === "TikTok" ? "Tiktok" : name;
    const link = footerColumns
      .find((column) => column.title === "Follow")
      ?.links.find((item) => item.label === label);
    return link ? [{ name, href: link.href }] : [];
  },
);

function SocialIcon({ name }: { name: MenuSocialName }) {
  if (name === "Facebook") {
    return (
      <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="currentColor">
        <path d="M13.35 21v-6.85h2.3l.35-2.67h-2.65V9.78c0-.77.22-1.3 1.34-1.3h1.43V6.1c-.25-.03-1.1-.11-2.09-.11-2.07 0-3.49 1.27-3.49 3.58v2H8.25v2.67h2.29V21h2.81Z" />
      </svg>
    );
  }
  if (name === "Instagram") {
    return (
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="3.2" y="3.2" width="17.6" height="17.6" rx="5" />
        <circle cx="12" cy="12" r="4.1" />
        <circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="currentColor">
      <path d="M16.55 3c.34 1.98 1.63 3.35 3.77 3.6v3.01c-1.5-.04-2.84-.49-3.77-1.24v6.46c0 3.35-2.45 5.67-5.74 5.67-3.16 0-5.63-2.39-5.63-5.44 0-3.12 2.62-5.5 5.97-5.26v3.08c-1.47-.27-2.82.72-2.82 2.13 0 1.24 1.02 2.24 2.3 2.24 1.35 0 2.42-1.05 2.42-2.68V3h3.5Z" />
    </svg>
  );
}

/**
 * Fixed chrome: 32px announcement marquee + 56px nav (z-10, bone bg),
 * centered "GHN" wordmark with the primary links and bag close on either side.
 * Through 1024px (tablet landscape): hamburger opens a full-screen panel.
 */
export type HeaderAnnouncement = { message: string; link?: string | null };

type HeaderProps = {
  /** Messages come from the CMS; the static list is only a build-time fallback. */
  announcements?: HeaderAnnouncement[];
  announcementEnabled?: boolean;
  announcementSpeed?: number;
};

export function Header({
  announcements: cmsAnnouncements,
  announcementEnabled = true,
  announcementSpeed = 5,
}: HeaderProps = {}) {
  const items: HeaderAnnouncement[] =
    cmsAnnouncements && cmsAnnouncements.length > 0
      ? cmsAnnouncements
      : fallbackAnnouncements.map((message) => ({ message }));
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const burgerRef = useRef<HTMLButtonElement>(null);
  const { count } = useCart();
  const reduceMotion = useReducedMotion() ?? false;
  // The bottom quick-nav stays unmounted until the menu's exit animation has
  // finished, so it never pops in over the closing panel.
  const [bottomNavVisible, setBottomNavVisible] = useState(true);
  const openMenu = () => {
    setBottomNavVisible(false);
    setOpen(true);
  };
  const closeMenu = () => setOpen(false);

  // Opening sequence: the panel curtains down from the header, the links rise
  // in one by one, then the social row settles above the brand line. Transform,
  // opacity and clip-path only — nothing paints per frame after it settles.
  const panelVariants: Variants = reduceMotion
    ? {
        hidden: { opacity: 0 },
        show: { opacity: 1, transition: { duration: 0.01 } },
        exit: { opacity: 0, transition: { duration: 0.01 } },
      }
    : {
        hidden: { opacity: 0, clipPath: "inset(0% 0% 100% 0%)" },
        show: {
          opacity: 1,
          clipPath: "inset(0% 0% 0% 0%)",
          transition: {
            duration: 0.5,
            ease: [0.22, 1, 0.36, 1],
            // The bone panel itself solidifies almost immediately; it is the
            // clip edge, not a fade, that travels down the screen.
            opacity: { duration: 0.16, ease: [0.22, 1, 0.36, 1] },
          },
        },
        exit: {
          opacity: 0,
          clipPath: "inset(0% 0% 100% 0%)",
          transition: { duration: 0.26, ease: [0.65, 0, 0.35, 1] },
        },
      };

  const listVariants: Variants = {
    hidden: {},
    show: {
      transition: {
        staggerChildren: reduceMotion ? 0 : 0.055,
        delayChildren: reduceMotion ? 0 : 0.08,
      },
    },
    exit: {},
  };

  const itemVariants: Variants = {
    hidden: reduceMotion ? { opacity: 0 } : { opacity: 0, y: 26, rotate: 1.2 },
    show: {
      opacity: 1,
      y: 0,
      rotate: 0,
      transition: { duration: reduceMotion ? 0.01 : 0.42, ease: [0.22, 1, 0.36, 1] },
    },
    exit: {
      opacity: 0,
      y: reduceMotion ? 0 : -10,
      transition: { duration: reduceMotion ? 0.01 : 0.16, ease: [0.65, 0, 0.35, 1] },
    },
  };

  const footVariants: Variants = {
    hidden: { opacity: 0, y: reduceMotion ? 0 : 16 },
    show: {
      opacity: 1,
      y: 0,
      transition: {
        duration: reduceMotion ? 0.01 : 0.35,
        ease: [0.22, 1, 0.36, 1],
        staggerChildren: reduceMotion ? 0 : 0.06,
        delayChildren: reduceMotion ? 0 : 0.36,
      },
    },
    exit: {
      opacity: 0,
      y: reduceMotion ? 0 : -8,
      transition: { duration: reduceMotion ? 0.01 : 0.14, ease: [0.65, 0, 0.35, 1] },
    },
  };

  const socialItemVariants: Variants = {
    hidden: reduceMotion
      ? { opacity: 0 }
      : { opacity: 0, y: 12, scale: 0.88 },
    show: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { duration: reduceMotion ? 0.01 : 0.3, ease: [0.22, 1, 0.36, 1] },
    },
    exit: {
      opacity: 0,
      y: reduceMotion ? 0 : -6,
      transition: { duration: reduceMotion ? 0.01 : 0.12, ease: [0.65, 0, 0.35, 1] },
    },
  };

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
          <div className={styles.announceViewport}>
            <div
              className={styles.announceTrack}
              style={{ animationDuration: `${Math.max(items.length * Math.max(2, announcementSpeed), 20)}s` }}
            >
              {[0, 1].map((copy) => (
                <span key={copy} className={styles.announceGroup} aria-hidden={copy === 1 || undefined}>
                  {items.map((item, index) => (
                    <Fragment key={index}>
                      {item.link ? (
                        <Link className={styles.announceItem} href={item.link} tabIndex={copy === 1 ? -1 : undefined}>
                          {item.message}
                        </Link>
                      ) : (
                        <span className={styles.announceItem}>{item.message}</span>
                      )}
                      <span className={styles.dot} aria-hidden="true">✦</span>
                    </Fragment>
                  ))}
                </span>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <nav className={styles.nav} aria-label="Primary">
        <ul className={styles.linksLeft}>
          {/* Shop, Collection and Occasions render on demand; `prefetch` loads
              them before the click, as happens anyway for static pages. */}
          {navLinks.map((item) => (
            <li key={item.label}>
              <Link href={item.href} prefetch className={styles.navLink}>
                {item.label}
                <span className={styles.underline} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>

        <Link href="/" className={cn("mona", styles.logo)} aria-label={`GHN, ${brand.name} home`}>
          GHN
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
          onClick={() => (open ? closeMenu() : openMenu())}
        >
          <span className={cn(styles.burgerLine, open && styles.burgerLineOpen)} />
          <span className={cn(styles.burgerLine, open && styles.burgerLineOpen)} />
        </button>
      </nav>

      {/* The desktop Bag link is hidden through tablet widths. Keep its live cart count
          one tap away on mobile/tablet, but never behind the open menu dialog. */}
      {!open && bottomNavVisible && (
        <nav className={styles.bottomNav} aria-label="Mobile quick navigation">
          <Link href="/" className={styles.bottomLink} aria-current={pathname === "/" ? "page" : undefined}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="m3 11 9-7 9 7v9H3z" /><path d="M9 20v-6h6v6" />
            </svg>
            <span>Home</span>
          </Link>
          <Link href="/shop" prefetch className={styles.bottomLink}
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

      <AnimatePresence onExitComplete={() => setBottomNavVisible(true)}>
        {open && (
          <motion.div
            className={styles.menu}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            variants={panelVariants}
            initial="hidden"
            animate="show"
            exit="exit"
          >
            <motion.ul className={styles.menuList} variants={listVariants}>
              {[...navLinks, { label: "Bag", href: "/bag" }].map((item, i) => (
                <motion.li
                  key={item.label}
                  className={styles.menuItem}
                  variants={itemVariants}
                  style={{ transformOrigin: "left center" }}
                >
                  <Link
                    href={item.href}
                    prefetch
                    className={`mona ${styles.menuLink}`}
                    onClick={closeMenu}
                  >
                    <span className={styles.menuIndex} aria-hidden="true">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span>
                      {item.label}
                      {item.href === "/bag" && count > 0 ? ` (${count})` : ""}
                    </span>
                  </Link>
                </motion.li>
              ))}
            </motion.ul>
            <motion.div className={styles.menuFootWrap} variants={footVariants}>
              <ul className={styles.menuSocial}>
                {menuSocialLinks.map((social) => (
                  <motion.li key={social.name} variants={socialItemVariants}>
                    <a
                      href={social.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.menuSocialLink}
                      aria-label={`${brand.name} on ${social.name}`}
                    >
                      <SocialIcon name={social.name} />
                    </a>
                  </motion.li>
                ))}
              </ul>
              <p className={styles.menuFoot}>{brand.name} — thoughtful gifts from Bhaktapur</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
