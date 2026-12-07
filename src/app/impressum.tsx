import { LegalPage } from '../components/LegalPage';
import { imprint, missingOperatorFields } from '../legal/content';
import { OPERATOR } from '../legal/operator';

export default function ImprintScreen() {
  return <LegalPage doc={imprint(OPERATOR)} missing={missingOperatorFields(OPERATOR)} />;
}
