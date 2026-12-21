// False-positive check: generic security-policy text that should produce
// very few ticked items. Only "Priya Raman", "Lynda", "Andrew", "Mark Green" (people)
// and "Kestrelford" (a town) and "Brightwater Group Ltd" should be on.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const nlp = require('./compromise.cjs');
import { createEngine } from '../public/js/engine.js';
const eng = createEngine({ nlp });
const text = `Information Security Policy
Prepared by: Priya Raman

I'm the owner of this policy. I've reviewed it and I'd say we're in good shape. You're expected to read it.
Devices are enrolled in Microsoft Intune and identities live in Microsoft Entra. Admin accounts use a Yubikey.
We follow NIST Incident Response guidance and NCSC Cyber Insurance guidance. Our insurer is Hiscox Insurance Company.
Information Systems are covered by Computer Security Log Management and Patch Management. Cyber Insurance is renewed yearly.
Our offices are in Kestrelford, Queensland, Australia. The network Boundary is protected. Security is everyone's job.
VMs, DBs, DCs, IPs, OTPs, OSes and RBACs are reviewed. iPads are managed. Tech and Comms teams own Geo restrictions.
Logs go to Wazuh and Lansweeper. Firewalls run pfSense and WatchGuard. Backups go to Acronis and NinjaOne.
Email is filtered by Proofpoint. Endpoints use CrowdStrike and MDfE. SecOps reviews Tenable and Nessus output.
Monitoring uses Datto. ITSM tickets track MTTR. The SDLC follows HIPAA where needed. Code lives on Github. VMWare hosts run Zen.
Keep software Up-to-date. Infrastructure is reviewed. Staff must not paste data into ChatGPT.
Page 1 of NUMPAGES
Lynda Findings: none raised. Andrew How to report: email the team. Mark Green approved it.
Brightwater Group Ltd is our parent company.`;
const docs = [{ name: 'a.txt', segments: [{ id: 1, text, where: 'Body', mode: 'full' }] }];
const ents = eng.detect(docs, {});
const on = ents.filter((e) => e.on), off = ents.filter((e) => !e.on);
console.log('ON  (' + on.length + '):', on.map((e) => `${e.category}:${e.value}`).join(' | '));
console.log('OFF (' + off.length + '):', off.map((e) => `${e.category}:${e.value}`).join(' | '));
