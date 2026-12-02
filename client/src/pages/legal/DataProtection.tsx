import { ContactBlock, LegalLayout, LegalSection } from "./LegalLayout";
import { useLegalInfo } from "./legalInfo";

export default function DataProtection() {
  const { churchName } = useLegalInfo();
  return (
    <LegalLayout
      title="Data Protection & Your Rights"
      intro={`${churchName} follows the Digital Personal Data Protection Act, 2023 (India). This page explains your rights and how to use them.`}
    >
      <LegalSection title="Our commitments">
        <ul>
          <li><strong>Purpose:</strong> we collect only what the church needs for membership, pastoral care and ministry.</li>
          <li><strong>Accuracy:</strong> you and the church office can correct your details at any time.</li>
          <li><strong>Minimum access:</strong> volunteers see only the areas assigned to them.</li>
          <li><strong>Security:</strong> encrypted connections, sign-in with short-lived one-time codes or an encrypted password, private document storage and automatic session revocation.</li>
          <li><strong>No sale:</strong> your data is never sold or used for advertising.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Your rights">
        <ul>
          <li><strong>Access:</strong> ask for a summary of the information we hold about you and who it has been shared with.</li>
          <li><strong>Correction and updating:</strong> fix anything inaccurate or incomplete (members can edit basic details on the Profile page).</li>
          <li><strong>Erasure:</strong> ask us to delete your record and login when it is no longer needed.</li>
          <li><strong>Withdraw consent:</strong> stop us using your information for a purpose you agreed to.</li>
          <li><strong>Nominate:</strong> name someone to exercise these rights for you if you are unable to.</li>
          <li><strong>Grievance:</strong> raise a concern with the church office and receive a response.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Children's information">
        <p>
          Records of children under 18 are created and managed only by the church office at the request of a parent or guardian, who can
          view, correct or remove them. Children do not receive their own login unless a parent or guardian agrees.
        </p>
      </LegalSection>

      <LegalSection title="Notifications on your device">
        <p>
          Push notifications are off until you turn them on for a device. You can turn them off at any time from the bell or account menu,
          from your Profile page, or in your browser settings. Signing out removes notifications from that device.
        </p>
      </LegalSection>

      <LegalSection title="If something goes wrong">
        <p>
          If we become aware of a personal data breach we will act promptly to contain it, inform affected people, and notify the Data
          Protection Board of India where the law requires.
        </p>
      </LegalSection>

      <LegalSection title="How to make a request">
        <p>Contact the church office. We may ask you to confirm your identity and will respond as soon as possible, normally within 30 days.</p>
        <ContactBlock />
        <p>
          If you are not satisfied with our response, you may complain to the Data Protection Board of India.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
