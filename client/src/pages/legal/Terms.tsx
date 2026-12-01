import { Link } from "react-router-dom";
import { ContactBlock, LegalLayout, LegalSection } from "./LegalLayout";
import { useLegalInfo } from "./legalInfo";

export default function Terms() {
  const { churchName } = useLegalInfo();
  return (
    <LegalLayout title="Terms of Use" intro={`These terms apply to everyone who uses the ${churchName} portal. By signing in you agree to them.`}>
      <LegalSection title="1. Who can use the portal">
        <p>
          Accounts are created by the church office for members, volunteers and staff. Your account is personal: never share a sign-in code or
          let others use your login. Children use the portal only through a parent or guardian.
        </p>
      </LegalSection>

      <LegalSection title="2. Keeping your account safe">
        <ul>
          <li>Never share a one-time sign-in code. The church office will never ask you for one.</li>
          <li>Sign out on shared devices; signing out also stops notifications on that device.</li>
          <li>Tell the church office straight away if you think someone else has used your account.</li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Acceptable use">
        <p>Please use the portal respectfully and only for church purposes. You must not:</p>
        <ul>
          <li>post anything unlawful, hurtful, discriminatory or misleading in requests, notes or uploads;</li>
          <li>copy, export or share other people's details outside your church role;</li>
          <li>try to access areas you have not been given, or interfere with the portal's security.</li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Volunteers and staff">
        <p>
          Volunteers and staff may see other people's information to serve the church. Treat it as confidential, use it only for the task
          you have been given, and never keep copies on personal devices or messaging apps.
        </p>
      </LegalSection>

      <LegalSection title="5. Content you provide">
        <p>
          You are responsible for the accuracy of what you submit. Photos and documents must be yours or shared with permission. The church
          may edit or remove content that breaks these terms.
        </p>
      </LegalSection>

      <LegalSection title="6. Availability">
        <p>
          We work to keep the portal available but cannot promise it will always be uninterrupted or error-free. Important church notices
          are also shared through usual church channels.
        </p>
      </LegalSection>

      <LegalSection title="7. Suspension">
        <p>The church office may deactivate an account that is misused or no longer needed.</p>
      </LegalSection>

      <LegalSection title="8. Privacy">
        <p>
          How we handle personal information is explained in our{" "}
          <Link to="/privacy" className="font-medium text-primary underline-offset-4 hover:underline">Privacy Policy</Link> and{" "}
          <Link to="/data-protection" className="font-medium text-primary underline-offset-4 hover:underline">Data Protection</Link> notice.
        </p>
      </LegalSection>

      <LegalSection title="9. Governing law">
        <p>These terms are governed by the laws of India. We may update them; continued use means you accept the latest version.</p>
      </LegalSection>

      <LegalSection title="10. Contact">
        <ContactBlock />
      </LegalSection>
    </LegalLayout>
  );
}
