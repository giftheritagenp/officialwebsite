const normalizedEmail = (email: string) => email.trim().toLowerCase();

/** A guest never needs an account to provide order and delivery details. */
export type CheckoutCustomer = {
  name: string;
  email: string;
  phone: string;
  city: string;
  preferredDeliveryLocation: string;
  address: string;
  nearbyLandmark: string;
  deliveryInstructions: string;
};

export const CHECKOUT_FIELD_LIMITS: Record<keyof CheckoutCustomer, number> = {
  name: 120,
  email: 254,
  phone: 25,
  city: 120,
  preferredDeliveryLocation: 160,
  address: 500,
  nearbyLandmark: 160,
  deliveryInstructions: 500,
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BAD_CONTROL = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;

type Failure = { ok: false; field: keyof CheckoutCustomer; message: string };
type Success = { ok: true; customer: CheckoutCustomer };

function required(raw: Record<string, unknown>, field: keyof CheckoutCustomer, label: string): string | Failure {
  const value = raw[field];
  if (typeof value !== "string" || !value.trim()) return { ok: false, field, message: `Enter your ${label}.` };
  const cleaned = value.trim();
  if (cleaned.length > CHECKOUT_FIELD_LIMITS[field] || BAD_CONTROL.test(cleaned)) {
    return { ok: false, field, message: `Enter a valid ${label} (up to ${CHECKOUT_FIELD_LIMITS[field]} characters).` };
  }
  return cleaned;
}

function optional(raw: Record<string, unknown>, field: "nearbyLandmark" | "deliveryInstructions", label: string): string | Failure {
  if (raw[field] == null) return "";
  if (typeof raw[field] !== "string") return { ok: false, field, message: `Enter a valid ${label}.` };
  const cleaned = raw[field].trim();
  if (cleaned.length > CHECKOUT_FIELD_LIMITS[field] || BAD_CONTROL.test(cleaned)) {
    return { ok: false, field, message: `Keep the ${label} under ${CHECKOUT_FIELD_LIMITS[field]} characters.` };
  }
  return cleaned;
}

/** Same validation for browser feedback and the authoritative checkout route.
 * Never trust the browser's `required`, prices, or ability to disable controls. */
export function validateCheckoutCustomer(input: unknown): Success | Failure {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, field: "name", message: "Enter your contact and delivery details." };
  }
  const raw = input as Record<string, unknown>;
  const name = required(raw, "name", "full name");
  if (typeof name !== "string") return name;
  const originalEmail = required(raw, "email", "email address");
  if (typeof originalEmail !== "string") return originalEmail;
  const email = normalizedEmail(originalEmail);
  if (!EMAIL.test(email)) return { ok: false, field: "email", message: "Enter a valid email address." };
  const phone = required(raw, "phone", "phone number");
  if (typeof phone !== "string") return phone;
  const digits = phone.match(/\d/g)?.length ?? 0;
  if (!/^\+?[0-9 ()-]+$/.test(phone) || digits < 7 || digits > 15) {
    return { ok: false, field: "phone", message: "Enter a reachable phone number (7–15 digits)." };
  }
  const city = required(raw, "city", "city or district");
  if (typeof city !== "string") return city;
  const preferredDeliveryLocation = required(raw, "preferredDeliveryLocation", "preferred delivery location");
  if (typeof preferredDeliveryLocation !== "string") return preferredDeliveryLocation;
  const address = required(raw, "address", "full delivery address (street, ward and house or building)");
  if (typeof address !== "string") return address;
  const nearbyLandmark = optional(raw, "nearbyLandmark", "nearby landmark");
  if (typeof nearbyLandmark !== "string") return nearbyLandmark;
  const deliveryInstructions = optional(raw, "deliveryInstructions", "delivery instructions");
  if (typeof deliveryInstructions !== "string") return deliveryInstructions;
  return { ok: true, customer: {
    name, email, phone, city, preferredDeliveryLocation, address, nearbyLandmark, deliveryInstructions,
  } };
}
