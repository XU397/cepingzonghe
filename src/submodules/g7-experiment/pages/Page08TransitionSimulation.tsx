import React from 'react';
import { useG7BunContext } from '../context/G7BunContext';
import type { PageId } from '../mapping';
import { useTracePageStart } from '../trace/useTracePageStart';
import s from '../styles/Inquiry.module.css';
import child from '@/assets/images/xiaomingT.png';
import { glass, updateGlass } from '../components/glass';
import { INITIAL_VOLUME_ML } from '../models/bunFermentationModel';
import {
  DeclarationInstructionText,
  useBunDeclarationInstance,
} from '../declarative/BunAssemblyPage';
const pageId = 'page_07_experiment_intro';
const sample = glass(0, 'intro');
const Page08TransitionSimulation: React.FC = () => {
  const { getPagePrefix } = useG7BunContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  useTracePageStart({
    pageId: 'Page_13_Transition_To_Simulation' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: { initial_state: {} },
  });
  const narrative = useBunDeclarationInstance(pageId, 'inst_intro_narrative')?.content;
  const ref = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    const svg = ref.current?.querySelector('svg');
    if (svg) updateGlass(svg, INITIAL_VOLUME_ML);
  }, []);
  return (
    <main className={[s.page, s.centered].join(' ')}>
      <section className={[s.paper, s.prepare].join(' ')}>
        <div ref={ref} className={s.sample} dangerouslySetInnerHTML={{ __html: sample }} />
        <article>
          <h2>{narrative?.title}</h2>
          <div className={s.quote}>
            <img alt="小明" src={child} />
            <p>
              <DeclarationInstructionText
                standardPageId={pageId}
                fieldId="experiment_intro_bubble_bun"
              />
            </p>
          </div>
          <p>{narrative?.body}</p>
        </article>
      </section>
    </main>
  );
};

export default Page08TransitionSimulation;
