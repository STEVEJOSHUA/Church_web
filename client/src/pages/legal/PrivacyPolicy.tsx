import { Link } from "react-router-dom";
import { ContactBlock, LegalLayout, LegalSection } from "./LegalLayout";
import { useLegalInfo } from "./legalInfo";

export default function PrivacyPolicy() {
  const { churchName } = useLegalInfo();
  return (
    <LegalLayout
      title="Privacy Policy"
      intro={`This policy explains how ${churchName} ("the church", "we") collects, uses and protects personal information in this member, volunteer and church office portal.`}
    >
      <LegalSection title="1. Who is responsible">
        <p>
          {churchName} decides why and how your information is used and is responsible for it (the "data fiduciary" under India's Digital
          Personal Data Protection Act, 2023). The portal is hosted on Amazon Web Services, which processes data only on the church's
          instructions.
        </p>
      </LegalSection>

      <LegalSection title="2. Information we hold">
        <ul>
          <li><strong>Directory details:</strong> name, gender, date of birth, wedding date, marital status, address, phone, email, photo and household relationships.</li>
          <li><strong>Church life:</strong> groups and ministries, event RSVPs, attendance check-ins, tasks, baptism certificate (if provided) and notes kept by the church office.</li>
          <li><strong>Prayer and blessing requests</strong> you write, and the replies you receive.</li>
          <li><strong>Account details:</strong> mobile number, email, last sign-in time and your role. If you use a password, it is stored encrypted; authorised church administrators can look it up or reset it to help you sign in, and every look-up is recorded.</li>
          <li><strong>Device details:</strong> if you turn on notifications, a push address for your browser; your theme choice and sign-in session are kept on your own device.</li>
        </ul>
        <p>We do not use advertising, analytics trackers or third-party marketing cookies.</p>
      </LegalSection>

      <LegalSection title="3. How we use it">
        <ul>
          <li>To keep the church directory, households and family records up to date.</li>
          <li>To organise services, events, ministries, volunteers and pastoral care.</li>
          <li>To send you announcements, event, task and prayer-request notifications you have turned on.</li>
          <li>To keep the portal secure, for example by limiting repeated sign-in attempts.</li>
        </ul>
        <p>We use your information only for church purposes. We never sell or rent it.</p>
      </LegalSection>

      <LegalSection title="4. Legal basis and consent">
        <p>
          Your information is processed with your consent, given when you join the church directory, and for legitimate church
          purposes such as pastoral care and safety. Information about children is added and managed only by their parent or guardian
          through the church office. You may withdraw consent at any time (see section 8); this may limit what the portal can do for you.
        </p>
      </LegalSection>

      <LegalSection title="5. Who can see your information">
        <ul>
          <li><strong>Church office administrators</strong> can see and manage the directory.</li>
          <li><strong>Volunteers</strong> see only the areas the office has assigned them (for example, attendance check-in).</li>
          <li><strong>Members</strong> see their own profile and household, events and groups they belong to, and their own requests.</li>
          <li>Prayer requests are visible only to you and to church leaders who reply.</li>
        </ul>
      </LegalSection>

      <LegalSection title="6. Where it is stored and how it is protected">
        <p>
          Data is stored on Amazon Web Services (Asia Pacific – Mumbai region by default) using encrypted connections (HTTPS). One-time sign-in
          codes are stored only as a secure hash and expire after a few minutes. Sign-in codes are delivered by Amazon SNS (text message) or Amazon SES (email). Baptism certificates are stored privately and can only be downloaded by signed-in authorised users.
          Access is role-based, and sessions end automatically when an account is deactivated or its role changes.
        </p>
      </LegalSection>

      <LegalSection title="7. How long we keep it">
        <p>
          We keep your information while you are part of the church community. When you ask to be removed, or leave the church, the office
          deletes your record and any linked login; attendance history may be kept in anonymous totals. Backups are overwritten on their
          normal cycle.
        </p>
      </LegalSection>

      <LegalSection title="8. Your rights">
        <p>
          You can ask to see, correct, update or delete your information, withdraw consent, or nominate someone to act for you. Members can
          edit basic details on their Profile page. For anything else, contact the church office. See{" "}
          <Link to="/data-protection" className="font-medium text-primary underline-offset-4 hover:underline">Data Protection</Link> for details.
        </p>
      </LegalSection>

      <LegalSection title="9. Changes to this policy">
        <p>We may update this policy. The "Last updated" date above shows the latest version.</p>
      </LegalSection>

      <LegalSection title="10. Contact">
        <ContactBlock />
      </LegalSection>
    </LegalLayout>
  );
}
