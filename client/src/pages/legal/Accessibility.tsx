import { ContactBlock, LegalLayout, LegalSection } from "./LegalLayout";
import { useLegalInfo } from "./legalInfo";

export default function Accessibility() {
  const { churchName } = useLegalInfo();
  return (
    <LegalLayout
      title="Accessibility Statement"
      intro={`${churchName} wants everyone in our church family to be able to use this portal, including people who use assistive technology.`}
    >
      <LegalSection title="What we have done">
        <ul>
          <li>Works on phones, tablets and computers, and can be installed as an app.</li>
          <li>Form fields have labels that screen readers announce; buttons and icons have descriptive names.</li>
          <li>The whole portal can be used with a keyboard, with visible focus outlines.</li>
          <li>Text can be enlarged with browser zoom without losing content.</li>
          <li>Light and dark themes are available; animations are reduced when your device asks for reduced motion.</li>
        </ul>
        <p>We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.2 level AA.</p>
      </LegalSection>

      <LegalSection title="Known limitations">
        <p>
          Some uploaded photos and documents may not include text descriptions, and the family tree diagram is best read alongside the
          household member list.
        </p>
      </LegalSection>

      <LegalSection title="Need help or found a problem?">
        <p>Tell us and we will help you access the information another way and work to fix the issue.</p>
        <ContactBlock />
      </LegalSection>
    </LegalLayout>
  );
}
