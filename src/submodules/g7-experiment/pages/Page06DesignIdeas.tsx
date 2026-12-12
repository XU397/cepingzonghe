import React from 'react';
import { useG7BunContext } from '../context/G7BunContext';
import type { PageId } from '../mapping';
import { useTracePageStart } from '../trace/useTracePageStart';
import s from '../styles/Inquiry.module.css';
import risenDough from '../assets/risen-dough.webp';
import {
  BunAssemblyProvider,
  DeclarativeSlot,
  useBunDeclarationInstance,
} from '../declarative/BunAssemblyPage';
const pageId = 'page_05_plan_generation';
const ideaIds = ['inst_input_idea_1', 'inst_input_idea_2', 'inst_input_idea_3'];

const Page06DesignIdeas: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7BunContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'Page_11_Solution_Design_Measurement_Ideas' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: { initial_state: {} },
  });
  const prompt = useBunDeclarationInstance(pageId, 'inst_design_instruction')?.content;
  const [intro, instruction] = prompt?.body.split('|') ?? [];
  return (
    <BunAssemblyProvider
      standardPageId={pageId}
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={(answerKey, value) => collectAnswer({ targetElement: answerKey, value })}
    >
      <main className={[s.page, s.centered].join(' ')}>
        <div className={[s.paper, s.prompt].join(' ')}>
          <div>
            <h1>{prompt?.title}</h1>
            <p>{intro}</p>
            <p>
              {instruction?.split(/(三种测量方法)/).map((part, i) =>
                i % 2 ? (
                  <strong key={i} className={s.emphasis}>
                    {part}
                  </strong>
                ) : (
                  part
                )
              )}
            </p>
          </div>
          <figure>
            <img
              data-testid="design-material-after"
              src={risenDough}
              alt="面团在碗中膨起，表面略高于碗沿"
            />
            <figcaption>发酵后的面团</figcaption>
          </figure>
        </div>
        <div className={s.three}>
          {ideaIds.map((id, i) => (
            <section className={[s.paper, s.idea, s.field].join(' ')} key={id}>
              <strong>
                <label htmlFor={id}>想法 {i + 1}</label>
              </strong>
              <DeclarativeSlot standardPageId={pageId} instanceId={id} />
            </section>
          ))}
        </div>
      </main>
    </BunAssemblyProvider>
  );
};

export default Page06DesignIdeas;
