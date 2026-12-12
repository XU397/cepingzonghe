import React, { useState, useRef } from 'react';
import { useG7BunContext } from '../context/G7BunContext';
import type { PageId } from '../mapping';
import { useTracePageStart } from '../trace/useTracePageStart';
import s from '../styles/Inquiry.module.css';
import {
  BunAssemblyProvider,
  DeclarativeSlot,
  useBunDeclarationInstance,
} from '../declarative/BunAssemblyPage';
import { getDeclarationPageByStandardPageId } from '../declaration';
import BunDialog from '../components/BunDialog';
import { FileIcon, Material } from '../components/Materials';

const pageId = 'page_03_factor_selection';
// 资料在声明和行为记录中分别使用内容 ID 和原入口 ID。
const instances = getDeclarationPageByStandardPageId(pageId)?.instances;
const resources = ['process', 'principle', 'techniques', 'discussion', 'yeastDosage'].map(
  (id, index) => {
    const fieldId = 'resource_card_' + (id === 'yeastDosage' ? 'yeast_dosage' : id);
    const file = instances?.find(item => item.fieldId === fieldId)?.content;
    if (!file?.title) throw new Error('缺少资料 ' + fieldId);
    const traceTitle =
      id === 'principle' ? '面团发酵原理' : id === 'yeastDosage' ? '酵母粉用量说明' : file.title;
    return { id, index, fieldId, file, title: file.title, traceTitle };
  }
);
type Resource = (typeof resources)[number];

const Page04MaterialReading: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7BunContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'Page_04_Material_Reading_Factor_Selection' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: { initial_state: {} },
  });
  const [opened, setOpened] = useState<Resource | null>(null);
  const [seen, setSeen] = useState<Set<string>>(() => new Set());
  const openedAt = useRef(0);
  const instruction =
    useBunDeclarationInstance(pageId, 'inst_reading_instruction')?.content?.body ?? '';
  const [guide, selection] = instruction.split('单击');
  const field = useBunDeclarationInstance(pageId, 'inst_factor_selection');

  function open(item: Resource) {
    setOpened(item);
    setSeen(previous => new Set(previous).add(item.id));
    openedAt.current = Date.now();
    traceLogger?.openModal(item.fieldId, {
      source: 'material_card',
      source_ui_id: item.id,
      title: item.traceTitle,
    });
  }
  function close() {
    if (!opened) return;
    traceLogger?.closeModal(opened.fieldId, Date.now() - openedAt.current, {
      source: 'material_card',
      source_ui_id: opened.id,
    });
    setOpened(null);
  }
  return (
    <BunAssemblyProvider
      standardPageId={pageId}
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={(answerKey, value) => collectAnswer({ targetElement: answerKey, value })}
    >
      <main className={[s.page, s.readingPage].join(' ')}>
        <h1>蒸馒头 · 资料阅读</h1>
        <div className={[s.split, s.research].join(' ')}>
          <section className={[s.paper, s.library].join(' ')}>
            <h2>资料中心</h2>
            {resources.map(item => (
              <button
                className={s.file}
                type="button"
                aria-haspopup="dialog"
                key={item.id}
                onClick={() => open(item)}
              >
                <FileIcon kind={item.index} />
                {item.title}
                {seen.has(item.id) && <small>已读</small>}
                <svg width="18" height="20" viewBox="0 0 18 20" aria-hidden="true">
                  <path
                    d="M6 4l6 6-6 6"
                    stroke="currentColor"
                    fill="none"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            ))}
          </section>
          <section className={[s.paper, s.factors].join(' ')}>
            <p className={s.readPrompt}>
              {guide
                .split(/(请点击并查看资料)/)
                .map((part, i) => (i === 1 ? <strong key={i}>{part}</strong> : part))}
            </p>
            <h2 aria-hidden="true">
              {field?.questionText}
              {field?.required && <b aria-label="必答">*</b>}
            </h2>
            {selection && <p className={s.choiceTip}>单击{selection}</p>}

            <DeclarativeSlot standardPageId={pageId} instanceId="inst_factor_selection" />
          </section>
          {opened && (
            <BunDialog reading title={opened.title} close={close}>
              <Material file={opened.file} index={opened.index} />
            </BunDialog>
          )}
        </div>
      </main>
    </BunAssemblyProvider>
  );
};

export default Page04MaterialReading;
