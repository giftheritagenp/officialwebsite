"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type MouseEvent } from "react";

import { findTourView, TOUR_SECTIONS, type TourSection } from "./tour-data";
import styles from "./admin-preview.module.css";

const primary = TOUR_SECTIONS.filter((section) => section.group === "primary");
const more = TOUR_SECTIONS.filter((section) => section.group === "more");
const hrefFor = (id: string) => id === "home" ? "/admin-preview" : `/admin-preview?screen=${encodeURIComponent(id)}`;

export function AdminTour({ initialScreen }: { initialScreen: string }) {
  const [screen, setScreen] = useState(initialScreen);
  const pickerRef = useRef<HTMLDetailsElement>(null);
  const contentRef = useRef<HTMLElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { section, view } = findTourView(screen);
  const isPrimary = section.group === "primary";
  const position = isPrimary ? primary.indexOf(section) + 1 : more.indexOf(section) + 1;

  // Back/forward and direct ?screen= URLs lead to the same state. Switching
  // views never calls Payload, so no record can be edited from this page.
  useEffect(() => {
    const sync = () => setScreen(findTourView(new URLSearchParams(window.location.search).get("screen")).view.id);
    window.addEventListener("popstate", sync);
    sync();
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const scrollContentIntoView = () => {
    const content = contentRef.current;
    if (!content) return;
    const marginTop = Number.parseFloat(getComputedStyle(content).scrollMarginTop) || 0;
    window.scrollTo({
      top: content.getBoundingClientRect().top + window.scrollY - marginTop,
      behavior: "instant",
    });
  };

  const navigate = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    // Preserve standard links for no-JS, middle clicks and open-in-new-tab.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const fromViewTabs = Boolean(event.currentTarget.closest('nav[aria-label^="Views in"]'));
    pickerRef.current?.removeAttribute("open");
    if (dialogRef.current?.open) dialogRef.current.close();
    if (screen !== id) {
      window.history.pushState(null, "", hrefFor(id));
      setScreen(id);
      // Wait for React to commit the selected view; a shorter screenshot can
      // shrink the document and clamp an immediate scroll to the old position.
      if (!fromViewTabs) requestAnimationFrame(scrollContentIntoView);
    } else if (!fromViewTabs) {
      // Selecting the active section still returns its content to view.
      scrollContentIntoView();
    }
  };

  const screenLink = (id: string) => ({ href: hrefFor(id), onClick: (event: MouseEvent<HTMLAnchorElement>) => navigate(event, id) });

  const sectionLink = (item: TourSection, index: number) => (
    <li key={item.label}>
      <a {...screenLink(item.views[0].id)}
        aria-current={section === item ? (view === item.views[0] ? "page" : "location") : undefined}
        className={styles.navLink}>
        <span className={styles.navNumber}>{String(index + 1).padStart(2, "0")}</span>
        <span>{item.label}</span>
        <span className={styles.navArrow} aria-hidden="true">›</span>
      </a>
      {section === item && item.label === "CRM" && (
        <ul className={styles.crmLinks} aria-label="CRM views">
          {item.views.map((itemView) => (
            <li key={itemView.id}>
              <a {...screenLink(itemView.id)} aria-current={view === itemView ? "page" : undefined}
                className={styles.crmLink}>{itemView.label}</a>
            </li>
          ))}
        </ul>
      )}
    </li>
  );

  const navigation = (label: string) => (
    <nav aria-label={label} className={styles.nav}>
      <p className={styles.navHeading}>MAIN SECTIONS <span>{primary.length}</span></p>
      <ol className={styles.navList}>{primary.map(sectionLink)}</ol>
      <details className={styles.more} key={section.group === "more" ? "more-selected" : "more-closed"}
        open={section.group === "more" || undefined}>
        <summary>MORE TOOLS <span className={styles.moreCount}>{more.length}</span><span aria-hidden="true" className={styles.chevron} /></summary>
        <ol className={styles.moreList}>{more.map(sectionLink)}</ol>
      </details>
    </nav>
  );

  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <div className={styles.topline}>
          <span className={styles.wordmark}><span className={styles.mark} aria-hidden="true">GH</span> GIFT HERITAGE / BACK OFFICE</span>
          <span className={styles.readOnly}>● &nbsp; READ-ONLY TOUR</span>
        </div>
        <div className={styles.introGrid}>
          <div>
            <p className={styles.eyebrow}>YOUR BACKEND, ONE PLACE AT A TIME</p>
            <h1 className={styles.title}>Explore the backend.</h1>
          </div>
          <div className={styles.introAside}>
            <p>Pick a section to see its screen. Captures use an isolated synthetic demo, or clearly marked illustrative and earlier examples—not live records. No actions run here.</p>
            <a className={styles.adminLink} href="/admin" target="_blank" rel="noopener noreferrer">Open working admin <span aria-hidden="true">↗</span></a>
            <p className={styles.signInNote}>Staff sign-in and edits happen only at /admin.</p>
          </div>
        </div>
      </header>

      <div className={styles.body}>
        <div className={styles.desktopNav}>
          <div className={styles.navTop}><span className={styles.dot} /> BACKEND SECTIONS</div>
          {navigation("Backend tour sections")}
        </div>

        <details className={styles.mobilePicker} ref={pickerRef}>
          <summary><span>EXPLORE SECTIONS <strong>{section.label}</strong></span><span className={styles.pickerArrow} aria-hidden="true">⌄</span></summary>
          {navigation("Backend tour sections on mobile")}
        </details>

        <section className={styles.content} ref={contentRef} aria-labelledby="section-title">
          <div className={styles.sectionMeta}>
            <span>{isPrimary ? `SECTION ${String(position).padStart(2, "0")} / ${primary.length}` : `MORE TOOL ${String(position).padStart(2, "0")} / ${more.length}`}</span>
            <span>STATIC PREVIEW · NOT A LIVE ADMIN</span>
          </div>
          <div className={styles.sectionIntro}>
            <p className={styles.location}>WORKING ADMIN <span aria-hidden="true">/</span> {section.adminPath}</p>
            <h2 id="section-title" className={styles.sectionTitle}>{section.label}</h2>
            <p className={styles.sectionSummary}>{section.summary}</p>
          </div>

          {section.views.length > 1 && (
            <nav aria-label={`Views in ${section.label}`} className={styles.viewNav}>
              <span>LOOK CLOSER</span>
              <div className={styles.viewLinks}>
                {section.views.map((item) => (
                  <a key={item.id} {...screenLink(item.id)} className={styles.viewLink}
                    aria-current={view === item ? "page" : undefined}>{item.label}</a>
                ))}
              </div>
            </nav>
          )}

          <p className={styles.announcement} role="status" aria-live="polite">
            Showing {section.label} — {view.label}. Read-only screenshot.
          </p>
          <figure className={styles.figure}>
            <div className={styles.captureBar}>
              <span className={styles.captureKind} data-kind={view.capture.kind}>
                {view.capture.kind === "current" ? "CURRENT INTERFACE · LOCAL DEMO" :
                  view.capture.kind === "illustrative" ? "CURRENT UI · UNSAVED DEMO DRAFT" : "HISTORICAL CMS CAPTURE"}
              </span>
              <span>SCREENSHOT <span aria-hidden="true">↘</span></span>
            </div>
            <div className={`${styles.captureStage} ${view.capture.mobile ? styles.phoneStage : ""}`}>
              <Image key={view.capture.src} src={view.capture.src} alt={view.capture.alt}
                width={view.capture.width} height={view.capture.height} sizes="(max-width: 800px) 100vw, (max-width: 1400px) 65vw, 1000px"
                className={styles.captureImage} loading="eager" />
            </div>
            <figcaption className={styles.caption}>
              <div><strong>{view.label}</strong><p>{view.caption}</p></div>
              <button className={styles.zoom} type="button" onClick={() => dialogRef.current?.showModal()}>
                Zoom screenshot <span aria-hidden="true">↗</span>
              </button>
            </figcaption>
          </figure>
          <p className={styles.caveat}>
            {view.capture.kind === "current"
              ? "Captured from an isolated synthetic database. Names, dates, figures and empty lists are examples—not live store or provider status."
              : view.capture.kind === "illustrative"
                ? "An unsaved form draft in the isolated demo, discarded after capture. It is not an actual order item."
                : "Earlier CMS example. Records, styling and sidebar arrangement may not match today’s admin."}
            {" "}Buttons and fields inside the image are not interactive.
          </p>
          <div className={styles.points}>
            <p>WHAT LIVES HERE</p>
            <ul>{section.points.map((point) => <li key={point}>{point}</li>)}</ul>
          </div>
        </section>
      </div>

      <footer className={styles.footer}><span>GIFT HERITAGE NEPAL &nbsp; / &nbsp; BACK OFFICE TOUR</span><span>No production customer data is loaded by this tour.</span></footer>
      <dialog className={styles.dialog} ref={dialogRef} aria-label={`${section.label}: ${view.label} screenshot`}>
        <div className={styles.dialogHead}>
          <span>{section.label} / {view.label} <small>· static image</small></span>
          <button type="button" onClick={() => dialogRef.current?.close()}>Close <span aria-hidden="true">×</span></button>
        </div>
        <div className={styles.dialogCanvas}>
          <Image src={view.capture.src} alt={view.capture.alt} width={view.capture.width} height={view.capture.height}
            unoptimized className={view.capture.mobile ? styles.dialogPhone : styles.dialogImage} />
        </div>
      </dialog>
    </div>
  );
}
