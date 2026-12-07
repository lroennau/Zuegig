import { LegalPage } from '../components/LegalPage';
import { missingOperatorFields, privacyPolicy } from '../legal/content';
import { LEGAL_SETTINGS, OPERATOR } from '../legal/operator';

export default function PrivacyScreen() {
  return <LegalPage doc={privacyPolicy(OPERATOR, LEGAL_SETTINGS)} missing={missingOperatorFields(OPERATOR)} />;
}
