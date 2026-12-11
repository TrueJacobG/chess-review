import { useState } from "react";
import { useLocation } from "react-router";
import { pageOf, readConsent, saveConsent, track } from "../analytics.ts";
import { isHosted } from "../mode.ts";
import { t } from "../strings.ts";
import { Button } from "./ui.tsx";

export const ConsentBanner = () => {
  const [answered, setAnswered] = useState(() => readConsent() !== null);
  const { pathname } = useLocation();
  if (!isHosted() || answered) return null;

  const answer = (granted: boolean) => {
    saveConsent(granted ? "granted" : "denied");
    setAnswered(true);
    if (granted) track("page_view", pageOf(pathname));
  };

  return (
    <aside
      className="fixed inset-x-4 bottom-4 z-20 mx-auto flex max-w-xl flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-4 text-sm shadow-lg"
      data-testid="consent-banner"
    >
      <p className="flex-1 text-muted">{t.consentText}</p>
      <Button data-testid="consent-decline" onClick={() => answer(false)}>
        {t.consentDecline}
      </Button>
      <Button variant="primary" data-testid="consent-accept" onClick={() => answer(true)}>
        {t.consentAccept}
      </Button>
    </aside>
  );
};
