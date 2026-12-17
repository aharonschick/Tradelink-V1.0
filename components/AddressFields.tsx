"use client";

import type { HomeAddress } from "@/lib/address";

export default function AddressFields({
  value,
  onChange,
  required = true,
  inputClassName,
}: {
  value: HomeAddress;
  onChange: (value: HomeAddress) => void;
  required?: boolean;
  inputClassName: string;
}) {
  function update(field: keyof HomeAddress) {
    return (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [field]: e.target.value });
  }

  return (
    <div className="space-y-2">
      <input
        required={required}
        type="text"
        autoComplete="street-address"
        aria-label="Street address"
        placeholder="Street address, apt / unit"
        value={value.street}
        onChange={update("street")}
        className={inputClassName}
      />
      <div className="grid grid-cols-3 gap-2">
        <input
          required={required}
          type="text"
          autoComplete="address-level2"
          aria-label="City"
          placeholder="City"
          value={value.city}
          onChange={update("city")}
          className={`col-span-2 ${inputClassName}`}
        />
        <input
          type="text"
          autoComplete="postal-code"
          aria-label="ZIP / postal code"
          placeholder="ZIP (optional)"
          value={value.zip}
          onChange={update("zip")}
          className={inputClassName}
        />
      </div>
    </div>
  );
}
