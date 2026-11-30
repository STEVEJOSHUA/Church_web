import { ContactBlock, LegalLayout, LegalSection } from "./LegalLayout";

const ITEMS = [
  { name: "Sign-in session", where: "Browser local storage", why: "Keeps you signed in and remembers your role and portal.", how: "Removed when you sign out." },
  { name: "Theme choice", where: "Browser local storage", why: "Remembers light or dark mode.", how: "Until you change it or clear site data." },
  { name: "App files", where: "Browser cache (service worker)", why: "Loads the app quickly and lets it open when the connection is poor.", how: "Updated automatically with each new version." },
  { name: "Notification subscription", where: "Browser and church server", why: "Delivers notifications you turned on.", how: "Removed when you turn notifications off or sign out." },
];

export default function Cookies() {
  return (
    <LegalLayout
      title="Cookies & Local Storage"
      intro="This portal does not use advertising, analytics or tracking cookies. It stores only what it needs to work on your device."
    >
      <LegalSection title="What is stored on your device">
        <div className="not-prose overflow-hidden rounded-xl border">
          <div className="divide-y">
            {ITEMS.map((i) => (
              <div key={i.name} className="grid gap-1 p-4 text-sm sm:grid-cols-[10rem_1fr]">
                <p className="font-semibold text-foreground">{i.name}</p>
                <div className="space-y-1 text-muted-foreground">
                  <p>{i.why}</p>
                  <p className="text-xs">
                    {i.where} · {i.how}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </LegalSection>

      <LegalSection title="Your choices">
        <p>
          You can clear this information at any time by signing out or clearing site data in your browser settings. Blocking local
          storage will prevent you from signing in.
        </p>
      </LegalSection>

      <LegalSection title="Questions">
        <ContactBlock />
      </LegalSection>
    </LegalLayout>
  );
}
