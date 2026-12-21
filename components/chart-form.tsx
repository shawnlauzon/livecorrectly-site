"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { X } from 'lucide-react';
import { useRouter } from "next/navigation";
import styles from "./chart-form.module.css";
import { countries } from "@/lib/countries";
import { ChartRecord } from "@/lib/types/chart";
import hdChart from "@/lib/hd-chart";
import { generateChart as generateChartAPI, BirthDetails } from "@/lib/generate-chart";
import { track } from "@/lib/analytics";
import ChartLinkRequest from "@/components/chart-link-request";
import { offerThanksPath, STARTER } from "@/lib/offers";
import { attributionFromSearch, type LandingPage } from "@/lib/attribution";
import { LEAD_MAGNET_COPY } from "@/app/(public)/[leadMagnet]/copy";

/** Shape returned by the Maia Mechanics places API: { [timezone]: city[] } */
interface TimeZoneCities {
  [timezone: string]: string[];
}

/* ---- Chart generation via Maia Mechanics API ---- */
async function generateChart(details: BirthDetails): Promise<ChartRecord> {
  try {
    return await generateChartAPI(details);
  } catch (error) {
    // Dev-only fallback: if API key is missing, use fake fixture
    // This allows local development without requiring an API key
    if (error instanceof Error && error.message.includes('NEXT_PUBLIC_MAIA_API_KEY')) {
      console.warn('⚠️ Using fake chart data - NEXT_PUBLIC_MAIA_API_KEY not set');
      const mod = await import("@/public/fake-mmi-response.json");
      return mod.default as unknown as ChartRecord;
    }
    throw error;
  }
}

/**
 * `purchase` is set on a thank-you page, after the visitor paid: the signup is
 * flagged as a purchase, and an email that already has a chart on file is fine
 * (the details are already there) rather than an error. Without `offer` it's
 * the guide (/guide/thanks); with one it's a pay-first offer: the buyer is
 * offered the offer's schedule and, once saved, sent on to its thank-you page.
 *
 * `page` is set on a landing page (/work, /design): the form shows the Austin
 * checkbox and records where the visitor came from (UTM values from the
 * address, read at submit time). `id` goes on the <form>, for links to it.
 *
 * `leadMagnet` is set on a lead magnet's landing view (/<slug>). It acts as
 * `page` = its slug (Austin checkbox, attribution). Once saved, the server
 * emails the lead-magnet link, and the form is replaced by "check your inbox"
 * — no routing, and the browser isn't remembered: the lead magnet opens only
 * from the emailed link, so the address is proven first.
 *
 * `returnTo` is set on /sign-up?for=<key> (an EMAILED_PAGES page): a new
 * sign-up goes back to that page with its id, which shows them what it offers;
 * an email already on file gets that page's link emailed instead.
 */
export default function ChartForm({
  purchase,
  page: landingPage,
  id,
  leadMagnet,
  returnTo,
}: {
  purchase?: { sessionId: string | null; offer?: { id: string; scheduleUrl: string } };
  page?: LandingPage;
  id?: string;
  leadMagnet?: { slug: string; title: string; submitButton?: string };
  returnTo?: { slug: string; path: string };
} = {}) {
  const router = useRouter();
  const page: string | undefined = leadMagnet?.slug ?? landingPage;
  // Saved on a lead magnet: show "check your inbox" in place of the form
  const [checkInbox, setCheckInbox] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState(false);
  // The email that already has a chart, or null
  const [emailTaken, setEmailTaken] = useState<string | null>(null);
  const [timeUnknown, setTimeUnknown] = useState(false);
  const [austinLocal, setAustinLocal] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Set<string>>(new Set());
  const clearFieldError = (field: string) =>
    setFieldErrors((prev) => {
      if (!prev.has(field)) return prev;
      const next = new Set(prev);
      next.delete(field);
      return next;
    });
  const formStarted = useRef(false);

  /* ---- Place picker state ---- */
  const [countryAbbr, setCountryAbbr] = useState("US");
  const [cityQuery, setCityQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState("");
  const [cities, setCities] = useState<string[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const abortRef = useRef<AbortController | null>(null);
  const cityWrapRef = useRef<HTMLDivElement>(null);
  const cityInputRef = useRef<HTMLInputElement>(null);

  const handleFormFocus = useCallback(() => {
    if (!formStarted.current) {
      formStarted.current = true;
      track("form_start");
    }
  }, []);

  /* ---- Reset city results when query is too short ---- */
  const resetCityResults = useCallback(() => {
    setCities([]);
    setDropdownOpen(false);
  }, []);

  /* ---- Fetch cities from Maia Mechanics API ---- */
  useEffect(() => {
    if (cityQuery.length < 2) {
      return;
    }

    // Abort any in-flight request
    if (abortRef.current) {
      abortRef.current.abort("refetch");
    }

    const controller = new AbortController();
    abortRef.current = controller;

    const params = new URLSearchParams([
      ["country", countryAbbr],
      ["search", cityQuery],
    ]);

    fetch(`https://app.maiamechanics.com/places-v1/cities?${params}`, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
      },
    })
      .then(async (res) => {
        if (!res.ok) {
          console.error(`City search HTTP error: ${res.status}`);
          return;
        }
        const data = (await res.json()) as TimeZoneCities;
        const flat = Object.values(data).flat();
        setCities(flat);
        setDropdownOpen(flat.length > 0);
        setActiveIndex(-1);
      })
      .catch((err) => {
        // AbortController.abort('refetch') throws — expected, ignore it
        if (err === "refetch" || err?.name === "AbortError") return;
        console.error("Error fetching cities:", err);
      });
  }, [cityQuery, countryAbbr]);

  /* ---- Close dropdown on outside click ---- */
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        cityWrapRef.current &&
        !cityWrapRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  /* ---- Select a city from the dropdown ---- */
  function selectCity(city: string) {
    setSelectedCity(city);
    setCityQuery(city);
    setDropdownOpen(false);
    clearFieldError("city");
  }

  /* ---- Clear city selection ---- */
  function clearCity() {
    setSelectedCity("");
    setCityQuery("");
    setCities([]);
    setDropdownOpen(false);
    setActiveIndex(-1);
    cityInputRef.current?.focus();
  }

  /* ---- Country change resets city ---- */
  function handleCountryChange(abbr: string) {
    setCountryAbbr(abbr);
    clearCity();
  }

  /* ---- City input keyboard navigation ---- */
  function handleCityKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!dropdownOpen || cities.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev < cities.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : cities.length - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeIndex >= 0 && activeIndex < cities.length) {
        selectCity(cities[activeIndex]);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setDropdownOpen(false);
    }
  }

  async function handleBirthSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const dateInput = form.elements.namedItem("bdate") as HTMLInputElement;
    const timeInput = form.elements.namedItem("btime") as HTMLInputElement;
    const fnameInput = form.elements.namedItem("fname") as HTMLInputElement;
    const lnameInput = form.elements.namedItem("lname") as HTMLInputElement;
    const emailInput = form.elements.namedItem("email") as HTMLInputElement;

    const date = dateInput.value;
    const firstName = fnameInput.value.trim();
    const lastName = lnameInput.value.trim();
    const email = emailInput.value.trim();

    const errors = new Set<string>();
    if (!firstName) errors.add("fname");
    if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.add("email");
    if (!date) errors.add("bdate");
    if (timeInput.validity.badInput || (!timeInput.value && !timeUnknown)) errors.add("btime");
    if (!selectedCity) errors.add("city");

    setFieldErrors(errors);
    if (errors.size > 0) {
      track('form_error', { error_type: 'validation', fields: Array.from(errors).join(',') });
      // Focus the first invalid field in DOM order
      if (errors.has("fname")) fnameInput.focus();
      else if (errors.has("email")) emailInput.focus();
      else if (errors.has("bdate")) dateInput.focus();
      else if (errors.has("btime")) timeInput.focus();
      else if (errors.has("city")) cityInputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setSaveError(false);
    setEmailTaken(null);

    // Check for existing subscriber before calling the chart engine
    try {
      const checkRes = await fetch(
        `/api/subscribers/check-email?email=${encodeURIComponent(email)}`
      );
      if (checkRes.ok) {
        const { exists } = (await checkRes.json()) as { exists: boolean };
        if (exists && purchase) {
          track('purchase_details_on_file', { product: purchase.offer?.id ?? STARTER.id });
          // They skip the signup that would notify Shawn, so report the purchase here.
          if (purchase.sessionId) {
            fetch('/api/guide/purchase', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                session_id: purchase.sessionId,
                email,
                ...(purchase.offer && { offer_id: purchase.offer.id }),
              }),
            }).catch((err) => console.error('Failed to report purchase:', err));
          }
          setEmailTaken(email);
          setSubmitting(false);
          return;
        }
        if (exists) {
          track('form_error', { error_type: 'duplicate_email' });
          setEmailTaken(email);
          setSubmitting(false);
          emailInput.focus();
          return;
        }
      }
    } catch (err) {
      console.error("Email check failed:", err);
      // If the check itself fails, let the flow continue rather than blocking
    }

    const birthInput = {
      date,
      time: timeInput.value || null,
      timeUnknown,
      city: selectedCity,
      country: countryAbbr,
    };

    const chartDetails: BirthDetails = {
      date: birthInput.date,
      time: birthInput.time || "12:00",
      city: birthInput.city,
      country: birthInput.country,
    };
    try {
      const signup = page && {
        page,
        ...attributionFromSearch(window.location.search),
        austin_local: austinLocal,
      };
      const result = await generateChart(chartDetails);
      const hd = hdChart(result.chart);

      const saveRes = await fetch("/api/subscribers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          first_name: firstName,
          last_name: lastName || null,
          birth_input: birthInput,
          chart: result,
          ...(signup && { signup }),
          ...(purchase && {
            guide_purchase: {
              session_id: purchase.sessionId,
              ...(purchase.offer && { offer_id: purchase.offer.id }),
            },
          }),
        }),
      });

      if (!saveRes.ok) {
        throw new Error(`Save failed: ${saveRes.status}`);
      }

      // A lead-magnet signup comes back without an id (only the emailed link
      // opens the lead magnet); any other signup comes back with one.
      const saved = (await saveRes.json()) as { id: string } | { leadMagnet: true };

      track("chart_generated", {
        type: hd.type(),
        time_unknown: birthInput.timeUnknown,
      });
      track("generate_lead", {
        type: hd.type(),
        time_unknown: birthInput.timeUnknown,
        ...(signup && { page: signup.page, utm_source: signup.utm_source }),
      });

      // The server emailed the lead-magnet link only when the slug was a real
      // lead magnet; otherwise this was an ordinary signup.
      if ('leadMagnet' in saved) {
        if (leadMagnet) {
          track("lead_magnet_check_inbox", { page: leadMagnet.slug });
          setCheckInbox(true);
          return;
        }
        // Only a lead magnet's slug is sent as a page that the server treats as
        // one, and that slug comes from the leadMagnet prop.
        throw new Error('Save failed: lead-magnet response without a lead magnet');
      }
      const { id } = saved;

      router.push(
        purchase?.offer
          ? offerThanksPath(purchase.offer.id, purchase.sessionId, id)
          : returnTo
            ? `${returnTo.path}?s=${id}`
            : `/see-your-design/${id}?from=form`,
      );
    } catch (err) {
      console.error("Chart generation/save error:", err);
      const errorType = err instanceof Error && err.message.includes('Save failed')
        ? 'save_error' : 'api_error';
      track('form_error', { error_type: errorType });
      setSaveError(true);
      setSubmitting(false);
    }
  }

  if (checkInbox && leadMagnet) {
    return (
      <div id={id} className={`${styles.card} ${styles.formCard}`} role="status">
        <p className={styles.resultP}>{LEAD_MAGNET_COPY.checkInbox(leadMagnet.title)}</p>
      </div>
    );
  }

  return (
    <>
      <form
        id={id}
        className={`${styles.card} ${styles.formCard}`}
        noValidate
        onSubmit={handleBirthSubmit}
        onFocus={handleFormFocus}
      >
          <div className={styles.nameRow}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="fname">
                First name
              </label>
              <input
                className={`${styles.input} ${fieldErrors.has("fname") ? styles.inputError : ""}`}
                type="text"
                id="fname"
                name="fname"
                required
                onChange={() => clearFieldError("fname")}
              />
              {fieldErrors.has("fname") && (
                <p style={{ color: "var(--coral)", fontSize: "0.85rem", marginTop: 6 }}>
                  First name is required.
                </p>
              )}
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="lname">
                Last name
              </label>
              <input
                className={styles.input}
                type="text"
                id="lname"
                name="lname"
              />
            </div>
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="email">
              Email
            </label>
            <input
              className={`${styles.input} ${fieldErrors.has("email") ? styles.inputError : ""}`}
              type="email"
              id="email"
              name="email"
              placeholder="you@example.com"
              required
              onChange={() => {
                clearFieldError("email");
                if (emailTaken) setEmailTaken(null);
              }}
            />
            {fieldErrors.has("email") && (
              <p style={{ color: "var(--coral)", fontSize: "0.85rem", marginTop: 6 }}>
                Please enter a valid email address.
              </p>
            )}
            <p className={styles.hint}>
              Unsubscribe anytime.
            </p>
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="bdate">
              Birth date
            </label>
            <input
              className={`${styles.input} ${fieldErrors.has("bdate") ? styles.inputError : ""}`}
              type="date"
              id="bdate"
              name="bdate"
              autoComplete="bday"
              required
              onChange={() => clearFieldError("bdate")}
            />
            {fieldErrors.has("bdate") && (
              <p style={{ color: "var(--coral)", fontSize: "0.85rem", marginTop: 6 }}>
                Birth date is required.
              </p>
            )}
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="btime">
              Birth time{" "}
              <span className={styles.hint}>&mdash; as exact as you can</span>
            </label>
            <input
              className={`${styles.input} ${fieldErrors.has("btime") ? styles.inputError : ""}`}
              type="time"
              id="btime"
              name="btime"
              onChange={() => clearFieldError("btime")}
            />
            <div className={styles.checkrow}>
              <input
                className={styles.checkbox}
                type="checkbox"
                id="notime"
                checked={timeUnknown}
                onChange={(e) => {
                  setTimeUnknown(e.target.checked);
                  if (e.target.checked) clearFieldError("btime");
                }}
              />
              <label className={styles.checkLabel} htmlFor="notime">
                I&rsquo;m not sure of my exact time
              </label>
            </div>
            <p
              className={`${styles.note} ${timeUnknown ? styles.noteShow : ""}`}
            >
              No problem. Most of your design doesn&rsquo;t depend on the
              exact time. A few finer details firm up once you find it.
            </p>
            {fieldErrors.has("btime") && (
              <p style={{ color: "var(--coral)", fontSize: "0.85rem", marginTop: 6 }}>
                Please enter your birth time, or check &ldquo;I&rsquo;m not
                sure&rdquo; above.
              </p>
            )}
          </div>
          <div className={styles.field}>
            <label className={styles.label}>
              Birth place{" "}
              <span className={styles.hint}>
                &mdash; country, then city
              </span>
            </label>
            <div className={styles.placeRow}>
              <select
                className={styles.input}
                value={countryAbbr}
                onChange={(e) => handleCountryChange(e.target.value)}
                aria-label="Birth country"
              >
                {countries.map((c) => (
                  <option key={c.abbr} value={c.abbr}>
                    {c.name}
                  </option>
                ))}
              </select>

              <div className={styles.cityWrap} ref={cityWrapRef}>
                <input
                  ref={cityInputRef}
                  className={`${styles.input} ${fieldErrors.has("city") ? styles.inputError : ""}`}
                  type="text"
                  placeholder={"Start typing a city\u2026"}
                  value={cityQuery}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCityQuery(val);
                    setSelectedCity("");
                    clearFieldError("city");
                    if (val.length < 2) resetCityResults();
                  }}
                  onFocus={() => {
                    if (cities.length > 0 && !selectedCity) {
                      setDropdownOpen(true);
                    }
                  }}
                  onKeyDown={handleCityKeyDown}
                  autoComplete="off"
                  aria-label="Birth city"
                  aria-expanded={dropdownOpen}
                  aria-controls="city-listbox"
                  aria-autocomplete="list"
                  role="combobox"
                />
                {selectedCity && (
                  <button
                    type="button"
                    className={styles.clearBtn}
                    onClick={clearCity}
                    aria-label="Clear city"
                  >
                    <X size={18} aria-hidden="true" />
                  </button>
                )}
                {dropdownOpen && cities.length > 0 && (
                  <ul className={styles.dropdown} role="listbox" id="city-listbox">
                    {cities.map((city, i) => (
                      <li
                        key={i}
                        className={`${styles.dropdownItem} ${i === activeIndex ? styles.dropdownItemActive : ""}`}
                        role="option"
                        aria-selected={i === activeIndex}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          selectCity(city);
                        }}
                        onMouseEnter={() => setActiveIndex(i)}
                      >
                        {city}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            {fieldErrors.has("city") && (
              <p style={{ color: "var(--coral)", fontSize: "0.85rem", marginTop: 6 }}>
                Please select a city from the dropdown.
              </p>
            )}
          </div>
          {page && (
            <div className={styles.field}>
              <div className={styles.checkrow}>
                <input
                  className={styles.checkbox}
                  type="checkbox"
                  id="austin"
                  checked={austinLocal}
                  onChange={(e) => setAustinLocal(e.target.checked)}
                />
                <label className={styles.checkLabel} htmlFor="austin">
                  I live in or near Austin. Tell me about local events.
                </label>
              </div>
            </div>
          )}
        <button className={styles.btn} type="submit" disabled={submitting}>
          {submitting
            ? "Working out your design\u2026"
            : purchase
              ? "Send my details"
              : leadMagnet
                ? leadMagnet.submitButton || "See my design"
                : returnTo
                  ? "Sign up" // NEW COPY: they go back to the page that sent them, not their design
                  : "See my design"}
        </button>

        {!purchase && (
          <p
            style={{
              color: "var(--ink-soft)",
              fontSize: "0.92rem",
              marginTop: 10,
              textAlign: "center",
            }}
          >
            Free. No card.
          </p>
        )}

        {emailTaken && purchase && (
          <>
            <p
              style={{
                color: "var(--ink)",
                fontSize: "0.98rem",
                marginTop: 14,
                textAlign: "center",
              }}
            >
              {/* NEW COPY (offer). Typing an email proves nothing, so the
                  schedule link goes only to that inbox, in the confirmation. */}
              {purchase.offer
                ? "I already have your birth details for this email. I\u2019ve emailed you a link to pick a time for our conversation, and your personalized guide will be in your inbox within 24 hours."
                : "I already have your birth details for this email. Your guide will be in your inbox within 24 hours."}
            </p>
          </>
        )}

        {emailTaken && !purchase && (
          <p
            style={{
              color: "var(--coral)",
              fontSize: "0.92rem",
              marginTop: 14,
              textAlign: "center",
            }}
          >
            I already have your design for this email.{" "}
            <ChartLinkRequest
              key={emailTaken}
              location="chart_form_duplicate"
              email={emailTaken}
              leadMagnetSlug={leadMagnet?.slug ?? returnTo?.slug}
            />
          </p>
        )}

        {saveError && (
          <p
            style={{
              color: "var(--coral)",
              fontSize: "0.92rem",
              marginTop: 14,
              textAlign: "center",
            }}
          >
            Something went wrong saving your design. Please try again.
          </p>
        )}
      </form>
    </>
  );
}
