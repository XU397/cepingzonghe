import React from 'react';
import ShortInquiryAssessment from '@shared/shortInquiry/ShortInquiryAssessment';
import type { SubmoduleProps } from '@shared/types/flow';
import artifacts from './generated/task-contract-artifacts.json';
import fieldRegistry from './generated/field-registry.json';
import contentRegistry from './generated/content-registry.json';
import { task } from './task';

export default function DroneAssessment(props: SubmoduleProps) {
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
