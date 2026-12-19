import Image from "next/image";
import React from "react";

/** Supporting welcome panel for Payload's native login and authentication flow. */
export function LoginWelcome() {
  return (
    <aside className="ghn-login-welcome" aria-labelledby="ghn-login-welcome-title">
      <div className="ghn-login-welcome__art">
        <Image
          src="/images/ghn-admin-login-art.webp"
          alt="A Gift Heritage artisan wrapping a parcel by hand"
          width={1122}
          height={1402}
          fetchPriority="high"
          loading="eager"
          unoptimized
        />
      </div>
      <div className="ghn-login-welcome__caption">
        <p className="ghn-login-welcome__eyebrow">Gift Heritage Nepal · Made with care</p>
        <h2 id="ghn-login-welcome-title">Thoughtfully made. Beautifully sent.</h2>
        <p>Your workspace for orders, products, and every thoughtful detail in between.</p>
      </div>
    </aside>
  );
}
