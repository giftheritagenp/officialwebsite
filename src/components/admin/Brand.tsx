import Image from "next/image";
import React from "react";

/**
 * Admin brand lockup, shared by the sign-in screen and Payload's header.
 * Payload's default template only exposes `graphics.Icon` to the header, so
 * this lockup is also used there; the styles below give it a deliberate
 * compact treatment on small screens instead of letting it be clipped.
 */
export function BrandLogo() {
  return (
    <span className="ghn-brand" aria-label="Gift Heritage Nepal CMS">
      <Image
        className="ghn-brand__mark"
        src="/brand/website-logo.svg"
        alt=""
        aria-hidden="true"
        width={34}
        height={34}
      />
      <span className="ghn-brand__name">Gift Heritage</span>
      <span className="ghn-brand__badge">CMS</span>
    </span>
  );
}
