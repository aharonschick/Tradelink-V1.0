"use client";

import { useEffect, useRef, useState } from "react";
import type { HomeAddress } from "@/lib/address";
import { GOOGLE_MAPS_API_KEY, addressFromPlace, loadPlacesLibrary } from "@/lib/googleMaps";
import { useLanguage } from "@/lib/i18n";

const MIN_QUERY_LENGTH = 3;
const DEBOUNCE_MS = 250;
const ADDRESS_TYPES = ["street_address", "premise", "subpremise", "route"];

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
  const { t } = useLanguage();
  const [suggestions, setSuggestions] = useState<google.maps.places.PlacePrediction[]>([]);
  const [open, setOpen] = useState(false);
  const sessionToken = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestRequest = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, []);

  function update(field: keyof HomeAddress) {
    return (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [field]: e.target.value });
  }

  function handleStreetChange(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target.value;
    onChange({ ...value, street: input });
    if (!GOOGLE_MAPS_API_KEY) return;

    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    if (input.trim().length < MIN_QUERY_LENGTH) {
      setSuggestions([]);
      return;
    }

    debounceTimer.current = setTimeout(async () => {
      const requestId = ++latestRequest.current;
      try {
        const places = await loadPlacesLibrary();
        sessionToken.current ??= new places.AutocompleteSessionToken();
        const { suggestions: results } = await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input,
          includedPrimaryTypes: ADDRESS_TYPES,
          sessionToken: sessionToken.current,
        });
        if (requestId !== latestRequest.current || !mounted.current) return;
        setSuggestions(
          results
            .map((s) => s.placePrediction)
            .filter((p): p is google.maps.places.PlacePrediction => !!p)
        );
        setOpen(true);
      } catch {
        setSuggestions([]);
      }
    }, DEBOUNCE_MS);
  }

  async function selectSuggestion(prediction: google.maps.places.PlacePrediction) {
    setOpen(false);
    setSuggestions([]);
    latestRequest.current++;
    try {
      const place = prediction.toPlace();
      await place.fetchFields({ fields: ["addressComponents"] });
      sessionToken.current = null;
      if (!mounted.current) return;
      onChange({ ...value, ...addressFromPlace(prediction, place.addressComponents || []) });
    } catch {
      if (!mounted.current) return;
      onChange({ ...value, street: prediction.mainText?.text || prediction.text.text });
    }
  }

  const showSuggestions = open && suggestions.length > 0;

  return (
    <div className="space-y-2">
      <div className="relative">
        <input
          required={required}
          type="text"
          autoComplete={GOOGLE_MAPS_API_KEY ? "off" : "street-address"}
          aria-label={t("Street address")}
          aria-expanded={showSuggestions}
          aria-autocomplete={GOOGLE_MAPS_API_KEY ? "list" : undefined}
          role={GOOGLE_MAPS_API_KEY ? "combobox" : undefined}
          placeholder={GOOGLE_MAPS_API_KEY ? t("Start typing your address") : t("Street address, apt / unit")}
          value={value.street}
          onChange={handleStreetChange}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
          className={inputClassName}
        />
        {showSuggestions && (
          <ul
            role="listbox"
            className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white text-sm shadow-lg"
          >
            {suggestions.map((p) => (
              <li key={p.placeId} role="option" aria-selected={false}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => selectSuggestion(p)}
                  className="w-full px-3 py-2 text-left hover:bg-blue-50"
                >
                  <span className="font-semibold text-[#0B1F44]">{p.mainText?.text || p.text.text}</span>
                  {p.secondaryText && (
                    <span className="block text-xs text-slate-500">{p.secondaryText.text}</span>
                  )}
                </button>
              </li>
            ))}
            <li className="px-3 py-1 text-right text-[10px] text-slate-400">{t("powered by Google")}</li>
          </ul>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <input
          required={required}
          type="text"
          autoComplete="address-level2"
          aria-label={t("City")}
          placeholder={t("City")}
          value={value.city}
          onChange={update("city")}
          className={`col-span-2 ${inputClassName}`}
        />
        <input
          type="text"
          autoComplete="postal-code"
          aria-label={t("ZIP / postal code")}
          placeholder={t("ZIP (optional)")}
          value={value.zip}
          onChange={update("zip")}
          className={inputClassName}
        />
      </div>
    </div>
  );
}
