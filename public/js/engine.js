// Anonymiser engine: finds personal and corporate data, builds consistent
// pseudonyms, applies them, and re-scans the output for anything left.
// Pure JavaScript, no network, no storage. Runs in the browser and in Node.
import WORDS_STR from './words.js?v=20261221f';

/* ------------------------------------------------------------------ */
/* Word lists                                                          */
/* ------------------------------------------------------------------ */

const WORDS = new Set(WORDS_STR.split(' '));
const EXTRA_WORDS = `cybersecurity cyber onboarding offboarding ransomware phishing malware spyware infosec
devops devsecops sysadmin dataset datasets backend frontend middleware runbook runbooks playbook playbooks
pentest pentests pentesting webinar webinars inbox inboxes login logins logout signup username usernames
email emails emailed emailing ecommerce fintech healthtech proptech edtech insurtech regtech saas
smartphone smartphones laptop laptops chatbot chatbots blockchain crypto cryptocurrency metadata
geolocation subprocessor subprocessors timestamp timestamps checklist checklists workflow workflows
stakeholder stakeholders roadmap roadmaps scalable scalability endpoint endpoints firewall firewalls
whitelist blacklist allowlist denylist hotfix hotfixes changelog changelogs repo repos codebase
microservice microservices serverless kubernetes containerised containerized virtualisation
virtualization deliverable deliverables offsite onsite hybrid remote async multifactor passwordless
passkey passkeys encryption decrypt decrypted pseudonymise pseudonymised pseudonymisation anonymise
anonymised anonymisation anonymize anonymized anonymization redact redacted redaction auditee auditees
nonconformity nonconformities nonconformance subcontractor subcontractors outsourced vendor vendors
annex appendix appendices clause clauses subclause organisation organisations organisational
programme programmes cheque cheques colour colours favour favourite centre centres licence licences
whilst amongst appdata roaming localappdata programdata dotm dotx docm xlsm
admin admins tech techs comms geo infra ops secops devsecops itops sysops netops finops mlops dataops
infosec opsec appsec netsec cloudsec soc noc helpdesk servicedesk uptime downtime failover backup backups
zen hotdesk wfh hybrid offboard onboard upskill reskill rollout rollouts signoff sign-off`.split(/\s+/);
for (const w of EXTRA_WORDS) WORDS.add(w);
const EXTRA_SET = new Set(EXTRA_WORDS);

const MONTHS = 'january february march april may june july august september october november december jan feb mar apr jun jul aug sep sept oct nov dec'.split(' ');
const DAYS = 'monday tuesday wednesday thursday friday saturday sunday mon tue tues wed thu thur thurs fri sat sun'.split(' ');
const TITLES = 'mr mrs ms miss mx dr prof professor sir dame lord lady rev revd reverend cllr councillor judge capt captain hon'.split(' ');
const STOP = new Set([
  ...MONTHS, ...DAYS, ...TITLES,
  'hi', 'hello', 'hey', 'dear', 're', 'fw', 'fwd', 'cc', 'bcc', 'ps', 'pps', 'no', 'ref', 'fig', 'etc', 'eg', 'ie', 'nb',
  'ok', 'okay', 'yes', 'thanks', 'regards', 'cheers', 'best', 'kind', 'warm', 'many', 'sincerely', 'faithfully',
  'ltd', 'limited', 'plc', 'llp', 'llc', 'inc', 'corp', 'gmbh', 'pty', 'bv', 'nv', 'sa', 'sas', 'ag',
  'england', 'scotland', 'wales', 'ireland', 'britain', 'british', 'english', 'scottish', 'welsh', 'irish',
  'europe', 'european', 'america', 'american', 'americas', 'africa', 'african', 'asia', 'asian', 'australia',
  'australian', 'canada', 'canadian', 'france', 'french', 'germany', 'german', 'spain', 'spanish', 'italy',
  'italian', 'netherlands', 'dutch', 'belgium', 'belgian', 'switzerland', 'swiss', 'sweden', 'swedish',
  'norway', 'norwegian', 'denmark', 'danish', 'finland', 'finnish', 'poland', 'polish', 'portugal',
  'portuguese', 'austria', 'austrian', 'greece', 'greek', 'india', 'indian', 'china', 'chinese', 'japan',
  'japanese', 'korea', 'korean', 'singapore', 'brazil', 'brazilian', 'mexico', 'mexican', 'israel',
  'israeli', 'ukraine', 'ukrainian', 'russia', 'russian', 'turkey', 'turkish', 'emirates', 'uae', 'usa',
  'uk', 'eu', 'gb', 'us', 'nz', 'zealand', 'christmas', 'easter', 'brexit', 'covid', 'internet', 'web',
  'wifi', 'bluetooth', 'gmt', 'bst', 'utc', 'cet', 'est', 'pst', 'am', 'pm', 'page', 'appendix', 'annex',
  'section', 'chapter', 'part', 'table', 'figure', 'item', 'note', 'notes', 'version', 'draft', 'final',
]);

const ACRONYMS = new Set(`iso iec gdpr ukgdpr isms pims soc nist cis pci dss hipaa sox nis nis2 dora ico ncsc ceo cto cfo
ciso cio coo cmo cpo cro dpo hr it is mfa sso vpn api apis saas paas iaas aws gcp sla slas kpi kpis okr okrs raci rfp rfi
ddq ndas nda msa dpa ropa dpia dpias dsar dsars sar tls ssl https http dns ip lan wan url urls pdf csv xlsx docx pptx
byod mdm edr xdr siem asap fyi tbc tbd aob qa uat poc mvp eta eod cob bau ooo faq faqs fte ftes ltd plc llp vat paye
ni nhs hmrc dvla ons uk eu usa gmt utc bst sms otp pin pins id ids ssn iban bic swift ceo md ops sec devops ci cd
sdk ide os ios ram cpu gpu ssd hdd usb hdmi wifi lte isp msp mssp soc2 iso27001 cyber essentials ce ceplus pen
rbac abac iam pam mdr ndr waf ddos xss csrf sqli owasp cve cves cvss sast dast iast rasp sca sbom bcp drp bia rto rpo
mtpd cia ai ml llm llms gpt nlp ocr crm erp hris ats cms lms pos b2b b2c smb sme smes
itsm itil itam cmdb mttr mttd mtta mtbf sdlc sdl ssdlc vm db dc os ip otp ad aad gpo ou ldap saml oidc oauth scim
siem soar ztna zta sase casb dlp ueba ids ips ngfw utm nac pki hsm kms mde mdfe mdo mdi mdca asr eop atp
cspm cwpp cnapp iac ci/cd sso2 vdi rdp ssh sftp ftp smtp imap pop3 dkim dmarc spf bimi hsts csp cors
nis2 cra dsp iso9001 iso27701 iso42001 iso22301 soc1 hippa hitrust fedramp cmmc fips ccpa cpra pipeda lgpd
ncsc ce+ caf cyberessentials enisa cisa nsa fbi mitre attck nvd cwe kev epss ttps ioc iocs apt
numpages page pageref mergeformat mergefield hyperlink toc sectionpages docvariable filename createdate savedate
uk us rag kpi sop sops ism isp aup bcm bcms drp irp ir csirt cert sirt pir rca capa ncr ofi`.split(/\s+/));

// Well-known brands: found, but left alone unless the person ticks them.
const BRANDS = new Set(`microsoft google alphabet amazon aws azure apple meta facebook linkedin twitter x slack zoom
salesforce hubspot github gitlab bitbucket atlassian jira confluence okta auth0 cloudflare dropbox notion xero stripe paypal
shopify oracle sap ibm cisco intel nvidia adobe gmail outlook office windows macos ios android linux ubuntu debian redhat
drata vanta secureframe sprinto sharepoint onedrive whatsapp youtube instagram tiktok excel powerpoint chrome firefox
safari edge docker kubernetes terraform python javascript typescript java golang rust postgres postgresql mysql mongodb
redis supabase vercel netlify heroku digitalocean twilio sendgrid mailgun sentry datadog splunk crowdstrike sentinelone
sophos mimecast proofpoint knowbe4 intune entra jamf kandji 1password lastpass bitwarden dashlane claude chatgpt openai
anthropic gemini copilot wix squarespace wordpress mailchimp calendly docusign asana trello miro figma canva airtable
zendesk intercom freshdesk workday bamboohr hibob deel rippling gusto sage quickbooks revolut wise barclays hsbc lloyds
natwest santander monzo starling tide visa mastercard amex uber airbnb netflix spotify tesla bbc nhs hmrc gov teams
snowflake databricks bigquery looker tableau powerbi qualys tenable rapid7 nessus burp wireshark nmap metasploit
fortinet fortigate paloalto checkpoint zscaler netskope kaspersky mcafee norton bitdefender eset malwarebytes vmware
citrix servicenow pagerduty opsgenie statuspage grafana prometheus elastic kibana logstash ansible puppet chef jenkins
circleci travis vimeo loom webex gotomeeting ringcentral dialpad aircall gong chorus outreach salesloft apollo zoominfo
clearbit segment mixpanel amplitude hotjar optimizely contentful strapi sanity webflow godaddy namecheap ionos ovh hetzner
linode akamai fastly imperva incapsula
intune entra defender sentinel purview autopilot autopatch azuread exchange sharepointonline msteams onenote
yubikey yubikeys yubico duo authy authenticator pfsense wazuh graylog securityonion suricata zeek snort ossec
elasticsearch fleet paessler
arcticwolf darktrace huntress auvik blackpoint todyl coalfire vectra cybereason carbonblack trellix fireeye mandiant
cortex xsoar xdr elasticfleet tanium ninjaone ninjarmm datto kaseya connectwise atera n-able solarwinds manageengine
lansweeper snipeit prtg snipe-it freshservice jamfpro mosyle addigy hexnode sophoscentral bitlocker filevault
keeper nordpass nordvpn expressvpn tailscale zerotier wireguard openvpn twingate perimeter81 cato meraki
ubiquiti unifi aruba juniper opnsense zenarmor zenarmour sonicwall watchguard barracuda forcepoint symantec broadcom trendmicro webroot
acronis rubrik cohesity veeam backblaze commvault druva carbonite nakivo synology qnap netapp purestorage nutanix proxmox
hyperv hyper-v esxi vsphere vcenter citrixadc netscaler f5 nginx apache iis tomcat
ipad ipads iphone iphones macbook macbooks imac mac macs pixel chromebook chromebooks thinkpad surface
aig axa aviva allianz chubb hiscox beazley zurich travelers markel cfc coalition at-bay lloyd's
knowbe4 usecure culture-ai hoxhunt cyberready phished metacompliance ninjio
github githubs bitwarden vaultwarden hashicorp vault okta onelogin pingidentity jumpcloud cyberark beyondtrust
crowdstrikefalcon falcon s1 sentinelone singularity tenableio nessus openvas greenbone burpsuite zap owaspzap
detectify intruder probely acunetix invicti snyk dependabot sonarqube sonarcloud semgrep checkmarx veracode
chatgpt claude gemini copilot perplexity midjourney grammarly otter fireflies
gsuite workspace googleworkspace m365 o365 office365 microsoft365 azuredevops ado bamboo bitbucketpipelines
mimecast proofpoint abnormal ironscales avanan egress tessian cloudflareone zscalerinternet umbrella dnsfilter
vanta drata secureframe thoropass hyperproof onetrust tugboat`.split(/\s+/));

// Countries, states and provinces: too broad to identify anyone on their own.
const REGIONS = new Set(`alberta ontario quebec manitoba saskatchewan yukon nunavut labrador newfoundland
nova scotia brunswick prince edward island british columbia
alabama alaska arizona arkansas california colorado connecticut delaware florida georgia hawaii idaho illinois
indiana iowa kansas kentucky louisiana maine maryland massachusetts michigan minnesota mississippi missouri montana
nebraska nevada hampshire jersey mexico york carolina north south dakota ohio oklahoma oregon pennsylvania rhode
tennessee texas utah vermont virginia washington west wisconsin wyoming
queensland victoria tasmania new wales western territory capital northern
england scotland wales ireland canada usa america united states kingdom australia zealand europe`.split(/\s+/));

const FREE_MAIL = new Set(`gmail.com googlemail.com outlook.com hotmail.com hotmail.co.uk live.com live.co.uk msn.com
yahoo.com yahoo.co.uk ymail.com icloud.com me.com mac.com aol.com protonmail.com proton.me pm.me gmx.com gmx.co.uk
mail.com zoho.com btinternet.com sky.com virginmedia.com talktalk.net tiscali.co.uk ntlworld.com fastmail.com hey.com
tutanota.com yandex.com qq.com 163.com`.split(/\s+/));

const LEGAL_SUFFIX = ['limited', 'ltd', 'ltd.', 'plc', 'llp', 'llc', 'inc', 'inc.', 'incorporated', 'corp', 'corp.',
  'corporation', 'gmbh', 'ag', 'sa', 's.a.', 'sas', 'sarl', 'bv', 'b.v.', 'nv', 'n.v.', 'pty', 'pty ltd', 'co', 'co.',
  '& co', '& co.', 'company', 'cic', 'lp', 'oy', 'ab', 'as', 'a/s', 'aps', 'kk', 'pte', 'pte ltd', 'srl', 'spa', 's.p.a.', 'ltda'];
const ORG_WORDS = `Group Holdings Partners Partnership Associates Consulting Consultants Consultancy Solutions Technologies Technology
Tech Systems Services Labs Laboratories Foundation Trust Council University College School Academy Hospital Clinic Bank
Capital Ventures Studio Studios Agency Media Energy Analytics Software Digital Networks Security Industries Enterprises
International Global Logistics Properties Estates Insurance Investments Management Marketing Design Engineering Health
Healthcare Pharma Pharmaceuticals Therapeutics Bio Biotech Robotics Motors Airlines Airways Foods Brewing Brewery
Construction Developments Homes Housing Charity Society Institute Association Federation Union Club Centre Center
Ministry Department Authority Agency Commission Office Board`.split(/\s+/);
const ORG_WORD_SET = new Set(ORG_WORDS.map((w) => w.toLowerCase()));
const GENERIC_ORG_WORDS = new Set('group services solutions systems management security office board department team'.split(' '));
const NAME_PARTICLES = new Set('van von der den de da di du del della le la bin binti ibn al el ter ten mac st ní nic ó uí ua bean dos das do af zu y'.split(' '));

/* ------------------------------------------------------------------ */
/* Text helpers                                                        */
/* ------------------------------------------------------------------ */

const FOLD = new Map([
  ['ß', 's'], ['æ', 'a'], ['Æ', 'A'], ['ø', 'o'], ['Ø', 'O'], ['đ', 'd'], ['Đ', 'D'], ['ł', 'l'], ['Ł', 'L'],
  ['œ', 'o'], ['Œ', 'O'], ['þ', 't'], ['Þ', 'T'], ['ı', 'i'], ['ð', 'd'], ['Ð', 'D'], ['ħ', 'h'],
  ['\u2019', "'"], ['\u2018', "'"], ['\u02bc', "'"], ['\u00a0', ' '], ['\u2007', ' '], ['\u202f', ' '],
  ['\u2010', '-'], ['\u2011', '-'], ['\u2012', '-'], ['\u2013', '-'], ['\u2014', '-'], ['\u00ad', '-'],
]);
function foldChar(c) {
  let f = FOLD.get(c);
  if (f !== undefined) return f;
  const code = c.charCodeAt(0);
  if (code < 0xc0 || (code >= 0xd800 && code <= 0xdfff)) return c;
  const d = c.normalize('NFD');
  f = d.length > 0 && /[A-Za-z]/.test(d[0]) ? d[0] : c;
  FOLD.set(c, f);
  return f;
}
// Same length as the input, so match positions line up with the original.
export function fold(s) {
  let out = '';
  for (let i = 0; i < s.length; i++) out += foldChar(s[i]);
  return out;
}
function lowerSameLength(s) {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const l = s[i].toLowerCase();
    out += l.length === 1 ? l : s[i];
  }
  return out;
}
export function squash(s) {
  return lowerSameLength(fold(s)).replace(/[\s._\-'",]+/g, '');
}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isUpper = (s) => s === s.toUpperCase() && s !== s.toLowerCase();
const isLower = (s) => s === s.toLowerCase() && s !== s.toUpperCase();
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

const CONTRACTION = /^[\p{L}]+(?:['’](?:m|d|ve|re|ll|s|t)|n['’]t)$/iu;
export function isWord(w) {
  if (CONTRACTION.test(w)) w = w.replace(/n['’]t$/i, '').replace(/['’]\p{L}+$/u, '');
  let x = lowerSameLength(fold(w)).replace(/['’]s$/, '').replace(/['’]$/, '');
  if (x.length <= 2) return true;
  if (WORDS.has(x)) return true;
  const tries = [];
  if (x.endsWith('ies')) tries.push(x.slice(0, -3) + 'y');
  if (x.endsWith('es')) tries.push(x.slice(0, -2));
  if (x.endsWith('s')) tries.push(x.slice(0, -1));
  if (x.endsWith('ed')) tries.push(x.slice(0, -2), x.slice(0, -1));
  if (x.endsWith('ing')) tries.push(x.slice(0, -3), x.slice(0, -3) + 'e');
  if (x.endsWith('ly')) tries.push(x.slice(0, -2));
  if (x.endsWith('er')) tries.push(x.slice(0, -2), x.slice(0, -1));
  if (x.includes('-')) return x.split('-').every((p) => p.length <= 2 || WORDS.has(p));
  return tries.some((t) => WORDS.has(t));
}
// "VMs", "DBs", "OSes": an acronym with a plural ending.
const pluralAcronym = (w) => /^[A-Z]{2,6}(?:e?s)$/.test(w) && !/^[A-Z]+$/.test(w);
const knownPluralAcronym = (w) => pluralAcronym(w) && (ACRONYMS.has(w.replace(/e?s$/, '').toLowerCase()) || w.replace(/e?s$/, '').length <= 4);
// "Microsoft Intune", "ElasticFleet", "ZenArmour", "iPads": brand names and products.
const squashW = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, '');
function isBrandish(w) {
  const q = squashW(w);
  if (!q) return false;
  if (BRANDS.has(q) || BRANDS.has(q.replace(/e?s$/, ''))) return true;
  const parts = w.split(/(?<=\p{Ll})(?=\p{Lu})/u);
  return parts.length > 1 && BRANDS.has(squashW(parts[0]));
}
// Words that follow a first name but are never part of it: "Andrew How to...", "Lynda Findings:".
// Kept short on purpose: surnames like Green, Fields or Summers must stay.
const TRAILING_NOT_NAME = new Set(`how what when where why who whom which whose to is was are were has had have will would
can could should may might must did does do said says asked replied also only just then and or but if so as at on in
findings finding actions action notes note comments comment summary response responses update updates status owner owners
review reviews approval approvals feedback questions question answers answer tasks task todo agenda minutes`.split(/\s+/));
const isMonthOrDay = (w) => { const l = w.toLowerCase().replace(/\.$/, ''); return MONTHS.includes(l) || DAYS.includes(l); };

/* ------------------------------------------------------------------ */
/* Pattern detectors                                                   */
/* ------------------------------------------------------------------ */

function luhn(d) {
  let sum = 0, alt = false;
  for (let i = d.length - 1; i >= 0; i--) {
    let n = +d[i];
    if (alt) { n *= 2; if (n > 9) n -= 9; }
    sum += n; alt = !alt;
  }
  return sum % 10 === 0;
}
function nhsValid(d) {
  if (d.length !== 10) return false;
  let s = 0;
  for (let i = 0; i < 9; i++) s += +d[i] * (10 - i);
  let c = 11 - (s % 11);
  if (c === 11) c = 0;
  return c !== 10 && c === +d[9];
}
function ibanValid(raw) {
  const s = raw.replace(/\s+/g, '').toUpperCase();
  if (s.length < 15 || s.length > 34) return false;
  const r = s.slice(4) + s.slice(0, 4);
  let m = 0;
  for (const ch of r) {
    const v = /[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch;
    for (const dch of v) m = (m * 10 + +dch) % 97;
  }
  return m === 1;
}
const digits = (s) => s.replace(/\D/g, '');

const STREET_SUFFIX = 'Street|St|Road|Rd|Lane|Ln|Avenue|Ave|Drive|Dr|Close|Cl|Way|Court|Ct|Place|Pl|Crescent|Cres|Terrace|Grove|Gardens|Gdns|Square|Sq|Hill|Park|Row|Mews|Walk|Boulevard|Blvd|Parade|Green|Rise|View|Vale|Wharf|Quay|Yard|Gate|Brow|Fold|Croft|Meadows?|Approach|Circus|Embankment|Highway|Hwy';

export const DETECTORS = [
  { id: 'privkey', type: 'secret', sub: 'Private key', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g },
  { id: 'jwt', type: 'secret', sub: 'Token', re: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g },
  { id: 'apikey', type: 'secret', sub: 'API key', re: /\b(?:AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}|xox[abprs]-[A-Za-z0-9-]{10,}|sk_(?:live|test)_[0-9A-Za-z]{20,}|rk_live_[0-9A-Za-z]{20,}|AIza[0-9A-Za-z_-]{35}|sk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}|SG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}|glpat-[A-Za-z0-9_-]{20})\b/g },
  { id: 'password', type: 'secret', sub: 'Password', group: 1, re: /\b(?:password|passwd|pwd|passcode|passphrase|secret|api[_ -]?key|access[_ -]?key|client[_ -]?secret|auth[_ -]?token|token)\b\s*(?:is|=|:)\s*["']?([^\s"',;<>]{4,})/gi },
  { id: 'email', type: 'email', sub: 'Email', re: /(?<![\w.+-])[A-Za-z0-9](?:[A-Za-z0-9._%+'-]{0,63})@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,24}\b/g, norm: (v) => v.toLowerCase() },
  { id: 'url', type: 'url', sub: 'Web address', re: /\b(?:https?:\/\/|ftp:\/\/|www\.)[^\s<>"'`\]\[)(}{|\\^]+/gi, trim: true, norm: (v) => v.toLowerCase().replace(/\/+$/, '') },
  { id: 'userpath', type: 'handle', sub: 'Username', group: 1, re: /(?:[A-Za-z]:\\(?:Users|Documents and Settings)\\|\/(?:Users|home)\/)([^\\/\s"'<>:]+)/g, validate: (v) => !/^(public|shared|default|all users|default user|desktop)$/i.test(v) },
  { id: 'iban', type: 'id', sub: 'IBAN', re: /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?\b/g, validate: ibanValid, norm: (v) => v.replace(/\s/g, '').toUpperCase() },
  { id: 'sortcode', type: 'id', sub: 'Sort code', group: 1, re: /\bsort[\s-]?code\s*(?:no\.?|number)?\s*[:#-]?\s*(\d{2}[\s-]?\d{2}[\s-]?\d{2})\b/gi, norm: digits },
  { id: 'account', type: 'id', sub: 'Account number', group: 1, re: /\b(?:account|acct|acc|a\/c)\s*(?:no\.?|number|num|#)?\s*[:#-]?\s*(\d{8})\b/gi, norm: digits },
  { id: 'card', type: 'id', sub: 'Card number', re: /\b[2-6]\d{3}(?:[ -]?\d{2,4}){2,4}\b/g, validate: (v) => { const d = digits(v); return d.length >= 13 && d.length <= 19 && luhn(d); }, norm: digits },
  { id: 'ni', type: 'id', sub: 'National Insurance number', re: /\b(?!BG|GB|NK|KN|TN|NT|ZZ)[A-Z]{2} ?\d{2} ?\d{2} ?\d{2} ?[A-D]\b/g, norm: (v) => v.replace(/\s/g, '').toUpperCase() },
  { id: 'dob', type: 'id', sub: 'Date of birth', group: 1, re: /\b(?:date of birth|d\.?o\.?b\.?|born(?: on)?|birth ?date|birthday)\s*[:\-–]?\s*((?:[0-3]?\d[\/.\-][01]?\d[\/.\-](?:19|20)?\d{2})|(?:[0-3]?\d(?:st|nd|rd|th)?\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?,?\s+(?:19|20)\d{2})|(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+[0-3]?\d(?:st|nd|rd|th)?,?\s+(?:19|20)\d{2})|(?:(?:19|20)\d{2}-[01]\d-[0-3]\d))/gi },
  { id: 'passport', type: 'id', sub: 'Passport number', group: 1, re: /\bpassport\s*(?:no\.?|number|#)?\s*[:#-]?\s*([A-Z0-9]{6,9})\b/gi },
  { id: 'driving', type: 'id', sub: 'Driving licence number', re: /\b[A-Z9]{5}\d{6}[A-Z9]{2}\d[A-Z]{2}\b/g },
  { id: 'companyno', type: 'id', sub: 'Company number', group: 1, re: /\b(?:company|registered|registration|reg\.?|crn)\s*(?:no\.?|number|#)?\s*[:#-]?\s*((?:SC|NI|OC|SO|NC|R0)?\d{6,8})\b/gi },
  { id: 'vat', type: 'id', sub: 'VAT number', re: /\b(?:GB|XI) ?\d{3} ?\d{4} ?\d{2}(?: ?\d{3})?\b/g, norm: (v) => v.replace(/\s/g, '') },
  { id: 'ssn', type: 'id', sub: 'Social Security number', re: /\b(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/g },
  { id: 'nhs', type: 'id', sub: 'NHS number', re: /\b[1-9]\d{2}[ -]?\d{3}[ -]?\d{4}\b/g, validate: (v) => nhsValid(digits(v)), norm: digits },
  { id: 'phone', type: 'phone', sub: 'Phone number', re: /(?<![\d+\/.-])(?:\+\d{1,3}[\s.-]?(?:\(0\)[\s.-]?)?\(?\d{1,5}\)?(?:[\s.-]?\d{2,5}){1,4}|\(?0\d{2,5}\)?(?:[\s.-]?\d{2,5}){1,3}|\(\d{3}\)\s?\d{3}[\s.-]\d{4}|\d{3}[.-]\d{3}[.-]\d{4})(?![\d\/-])/g, validate: phoneValid, norm: phoneNorm },
  { id: 'postcode', type: 'address', sub: 'Postcode', re: /\b(?:[A-PR-UWYZ][A-HK-Y]?\d[A-Z\d]?|GIR) ?\d[ABD-HJLNP-UW-Z]{2}\b/g, norm: (v) => v.replace(/\s/g, '').toUpperCase() },
  { id: 'street', type: 'address', sub: 'Street address', re: new RegExp(`\\b(?:(?:Flat|Unit|Apartment|Apt|Suite|Floor)\\s+\\d+[A-Za-z]?,?\\s+)?\\d{1,5}[A-Za-z]?(?:-\\d{1,5})?,?\\s+(?:[A-Z][\\p{L}'’-]+\\s+){1,3}(?:${STREET_SUFFIX})\\b\\.?`, 'gu'), norm: (v) => squash(v) },
  { id: 'vehicle', type: 'id', sub: 'Vehicle registration', re: /\b[A-HJ-PR-Y][A-HJ-PR-Y]\d{2} ?[A-HJ-PR-Z]{3}\b/g, norm: (v) => v.replace(/\s/g, '') },
  { id: 'ipv4', type: 'ip', sub: 'IP address', re: /(?<![\w.])(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\/\d{1,2})?(?![\w]|\.\d)/g, validate: (v) => !/^(0\.0\.0\.0|127\.0\.0\.1|255\.255\.255\.\d+)$/.test(v) },
  { id: 'ipv6', type: 'ip', sub: 'IP address', re: /(?<![:\w])(?:[0-9a-fA-F]{1,4}:){2,7}(?::|[0-9a-fA-F]{1,4})(?![:\w])|(?<![:\w])(?:[0-9a-fA-F]{1,4}:){1,6}:(?:[0-9a-fA-F]{1,4}(?::[0-9a-fA-F]{1,4}){0,5})?(?![:\w])/g, validate: (v) => (v.match(/:/g) || []).length >= 3 && /[a-f]|::/i.test(v) },
  { id: 'mac', type: 'ip', sub: 'MAC address', re: /\b[0-9A-Fa-f]{2}(?:[:-][0-9A-Fa-f]{2}){5}\b/g },
  { id: 'gps', type: 'address', sub: 'GPS coordinates', re: /-?\b\d{1,2}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}\b/g },
  { id: 'handle', type: 'handle', sub: 'Username', re: /(?<![\w.@\/])@[A-Za-z0-9_](?:[A-Za-z0-9_.]{0,28}[A-Za-z0-9_])?\b/g },
  { id: 'domain', type: 'domain', sub: 'Domain', re: /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|co\.uk|org\.uk|ac\.uk|gov\.uk|me\.uk|uk|org|net|io|ai|fyi|co|eu|de|fr|nl|ie|es|it|app|dev|tech|info|biz|us|ca|au|ch|se|no|dk|fi|be|at|pl|pt|in|sg|nz|me|cloud|digital|agency|studio|ltd|online|site|xyz|london)\b/gi, validate: domainValid, norm: (v) => v.toLowerCase().replace(/^www\./, '') },
  { id: 'date', type: 'date', sub: 'Date', re: /(?<![\d.])(?:[0-3]?\d[\/.][01]?\d[\/.](?:19|20)?\d{2}|(?:19|20)\d{2}-[01]\d-[0-3]\d|[0-3]?\d(?:st|nd|rd|th)?\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?,?\s+(?:19|20)\d{2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+[0-3]?\d(?:st|nd|rd|th)?,?\s+(?:19|20)\d{2})(?![\d]|\.\d)/g },
];

function phoneValid(v) {
  const d = digits(v.replace('(0)', ''));
  if (d.length < 9 || d.length > 15) return false;
  if (/^(\d)\1+$/.test(d)) return false;
  if (/^\d{4}[-./]\d{2}[-./]\d{2}$/.test(v) || /^\d{1,2}[-./]\d{1,2}[-./]\d{2,4}$/.test(v)) return false;
  if (/^(19|20)\d{2}\s*[-–]\s*(19|20)\d{2}$/.test(v)) return false;
  if (v.startsWith('0') && (d.length < 10 || d.length > 11)) return false;
  if (!v.startsWith('+') && !v.startsWith('0') && !v.startsWith('(') && !/^\d{3}[.-]\d{3}[.-]\d{4}$/.test(v)) return false;
  return true;
}
function phoneNorm(v) {
  let raw = v.replace('(0)', '');
  let d = digits(raw);
  if (raw.trim().startsWith('+44')) d = '0' + d.slice(2);
  return d;
}
function domainValid(v) {
  const l = v.toLowerCase().replace(/^www\./, '');
  if (/(^|\.)example\.(com|org|net)$/.test(l) || l.endsWith('.example')) return false;
  const label = l.split('.')[0];
  if (/^\d+$/.test(label)) return false;
  // file names like report.co are rare; skip obvious code/file tokens
  if (/^(index|main|app|config|package|readme|node|vue|next|nuxt)$/.test(label)) return false;
  return true;
}

function* runDetector(det, text) {
  det.re.lastIndex = 0;
  let m;
  while ((m = det.re.exec(text))) {
    if (m[0].length === 0) { det.re.lastIndex++; continue; }
    let value = det.group ? m[det.group] : m[0];
    if (value == null) continue;
    let start = det.group ? m.index + m[0].lastIndexOf(value) : m.index;
    if (det.trim) {
      const t = value.replace(/[.,;:!?'"]+$/, '');
      value = t;
    }
    if (det.validate && !det.validate(value)) continue;
    yield { start, end: start + value.length, value };
  }
}

/* ------------------------------------------------------------------ */
/* Engine                                                              */
/* ------------------------------------------------------------------ */

export const CATEGORY_INFO = {
  person: { label: 'People', on: true },
  org: { label: 'Organisations', on: true },
  email: { label: 'Email addresses', on: true },
  phone: { label: 'Phone numbers', on: true },
  address: { label: 'Addresses and postcodes', on: true },
  location: { label: 'Places', on: true },
  url: { label: 'Web addresses', on: true },
  domain: { label: 'Domains', on: true },
  handle: { label: 'Usernames and handles', on: true },
  ip: { label: 'IP and MAC addresses', on: true },
  id: { label: 'ID, bank and card numbers', on: true },
  secret: { label: 'Passwords, keys and tokens', on: true },
  other: { label: 'Possible names (check these)', on: true },
  brand: { label: 'Well-known brands', on: false },
  acronym: { label: 'Acronyms and codes', on: false },
  date: { label: 'Dates', on: false },
};

const FAKE_FIRST = 'Alex Sam Jordan Casey Robin Jamie Taylor Charlie Riley Avery Quinn Sasha Kit Billie Frankie Drew Ellis Harper Jesse Logan Max Noel Reese Toby Ash Bailey Cameron Dana Eden Finley Hayden Jules Kai Marley Nico Oakley Parker Remy Sidney Tatum Wren Ari Blair Corey Darcy Emery Flynn Hollis Jody Kerry Lane Mika Peyton Rory Shay Tegan Vic Zan Bryn Cass Dale Elliot Glen Jay Kris Lou Mel Nat Pat Ray Sol Tam'.split(' ');
const FAKE_LAST = 'Ashdown Bramley Calloway Denholm Everett Fairbrook Garside Hollins Ingram Jessop Kirkwood Lattimer Marsden Northcott Oakes Pennington Radley Sefton Thornbury Underhill Vickers Whitlow Yardley Beckett Carver Dunmore Ellwood Fenwick Gilmore Hartley Kendrick Langford Merriman Norbury Ormond Prescott Redfern Selby Talbot Upton Wainwright Westwood Ackroyd Blakeley Cosgrove Darnell Eastwood Farrow Greaves Hepburn Lowther Mellor Nettleton Pickering Stanway Tennant Waverley Aldridge Birtwistle Cranfield Dewhurst Elstone Foxley Gresham Holbrook Ilsley Jardine'.split(' ');
const FAKE_ORG = 'Yarrow Bluebell Campion Cowslip Primrose Sorrel Teasel Clover Heather Juniper Hazel Alder Willow Larch Aster Iris Peony Dahlia Tansy Vetch Mallow Lupin Poppy Fennel Saffron Marigold Lavender Verbena Anemone Crocus Snowdrop Cornflower Meadowsweet Honeysuckle Bracken Thistle Speedwell Harebell Celandine Burdock Chicory Valerian Angelica Feverfew Agrimony Betony Borage Comfrey Lovage Mullein Oxlip Samphire Woodruff Wormwood Hawthorn Blackthorn Elder Sloe Rowan Linden Myrtle Laurel Bramble Nutmeg Quince Medlar Damson'.split(' ');

export function createEngine({ nlp } = {}) {
  const lex = nlp ? nlp.world().model.one.lexicon : {};
  const lexTag = (w) => lex[lowerSameLength(fold(w))];
  const isFirstName = (w) => /^(FirstName|MaleName|FemaleName)$/.test(lexTag(w) || '');
  const isLastName = (w) => lexTag(w) === 'LastName';

  /* ---------------- candidate registry ---------------- */

  function newRegistry() {
    return { map: new Map(), order: 0 };
  }
  function addEntity(reg, e) {
    const key = e.key;
    const cur = reg.map.get(key);
    if (cur) {
      cur.sources.add(e.source);
      if ((e.conf || 0) > cur.conf) cur.conf = e.conf;
      if (e.link) cur.link = { ...(cur.link || {}), ...e.link };
      const weak = (x) => x === 'domain' || x === 'email';
      if (e.value && e.type === cur.type && !e.keepValue && ((e.value.length > cur.value.length && !weak(e.source)) || (cur.weakValue && !weak(e.source)))) { cur.value = e.value; cur.weakValue = false; }
      if (e.extraVariants) cur.extraVariants.push(...e.extraVariants);
      return cur;
    }
    const ent = {
      key, type: e.type, sub: e.sub || null, value: e.value, conf: e.conf || 1,
      sources: new Set([e.source]), link: e.link || null, extraVariants: e.extraVariants || [],
      category: e.category || e.type, order: reg.order++, custom: !!e.custom,
      defaultOn: e.defaultOn, weakValue: e.source === 'domain' || e.source === 'email',
    };
    reg.map.set(key, ent);
    return ent;
  }

  /* ---------------- name cleaning ---------------- */

  const NAME_TOKEN = /^[\p{Lu}][\p{L}\p{M}'’.-]*$/u;
  function nameTokens(s) {
    let t = s.replace(/\([^)]*\)/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\S+@\S+/g, ' ')
      .replace(/["“”]/g, ' ').replace(/[,;:|\/\\]+.*$/, '').replace(/\s+/g, ' ').trim();
    let toks = t.split(' ').filter(Boolean);
    while (toks.length && TITLES.includes(toks[0].toLowerCase().replace(/\.$/, ''))) toks.shift();
    toks = toks.map((x) => x.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').replace(/['’]s$/, ''));
    const out = [];
    for (const x of toks) {
      if (!x) break;
      if (NAME_TOKEN.test(x) || (NAME_PARTICLES.has(x.toLowerCase()) && out.length)) out.push(x);
      else break;
      if (out.length >= 5) break;
    }
    while (out.length && NAME_PARTICLES.has(out[out.length - 1].toLowerCase())) out.pop();
    return out;
  }
  function plausiblePerson(toks, strong) {
    if (!toks.length) return false;
    if (toks.some((t) => isBrandish(t) || (isUpper(t) && t.length >= 2 && ACRONYMS.has(t.toLowerCase())))) return false;
    if (toks.some((t) => STOP.has(t.toLowerCase().replace(/\.$/, '')) && !isFirstName(t))) return false;
    if (toks.some((t) => ORG_WORD_SET.has(t.toLowerCase()))) return false;
    if (toks.every((t) => isUpper(t)) && toks.join('').length <= 4) return false;
    if (strong) return true;
    if (isFirstName(toks[0]) || toks.some(isLastName)) return true;
    return toks.some((t) => !isWord(t));
  }

  /* ---------------- detection ---------------- */

  function detect(docs, opts = {}) {
    const reg = newRegistry();
    const keep = new Set((opts.keep || []).map((k) => squash(k)).filter(Boolean));
    const isKept = (v) => keep.has(squash(v));

    const addPerson = (toks, conf, source, extra = {}) => {
      toks = toks.slice();
      if (toks.some((t) => isBrandish(t))) return null;
      // A first name followed by an ordinary word is a name then a heading or verb: "Lynda Findings", "Andrew How".
      const weak = source === 'nlp' || source === 'net' || source === 'greeting';
      if (weak && toks.length === 2 && isFirstName(toks[0]) && TRAILING_NOT_NAME.has(toks[1].toLowerCase()) && !isLastName(toks[1])) toks = [toks[0]];
      while (toks.length && STOP.has(toks[toks.length - 1].toLowerCase()) && !isFirstName(toks[toks.length - 1])) toks.pop();
      if (!toks.length || toks.some((t) => STOP.has(t.toLowerCase().replace(/\.$/, '')) && !isFirstName(t))) return null;
      const value = toks.join(' ');
      if (isKept(value)) return null;
      return addEntity(reg, { key: 'person:' + squash(value), type: 'person', value, conf, source, ...extra });
    };
    const addOrg = (value, conf, source, extra = {}) => {
      const acr = value.match(/\(\s*["“]?([A-Z][A-Z0-9&]{1,6})["”]?\s*\)/);
      value = value.replace(/\([^)]*\)?/g, ' ').split(/\s[–—|-]\s|:\s|\.+\s/).pop()
      value = value.replace(/^(the|The)\s+/, '').replace(/[\s,.;:?!]+$/, '').replace(/\s+/g, ' ').trim();
      if (value.length < 2 || isKept(value)) return null;
      if (/['’]s(\s|$)/.test(value)) return null;
      const owords = value.split(/\s+/);
      const hasLegal = LEGAL_SUFFIX.includes(owords[owords.length - 1].toLowerCase());
      // "NIST Data Security", "Patch Management", "Cyber Insurance": topics, not organisations.
      if (!hasLegal && conf < 4 && owords.every((w) => isWord(w) || ACRONYMS.has(w.toLowerCase()) || /^(&|and|of|for|the)$/i.test(w))) return null;
      if (!value.split(/\s+/).every((w) => /^[\p{Lu}\d&]/u.test(w) || /^(&|and|of|for|the|de|du|von|van|und|et|y)$/.test(w))) return null;
      const core = orgCore(value);
      const brand = BRANDS.has(squash(core)) || isBrandish(core.split(/\s+/)[0]);
      const ent = addEntity(reg, { key: 'org:' + squash(core), type: 'org', value, conf, source, category: brand ? 'brand' : 'org', ...extra });
      if (acr) ent.extraVariants.push({ text: acr[1], role: 'acronym', sensitive: true });
      return ent;
    };

    const fullTexts = [];
    for (const doc of docs) {
      const parts = [];
      for (const seg of doc.segments) {
        if (seg.mode === 'skip') continue;
        parts.push(seg.text);
        if (seg.mode === 'terms' || seg.mode === 'formula') continue;
        // 1. Patterns
        for (const det of DETECTORS) {
          for (const m of runDetector(det, seg.text)) {
            if (isKept(m.value)) continue;
            const norm = det.norm ? det.norm(m.value) : m.value;
            const key = `${det.type}:${det.id}:${norm}`;
            const isBrandDomain = det.id === 'domain' && BRANDS.has(norm.split('.')[0]);
            const ent = addEntity(reg, {
              key, type: det.type, sub: det.sub, value: m.value, conf: 3, source: det.id,
              category: det.type === 'date' ? 'date' : det.type, detector: det.id,
              defaultOn: isBrandDomain ? false : undefined, keepValue: true,
            });
            ent.detector = det.id;
            if (det.id === 'email') linkEmail(ent, m.value);
            if (det.id === 'domain') linkDomain(ent, norm);
            if (det.id === 'postcode') addressAround(seg.text, m.start, m.end, ent);
          }
        }
      }
      fullTexts.push(parts.join('\n\n'));
    }

    function linkEmail(ent, email) {
      const [local, domain] = email.toLowerCase().split('@');
      const pieces = local.split(/[._-]+/).filter((p) => /^[a-z]{2,}$/.test(p));
      let person = null;
      if (pieces.length >= 2 && pieces.length <= 3 && !/^(info|admin|support|hello|contact|sales|accounts|billing|team|office|noreply|no|reply|help|security|privacy|dpo|hr|jobs|careers|enquiries|mail|marketing|finance|legal|it|ops|service|services|webmaster|postmaster)$/.test(pieces[0])) {
        const toks = pieces.map(cap);
        if (!toks.every((t) => isWord(t) && !isFirstName(t))) person = addPerson(toks, 2, 'email');
      } else if (pieces.length === 1 && isFirstName(pieces[0]) && pieces[0].length >= 3) {
        person = addPerson([cap(pieces[0])], 1, 'email');
      }
      ent.link = { ...(ent.link || {}), person: person ? person.key : null };
      if (!FREE_MAIL.has(domain)) {
        const org = orgFromDomain(domain);
        if (org) ent.link.org = org.key;
        const d = addEntity(reg, { key: `domain:domain:${domain}`, type: 'domain', sub: 'Domain', value: domain, conf: 3, source: 'email', keepValue: true, link: org ? { org: org.key } : null });
        d.detector = 'domain';
      }
    }
    function linkDomain(ent, domain) {
      if (FREE_MAIL.has(domain)) return;
      const org = orgFromDomain(domain);
      if (org) ent.link = { ...(ent.link || {}), org: org.key };
    }
    function orgFromDomain(domain) {
      const parts = domain.split('.');
      let label = parts[0] === 'www' || parts[0] === 'mail' ? parts[1] : parts[0];
      if (!label || label.length < 3 || BRANDS.has(label)) return null;
      if (isKept(label)) return null;
      // Defer matching to merge stage; register as a domain-derived org.
      return addEntity(reg, { key: 'org:' + label.replace(/-/g, ''), type: 'org', value: cap(label.replace(/-/g, ' ')), conf: 2, source: 'domain', domainLabel: label, keepValue: false });
    }
    function addressAround(text, start, end, pcEnt) {
      const before = text.slice(Math.max(0, start - 220), start);
      const lines = before.split(/\n/);
      const collected = [];
      // same line, comma separated
      let cur = lines.pop();
      const pushParts = (line) => {
        const ps = line.split(/,/).map((x) => x.trim()).filter(Boolean).reverse();
        for (let p of ps) {
          // "His address is 7 Mill Lane" -> "7 Mill Lane"
          const cut = p.match(/^(.*)((?:Flat|Unit|Apartment|Apt|Suite|Floor)\b.*|(?<![+\d.])\b\d{1,5}[A-Za-z]?,?\s+\p{Lu}.*)$/u);
          if (cut && /\b\p{Ll}{2,}\b/u.test(cut[1])) { collected.unshift(cut[2].trim()); return false; }
          if (p.length > 45 || /[:]\s/.test(p)) {
            const tail = p.split(/[:.]\s+/).pop().trim();
            if (tail && tail.length <= 45 && /^[\p{Lu}\d]/u.test(tail)) collected.unshift(tail);
            return false;
          }
          if (p.length > 45 || /[.!?]$/.test(p) || !/^[\p{Lu}\d]/u.test(p) || /\b(the|and|is|are|was|for|with|to|of)\b/.test(p) && !/\d/.test(p)) return false;
          collected.unshift(p);
          if (collected.length >= 5) return false;
        }
        return true;
      };
      let ok = pushParts(cur);
      while (ok && lines.length && collected.length < 5) {
        const l = lines.pop().trim();
        if (!l || l.length > 50) break;
        ok = pushParts(l);
      }
      // trim leading label like "Address:"
      if (collected.length) collected[0] = collected[0].replace(/^[\p{L} ]{0,20}:\s*/u, '');
      const parts = collected.filter(Boolean);
      if (!parts.length) return;
      const block = parts.join(', ') + ' ' + text.slice(start, end);
      const ent = addEntity(reg, { key: 'address:block:' + squash(block), type: 'address', sub: 'Postal address', value: block, conf: 2, source: 'address', extraVariants: parts.filter((p) => /\d/.test(p)).map((p) => ({ text: p, role: 'street' })) });
      ent.addressParts = parts;
      for (const p of parts) {
        if (!/\d/.test(p) && /^[\p{Lu}][\p{L}'’ -]+$/u.test(p) && p.split(' ').length <= 3 && !STOP.has(p.toLowerCase())) {
          if (!isKept(p)) addEntity(reg, { key: 'location:' + squash(p), type: 'location', value: p, conf: 2, source: 'address' });
        }
      }
    }

    // 2. Heuristics on whole document text
    for (const text of fullTexts) heuristics(text);
    for (const h of opts.hints || []) applyHint(h);
    // 3. NLP
    if (nlp) for (const text of fullTexts) runNlp(text);
    // 4. Unknown capitalised words safety net
    for (const text of fullTexts) safetyNet(text);
    // 5. Custom terms
    for (const c of opts.custom || []) {
      const v = c.text.trim();
      if (!v) continue;
      const type = c.type || 'other';
      const key = type === 'person' ? 'person:' + squash(v) : type === 'org' ? 'org:' + squash(orgCore(v)) : `${type}:custom:${squash(v)}`;
      const e = addEntity(reg, { key, type, value: v, conf: 5, source: 'custom', custom: true });
      e.custom = true;
      e.category = type === 'org' && e.category === 'brand' ? 'org' : e.category === 'brand' ? 'org' : (e.category || type);
      if (c.replacement) e.customReplacement = c.replacement;
    }

    function applyHint(h) {
      if ([h.value, h.first, h.last].some((x) => x && (/[:@]|\d/.test(x) || x.length > 60))) return;
      if (h.type === 'person') {
        const toks = nameTokens([h.first, h.last].filter(Boolean).join(' ') || h.value || '');
        if (toks.length && plausiblePerson(toks, true)) addPerson(toks, 4, 'column');
      } else if (h.type === 'org') {
        if (h.value && h.value.length < 80) addOrg(h.value, 4, 'column');
      } else if (h.type === 'location') {
        if (h.value && h.value.length < 60 && !isKept(h.value)) addEntity(reg, { key: 'location:' + squash(h.value), type: 'location', value: h.value.trim(), conf: 4, source: 'column' });
      } else if (h.type === 'address') {
        if (h.value && h.value.length < 120 && !isKept(h.value)) addEntity(reg, { key: 'address:col:' + squash(h.value), type: 'address', sub: 'Postal address', value: h.value.trim(), conf: 4, source: 'column' });
      } else if (h.type === 'other') {
        if (h.value && h.value.length < 80 && !isKept(h.value)) addEntity(reg, { key: 'other:' + squash(h.value), type: 'other', value: h.value.trim(), conf: 3, source: 'column' });
      }
    }

    function heuristics(text) {
      const P = (re, fn) => { re.lastIndex = 0; let m; while ((m = re.exec(text))) fn(m); };
      const NAMEW = "\\p{Lu}[\\p{L}\\p{M}'’-]+";
      // Titles
      P(new RegExp(`\\b(?:Mr|Mrs|Ms|Miss|Mx|Dr|Prof|Professor|Sir|Dame|Lord|Lady|Rev|Revd|Cllr|Councillor|Judge|Capt|Captain)\\.?\\s+((?:${NAMEW}\\s?){1,3})`, 'gu'), (m) => {
        const toks = nameTokens(m[1]);
        if (toks.length && !toks.every((t) => STOP.has(t.toLowerCase()))) addPerson(toks, 3, 'title', toks.length === 1 ? { sub: 'surname' } : {});
      });
      // Greetings
      P(new RegExp(`(?:^|[\\n.!?]\\s*|\\b)(?:Hi|Hello|Hey|Dear|Morning|Afternoon|Evening|Thanks|Thank you|Cheers|Congrats|Congratulations|Welcome)[,!]?[ \\t]+(${NAMEW}(?:[ \\t]+${NAMEW})?)`, 'gu'), (m) => {
        const toks = nameTokens(m[1]);
        if (!toks.length || /^(All|Team|Everyone|Everybody|Sir|Madam|Both|Folks|Guys|There|Again|So|For|Very|In|Advance|Much|To|Again|You|Colleagues|Friends|Lovely|Mate|Again)$/i.test(toks[0])) return;
        if (isWord(toks[0]) && !isFirstName(toks[0])) return;
        addPerson(toks, 2, 'greeting');
      });
      // Sign-offs
      P(/(?:Kind regards|Best regards|Warm regards|Warmest regards|Many thanks|Thanks again|Thanks|Thank you|Regards|Best wishes|Best|Cheers|Sincerely|Yours sincerely|Yours faithfully|Yours truly|All the best|Speak soon|Take care|Love|With thanks|Respectfully)[,.!]?[ \t]*\n+[ \t>]*([^\n]{2,60})/g, (m) => {
        const toks = nameTokens(m[1]);
        if (toks.length && toks.length <= 4 && plausiblePerson(toks, true)) addPerson(toks, 3, 'signoff');
      });
      // "On <date>, Name <email> wrote:" and display names
      P(new RegExp(`(?:^|[\\s,:;"'(\\[])"?((?:${NAMEW})(?:\\s+(?:${NAMEW}|[A-Z]\\.?)){0,3})"?\\s*<[^@\\s>]+@[^>\\s]+>`, 'gu'), (m) => {
        const toks = nameTokens(m[1]);
        if (toks.length && plausiblePerson(toks, true)) addPerson(toks, 3, 'display-name');
      });
      // "Surname, First <email>" and "From: Surname, First"
      // Labelled fields
      const PERSON_LABELS = 'name|full name|first name|last name|surname|forename|contact|contact name|prepared by|written by|created by|author|authors|owner|owners|document owner|risk owner|asset owner|approved by|approver|reviewed by|reviewer|reviewers|auditor|lead auditor|auditee|attendees?|present|apologies|from|to|cc|bcc|signed|signature|signatory|employee|staff member|candidate|applicant|customer name|client contact|data subject|requester|requestor|manager|line manager|assigned to|assignee|reporter|raised by|interviewee|interviewer|ceo|cto|cfo|ciso|cio|coo|dpo|director|chair|minutes taken by|facilitator|account manager|point of contact|poc|spoc|sender|recipient|patient|tenant|landlord|next of kin|emergency contact|witness|claimant|respondent';
      P(new RegExp(`(?:^|\\n)[ \\t*•\\-]*(?:${PERSON_LABELS})[ \\t]*[:\\-–][ \\t]*([^\\n]{2,240})`, 'gi'), (m) => {
        for (const chunk of m[1].split(/[;,&]|\band\b|\//)) {
          const toks = nameTokens(chunk);
          if (toks.length && toks.length <= 4 && plausiblePerson(toks, toks.length >= 2)) addPerson(toks, 3, 'label');
        }
      });
      const ORG_LABELS = 'company|company name|client|client name|organisation|organization|organisation name|organization name|supplier|vendor|employer|entity|legal entity|business name|trading as|t\\/a|customer|partner|provider|service provider|processor|sub-processor|subprocessor|controller|data controller|insurer|bank|landlord company|registered name';
      P(new RegExp(`(?:^|\\n)[ \\t*•\\-]*(?:${ORG_LABELS})[ \\t]*[:\\-–][ \\t]*([^\\n]{2,120})`, 'gi'), (m) => {
        const v = m[1].split(/\s[-–|]\s|[;(]/)[0].trim();
        if (v && v.length <= 80 && /^[\p{Lu}\d]/u.test(v) && v.split(/\s+/).length <= 8) addOrg(v, 3, 'label');
      });
      P(new RegExp(`(?:^|\\n)[ \\t*•\\-]*(?:address|home address|registered address|registered office|office address|postal address)[ \\t]*[:\\-–][ \\t]*([^\\n]{4,160})`, 'gi'), (m) => {
        const v = m[1].trim();
        if (!isKept(v)) addEntity(reg, { key: 'address:label:' + squash(v), type: 'address', sub: 'Postal address', value: v, conf: 3, source: 'label', extraVariants: v.split(',').map((x) => x.trim()).filter((x) => /\d/.test(x) && x.length > 3).map((x) => ({ text: x, role: 'street' })) });
      });
      // Organisations by legal suffix or org word
      const suffixAlt = 'Limited|Ltd\\.?|PLC|Plc|plc|LLP|LLC|Inc\\.?|Incorporated|Corp\\.?|Corporation|GmbH|AG|S\\.A\\.|SAS|SARL|B\\.V\\.|BV|N\\.V\\.|NV|Pty(?:\\s+Ltd)?|CIC|& Co\\.?|Co\\.|Group|Holdings|Partners|Partnership|Associates|Consulting|Consultancy|Solutions|Technologies|Systems|Services|Labs|Foundation|Trust|Studios?|Agency|Analytics|Software|Digital|Networks|Ventures|Capital|Industries|Enterprises|Logistics|Insurance|Bank|University|College|Academy|Council|Institute|Society|Association|Hospital|Clinic|Pharma|Therapeutics|Energy|Media|Security|Health|Healthcare';
      P(new RegExp(`((?:(?:${NAMEW}|[A-Z]{2,}|[\\p{Lu}][\\p{L}]*[\\p{Lu}][\\p{L}]+|\\d+)\\s+(?:(?:&|and)\\s+)?){1,4})(${suffixAlt})(?![\\p{L}])`, 'gu'), (m) => {
        let name = (m[1] + m[2]).trim();
        let words = m[1].trim().split(/\s+/);
        // Drop leading sentence-start words that are ordinary words
        while (words.length && (STOP.has(words[0].toLowerCase()) || (/^(The|A|An|Our|Their|Your|This|That|These|Those|At|In|On|For|With|From|By|To|And|Of|As|If|When|Where|While|Both|All|Each|Any|Some|Many|Most|Other|Such|New|Please|We|I|They|He|She|It)$/.test(words[0])))) words.shift();
        if (!words.length) return;
        name = words.join(' ') + ' ' + m[2];
        const suffix = m[2].toLowerCase();
        const legal = LEGAL_SUFFIX.includes(suffix) || /^(pty|& co|co\.)/.test(suffix);
        const distinctive = words.some((w) => !ACRONYMS.has(w.toLowerCase()) && (!isWord(w) || /[\p{Lu}].*[\p{Lu}]/u.test(w.slice(1))));
        if (!legal && !distinctive) return;
        if (!legal && GENERIC_ORG_WORDS.has(suffix) && words.length === 1 && isWord(words[0])) return;
        addOrg(name, legal ? 3 : 2, 'suffix');
        // "Northwind Analytics Ltd (NWA)" -> acronym variant
        const after = text.slice(m.index + m[0].length, m.index + m[0].length + 12);
        const ac = after.match(/^\s*\(\s*["“]?([A-Z][A-Z0-9&]{1,6})["”]?\s*\)/);
        if (ac) {
          const e = reg.map.get('org:' + squash(orgCore(name)));
          if (e) e.extraVariants.push({ text: ac[1], role: 'acronym', sensitive: true });
        }
      });
      // "(the "Company")" style defined term keeps its own label; skip.
    }

    function runNlp(text) {
      const CH = 40000;
      for (let i = 0; i < text.length; i += CH) {
        let chunk = text.slice(i, i + CH + 200);
        let doc;
        try { doc = nlp(chunk.replace(/([.!?:;])?[ \t]*\n[ \t\n]*/g, (m, p) => (p ? p + ' ' : '. '))); } catch { continue; }
        for (const p of doc.people().out('array')) {
          const toks = nameTokens(p);
          if (!toks.length || toks.length > 4) continue;
          if (toks.length === 1 && (isMonthOrDay(toks[0]) || STOP.has(toks[0].toLowerCase()))) continue;
          if (toks.every((t) => isUpper(t))) continue;
          if (plausiblePerson(toks, toks.length >= 2 || isFirstName(toks[0]))) addPerson(toks, toks.length >= 2 ? 2 : 1, 'nlp');
        }
        for (const o of doc.organizations().out('array')) {
          const v = o.replace(/^[^\p{L}\d]+|[^\p{L}\d.)]+$/gu, '').trim();
          if (!v || v.length < 3 || v.split(/\s+/).length > 6) continue;
          const toks = v.split(/\s+/);
          if (toks.length === 1 && (isWord(v) || ACRONYMS.has(v.toLowerCase()))) continue;
          if (toks.every((t) => STOP.has(t.toLowerCase()) || ACRONYMS.has(t.toLowerCase()))) continue;
          addOrg(v, 2, 'nlp');
        }
        for (const pl of doc.places().out('array')) {
          const v = pl.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').trim();
          if (!v || v.length < 3 || v.split(/\s+/).length > 4) continue;
          if (STOP.has(v.toLowerCase()) || isMonthOrDay(v) || !/^\p{Lu}/u.test(v)) continue;
          // "Boundary", "Security": ordinary words NLP mistook for places.
          if (!/\s/.test(v) && isWord(v) && !lexTag(v)) continue;
          if (v.split(/\s+/).some((w) => isBrandish(w))) continue;
          // "Alberta, Canada": too broad to identify anyone. Keep any town in front of it.
          const plParts = v.split(/,\s*/);
          while (plParts.length && plParts[plParts.length - 1].split(/\s+/).every((w) => REGIONS.has(w.toLowerCase()) || STOP.has(w.toLowerCase()) || /^(of|the)$/i.test(w))) plParts.pop();
          if (!plParts.length) continue;
          if (plParts.length < v.split(/,\s*/).length) { const town = plParts.join(', '); if (!isKept(town)) addEntity(reg, { key: 'location:' + squash(town), type: 'location', value: town, conf: 2, source: 'nlp' }); continue; }
          if (isKept(v)) continue;
          addEntity(reg, { key: 'location:' + squash(v), type: 'location', value: v, conf: 2, source: 'nlp' });
        }
      }
    }

    function safetyNet(text) {
      const TOK = /[\p{L}][\p{L}\p{M}\d'’-]*/gu;
      let m, prev = null;
      const run = [];
      const flush = () => {
        if (!run.length) return;
        const hasUnknown = run.some((r) => r.unknown);
        if (hasUnknown) {
          // trim known ordinary words from the ends of the run
          let a = 0, b = run.length;
          while (a < b && !run[a].unknown && !isFirstName(run[a].w)) a++;
          while (b > a && !run[b - 1].unknown && !isLastName(run[b - 1].w)) b--;
          const words = run.slice(a, b).map((r) => r.w.replace(/['’]s$/, ''));
          if (words.length) {
            const value = words.join(' ');
            if (!isKept(value)) {
              const allCaps = words.every((w) => isUpper(w));
              const lastW = words[words.length - 1];
              const isPersonish = words.length >= 2 && words.length <= 3 && !words.some((w) => ORG_WORD_SET.has(w.toLowerCase()) || /\d/.test(w) || isUpper(w))
                && (isFirstName(words[0]) || (!isWord(lastW) && (!isWord(words[0]) || isFirstName(words[0]))));
              const lastWord = words[words.length - 1].toLowerCase();
              if (allCaps && words.length === 1) {
                addEntity(reg, { key: 'acronym:' + squash(value), type: 'other', value, conf: 1, source: 'net', category: 'acronym' });
              } else if (isPersonish) {
                addPerson(words, 2, 'net');
              } else if (ORG_WORD_SET.has(lastWord) && words.length >= 2) {
                addOrg(value, 1, 'net');
              } else {
                const brand = words.length === 1 && BRANDS.has(squash(value));
                addEntity(reg, { key: 'other:' + squash(value), type: brand ? 'org' : 'other', value, conf: 1, source: 'net', category: brand ? 'brand' : 'other' });
              }
            }
          }
        }
        run.length = 0;
      };
      TOK.lastIndex = 0;
      while ((m = TOK.exec(text))) {
        const w = m[0].replace(/['’-]+$/, '');
        const between = prev ? text.slice(prev.end, m.index) : '';
        const capital = /^\p{Lu}/u.test(w) || /^\p{Ll}+\p{Lu}/u.test(w);
        const contiguous = prev && /^ $/.test(between);
        if (!contiguous) flush();
        if (!capital || w.length < 2) { flush(); prev = { end: m.index + m[0].length }; continue; }
        const lw = w.toLowerCase();
        const camel = /\p{Ll}\p{Lu}/u.test(w);
        let unknown = false;
        if (STOP.has(lw) || isMonthOrDay(w) || CONTRACTION.test(w) || knownPluralAcronym(w) || (REGIONS.has(lw) && !isFirstName(w))) unknown = false;
        else if (pluralAcronym(w)) unknown = true;
        else if (isUpper(w)) unknown = w.length >= 4 && !ACRONYMS.has(lw) && !isWord(w) && !/\d/.test(w);
        else unknown = (camel && !ACRONYMS.has(lw) && !EXTRA_SET.has(lw)) || (!isWord(w) && !ACRONYMS.has(lw) && !/^\d/.test(w));
        if (/\d/.test(w) && !/^\p{L}+\d{0,2}$/u.test(w)) unknown = false;
        run.push({ w, unknown });
        prev = { end: m.index + m[0].length };
      }
      flush();
    }

    /* ---------------- merge and build final entity list ---------------- */
    return finalise(reg, docs, opts);
  }

  function orgCore(v) {
    let s = v.trim().replace(/[\s,.]+$/, '');
    let changed = true;
    while (changed) {
      changed = false;
      for (const suf of LEGAL_SUFFIX) {
        const re = new RegExp(`[\\s,]+${esc(suf)}$`, 'i');
        if (re.test(s) && s.replace(re, '').trim().length >= 2) { s = s.replace(re, '').trim(); changed = true; }
      }
    }
    return s;
  }

  function finalise(reg, docs, opts) {
    const ents = [...reg.map.values()];
    const persons = ents.filter((e) => e.type === 'person');
    const orgs = ents.filter((e) => e.type === 'org');

    // Person parts
    for (const p of persons) {
      const toks = p.value.split(' ');
      p.parts = toks;
      if (toks.length === 1) p.single = true;
    }
    // Merge persons with same first+last
    const byFL = new Map();
    for (const p of persons.filter((x) => !x.single)) {
      const k = squash(p.parts[0]) + '|' + squash(p.parts[p.parts.length - 1]);
      const cur = byFL.get(k);
      if (cur && cur !== p) {
        const [keepE, dropE] = cur.parts.length >= p.parts.length ? [cur, p] : [p, cur];
        keepE.extraVariants.push({ text: dropE.value, role: 'full' });
        for (const s of dropE.sources) keepE.sources.add(s);
        keepE.conf = Math.max(keepE.conf, dropE.conf);
        dropE.merged = keepE.key;
        byFL.set(k, keepE);
      } else byFL.set(k, p);
    }
    // Single-token persons covered by a full name
    const liveFull = persons.filter((x) => !x.single && !x.merged);
    const partOwners = new Map();
    for (const p of liveFull) {
      const f = squash(p.parts[0]), l = squash(p.parts[p.parts.length - 1]);
      for (const [k, role] of [[f, 'first'], [l, 'last']]) {
        if (!partOwners.has(k)) partOwners.set(k, []);
        partOwners.get(k).push({ p, role });
      }
    }
    for (const p of persons.filter((x) => x.single && !x.merged)) {
      const owners = partOwners.get(squash(p.value)) || [];
      const uniq = [...new Set(owners.map((o) => o.p))];
      if (uniq.length === 1) { p.merged = uniq[0].key; for (const s of p.sources) uniq[0].sources.add(s); }
    }
    // Ambiguous parts (shared by several people) become their own entity
    const ambiguous = new Set();
    for (const [k, owners] of partOwners) {
      const uniq = [...new Set(owners.map((o) => o.p))];
      if (uniq.length > 1) {
        ambiguous.add(k);
        const sample = owners[0].role === 'first' ? owners[0].p.parts[0] : owners[0].p.parts[owners[0].p.parts.length - 1];
        const key = 'person:' + k;
        if (!reg.map.has(key)) {
          const e = addEntity(reg, { key, type: 'person', value: sample, conf: 2, source: 'shared-part' });
          e.parts = [sample]; e.single = true;
        } else {
          const e = reg.map.get(key); e.merged = undefined;
        }
      }
    }

    // Orgs: merge domain-derived and core-equal entries
    for (const o of orgs) o.core = orgCore(o.value);
    const realOrgs = orgs.filter((o) => o.source !== 'domain' && ![...o.sources].every((s) => s === 'domain'));
    for (const o of orgs.filter((x) => [...x.sources].every((s) => s === 'domain'))) {
      const label = o.key.slice(4);
      const target = realOrgs.find((r) => {
        const sq = squash(r.core);
        const first = squash(r.core.split(/\s+/)[0]);
        return sq === label || (label.length >= 4 && (sq.startsWith(label) || label.startsWith(sq) || first === label));
      });
      if (target && target !== o) {
        o.merged = target.key;
        target.extraVariants.push({ text: label, role: 'label' });
        for (const s of o.sources) target.sources.add(s);
        // re-point links
        for (const e of reg.map.values()) if (e.link && e.link.org === o.key) e.link.org = target.key;
      }
    }

    // Follow merged links; link emails like t.whitaker@ to a known person
    const resolveKey = (k) => { let e = reg.map.get(k), guard = 0; while (e && e.merged && reg.map.get(e.merged) && guard++ < 5) e = reg.map.get(e.merged); return e ? e.key : k; };
    const livePeople = [...reg.map.values()].filter((e) => e.type === 'person' && !e.merged && e.parts && e.parts.length >= 2);
    for (const e of reg.map.values()) {
      if (e.link && e.link.person) e.link.person = resolveKey(e.link.person);
      if (e.link && e.link.org) e.link.org = resolveKey(e.link.org);
      if (e.type === 'email' && (!e.link || !e.link.person)) {
        const local = e.value.split('@')[0].toLowerCase();
        const sq = local.replace(/[^a-z]/g, '');
        if (sq.length < 3) continue;
        const hits = livePeople.filter((p) => {
          const f = squash(p.parts[0]), l = squash(p.parts[p.parts.length - 1]);
          return sq === f + l || sq === f[0] + l || sq === l + f || sq === l + f[0] || sq === f + l[0] || (sq === l && l.length >= 4);
        });
        if (hits.length === 1) e.link = { ...(e.link || {}), person: hits[0].key };
      }
    }

    // Possible names (other) covered by a person/org/location: drop
    const covered = new Set();
    for (const e of reg.map.values()) {
      if (e.merged) continue;
      if (e.type === 'person') { covered.add(squash(e.value)); for (const t of e.parts || []) if (!ambiguous.has(squash(t))) covered.add(squash(t)); }
      if (e.type === 'org') { covered.add(squash(e.value)); covered.add(squash(e.core)); const fw = e.core.split(/\s+/)[0]; if (!isWord(fw)) covered.add(squash(fw)); }
      if (e.type === 'location') covered.add(squash(e.value));
    }
    for (const e of reg.map.values()) {
      if (e.merged || e.type !== 'other' || e.custom) continue;
      const k = squash(e.value);
      if (covered.has(k)) { e.merged = 'covered'; continue; }
      const words = e.value.split(' ');
      if (words.length > 1 && words.every((w) => covered.has(squash(w)))) e.merged = 'covered';
    }
    // Location duplicates of persons/orgs: prefer person/org
    for (const e of reg.map.values()) {
      if (e.merged || e.type !== 'location') continue;
      if (reg.map.has('person:' + squash(e.value)) && !reg.map.get('person:' + squash(e.value)).merged && reg.map.get('person:' + squash(e.value)).conf >= e.conf) e.merged = 'covered';
      if (reg.map.has('org:' + squash(e.value))) e.merged = 'covered';
    }

    const finalEnts = [...reg.map.values()].filter((e) => !e.merged);
    for (const e of finalEnts) {
      e.on = e.defaultOn !== undefined ? e.defaultOn : (CATEGORY_INFO[e.category] ? CATEGORY_INFO[e.category].on : true);
      if (e.custom) e.on = true;
      e.variants = buildVariants(e, ambiguous);
      e.sources = [...e.sources];
      e.id = 'e' + e.order;
    }
    // Count occurrences (all entities treated as on)
    const counter = makeMatcher(finalEnts, { countOnly: true });
    const counts = new Map();
    for (const doc of docs) for (const seg of doc.segments) {
      if (seg.mode === 'skip' || seg.mode === 'context') continue;
      for (const sp of counter.find(seg.text, seg.mode)) counts.set(sp.ent, (counts.get(sp.ent) || 0) + 1);
    }
    const result = finalEnts.filter((e) => counts.get(e) || e.custom);
    for (const e of result) e.count = counts.get(e) || 0;
    result.sort((a, b) => a.order - b.order);
    return result;
  }

  /* ---------------- variants ---------------- */

  function partVariant(text, role) {
    if (!text || text.length < 2) return null;
    if (isMonthOrDay(text) || STOP.has(text.toLowerCase())) return null;
    const sensitive = isWord(text) || text.length <= 2;
    if (text.length <= 2 && !isUpper(text) && !(isFirstName(text) && /^\p{Lu}\p{Ll}$/u.test(text))) return null;
    return { text, role, sensitive };
  }

  function buildVariants(e, ambiguous) {
    const v = [];
    const add = (x) => { if (x) v.push(x); };
    if (e.type === 'person') {
      const t = e.parts || e.value.split(' ');
      if (t.length === 1) {
        add(partVariant(t[0], e.sub === 'surname' ? 'last' : 'first'));
        if (v.length === 0 && e.custom) v.push({ text: t[0], role: 'first', sensitive: false });
      } else {
        const first = t[0], last = t[t.length - 1], mids = t.slice(1, -1);
        add({ text: t.join(' '), role: 'full' });
        if (mids.length) add({ text: `${first} ${last}`, role: 'full' });
        add({ text: `${last}, ${first}`, role: 'lastFirst' });
        if (!ambiguous.has(squash(first))) add(partVariant(first, 'first'));
        if (!ambiguous.has(squash(last))) add(partVariant(last, 'last'));
        // Surnames with particles: "Ní Bhriain", "van der Berg"
        const pi = t.findIndex((x, i) => i > 0 && NAME_PARTICLES.has(x.toLowerCase()));
        if (pi > 0) add({ text: t.slice(pi).join(' '), role: 'last' });
        for (const mname of mids) if (!NAME_PARTICLES.has(mname.toLowerCase()) && !isWord(mname) && mname.length >= 3) add({ text: mname, role: 'middle' });
        // Initial + surname: "P. Raman", "P Raman", "praman"
        if (last.length >= 3) add({ text: `${first[0]} ${last}`, role: 'initialLast', initial: true, sensitive: isWord(last) });
        // Surname + first initial "Raman P"
        // Hyphenated or particle surnames: also the final piece
        if (last.includes('-')) for (const piece of last.split('-')) if (piece.length >= 3 && !isWord(piece)) add({ text: piece, role: 'last' });
      }
      for (const x of e.extraVariants) add({ ...x, role: x.role || 'full' });
    } else if (e.type === 'org') {
      const core = e.core || orgCore(e.value);
      add({ text: e.value, role: 'full' });
      if (core !== e.value) add({ text: core, role: 'core', sensitive: isWord(core) && !core.includes(' ') });
      const words = core.split(/\s+/);
      if (words.length >= 2) {
        const fw = words[0];
        if (fw.length >= 4 && !isWord(fw) && !NAME_PARTICLES.has(fw.toLowerCase())) add({ text: fw, role: 'core' });
        // acronym of multiword core only if it appears in caps elsewhere (added via extraVariants)
      }
      if (words.length === 1 && isWord(core) && core === e.value) v[0].sensitive = true;
      for (const x of e.extraVariants) add({ ...x, role: x.role || 'core' });
    } else if (e.type === 'location' || e.type === 'other') {
      const sensitive = !e.custom && e.value.split(' ').every((w) => isWord(w));
      add({ text: e.value, role: 'full', sensitive });
    } else if (e.type === 'address' && !e.detector) {
      add({ text: e.value, role: 'full', loose: true });
      for (const x of e.extraVariants) add({ ...x, loose: true });
    } else if (e.custom) {
      add({ text: e.value, role: 'full' });
    }
    // Dedupe by squash+sensitivity
    const seen = new Set();
    return v.filter((x) => {
      const k = squash(x.text) + (x.sensitive ? '|s' : '');
      if (!squash(x.text) || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  /* ---------------- matching ---------------- */

  const SEP = "[\\s._\\-]{0,3}";
  function variantRegex(x) {
    const f = lowerSameLength(fold(x.text));
    if (x.loose) {
      return f.split(/[\s,]+/).filter(Boolean).map(esc).join('[\\s,]+');
    }
    if (x.role === 'lastFirst') {
      const [a, b] = f.split(/,\s*/);
      return tokRe(a) + ',\\s*' + tokRe(b);
    }
    if (x.role === 'initialLast') {
      const [i, ...rest] = f.split(' ');
      return esc(i) + "(?:\\.\\s?|\\s|_|\\.|)" + tokRe(rest.join(' '));
    }
    return tokRe(f);
  }
  function tokRe(f) {
    return f.split(/[\s._\-]+/).filter(Boolean).map((t) => esc(t).replace(/'/g, "'?")).join(SEP);
  }
  function sensitiveRegex(x) {
    const f = fold(x.text);
    const forms = new Set([f, f.toUpperCase()]);
    if (/^\p{Ll}/u.test(f)) forms.add(cap(f));
    const joiner = x.role === 'initialLast' ? '(?:\\.\\s?|\\s+)' : '\\s+';
    return [...forms].map((s) => s.split(/\s+/).map(esc).join(joiner)).join('|');
  }

  function makeMatcher(entities, { countOnly = false } = {}) {
    const insKey = new Map(), senKey = new Map();
    const insAlts = [], senAlts = [];
    const initAlts = [];
    for (const e of entities) {
      for (const x of e.variants || []) {
        const k = squash(x.text);
        if (x.sensitive) {
          if (!senKey.has(k)) { senKey.set(k, { ent: e, v: x }); senAlts.push(sensitiveRegex(x)); }
        } else if (x.initial) {
          if (!insKey.has(k)) { insKey.set(k, { ent: e, v: x }); initAlts.push(variantRegex(x)); }
        } else {
          if (!insKey.has(k) || (insKey.get(k).ent.conf < e.conf && insKey.get(k).v.role !== 'full')) {
            if (!insKey.has(k)) insAlts.push(variantRegex(x));
            insKey.set(k, { ent: e, v: x });
          }
        }
      }
    }
    const byLen = (a, b) => b.length - a.length;
    const B = '(?<![\\p{L}\\p{N}])', A = '(?![\\p{L}\\p{N}])';
    const mk = (alts, flags, lb = B) => alts.length ? new RegExp(`${lb}(?:${alts.sort(byLen).join('|')})${A}`, flags) : null;
    const insRe = mk(insAlts, 'gu');
    const initRe = mk(initAlts, 'gu', "(?<![\\p{L}\\p{N}'’])");
    const senRe = mk(senAlts, 'gu');
    const detEnts = new Map();
    for (const e of entities) if (e.detector) detEnts.set(e.key, e);
    // address/location entities found by detectors are matched by detectors

    function find(text, mode = 'full') {
      const spans = [];
      if (mode !== 'terms' && mode !== 'formula') {
        for (const det of DETECTORS) {
          for (const m of runDetector(det, text)) {
            const norm = det.norm ? det.norm(m.value) : m.value;
            const e = detEnts.get(`${det.type}:${det.id}:${norm}`);
            if (e) spans.push({ start: m.start, end: m.end, ent: e, role: 'full', pat: true });
          }
        }
      }
      const folded = fold(text);
      const lower = lowerSameLength(folded);
      const scan = (re, src, map) => {
        if (!re) return;
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(src))) {
          const k = squash(m[0]);
          const hit = map.get(k);
          if (hit) spans.push({ start: m.index, end: m.index + m[0].length, ent: hit.ent, role: hit.v.role });
        }
      };
      scan(insRe, lower, insKey);
      scan(initRe, lower, insKey);
      scan(senRe, folded, senKey);
      return resolve(spans);
    }
    return { find };
  }

  function resolve(spans) {
    spans.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start) || (b.pat ? 1 : 0) - (a.pat ? 1 : 0));
    const out = [];
    let lastEnd = -1;
    for (const s of spans) {
      if (s.start >= lastEnd) { out.push(s); lastEnd = s.end; }
    }
    return out;
  }

  /* ---------------- pseudonyms ---------------- */

  function makePlan(entities, opts = {}) {
    const mode = opts.mode || 'pseudonym';
    const corpusWords = opts.corpusWords || new Set();
    const used = new Set();
    const pick = (list, i, avoid) => {
      for (let j = 0; j < list.length; j++) {
        const c = list[(i + j) % list.length];
        if (!used.has(c) && !avoid.has(c.toLowerCase())) { used.add(c); return c; }
      }
      return null;
    };
    const counters = {};
    const next = (k) => (counters[k] = (counters[k] || 0) + 1);
    const letters = (n) => { let s = ''; n--; do { s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26) - 1; } while (n >= 0); return s; };
    const active = entities.filter((e) => e.on);
    const byKey = new Map(entities.map((e) => [e.key, e]));
    const pseudo = new Map();
    let fi = 0, li = 0, oi = 0;
    const subCounters = {};
    for (const e of active) {
      const p = { ent: e };
      if (e.customReplacement) { p.fixed = e.customReplacement; pseudo.set(e, p); continue; }
      switch (e.type) {
        case 'person': {
          const n = next('person');
          p.label = `[Person ${n}]`;
          p.first = pick(FAKE_FIRST, fi++ * 7, corpusWords) || `Person${n}`;
          p.last = pick(FAKE_LAST, li++ * 11, corpusWords) || `Surname${n}`;
          break;
        }
        case 'org': {
          const n = next('org');
          p.label = `[Organisation ${letters(n)}]`;
          p.flower = pick(FAKE_ORG, oi++ * 5, corpusWords) || `Organisation ${letters(n)}`;
          break;
        }
        default: {
          const lab = e.type === 'id' || e.type === 'secret' || e.type === 'address' ? (e.sub || e.type) : (CATEGORY_INFO[e.type] ? singular(e.type) : 'Item');
          const n = (subCounters[lab] = (subCounters[lab] || 0) + 1);
          p.label = e.type === 'secret' ? '[Secret removed]' : `[${lab} ${n}]`;
          p.n = n;
        }
      }
      pseudo.set(e, p);
    }
    function singular(t) {
      return { email: 'Email', phone: 'Phone', location: 'Location', url: 'URL', domain: 'Domain', handle: 'Username', ip: 'IP address', other: 'Name', date: 'Date', address: 'Address' }[t] || 'Item';
    }

    function replacement(ent, role, orig) {
      const p = pseudo.get(ent);
      if (!p) return orig;
      if (p.fixed) return p.fixed;
      if (mode === 'redact') return '[REDACTED]';
      if (mode === 'label') {
        return p.label;
      }
      // pseudonym mode
      switch (ent.type) {
        case 'person': return personShape(p, role, orig);
        case 'org': return orgShape(p, role, orig);
        case 'email': return fakeEmail(ent, p, orig);
        case 'phone': return fakePhone(p, orig);
        case 'ip': return fakeIp(ent, p, orig);
        case 'domain': return fakeDomain(ent, p);
        case 'url': return `https://example.com/link-${p.n}`;
        case 'handle': return ent.detector === 'handle' ? `@user${p.n}` : `user${p.n}`;
        default: return p.label;
      }
    }
    function shapeJoin(parts, orig) {
      // keep "priya.raman" / "PRaman" / "priya_raman" shapes
      if (/\s/.test(orig.trim())) return applyCase(orig, parts.join(' '));
      const sep = (orig.match(/[._-]/) || [''])[0];
      return applyCase(orig, parts.join(sep), true);
    }
    function personShape(p, role, orig) {
      const F = p.first, L = p.last;
      switch (role) {
        case 'full': return shapeJoin([F, L], orig);
        case 'lastFirst': return applyCase(orig, `${L}, ${F}`);
        case 'initialLast': {
          if (/\./.test(orig)) return applyCase(orig, `${F[0]}. ${L}`);
          if (/\s/.test(orig)) return applyCase(orig, `${F[0]} ${L}`);
          return applyCase(orig, `${F[0]}${L}`, true);
        }
        case 'last': return applyCase(orig, L);
        case 'middle': return applyCase(orig, FAKE_FIRST[(FAKE_FIRST.indexOf(F) + 13) % FAKE_FIRST.length]);
        default: return applyCase(orig, F);
      }
    }
    function orgShape(p, role, orig) {
      const fl = p.flower;
      if (role === 'acronym') return fl.slice(0, 3).toUpperCase();
      if (role === 'label') return applyCase(orig, fl.toLowerCase(), true);
      const suffix = orig.match(/(?:[\s,]+)((?:Limited|Ltd\.?|PLC|Plc|plc|LLP|LLC|Inc\.?|Incorporated|Corp\.?|Corporation|GmbH|AG|SAS|SARL|B\.?V\.?|N\.?V\.?|Pty(?:\s+Ltd)?|CIC|& Co\.?))$/);
      if (/^[^\s]+$/.test(orig) && /[._-]/.test(orig)) return applyCase(orig, fl.toLowerCase(), true);
      if (/^[^\s]+$/.test(orig) && isLower(orig)) return fl.toLowerCase();
      return applyCase(orig, suffix ? `${fl} ${suffix[1]}` : fl);
    }
    function orgSlugFor(ent) {
      const oKey = ent.link && ent.link.org;
      const org = oKey && byKey.get(oKey);
      const po = org && org.on && pseudo.get(org);
      if (po && po.flower && mode === 'pseudonym') return po.flower.toLowerCase();
      return null;
    }
    function fakeDomain(ent, p) {
      const slug = orgSlugFor(ent);
      return slug ? `${slug}.example` : `domain${p.n}.example`;
    }
    function fakeEmail(ent, p, orig) {
      const pKey = ent.link && ent.link.person;
      const person = pKey && byKey.get(pKey);
      const pp = person && person.on && pseudo.get(person);
      let local = `contact${p.n}`;
      if (pp && pp.first) {
        const l = orig.split('@')[0];
        const sep = (l.match(/[._-]/) || ['.'])[0];
        local = (l.split(/[._-]/).length >= 2 ? `${pp.first}${sep}${pp.last}` : pp.first).toLowerCase();
      }
      const slug = orgSlugFor(ent);
      return `${local}@${slug ? slug + '.example' : 'example.com'}`;
    }
    function fakePhone(p, orig) {
      const n = String((p.n - 1) % 1000).padStart(3, '0');
      const d = phoneNorm(orig);
      if (/^07/.test(d)) return `07700 900${n}`;
      if (/^0/.test(d)) return `01632 960${n}`;
      return `+44 1632 960${n}`;
    }
    function fakeIp(ent, p, orig) {
      if (ent.sub === 'MAC address') return `00:00:5E:00:53:${(p.n % 256).toString(16).padStart(2, '0').toUpperCase()}`;
      if (orig.includes(':')) return `2001:db8::${p.n.toString(16)}`;
      const cidr = orig.match(/\/\d+$/);
      return `192.0.2.${(p.n % 254) + 1}${cidr ? cidr[0] : ''}`;
    }

    const matcher = makeMatcher(entities);
    const generated = new Set();
    function apply(text, mode2 = 'full') {
      const spans = matcher.find(text, mode2);
      let out = '', pos = 0;
      const applied = [];
      for (const s of spans) {
        if (!s.ent.on) continue; // kept on purpose: protected from smaller matches
        const orig = text.slice(s.start, s.end);
        const rep = replacement(s.ent, s.role, orig);
        out += text.slice(pos, s.start) + rep;
        applied.push({ start: s.start, end: s.end, outStart: out.length - rep.length, outEnd: out.length, orig, rep, ent: s.ent });
        generated.add(rep);
        pos = s.end;
      }
      out += text.slice(pos);
      return { text: out, spans: applied };
    }
    return { apply, generated, pseudo, mode, replacementFor: (e) => replacement(e, 'full', e.value) };
  }

  function applyCase(orig, rep, joinShape = false) {
    const letters = orig.replace(/[^\p{L}]/gu, '');
    if (letters.length > 1 && isUpper(letters)) return rep.toUpperCase();
    if (letters.length > 0 && isLower(letters)) return rep.toLowerCase();
    if (joinShape) return rep;
    return rep;
  }

  /* ---------------- leak check ---------------- */

  function leakCheck(outDocs, entities, plan, opts = {}) {
    const issues = [];
    const gen = plan.generated;
    const genSquash = new Set([...gen].map(squash));
    const genWords = new Set();
    for (const g of gen) for (const w of g.split(/[^\p{L}\p{N}]+/u)) if (w) genWords.add(w.toLowerCase());
    for (const p of plan.pseudo.values()) { if (p.first) { genWords.add(p.first.toLowerCase()); genWords.add(p.last.toLowerCase()); } if (p.flower) genWords.add(p.flower.toLowerCase()); }
    const on = entities.filter((e) => e.on);
    const off = entities.filter((e) => !e.on);
    const offSquash = new Set(off.flatMap((e) => [squash(e.value), ...(e.variants || []).map((v) => squash(v.text))]));
    const keep = new Set((opts.keep || []).map(squash));
    // 1. Any original variant still present
    const residual = makeMatcher(on);
    // 2. Fresh detection on the output
    const fresh = detect(outDocs.map((d) => ({ name: d.name, segments: d.segments })), { keep: opts.keep || [] });
    const seen = new Set();
    const ctx = (text, s, e) => text.slice(Math.max(0, s - 40), s) + '⟦' + text.slice(s, e) + '⟧' + text.slice(e, e + 40);
    for (const d of outDocs) {
      for (const seg of d.segments) {
        if (seg.mode === 'skip') continue;
        for (const sp of residual.find(seg.text, seg.mode)) {
          const val = seg.text.slice(sp.start, sp.end);
          if (genSquash.has(squash(val)) || gen.has(val)) continue;
          const k = 'r|' + squash(val);
          if (seen.has(k)) continue;
          seen.add(k);
          issues.push({ kind: 'residual', file: d.name, where: seg.where, value: val, type: sp.ent.type, context: ctx(seg.text, sp.start, sp.end), entityKey: sp.ent.key });
        }
      }
    }
    for (const e of fresh) {
      if (e.category === 'brand' || e.category === 'acronym' || e.category === 'date') continue;
      const sv = squash(e.value);
      if (genSquash.has(sv) || offSquash.has(sv) || keep.has(sv)) continue;
      if (/[\[\]]/.test(e.value)) continue;
      const words = e.value.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      if (words.length && words.every((w) => genWords.has(w.toLowerCase()) || STOP.has(w.toLowerCase()) || /^\d+$/.test(w) || ['person', 'organisation', 'redacted', 'example', 'link', 'contact', 'user', 'domain', 'name', 'location', 'email', 'phone', 'url', 'address', 'secret', 'removed', 'postcode', 'item'].includes(w.toLowerCase()))) continue;
      if (/example\.(com|org|net)$|\.example$|^192\.0\.2\.|^2001:db8|^0(7700 900|1632 960)|^\+44 1632 960|^00:00:5E:00:53/i.test(e.value)) continue;
      const k = 'f|' + sv;
      if (seen.has(k)) continue;
      seen.add(k);
      // locate it
      let where = null, context = '';
      for (const d of outDocs) {
        for (const seg of d.segments) {
          const i = seg.text.indexOf(e.value);
          if (i >= 0) { where = { file: d.name, where: seg.where }; context = ctx(seg.text, i, i + e.value.length); break; }
        }
        if (where) break;
      }
      if (!where) continue;
      issues.push({ kind: 'new', file: where ? where.file : '', where: where ? where.where : '', value: e.value, type: e.type, category: e.category, context, suggestion: { text: e.value, type: e.type === 'other' ? 'other' : e.type } });
    }
    // 3. Hidden / split spellings of names that were removed
    const squashedOut = outDocs.map((d) => ({ name: d.name, s: squash(d.segments.filter((x) => x.mode !== 'skip').map((x) => x.text).join(' ')).replace(/[^\p{L}\p{N}]/gu, '') }));
    for (const e of on) {
      if (e.type !== 'person' && e.type !== 'org') continue;
      const toks = (e.type === 'person' ? (e.parts || [e.value]) : [e.core || e.value]).map(squash).filter((t) => t.length >= 5 && !isWord(t));
      for (const t of toks) {
        for (const so of squashedOut) {
          if (so.s.includes(t) && !genSquash.has(t)) {
            const k = 'h|' + t + '|' + so.name;
            if (seen.has(k)) continue;
            // only report if the plain residual check did not already find it
            if (issues.some((i) => i.kind === 'residual' && squash(i.value).includes(t))) continue;
            seen.add(k);
            issues.push({ kind: 'hidden', file: so.name, value: t, type: e.type, context: 'Found with spacing or punctuation inside it, or joined to another word.', entityKey: e.key });
          }
        }
      }
    }
    // 4. Possible initials of removed people
    const initials = new Map();
    for (const e of on) if (e.type === 'person' && e.parts && e.parts.length >= 2) {
      const ini = (e.parts[0][0] + e.parts[e.parts.length - 1][0]).toUpperCase();
      if (!ACRONYMS.has(ini.toLowerCase())) initials.set(ini, e);
    }
    if (initials.size) {
      for (const d of outDocs) for (const seg of d.segments) {
        const re = /(?<![\p{L}\p{N}])([A-Z]{2})(?![\p{L}\p{N}])/gu;
        let m;
        while ((m = re.exec(seg.text))) {
          if (initials.has(m[1])) {
            const k = 'i|' + m[1];
            if (seen.has(k)) continue;
            seen.add(k);
            issues.push({ kind: 'initials', file: d.name, where: seg.where, value: m[1], type: 'person', context: ctx(seg.text, m.index, m.index + 2), suggestion: { text: m[1], type: 'other' } });
          }
        }
      }
    }
    return issues;
  }

  function corpusWords(docs) {
    const s = new Set();
    for (const d of docs) for (const seg of d.segments) for (const w of seg.text.split(/[^\p{L}]+/u)) if (w.length > 2) s.add(lowerSameLength(fold(w)));
    return s;
  }

  function retype(e, type) {
    e.type = type;
    e.category = type;
    if (type === 'person') { e.parts = e.value.split(/\s+/); e.single = e.parts.length === 1; }
    if (type === 'org') e.core = orgCore(e.value);
    e.variants = buildVariants(e, new Set());
    if (!e.variants.length) e.variants = [{ text: e.value, role: 'full' }];
  }
  return { detect, makePlan, leakCheck, corpusWords, orgCore, retype };
}
