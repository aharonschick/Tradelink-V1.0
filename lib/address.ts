export type HomeAddress = {
  street: string;
  city: string;
  zip: string;
};

export const EMPTY_ADDRESS: HomeAddress = { street: "", city: "", zip: "" };

export function cleanAddress(address: HomeAddress): HomeAddress {
  return {
    street: address.street.trim(),
    city: address.city.trim(),
    zip: address.zip.trim(),
  };
}

export function readHomeAddress(metadata?: Record<string, unknown>): HomeAddress | null {
  const raw = metadata?.home_address as Partial<HomeAddress> | undefined;
  if (!raw?.street || !raw?.city) return null;
  return { street: raw.street, city: raw.city, zip: raw.zip || "" };
}

export function formatAddress(address: HomeAddress): string {
  return [address.street, [address.city, address.zip].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(", ");
}

export function toAddressMap(
  rows: { job_id: string; street: string; city: string; zip: string | null }[]
): Record<string, HomeAddress> {
  return Object.fromEntries(
    rows.map((r) => [r.job_id, { street: r.street, city: r.city, zip: r.zip || "" }])
  );
}

export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, "");
  return /^\+?[\d\s().-]+$/.test(phone.trim()) && digits.length >= 7 && digits.length <= 15;
}
