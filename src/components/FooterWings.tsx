"use client";

import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { AcademyWing } from "@/lib/academy-map";
import { useLang } from "@/lib/lang";
import { localizeWing, shellText } from "@/lib/shell-ur";

/**
 * The wings of the campus directory in the footer, in the language chosen with the site switch.
 * On a phone or small tablet each wing is a closed dropdown (one tap opens it) so the footer is not a long wall of links; on a wide screen
 * every wing is open. The links are always in the page's HTML, so search engines and "find in page" see all of them.
 */
export function FooterWings({ wings }: { wings: AcademyWing[] }) {
  const [lang] = useLang();
  const [narrow, setNarrow] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    const q = window.matchMedia("(max-width: 1000px)");
    const update = () => setNarrow(q.matches);
    update();
    q.addEventListener("change", update);
    return () => q.removeEventListener("change", update);
  }, []);
  return (
    <>
      {wings.map((wing) => localizeWing(wing, lang)).map((wing) => {
        const isOpen = !narrow || open === wing.id;
        const listId = `foot-wing-${wing.id}`;
        return (
          <nav key={wing.id} aria-label={`${wing.label} ${shellText("wingSuffix", lang)}`} className={narrow ? "nx-foot-acc" : undefined} data-open={isOpen ? "true" : "false"}>
            {narrow ? (
              <button type="button" className="nx-foot-acc-btn" aria-expanded={isOpen} aria-controls={listId} onClick={() => setOpen(isOpen ? null : wing.id)}>
                <span><span className="nx-footer-title">{wing.label}</span><span className="nx-foot-acc-tag">{wing.tagline}</span></span>
                <ChevronDown className="nx-foot-acc-chev h-5 w-5" aria-hidden="true" />
              </button>
            ) : (
              <>
                <p className="nx-footer-title">{wing.label}</p>
                <p className="mt-1 text-xs text-[var(--nx-dim)]">{wing.tagline}</p>
              </>
            )}
            <div id={listId} className={narrow ? "nx-foot-acc-body" : undefined}>
              <ul className={narrow ? "nx-foot-acc-list" : "mt-4 space-y-2.5"}>
                {wing.places.map((place) => (
                  <li key={place.href}>
                    <a href={place.href} className="text-sm">
                      {place.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
        );
      })}
    </>
  );
}
