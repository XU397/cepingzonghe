import React from 'react';
import { useAssemblyPage } from '@shared/assembly/runtime/AssemblyPageProvider';
import {
  DeclarativeContent,
  DeclarativeTimelinePlanBoard,
} from '@shared/components/interactive';
import type { InstanceDeclaration } from '@shared/assembly/types';

/**
 * 时间线代表页页面体：按声明逐实例渲染。
 * 两套方案 = 两个 timeline_plan 实例，各自装载共享时间线编排板，
 * 状态互不串用；页面不做任何提交/页码/前缀处理，全部交给 Frame 与提交层。
 */
export default function TimelineRepresentativeBody({
  disabled = false,
}: {
  /** 提交等待窗口锁定（HCI-CP-03 F3）：禁用期间编排板只读 */
  disabled?: boolean;
}) {
  const { pageDeclaration } = useAssemblyPage();

  const renderInstance = (instance: InstanceDeclaration) => {
    if (instance.componentId === 'hci.content.block') {
      return <DeclarativeContent key={instance.instanceId} instance={instance} />;
    }
    if (instance.componentId === 'hci.timeline.plan_board') {
      return (
        <DeclarativeTimelinePlanBoard
          key={instance.instanceId}
          instance={instance}
          disabled={disabled}
        />
      );
    }
    return null;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, width: '100%' }}>
      <h2 style={{ margin: 0, fontSize: 18 }}>{pageDeclaration.title}</h2>
      {pageDeclaration.instances.map(renderInstance)}
    </div>
  );
}
