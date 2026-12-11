import { useEffect, useState } from "react";

// The address is put together in the browser after the page loads, so it never
// appears in the HTML that scrapers read. Both halves are stored reversed.
const USER_REVERSED = "ajisug.rili";
const DOMAIN_REVERSED = "ac.otnorot.liam";

const reverse = (s: string) => s.split("").reverse().join("");

export function useEmailHref(): string {
  const [href, setHref] = useState("#");
  useEffect(() => {
    setHref(`mailto:${reverse(USER_REVERSED)}@${reverse(DOMAIN_REVERSED)}`);
  }, []);
  return href;
}
