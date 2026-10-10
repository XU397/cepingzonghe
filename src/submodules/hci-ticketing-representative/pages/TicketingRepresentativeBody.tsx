import React from 'react';
import { useAssemblyPage } from '@shared/assembly/runtime/AssemblyPageProvider';
import {
  DeclarativeContent,
  DeclarativeConditionFilter,
  DeclarativePricingKeyboard,
  DeclarativeRouteMap,
} from '@shared/components/interactive';
import type { InstanceDeclaration } from '@shared/assembly/types';

/**
 * 购票代表页页面体：按声明逐实例渲染三个公共机制。
 * 地图路线 / 条件筛选（两实例）/ 计价键盘各自独立装载共享组件，
 * 状态互不串用；页面不做任何提交/页码/前缀处理，全部交给 Frame 与提交层。
 */
export default function TicketingRepresentativeBody({
  disabled = false,
}: {
  /** 提交等待窗口锁定（HCI-CP-04 沿用 CP-03 F3 模式）：禁用期间机制只读 */
  disabled?: boolean;
}) {
  const { pageDeclaration } = useAssemblyPage();

  const renderInstance = (instance: InstanceDeclaration) => {
    if (instance.componentId === 'hci.content.block') {
      return <DeclarativeContent key={instance.instanceId} instance={instance} />;
    }
    if (instance.componentId === 'hci.map.route') {
      return (
        <DeclarativeRouteMap key={instance.instanceId} instance={instance} disabled={disabled} />
      );
    }
    if (instance.componentId === 'hci.filter.condition') {
      return (
        <DeclarativeConditionFilter
          key={instance.instanceId}
          instance={instance}
          disabled={disabled}
        />
      );
    }
    if (instance.componentId === 'hci.pricing.keyboard') {
      return (
        <DeclarativePricingKeyboard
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
