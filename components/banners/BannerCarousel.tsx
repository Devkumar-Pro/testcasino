"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { isExternalUrl } from "@/lib/banners/constants";

export type HomeBanner = {
  id: string;
  title: string;
  description: string | null;
  ctaLabel: string | null;
  ctaUrl: string | null;
  desktopImageUrl: string;
  mobileImageUrl: string;
};

const ROTATE_MS = 6000;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
const getReducedMotion = () => window.matchMedia(REDUCED_MOTION).matches;
// On the server, assume reduced motion: no auto-rotation until the client knows better.
const getServerReducedMotion = () => true;

const ctaClass =
  "inline-flex w-fit items-center justify-center rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

function BannerCta({ label, url }: { label: string; url: string }) {
  if (isExternalUrl(url)) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className={ctaClass}>
        {label}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    );
  }
  return (
    <Link href={url} className={ctaClass}>
      {label}
    </Link>
  );
}

const controlClass =
  "rounded-full bg-zinc-950/70 p-2 text-zinc-100 backdrop-blur transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

/**
 * Home-page banners. Phones get the mobile image, screens 768px and wider the desktop one
 * (<picture> art direction, so only the matching image downloads).
 * Auto-rotates unless the user prefers reduced motion; pauses on hover, on focus and with
 * the pause button.
 */
export function BannerCarousel({ banners }: { banners: HomeBanner[] }) {
  const [index, setIndex] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, getServerReducedMotion);

  const count = banners.length;
  const current = count > 0 ? index % count : 0;
  const rotating = count > 1 && !userPaused && !hovered && !focused && !reducedMotion;

  useEffect(() => {
    if (!rotating) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % count), ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [rotating, count]);

  if (count === 0) return null;

  const go = (next: number) => setIndex((next + count) % count);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured"
      className="relative overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
      }}
    >
      <div className="relative aspect-[4/3] md:aspect-[3/1]" aria-live={rotating ? "off" : "polite"}>
        {banners.map((banner, i) => {
          const active = i === current;
          return (
            <div
              key={banner.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}`}
              aria-hidden={!active}
              inert={!active}
              className={`absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none ${
                active ? "opacity-100" : "pointer-events-none opacity-0"
              }`}
            >
              <picture>
                <source media="(min-width: 768px)" srcSet={banner.desktopImageUrl} />
                {/* Art direction needs <picture>; images are same-origin API responses. */}
                <img
                  src={banner.mobileImageUrl}
                  alt=""
                  loading={i === 0 ? "eager" : "lazy"}
                  fetchPriority={i === 0 ? "high" : undefined}
                  className="size-full object-cover"
                />
              </picture>
              <div className="absolute inset-0 flex flex-col justify-end gap-2 bg-gradient-to-t from-zinc-950/90 via-zinc-950/40 to-transparent p-5 pb-12 md:max-w-2xl md:justify-center md:bg-gradient-to-r md:p-10">
                <h2 className="text-xl font-semibold tracking-tight text-white md:text-3xl">{banner.title}</h2>
                {banner.description && (
                  <p className="line-clamp-3 text-sm text-zinc-200 md:text-base">{banner.description}</p>
                )}
                {banner.ctaLabel && banner.ctaUrl && <BannerCta label={banner.ctaLabel} url={banner.ctaUrl} />}
              </div>
            </div>
          );
        })}
      </div>

      {count > 1 && (
        <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-2 px-3">
          <button type="button" className={controlClass} onClick={() => go(current - 1)} aria-label="Previous banner">
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <div className="flex gap-1.5">
            {banners.map((banner, i) => (
              <button
                key={banner.id}
                type="button"
                onClick={() => go(i)}
                aria-label={`Show banner ${i + 1} of ${count}`}
                aria-current={i === current || undefined}
                className={`h-2 rounded-full transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 ${
                  i === current ? "w-6 bg-white" : "w-2 bg-white/50 hover:bg-white/80"
                }`}
              />
            ))}
          </div>
          <button type="button" className={controlClass} onClick={() => go(current + 1)} aria-label="Next banner">
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
          {!reducedMotion && (
            <button
              type="button"
              className={controlClass}
              onClick={() => setUserPaused((p) => !p)}
              aria-label={userPaused ? "Play banners" : "Pause banners"}
            >
              <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
                {userPaused ? <path d="M8 5v14l11-7z" /> : <path d="M7 5h4v14H7zM13 5h4v14h-4z" />}
              </svg>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
