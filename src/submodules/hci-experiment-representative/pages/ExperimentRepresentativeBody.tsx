import React from 'react';
import { useAssemblyPage } from '@shared/assembly/runtime/AssemblyPageProvider';
import { DeclarativeContent } from '@shared/components/interactive';
import { DeclarativeExperimentPanel } from '@shared/components/interactive';
import type { InstanceDeclaration } from '@shared/assembly/types';
import { resolveExperimentModel } from '../models';

/**
 * 实验代表页页面体：按声明逐实例渲染。
 * 实验实例通过模型目录解析任务模型后交给共享实验流程；
 * 页面不做任何提交/页码/前缀处理，全部交给 Frame 与提交层。
 */
export default function ExperimentRepresentativeBody() {
  const { pageDeclaration } = useAssemblyPage();

  const renderInstance = (instance: InstanceDeclaration) => {
    if (instance.componentId === 'hci.content.block') {
      return <DeclarativeContent key={instance.instanceId} instance={instance} />;
    }
    if (instance.componentId === 'hci.experiment.simulation') {
      const modelRef = instance.experimentModel!;
      return (
        <DeclarativeExperimentPanel
          key={instance.instanceId}
          instance={instance}
          experiment={resolveExperimentModel(modelRef.modelId)}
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
