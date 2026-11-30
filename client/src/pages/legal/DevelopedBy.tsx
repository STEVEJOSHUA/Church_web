import { Bell, Cloud, LockKeyhole, Smartphone } from "lucide-react";
import { LegalLayout, LegalSection } from "./LegalLayout";
import { useLegalInfo } from "./legalInfo";

const DEVELOPER_URL = import.meta.env.VITE_DEVELOPER_URL || "";
const DEVELOPER_EMAIL = import.meta.env.VITE_DEVELOPER_EMAIL || "";

const HIGHLIGHTS = [
  { icon: Smartphone, title: "Installable app", body: "Works on phones, tablets and computers, and installs to the home screen." },
  { icon: Bell, title: "Push notifications", body: "Announcements, events, tasks and prayer replies reach members instantly." },
  { icon: LockKeyhole, title: "Secure by design", body: "Role-based access, private documents and automatic session revocation." },
  { icon: Cloud, title: "Cloud hosted", body: "Runs on Amazon Web Services with Amazon DynamoDB." },
];

export default function DevelopedBy() {
  const { churchName } = useLegalInfo();
  return (
    <LegalLayout title="Developed by Astraalis AI" intro={`This portal for ${churchName} was designed and developed by Astraalis AI.`} showUpdated={false}>
      <div className="flex flex-col items-center gap-4 rounded-2xl border bg-card p-8 text-center shadow-sm sm:flex-row sm:text-left">
        <img src="/astraalis-logo.svg" alt="Astraalis AI logo" width={96} height={96} className="h-24 w-24 shrink-0 rounded-2xl object-contain" />
        <div className="space-y-2">
          <p className="font-display text-2xl font-bold text-foreground">Astraalis AI</p>
          <p className="text-sm leading-6 text-muted-foreground">
            Software and AI solutions built with care for organisations and communities.
          </p>
          <div className="flex flex-wrap justify-center gap-3 text-sm sm:justify-start">
            {DEVELOPER_URL && (
              <a href={DEVELOPER_URL} target="_blank" rel="noreferrer" className="font-medium text-primary underline-offset-4 hover:underline">
                Visit website
              </a>
            )}
            {DEVELOPER_EMAIL && (
              <a href={`mailto:${DEVELOPER_EMAIL}`} className="font-medium text-primary underline-offset-4 hover:underline">
                {DEVELOPER_EMAIL}
              </a>
            )}
          </div>
        </div>
      </div>

      <LegalSection title="About this portal">
        <div className="not-prose grid gap-3 sm:grid-cols-2">
          {HIGHLIGHTS.map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-xl border bg-card p-4">
              <Icon className="h-5 w-5 text-secondary" />
              <p className="mt-2 font-semibold text-foreground">{title}</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </LegalSection>

      <LegalSection title="Support">
        <p>
          For help with your account, please contact your church office ({churchName}). Technical support for the church office is provided by
          Astraalis AI.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
