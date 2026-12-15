"use client";
import { ButtonHTMLAttributes, forwardRef } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg"; loading?: boolean };

const variants: Record<Variant, string> = {
  primary: "bg-accent text-on-accent hover:brightness-110",
  secondary: "bg-surface-raised text-text hover:bg-surface-hover",
  ghost: "bg-transparent text-text hover:bg-surface-hover",
  danger: "bg-danger text-on-accent hover:brightness-110",
};
const sizes = { sm: "h-7 px-2 text-xs", md: "h-8 px-3 text-base", lg: "h-10 px-4 text-md" };

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = "secondary", size = "md", loading, className = "", children, disabled, ...rest }, ref) {
  return (
    <button ref={ref} disabled={disabled || loading} aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors duration-fast ${variants[variant]} ${sizes[size]} ${className}`} {...rest}>
      {children}
    </button>
  );
});

export function Tooltip({ label, children }: { label: string; children: React.ReactNode }) {
  return <span title={label} aria-label={label} className="inline-flex">{children}</span>;
}
