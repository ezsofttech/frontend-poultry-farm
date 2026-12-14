"use client";

import {
  ChangeEvent,
  FocusEvent,
  InputHTMLAttributes,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type NumericInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "value" | "onChange" | "inputMode"
> & {
  /** Controlled numeric value (or raw string for string-backed form fields). */
  value: number | string;
  /** Called on every valid edit with both the parsed number and sanitized text. */
  onValueChange: (numericValue: number, rawText: string) => void;
  /** Allow decimal separator and fractional digits (default: true). */
  allowDecimal?: boolean;
  /** Maximum digits allowed after the decimal point (default: 2). */
  maxDecimals?: number;
  /** Display "0" instead of keeping an empty input when the initial/reset value is 0. */
  showZero?: boolean;
};

function formatValueForInput(value: number | string, showZero: boolean): string {
  if (value === "" || value === null || value === undefined) return "";
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return "";
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) return "";
    if (parsed === 0 && !showZero) return "";
    return trimmed;
  }
  if (!Number.isFinite(value)) return "";
  if (value === 0 && !showZero) return "";
  return String(value);
}

function parseNumericText(raw: string): number {
  if (!raw || raw === ".") return 0;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeOnBlur(raw: string): string {
  if (!raw || raw === ".") return "";
  let normalized = raw;
  if (normalized.startsWith(".")) normalized = `0${normalized}`;
  if (normalized.endsWith(".")) normalized = normalized.slice(0, -1);
  normalized = normalized.replace(/^0+(?=\d)/, "");
  return normalized;
}

/**
 * Controlled text-backed numeric input that enforces numeric regexes without
 * browser number-input spinners or sticky-zero reset behavior while typing.
 */
export function NumericInput({
  value,
  onValueChange,
  allowDecimal = true,
  maxDecimals = 2,
  showZero = false,
  className,
  onBlur,
  placeholder,
  ...rest
}: NumericInputProps) {
  const [text, setText] = useState<string>(() => formatValueForInput(value, showZero));
  const lastEmittedRef = useRef<{ num: number; raw: string } | null>(null);

  const pattern = useMemo(() => {
    if (!allowDecimal || maxDecimals <= 0) return /^\d*$/;
    return new RegExp(`^\\d*(?:\\.\\d{0,${maxDecimals}})?$`);
  }, [allowDecimal, maxDecimals]);

  useEffect(() => {
    if (typeof value === "string") {
      if (lastEmittedRef.current && lastEmittedRef.current.raw === value) {
        return;
      }
      lastEmittedRef.current = null;
      const formatted = formatValueForInput(value, showZero);
      setText((prev) => (prev === formatted ? prev : formatted));
      return;
    }

    if (lastEmittedRef.current && lastEmittedRef.current.num === value) {
      return;
    }
    lastEmittedRef.current = null;
    const formatted = formatValueForInput(value, showZero);
    setText((prev) => (prev === formatted ? prev : formatted));
  }, [showZero, value]);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    // Strip thousands commas and surrounding spaces so pasted values like "1,250.50" work cleanly.
    const cleaned = event.target.value.replace(/,/g, "").trim();
    if (!pattern.test(cleaned)) {
      return;
    }

    const numericValue = parseNumericText(cleaned);
    lastEmittedRef.current = { num: numericValue, raw: cleaned };
    setText(cleaned);
    onValueChange(numericValue, cleaned);
  }

  function handleBlur(event: FocusEvent<HTMLInputElement>) {
    const normalized = normalizeOnBlur(text);
    if (normalized !== text) {
      const numericValue = parseNumericText(normalized);
      lastEmittedRef.current = { num: numericValue, raw: normalized };
      setText(normalized);
      onValueChange(numericValue, normalized);
    }
    onBlur?.(event);
  }

  return (
    <input
      {...rest}
      type="text"
      inputMode={allowDecimal && maxDecimals > 0 ? "decimal" : "numeric"}
      value={text}
      placeholder={placeholder ?? (allowDecimal && maxDecimals > 0 ? "0.00" : "0")}
      className={className ? `numeric-input ${className}` : "numeric-input"}
      onChange={handleChange}
      onBlur={handleBlur}
    />
  );
}
