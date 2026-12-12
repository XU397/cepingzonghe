import InquirySession from './InquirySession';
import { draftScope } from './recovery';
import type { ShortInquiryProps } from './types';

export default function ShortInquiryAssessment(props: ShortInquiryProps) {
  return <InquirySession key={draftScope(props)} {...props} />;
}
