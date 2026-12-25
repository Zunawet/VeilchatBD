import { TextPage } from '@/components/TextPage';
import { TERMS } from '@/data/legal';

/** Frame: Term of Service_2. */
export default function TermsScreen() {
  return <TextPage title="Term of Service" paragraphs={TERMS} />;
}
