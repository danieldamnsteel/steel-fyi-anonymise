import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const nlp = require('./compromise.cjs');
import { createEngine } from '../public/js/engine.js';
const eng = createEngine({ nlp });
const text = `From: "Priya Raman" <priya.raman@northwind-analytics.co.uk>
To: Tom Whitaker <t.whitaker@brightwater.com>
Subject: Audit at Northwind Analytics Ltd (NWA)

Hi Tom,

As discussed with Priya at Northwind Analytics Ltd (NWA), the audit is booked for 12 January. PRaman will send the evidence.
Mrs Kowalczyk from HR said Brightwell Analytics and Corvane are sub-processors. Raman's team uses AWS and Slack.
Call me on 07700 900123 or +44 (0)161 496 0000. Office: 9 Silk Street, Glossop, SK13 8QQ.
NI: QQ 12 34 56 C. Card 4111 1111 1111 1111. Server 10.0.4.17. Password: Hunter2!x
See https://www.linkedin.com/in/priya-raman-123 and northwind-analytics.co.uk. Mark Green approved; Mark said fine.
Siobhan O'Neill (CTO) and Dr. Oluwaseun Adeyemi attended.

Kind regards,
Tom Whitaker
Head of IT, Brightwater Group`;
const docs = [{ name: 'a.txt', segments: [{ id: 1, text, where: 'Body', mode: 'full' }] }];
const ents = eng.detect(docs, {});
for (const e of ents) console.log(e.on ? '+' : '-', e.category.padEnd(8), JSON.stringify(e.value), e.count, e.sources.join(','));
for (const mode of ['pseudonym', 'label']) {
  const plan = eng.makePlan(ents, { mode, corpusWords: eng.corpusWords(docs) });
  const out = plan.apply(text);
  console.log('\n=====', mode, '\n' + out.text);
  const issues = eng.leakCheck([{ name: 'a.txt', segments: [{ text: out.text, where: 'Body', mode: 'full' }] }], ents, plan);
  console.log('ISSUES', issues.map((i) => `${i.kind}:${i.value}`));
}
