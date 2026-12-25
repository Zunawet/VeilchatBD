import { TextPage } from '@/components/TextPage';
import { PRIVACY } from '@/data/legal';

/** Frame: Privacy Policy. */
export default function PrivacyScreen() {
  return <TextPage title="Privacy Policy" paragraphs={PRIVACY} />;
}
