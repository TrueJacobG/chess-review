import type { ComponentProps, ReactNode } from "react";
import { Link } from "react-router";
import { resetConsent } from "../analytics.ts";
import { useEngineDownload } from "../engine/download.ts";
import { isHosted } from "../mode.ts";
import { t } from "../strings.ts";

export const cx = (...classes: (string | false | null | undefined)[]) =>
  classes.filter(Boolean).join(" ");

const BUTTON = {
  primary: "bg-accent text-on-accent hover:opacity-90 border-transparent",
  default: "bg-surface hover:bg-subtle border-line",
  ghost: "bg-transparent hover:bg-subtle border-transparent",
};

export const buttonClass = (variant: keyof typeof BUTTON = "default") =>
  cx(
    "inline-flex h-9 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors disabled:cursor-progress disabled:opacity-50 active:scale-[0.98]",
    BUTTON[variant],
  );

type ButtonProps = ComponentProps<"button"> & { variant?: keyof typeof BUTTON };

export const Button = ({
  variant,
  className,
  type = "button",
  ...props
}: ButtonProps) => (
  <button type={type} className={cx(buttonClass(variant), className)} {...props} />
);

export const Card = ({ className, ...props }: ComponentProps<"section">) => (
  <section
    className={cx("rounded-xl border border-line bg-surface p-4", className)}
    {...props}
  />
);

export const inputClass =
  "h-9 rounded-lg border border-line bg-surface px-3 text-sm text-fg placeholder:text-muted";

type Crumb = { label: string; to?: string };

const EngineDownload = () => {
  const percent = useEngineDownload();
  if (percent === null) return null;
  return (
    <div
      className="border-b border-line bg-surface px-4 py-2 text-sm"
      data-testid="engine-download"
    >
      <p className="mx-auto max-w-6xl">{t.engineDownload(percent)}</p>
    </div>
  );
};

export const Shell = ({
  crumbs = [],
  children,
}: {
  crumbs?: Crumb[];
  children: ReactNode;
}) => (
  <div className="flex min-h-dvh flex-col">
    <header className="sticky top-0 z-10 border-b border-line bg-surface/80 backdrop-blur">
      <nav className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 text-sm">
        <Link
          to="/"
          className="flex items-center gap-2 font-semibold tracking-tight"
          data-testid="home"
        >
          <img src="/favicon.svg" alt="" className="size-6" data-testid="logo" />
          {t.appName}
        </Link>
        {crumbs.map((crumb) => (
          <span key={crumb.label} className="flex items-center gap-2 text-muted">
            <span aria-hidden="true">/</span>
            {crumb.to ? (
              <Link to={crumb.to} className="hover:text-fg">
                {crumb.label}
              </Link>
            ) : (
              <span className="text-fg">{crumb.label}</span>
            )}
          </span>
        ))}
      </nav>
    </header>
    <EngineDownload />
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
    <Footer />
  </div>
);

const SOURCE_URL = "https://github.com/TrueJacobG/chess-review";

const Footer = () => (
  <footer className="border-t border-line">
    <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
      <p data-testid="footer-engine">{isHosted() ? t.footerHosted : t.footerLocal}</p>
      {isHosted() && (
        <button
          type="button"
          className="font-medium hover:text-fg"
          data-testid="footer-consent"
          onClick={resetConsent}
        >
          {t.consentChange}
        </button>
      )}
      <a
        href={SOURCE_URL}
        target="_blank"
        rel="noreferrer"
        className="font-medium hover:text-fg"
        data-testid="footer-source"
      >
        {t.sourceLink}
      </a>
    </div>
  </footer>
);

const TONE = {
  win: "bg-win/10 text-win",
  loss: "bg-loss/10 text-loss",
  draw: "bg-draw/10 text-draw",
  neutral: "bg-subtle text-muted",
  accent: "bg-accent-soft text-accent",
  best: "bg-best/10 text-best",
  good: "bg-good/10 text-good",
  inaccuracy: "bg-inaccuracy/10 text-inaccuracy",
  mistake: "bg-mistake/10 text-mistake",
  blunder: "bg-blunder/10 text-blunder",
};

export type Tone = keyof typeof TONE;

export const Chip = ({
  tone = "neutral",
  className,
  ...props
}: ComponentProps<"span"> & { tone?: Tone }) => (
  <span
    className={cx(
      "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
      TONE[tone],
      className,
    )}
    {...props}
  />
);

export const TEXT_TONE = {
  best: "text-best",
  good: "text-good",
  inaccuracy: "text-inaccuracy",
  mistake: "text-mistake",
  blunder: "text-blunder",
};
