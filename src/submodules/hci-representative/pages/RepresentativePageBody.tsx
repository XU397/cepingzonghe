import React from 'react';
import { useAssemblyPage } from '@shared/assembly/runtime/AssemblyPageProvider';
import {
  DeclarativeContent,
  DeclarativeMultiChoice,
  DeclarativeSingleChoice,
  DeclarativeTextInput,
} from '@shared/components/interactive';
import type { InstanceDeclaration } from '@shared/assembly/types';

/**
 * 代表页页面体：按声明逐实例渲染公共组件。
 * 页面不做任何提交/页码/前缀处理，全部交给 Frame 与提交层。
 */
const INSTANCE_COMPONENT_BY_KIND: Record<
  string,
  React.ComponentType<{ instance: InstanceDeclaration }>
> = {
  content: DeclarativeContent,
  single_choice: DeclarativeSingleChoice,
  multi_choice: DeclarativeMultiChoice,
  text_input: DeclarativeTextInput,
};

export default function RepresentativePageBody() {
  const { pageDeclaration } = useAssemblyPage();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, width: '100%' }}>
      <h2 style={{ margin: 0, fontSize: 18 }}>{pageDeclaration.title}</h2>
      {pageDeclaration.instances.map(instance => {
        const Component = INSTANCE_COMPONENT_BY_KIND[
          instance.componentId === 'hci.content.block'
            ? 'content'
            : instance.componentId === 'hci.choice.single'
              ? 'single_choice'
              : instance.componentId === 'hci.choice.multi'
                ? 'multi_choice'
                : 'text_input'
        ];
        if (!Component) {
          return null;
        }
        return <Component key={instance.instanceId} instance={instance} />;
      })}
    </div>
  );
}
