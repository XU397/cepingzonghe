import React from 'react';
import { useG7BunContext } from '../context/G7BunContext';
import type { PageId } from '../mapping';
import { useTracePageStart } from '../trace/useTracePageStart';
import s from '../styles/Inquiry.module.css';
import {
  BunAssemblyProvider,
  DeclarativeSlot,
  DeclarationInstructionText,
  useBunDeclarationInstance,
} from '../declarative/BunAssemblyPage';
import BunDialog from '../components/BunDialog';
import MethodFigure from '../components/MethodFigure';

const pageId = 'page_06_method_evaluation';
const MethodCard = ({ index }: { index: number }) => {
  const [zoomed, setZoomed] = React.useState(false);
  const content = useBunDeclarationInstance(pageId, 'inst_method_card_' + (index + 1))?.content;
  if (!content?.title) return null;
  return (
    <section className={s.paper}>
      <h2>{content.title}</h2>
      <p>{content.body}</p>
      <button
        type="button"
        className={s.photo}
        aria-label={'放大' + content.title}
        aria-haspopup="dialog"
        onClick={() => setZoomed(true)}
      >
        <MethodFigure index={index} />
        <svg
          className={s.magnifier}
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <circle cx="10" cy="10" r="7" />
          <path d="M15.2 15.2 21 21M10 7v6m-3-3h6" />
        </svg>
      </button>

      {['advantage', 'disadvantage'].map((kind, j) => {
        const id = 'inst_method_' + (index + 1) + '_' + kind;
        return (
          <div key={id} className={s.field}>
            <strong>
              <label htmlFor={id}>{j === 0 ? '优点' : '缺点'}</label>
            </strong>
            <DeclarativeSlot standardPageId={pageId} instanceId={id} />
          </div>
        );
      })}
      {zoomed && (
        <BunDialog title={content.title} close={() => setZoomed(false)}>
          <MethodFigure index={index} />
        </BunDialog>
      )}
    </section>
  );
};
const Page07Evaluation: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7BunContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'Page_12_Solution_Evaluation_Measurement_Critique' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: { initial_state: {} },
  });
  return (
    <BunAssemblyProvider
      standardPageId={pageId}
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={(answerKey, value) => collectAnswer({ targetElement: answerKey, value })}
    >
      <main className={[s.page, s.evaluation].join(' ')}>
        <h1>评价三种测量方法</h1>
        <p className={s.methodPrompt}>
          <DeclarationInstructionText
            standardPageId={pageId}
            fieldId="evaluation_instruction_bun"
          />
        </p>
        <div className={[s.three, s.methods].join(' ')}>
          {[0, 1, 2].map(index => (
            <MethodCard key={index} index={index} />
          ))}
        </div>
      </main>
    </BunAssemblyProvider>
  );
};

export default Page07Evaluation;
