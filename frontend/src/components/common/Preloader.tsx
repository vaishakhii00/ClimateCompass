"use client";

import React, { useEffect, useState } from "react";

export function Preloader() {
  const [pct, setPct] = useState<number>(0);
  const [hide, setHide] = useState<boolean>(false);
  const [removed, setRemoved] = useState<boolean>(false);

  useEffect(() => {
    const start = Date.now();
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    let p = 0;
    let done = false;

    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";

    const t = setInterval(() => {
      if (done) return;
      p = Math.min(90, p + (p < 70 ? 1.5 : 0.6));
      setPct(p);
    }, 60);

    let minTimer: ReturnType<typeof setTimeout> | null = null;
    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    let removeTimer: ReturnType<typeof setTimeout> | null = null;

    const finish = () => {
      if (done) return;
      done = true;
      clearInterval(t);
      clearTimeout(safetyTimer);
      setPct(100);
      hideTimer = setTimeout(() => {
        setHide(true);
        removeTimer = setTimeout(() => {
          document.documentElement.style.overflow = prevHtmlOverflow;
          document.body.style.overflow = prevBodyOverflow;
          setRemoved(true);
        }, 400);
      }, 450);
    };

    const onLoad = () => {
      minTimer = setTimeout(finish, Math.max(0, 3000 - (Date.now() - start)));
    };

    const safetyTimer = setTimeout(finish, 8000);

    if (document.readyState === "complete") {
      onLoad();
    } else {
      window.addEventListener("load", onLoad, { once: true });
    }

    return () => {
      clearInterval(t);
      clearTimeout(safetyTimer);
      if (minTimer) clearTimeout(minTimer);
      if (hideTimer) clearTimeout(hideTimer);
      if (removeTimer) clearTimeout(removeTimer);
      window.removeEventListener("load", onLoad);
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
    };
  }, []);

  if (removed) return null;

  return (
    <div id="loader" role="status" aria-live="polite" className={hide ? "hide" : undefined}>
      <div className="mark">
        <i className="ring" aria-hidden="true" />
        <i className="orbit" id="orbit" aria-hidden="true" style={{ transform: `rotate(${pct * 3.6}deg)` }}>
          <b />
        </i>
        <div className="logo">
          <i className="pulse" aria-hidden="true" />
          <i className="pulse p2" aria-hidden="true" />
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <rect width="48" height="48" rx="12" fill="#0F6E56" />
            <circle cx="24" cy="24" r="14" fill="none" stroke="#fff" strokeWidth="3" />
            <g className="needle">
              <polygon points="24,13 28,24 24,35 20,24" fill="#fff" />
            </g>
            <circle cx="24" cy="24" r="2" fill="#0F6E56" />
          </svg>
        </div>
      </div>

      <div className="icons" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
        <svg viewBox="0 0 24 24">
          <path d="M3 8h9a3 3 0 1 0-3-3M3 12h14a3 3 0 1 1-3 3M3 16h6" />
        </svg>
        <svg viewBox="0 0 24 24">
          <path d="M7 14a4 4 0 0 1 .5-8 5 5 0 0 1 9.5 1.5A3.5 3.5 0 0 1 17 14zM8 17l-1 3M12 17l-1 3M16 17l-1 3" />
        </svg>
        <svg viewBox="0 0 24 24">
          <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9" />
        </svg>
      </div>

      <p className="slogan">
        <span>Shelter</span>
        <span>that</span>
        <span>adapts</span>
        <span>to</span>
        <span>climate</span>
      </p>

      <div className="bar" aria-hidden="true">
        <span id="fill" style={{ width: `${pct}%` }} />
        <i id="dot" style={{ left: `${pct}%` }} />
      </div>
      <div id="pct">{Math.round(pct)}%</div>
      <span className="sr">Loading</span>
    </div>
  );
}
