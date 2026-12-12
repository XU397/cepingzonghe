import React from 'react';
import { useG7BunContext } from '../context/G7BunContext';
import type { PageId } from '../mapping';
import { useTracePageStart } from '../trace/useTracePageStart';
import s from '../styles/Inquiry.module.css';
import child from '@/assets/images/xiaomingT.png';
import mom from '@/assets/images/mamaT.png';
import {
  DeclarationInstructionText,
  useBunDeclarationInstance,
} from '../declarative/BunAssemblyPage';
const pageId = 'page_04_transition';
const Page05HypothesisFocus: React.FC = () => {
  const { getPagePrefix } = useG7BunContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  useTracePageStart({
    pageId: 'Page_10_Hypothesis_Focus' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: { initial_state: {} },
  });
  const narrative = useBunDeclarationInstance(pageId, 'inst_hypothesis_narrative')?.content;
  const [intro, guess] = narrative?.body.split('|') ?? [];
  const people = [
    useBunDeclarationInstance(pageId, 'inst_card_mama')?.content,
    useBunDeclarationInstance(pageId, 'inst_card_xiaoming')?.content,
  ];
  const conditions = people.map(
    person => person?.body.split('|').map(line => line.split('：')) ?? []
  );
  return (
    <main className={[s.page, s.centered].join(' ')}>
      <section className={[s.paper, s.guess].join(' ')}>
        <h2>{narrative?.title}</h2>
        <p>{intro}</p>
        <table className={s.comparison} aria-label="发酵条件对比">
          <thead>
            <tr>
              <th scope="col">发酵条件</th>
              {people.map((person, i) => (
                <th key={person?.title} scope="col">
                  <img src={[mom, child][i]} alt="" />
                  {person?.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {conditions[0].map(([label], i) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {conditions.map((values, k) => (
                  <td key={k}>{values[i][1]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className={s.callout}>
          <b>小明的猜想</b>
          {guess}
        </p>
        <p>
          <DeclarationInstructionText standardPageId={pageId} fieldId="hypothesis_closing_bun" />
        </p>
      </section>
    </main>
  );
};

export default Page05HypothesisFocus;
