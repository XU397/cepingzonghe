import type { SubmoduleProps } from '@shared/types/flow';
import ShortInquiryAssessment from '@shared/shortInquiry/ShortInquiryAssessment';
import artifacts from './generated/task-contract-artifacts.json';
import fieldRegistry from './generated/field-registry.json';
import contentRegistry from './generated/content-registry.json';
import { task } from './task';

export default function Assessment(props: SubmoduleProps) {
  return (
    <ShortInquiryAssessment
      {...props}
      task={task}
      artifacts={artifacts}
      fieldRegistry={fieldRegistry}
      contentRegistry={contentRegistry}
    />
  );
}
