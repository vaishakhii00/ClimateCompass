"use client";

import React, { useState, useRef, useEffect, useId } from "react";
import { HelpCircle } from "lucide-react";
import { GLOSSARY } from "@/lib/glossary";

export interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  side?: "top" | "bottom" | "left" | "right";
}

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  className = "",
  side = "top",
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const tooltipId = useId();
  const containerRef = useRef<HTMLSpanElement>(null);
  const hoverRef = useRef(false);
  const focusRef = useRef(false);
  const pinnedRef = useRef(false);

  const closeAll = () => {
    hoverRef.current = false;
    focusRef.current = false;
    pinnedRef.current = false;
    setIsVisible(false);
  };

  useEffect(() => {
    if (!isVisible) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeAll();
      }
    };
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        closeAll();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("touchstart", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("touchstart", handlePointerDown);
    };
  }, [isVisible]);

  const getPositionClasses = () => {
    switch (side) {
      case "bottom":
        return "top-full mt-2 left-1/2 -translate-x-1/2";
      case "left":
        return "right-full mr-2 top-1/2 -translate-y-1/2";
      case "right":
        return "left-full ml-2 top-1/2 -translate-y-1/2";
      case "top":
      default:
        return "bottom-full mb-2 left-1/2 -translate-x-1/2";
    }
  };

  return (
    <span
      ref={containerRef}
      className={`relative inline-flex items-center ${className}`}
      onMouseEnter={() => {
        hoverRef.current = true;
        setIsVisible(true);
      }}
      onMouseLeave={() => {
        hoverRef.current = false;
        if (!pinnedRef.current && !focusRef.current) {
          setIsVisible(false);
        }
      }}
      onFocus={() => {
        focusRef.current = true;
        setIsVisible(true);
      }}
      onBlur={(e) => {
        if (!containerRef.current?.contains(e.relatedTarget as Node | null)) {
          focusRef.current = false;
          pinnedRef.current = false;
          if (!hoverRef.current) {
            setIsVisible(false);
          }
        }
      }}
    >
      <span
        aria-describedby={isVisible ? tooltipId : undefined}
        onClick={() => {
          if (!pinnedRef.current) {
            pinnedRef.current = true;
            setIsVisible(true);
          } else {
            pinnedRef.current = false;
            setIsVisible(false);
          }
        }}
      >
        {children}
      </span>
      {isVisible && (
        <span
          id={tooltipId}
          role="tooltip"
          className={`absolute z-50 w-64 px-3 py-2 text-xs leading-relaxed text-[var(--ink)] bg-[var(--surface)] border border-[var(--line)] rounded-[8px] shadow-md whitespace-normal ${getPositionClasses()}`}
        >
          {content}
        </span>
      )}
    </span>
  );
};

export interface InfoTipProps {
  label: string;
  content: React.ReactNode;
  className?: string;
  side?: "top" | "bottom" | "left" | "right";
}

export const InfoTip: React.FC<InfoTipProps> = ({
  label,
  content,
  className = "",
  side = "top",
}) => {
  return (
    <Tooltip content={content} className={className} side={side}>
      <button
        type="button"
        className="inline-flex items-center justify-center text-[var(--ink-2)] hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded-full p-1 ml-1 transition-colors"
        aria-label={`More information about ${label}`}
      >
        <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </Tooltip>
  );
};

export const GlossaryTip: React.FC<{
  termKey: keyof typeof GLOSSARY;
  label?: string;
  side?: "top" | "bottom" | "left" | "right";
}> = ({ termKey, label, side = "top" }) => {
  const entry = GLOSSARY[termKey];
  if (!entry) return null;
  return (
    <InfoTip
      label={label || entry.term}
      side={side}
      content={
        <span>
          <strong className="block text-[var(--ink)] mb-0.5 capitalize">{entry.term}</strong>
          <span className="text-[var(--ink-2)]">{entry.definition}</span>
        </span>
      }
    />
  );
};

export default Tooltip;
