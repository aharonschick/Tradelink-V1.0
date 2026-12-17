import type { HomeAddress } from "@/lib/address";

export const GOOGLE_MAPS_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

let placesPromise: Promise<google.maps.PlacesLibrary> | null = null;

export function loadPlacesLibrary(): Promise<google.maps.PlacesLibrary> {
  if (!GOOGLE_MAPS_API_KEY) return Promise.reject(new Error("Google Maps API key is not set."));
  if (!placesPromise) {
    placesPromise = new Promise((resolve, reject) => {
      const callbackName = "__tradelinkGoogleMapsReady";
      (window as unknown as Record<string, () => void>)[callbackName] = () => {
        google.maps
          .importLibrary("places")
          .then((lib) => resolve(lib as google.maps.PlacesLibrary), reject);
      };
      const script = document.createElement("script");
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
        GOOGLE_MAPS_API_KEY
      )}&loading=async&callback=${callbackName}`;
      script.async = true;
      script.onerror = () => {
        placesPromise = null;
        reject(new Error("Could not load Google Maps."));
      };
      document.head.appendChild(script);
    });
  }
  return placesPromise;
}

export function addressFromPlace(
  prediction: google.maps.places.PlacePrediction,
  components: google.maps.places.AddressComponent[]
): Partial<HomeAddress> {
  const get = (type: string) => components.find((c) => c.types.includes(type))?.longText || "";
  const route = get("route");
  const number = get("street_number");
  const street = prediction.mainText?.text || [number, route].filter(Boolean).join(" ");
  const city =
    get("locality") || get("postal_town") || get("sublocality_level_1") || get("administrative_area_level_2");
  return { street, city, zip: get("postal_code") };
}
