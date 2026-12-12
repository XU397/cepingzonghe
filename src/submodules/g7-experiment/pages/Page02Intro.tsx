import React from 'react';
import { useG7BunContext } from '../context/G7BunContext';
import type { PageId } from '../mapping';
import { useTracePageStart } from '../trace/useTracePageStart';
import s from '../styles/Inquiry.module.css';
import { Steamer } from '../components/Artwork';
import { useBunDeclarationInstance } from '../declarative/BunAssemblyPage';

const Page02Intro: React.FC = () => {
  const { getPagePrefix } = useG7BunContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  useTracePageStart({
    pageId: 'Page_02_Introduction' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: { initial_state: {} },
  });
  const story = useBunDeclarationInstance('page_01_intro', 'inst_intro_content')?.content;
  return (
    <main className={[s.page, s.centered].join(' ')}>
      <section className={[s.paper, s.story].join(' ')}>
        <article>
          <div className={s.eyebrow}>周末 · 小明家的厨房</div>
          <h1>{story?.title}</h1>
          {story?.body.split('|').map(line => (
            <p key={line}>{line}</p>
          ))}
        </article>
        <Steamer />
      </section>
    </main>
  );
};

export default Page02Intro;
