import React from 'react';
import { useG7BunContext } from '../context/G7BunContext';
import type { PageId } from '../mapping';
import { useTracePageStart } from '../trace/useTracePageStart';
import s from '../styles/Inquiry.module.css';
import FamilyChat from '../components/FamilyChat';
import {
  BunAssemblyProvider,
  DeclarativeSlot,
  useBunDeclarationInstance,
} from '../declarative/BunAssemblyPage';
const pageId = 'page_02_question_generation';
const Page03DialogueQuestion: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7BunContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'Page_03_Dialogue_Question' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: { initial_state: {} },
  });
  const dialogue = useBunDeclarationInstance(pageId, 'inst_chat_dialogue')?.content;
  const question = useBunDeclarationInstance(pageId, 'inst_input_question_1');
  return (
    <BunAssemblyProvider
      standardPageId={pageId}
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={(answerKey, value) => collectAnswer({ targetElement: answerKey, value })}
    >
      <main className={[s.page, s.centered].join(' ')}>
        <div className={[s.split, s.dialogue].join(' ')}>
          {dialogue && <FamilyChat content={dialogue} />}
          <section className={[s.paper, s.write].join(' ')}>
            <h1>提出科学问题</h1>
            <p data-testid="question-text-from-declaration">{question?.questionText}</p>
            <DeclarativeSlot standardPageId={pageId} instanceId="inst_input_question_1" />
          </section>
        </div>
      </main>
    </BunAssemblyProvider>
  );
};

export default Page03DialogueQuestion;
