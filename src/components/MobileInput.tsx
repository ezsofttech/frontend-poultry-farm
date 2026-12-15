"use client";

import { ChangeEvent, FocusEvent, InputHTMLAttributes, useState } from "react";
import { MAX_MOBILE_LENGTH, normalizeMobileNumber, sanitizeMobileInput } from "@/lib/mobile";

type MobileInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "inputMode" | "value" | "defaultValue" | "onChange"
> & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
};

/**
 * Telephone input that restricts typing/pasting to digits and international
 * phone symbols (+, spaces, -, (), .) and normalizes spacing on blur.
 */
export function MobileInput({
  value,
  defaultValue = "",
  onValueChange,
  onBlur,
  placeholder,
  maxLength,
  autoComplete,
  ...rest
}: MobileInputProps) {
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(() =>
    sanitizeMobileInput(defaultValue),
  );
  const currentValue = isControlled ? value : internalValue;

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const sanitized = sanitizeMobileInput(event.target.value);
    if (!isControlled) {
      setInternalValue(sanitized);
    }
    onValueChange?.(sanitized);
  }

  function handleBlur(event: FocusEvent<HTMLInputElement>) {
    const normalized = normalizeMobileNumber(currentValue);
    if (normalized !== currentValue) {
      if (!isControlled) {
        setInternalValue(normalized);
      }
      onValueChange?.(normalized);
    }
    onBlur?.(event);
  }

  return (
    <input
      {...rest}
      type="tel"
      inputMode="tel"
      autoComplete={autoComplete ?? "tel"}
      maxLength={maxLength ?? MAX_MOBILE_LENGTH}
      placeholder={placeholder ?? "+91 00000 00000"}
      value={currentValue}
      onChange={handleChange}
      onBlur={handleBlur}
    />
  );
}
