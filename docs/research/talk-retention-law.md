# Keeping the talk: what the law says (KR, US, EU, JP)

Researched 2026-12-09 against primary sources only (statute text, official journal, regulator documents). This is research, not legal advice.

Scope: `talk_lines` (`app-shell/migrations/0014_talk.sql`) keeps every line the person and the agent say, per person, with attachments only as a count. It is deleted with "Delete my data" (`ON DELETE CASCADE` on `people`). No retention period is set yet. The live privacy policy (tiffin.club/privacy, checked 2026-12-09) has four lines and does not mention the talk, a retention period, model providers or overseas processing.

How texts were read: Korean law from law.go.kr (current consolidated versions). EU acts from the Publications Office copy of the Official Journal (EUR-Lex blocks automated requests). California code text from the Legislature's own bulk data (`downloads.leginfo.legislature.ca.gov`, `pubinfo_2025.zip`, `LAW_SECTION_TBL`), because leginfo's web pages block automated requests. US Code from govinfo.gov. Japanese law from the e-Gov law API.

## Answer

**Claim 1: "tiffin is legally obliged to keep the talk server-side."** False in all four jurisdictions. No rule found requires an app like tiffin to keep what was said in a conversation.
- **KR:** The rules that require keeping something cover other records. Logs of who accessed the personal-data system must be kept for 1–2 years, and data subjects are expressly excluded from those logs. Telecom metadata logs (3 or 12 months) apply only if tiffin is a telecom business operator, which is unclear, and never cover content. E-commerce transaction records (6 months to 5 years) apply once checkout runs. PIPA points the other way: destroy without delay once the retention period has passed or the purpose is achieved.
- **US:** There is no standing duty. Preservation applies only on a government request (90 days, renewable), for one year after a CSAM report tiffin files, or under a litigation hold. SB 243's report must not contain any personal information about users.
- **EU:** The AI Act's log-keeping duties (at least 6 months) apply only to high-risk AI systems; for Annex III systems they apply from 2 Dec 2027. tiffin is not high-risk. GDPR requires storage limitation instead.
- **JP:** No retention duty. The APPI asks businesses to try to delete data without delay once it is no longer needed.

**Claim 2: "Keeping the talk helps improve the product."** Partly true. Whether it helps is a product question, not a legal one. Legally, using the kept talk to improve the product is a separate purpose from showing the talk back to the person, and each jurisdiction needs its own basis and notice for it:
- **KR:** separate consent, a documented compatible-use test, or pseudonymisation for "scientific research", which includes technology development.
- **EU:** not "contract"; legitimate interest with a balancing test (an opt-out from the outset is a listed mitigating measure), or consent.
- **US:** disclose it before collecting. Do not apply it to talk that was collected under a policy that did not say so (FTC Act §5 deception; the FTC's own AI statements are not verified here).
- **JP:** the purpose must be specified and published. A new, unrelated purpose needs prior consent.

Keeping the talk to sync it across windows is lawful as a disclosed service purpose with a set retention period. The law allows it but does not require it.

## South Korea (primary market)

| Rule | What it requires | Applies to tiffin? | In force | Source |
|---|---|---|---|---|
| PIPA Art. 3(1),(2),(7) | State a clear purpose; collect only the minimum; do not use outside the purpose; anonymise, or failing that pseudonymise, where that still achieves the purpose | Yes | Current text since 2026-09-11 (Act 21445) | [law.go.kr PIPA](https://www.law.go.kr/법령/개인정보보호법) Art. 3 |
| PIPA Art. 15(1),(2) | A lawful basis is needed (consent, contract, legitimate interest …). Consent must state the purpose, the items, **the retention period**, and the right to refuse | Yes | as above | PIPA Art. 15 |
| PIPA Art. 16(1) | Minimum collection; the processor bears the burden of proving it is the minimum | Yes | as above | PIPA Art. 16 |
| PIPA Art. 15(3); Decree Art. 14-2 | Further use without consent only within a scope reasonably related to the original purpose. Weigh: relatedness, predictability, harm, pseudonymisation or encryption. If such use is ongoing, **publish the criteria in the privacy policy** | Yes, if the talk is reused (e.g. evals) without consent | Decree text since 2026-11-10 (Pres. Decree 36804) | PIPA Art. 15(3); [Decree](https://www.law.go.kr/법령/개인정보보호법시행령) Art. 14-2 |
| PIPA Art. 18(1),(2)1; Art. 22(1) | No use beyond the Art. 15(1) scope unless there is **separate** consent, asked for item by item | Yes (improvement or training as a new purpose) | as above | PIPA Arts. 18, 22 |
| PIPA Art. 21(1)–(3); Decree Art. 16 | **Destroy without delay** once the retention period has passed or the purpose is achieved, unless another law requires keeping it. Deletion must be irrecoverable. Records kept under another law must be stored separately | Yes | as above | PIPA Art. 21; Decree Art. 16 |
| PIPA Art. 23(1) | Sensitive data (health, beliefs, sex life, political views …) only with consent separate from other consents, or where a law permits | Yes, if the talk contains such data | as above | PIPA Art. 23 |
| PIPA Art. 2(8), 28-2, 28-4 | Pseudonymised data may be processed **without consent** for "scientific research", defined to include technology development and testing. Requires keeping the re-identification information separate, safeguards, and records | Yes, an option for improvement | as above | PIPA Arts. 2(8), 28-2, 28-4 |
| PIPA Art. 26(2), 28-8(1)3, 28-8(2) | Disclose outsourced processing (the model provider, the hosting provider). For overseas transfer or storage needed for the contract, publish the country, timing, method, recipient, purpose and retention, and how to refuse | Yes: the talk goes to Anthropic or OpenAI, and is stored on Cloudflare | as above | PIPA Arts. 26, 28-8 |
| PIPA Art. 29; Decree Art. 30(1)5; PIPC Notice 2026-9 Art. 8(1) | **Keep access logs** of people who access the personal-data system for **≥1 year**, or **≥2 years** at 50,000+ data subjects or with sensitive data. **Data subjects are excluded** from these logs | Yes, but this covers staff and admin access, not the talk | Notice since 2026-07-01 | [Safety-measures notice](https://www.law.go.kr/행정규칙/개인정보의안전성확보조치기준) Art. 8 |
| PIPA Art. 30(1); Decree Art. 31(1) | The privacy policy must state: purposes; **processing and retention period**; destruction procedure; outsourcing; pseudonymised processing; rights and how to use them; the privacy officer; items processed; overseas transfer; safety measures | Yes | as above | PIPA Art. 30; Decree Art. 31 |
| PIPA Arts. 36, 37 | Right to deletion; right to stop processing and to withdraw consent | Yes | as above | PIPA Arts. 36, 37 |
| AI Basic Act Art. 31(1),(2); Decree Art. 23 | An AI business operator, including an **AI-using business** (Art. 2(7)나) that offers a generative-AI service, must **tell users in advance** that the service runs on generative AI (in the terms, on screen, …) and must **label outputs** as AI-generated (human-readable, or machine-readable plus at least one notice). Exempt where AI use is obvious from the name, screen or output (Decree 23(4)1). Fine up to KRW 30M for breaching 31(1) (Art. 43(1)1) | Yes (tiffin uses Claude or ChatGPT to answer and to make pages) | 2026-01-22 | [AI Basic Act](https://www.law.go.kr/법령/인공지능발전과신뢰기반조성등에관한기본법) Arts. 2, 31, 43; [Decree](https://www.law.go.kr/법령/인공지능발전과신뢰기반조성등에관한기본법시행령) Art. 23 |
| AI Basic Act Arts. 33–34; Decree Art. 27(2) | Only for **high-impact AI**: risk management, explanation, user protection, human oversight, and **keeping documents for 5 years** | No. tiffin's uses are not in the Art. 2(4) domains (energy, health care, hiring and lending decisions, transport, public decisions, student assessment …) | 2026-01-22 | Arts. 2(4), 34; Decree Art. 27 |
| AI Basic Act Art. 32; Decree Art. 24 | Safety duties for systems trained with ≥10^26 FLOPs | No (model developers) | 2026-01-22 | Art. 32; Decree Art. 24 |
| Communications Secrecy Act Art. 2(11), 15-2; Decree Art. 41(2) | A **telecom business operator** must keep "communication confirmation data" (**metadata**: dates, times, counterpart numbers, internet log records, access location) for ≥12 months, or **≥3 months for internet log records and access location**. Content is not included | Unclear. The duty falls on a 전기통신사업자, which under the Telecommunications Business Act (Art. 2(6),(8)) means a provider that mediates *others'* communication. A person talking with tiffin's own agent arguably is not that. Even where it applies, it covers metadata, not the talk | Act text since 2026-10-02 | [통신비밀보호법](https://www.law.go.kr/법령/통신비밀보호법) Arts. 2, 15-2; [Decree](https://www.law.go.kr/법령/통신비밀보호법시행령) Art. 41; [전기통신사업법](https://www.law.go.kr/법령/전기통신사업법) Art. 2 |
| E-Commerce Act Art. 6; Decree Art. 6 | A business (or a mail-order intermediary, for records in its own system) keeps: ads **6 months**; contract and withdrawal **5 years**; payment and supply **5 years**; **consumer complaints and disputes 3 years**. These may be kept despite a consent withdrawal (identifying data only) and must be stored separately | Yes, once checkout or online sales run. It covers transaction records, not the talk. If a talk line is itself the record of a purchase complaint, that record falls under the 3-year rule (inference) | Act since 2026-07-21; Decree since 2026-12-01 | [전자상거래법](https://www.law.go.kr/법령/전자상거래등에서의소비자보호에관한법률) Art. 6; [Decree](https://www.law.go.kr/법령/전자상거래등에서의소비자보호에관한법률시행령) Art. 6 |
| PIPC, 「생성형 인공지능(AI) 개발·활용을 위한 개인정보 처리 안내서」 (2025-08-06) | Guidance for businesses that build services on commercial LLM APIs. It covers the legal basis for training AI on users' personal data, organised by lifecycle stage | Yes (as guidance) | Published 2025-08-06 | Government press release: [korea.kr](https://www.korea.kr/news/policyNewsView.do?newsId=148947194). **The guide's text was not reachable** (pipc.go.kr and kisa.or.kr block automated requests) |

## United States

| Rule | What it requires | Applies to tiffin? | In force | Source |
|---|---|---|---|---|
| General federal duty to keep chat content | None found among the sources checked (this is an absence, not a cited rule) | n/a | n/a | Not verified to be exhaustive |
| 18 U.S.C. §2703(f) | On a **government request**, a provider of electronic communication or remote computing service must preserve the records it holds for 90 days, plus 90 more on a renewed request | Possibly, and only when asked | Current | [govinfo](https://www.govinfo.gov/content/pkg/USCODE-2024-title18/html/USCODE-2024-title18-partI-chap121-sec2703.htm) §2703(f) |
| 18 U.S.C. §2258A(a),(f),(h) | Report apparent CSAM to the CyberTipline on actual knowledge. A report counts as a preservation request: **keep the reported content for 1 year**. No duty to monitor or scan (f) | Possibly (pages and attachments), only after a report | (h) as amended May 7, 2024 | [govinfo](https://www.govinfo.gov/content/pkg/USCODE-2024-title18/html/USCODE-2024-title18-partI-chap110-sec2258A.htm) |
| FTC Act §5, 15 U.S.C. §45(a)(1) | Deceptive or unfair acts or practices are unlawful. Doing with the talk what the privacy policy does not say (for example, training on it) risks deception (inference from the statute) | Yes | Current | [govinfo](https://www.govinfo.gov/content/pkg/USCODE-2024-title15/html/USCODE-2024-title15-chap2-subchapI-sec45.htm) |
| CCPA "business", Civ. Code §1798.140(d)(1) | Applies only above **$26,625,000** gross revenue (2025–26; **$28,488,750** from 2027-01-01), or when buying, selling or sharing the personal data of 100,000+ consumers or households, or when 50%+ of revenue comes from selling or sharing | Unclear, probably not yet (it depends on revenue; tiffin does not sell or share) | Thresholds per CPPA | [CPPA statute PDF](https://cppa.ca.gov/pdf/20260101_ccpa_statute.pdf); [CPPA thresholds](https://cppa.ca.gov/regulations/cpi_adjustment.html) |
| CCPA §1798.100(a)(1),(3),(c); Regs §7002, §7012(e)(4) | At collection: state the purposes and **how long each category is kept** (or the criteria). Keep data **no longer than reasonably necessary** for the disclosed purpose. Collection, use and retention must be **reasonably necessary and proportionate**. No new incompatible purpose without notice | If CCPA applies | Prop. 24 text operative 2023-01-01; Regs effective 2026-01-01 | §1798.100; [CCPA Regs](https://cppa.ca.gov/regulations/pdf/ccpa_statute_eff_20260101.pdf) §§7002, 7012 |
| CCPA §1798.105 | Delete on a verified request, and tell service providers and contractors to delete. Exceptions in (d) (e.g. completing a transaction, security, legal compliance) | If CCPA applies | as above | §1798.105 |
| SB 243, Bus. & Prof. Code §§22601–22606 | "Companion chatbot": adaptive, human-like responses, **capable of meeting a user's social needs**, anthropomorphic features, sustains a relationship across interactions. Excluded: bots used only for customer service, business operations, **productivity**, research or technical help. Operators must: disclose that the bot is AI where a reasonable person could be misled (22602(a)); keep and **publish** a suicide and self-harm protocol (22602(b)); take measures for known minors (22602(c)); disclose that it may not suit some minors (22604); report annually from **2027-07-01** with counts and protocols only, **no user identifiers or personal information** (22603). Private right of action, ≥$1,000 per violation (22605) | **Unclear.** It depends on whether tiffin's agent is designed to meet social needs with anthropomorphic features, or falls under the productivity exclusion. Even if it applies, it creates **no duty to keep the talk** | 2026-01-01 | Text from the Legislature's bulk data; [leginfo §22601](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=BPC&sectionNum=22601) |
| Bus. & Prof. Code §§17940–17941 (bot disclosure) | Unlawful to use a bot online to mislead a person in California about its artificial identity in order to drive a purchase or sale. Clear disclosure is a safe harbour | Yes, for brand and checkout talk | Operative 2019-07-01 | [leginfo §17941](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=BPC&sectionNum=17941) |
| California AI Transparency Act, Bus. & Prof. Code §22757 et seq. | Covered providers must embed latent disclosures in **image, video or audio** that their GenAI system creates, and offer a detection tool | Unclear, likely not (tiffin makes text and pages and does not produce a GenAI system itself); not analysed in depth | As amended 2026-09-30 | [leginfo §22757.1](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=BPC&sectionNum=22757.1) |
| COPPA, 16 CFR §312.3, §312.10 | Applies to services directed to children or with actual knowledge of a child under 13. Retention only as long as reasonably necessary, plus a written retention policy | No, while the age gate holds and there is no actual knowledge | §312.10 current text | [eCFR Part 312](https://www.ecfr.gov/current/title-16/part-312) |

## European Union (later market)

| Rule | What it requires | Applies to tiffin? | In force | Source |
|---|---|---|---|---|
| GDPR Art. 3(2)(a) | Applies to a non-EU controller offering services to people in the EU | On EU launch | Since 2018-05-25 | [Reg. 2016/679](https://eur-lex.europa.eu/eli/reg/2016/679/oj) Art. 3 |
| GDPR Art. 5(1)(b),(c),(e), 5(2) | Purpose limitation; data minimisation; **storage limitation** (no longer than necessary for the purpose); the controller must be able to show compliance | Yes | as above | Art. 5 |
| GDPR Art. 6(1); EDPB Guidelines 2/2019 ¶¶48–49 | Each purpose needs a basis. "**Service improvement**" generally **cannot** rest on contract (6(1)(b)). Use legitimate interest or consent | Yes | Guidelines v2.0, 2019-10-08 | Art. 6; [EDPB 2/2019](https://www.edpb.europa.eu/system/files/documents/files/file1/edpb_guidelines-art_6-1-b-adopted_after_public_consultation_en.pdf) |
| GDPR Art. 9(1) | Health, beliefs, sex life and similar data are prohibited unless an Art. 9(2) exception applies | Yes, if the talk contains them | as above | Art. 9 |
| GDPR Art. 13(1)(c),(d), 13(2)(a) | Tell people the purposes and legal basis, the legitimate interest relied on, and **the storage period** (or the criteria) | Yes | as above | Art. 13 |
| GDPR Arts. 17, 25(2), 35(1) | Erasure; privacy by default, including **storage period**; a DPIA where new technology is likely to create high risk | Yes | as above | Arts. 17, 25, 35 |
| EDPB Opinion 28/2024 ¶¶92, 95, 102(b) | Legitimate interest can cover AI development or deployment after a three-step test. A privacy-policy mention alone does not make processing reasonably expected (¶92). It matters whether user data only personalises that user's service or **improves the model for everyone** (¶95). An **unconditional opt-out from the outset** is a mitigating measure (¶102(b)) | Yes (guidance) | Adopted 2024-12-17 | [EDPB Opinion 28/2024](https://www.edpb.europa.eu/system/files/documents/2024-12/edpb_opinion_202428_ai-models_en.pdf) |
| AI Act Arts. 12, 19(1), 26(6) | Logs for **high-risk** systems; providers and deployers keep them **≥6 months** | No (not high-risk). Annex III high-risk duties apply from **2 Dec 2027** | Per Art. 113(c) as amended by Reg. 2026/1744 | [Reg. 2024/1689](https://eur-lex.europa.eu/eli/reg/2024/1689/oj); [Reg. 2026/1744](https://eur-lex.europa.eu/eli/reg/2026/1744/oj) Art. 1(40) |
| AI Act Art. 50(1),(2),(5) | A provider of an AI system that **interacts with people** must make sure they are told it is AI, unless that is obvious. Providers of systems that **generate synthetic text** must mark outputs in a machine-readable, detectable way (not for standard editing assistance). Tell people at the first interaction at the latest. A provider is whoever develops an AI system, or has one developed, and puts it into service **under its own name** (Art. 3(3)) | Yes on EU launch (tiffin's agent under the tiffin name; inference on provider status) | **2 Aug 2026**. For 50(2), systems already on the market before that date have until **2 Dec 2026** (Art. 111(4)) | Arts. 3, 50, 113; Reg. 2026/1744 Art. 1(39) |
| AI Act Art. 53 | Duties for providers of general-purpose AI **models** | No (Anthropic, OpenAI) | 2025-08-02 | Arts. 53, 113 |
| GDPR "Digital Omnibus" (2025/0360(COD)), incl. proposed Art. 88c (AI and legitimate interest) | Proposal only | n/a | **Not adopted**: "Awaiting committee decision" | [EP Legislative Observatory](https://oeil.europarl.europa.eu/oeil/en/procedure-file?reference=2025/0360(COD)) |

## Japan (later market)

| Rule | What it requires | Applies to tiffin? | In force | Source |
|---|---|---|---|---|
| APPI Art. 17(1),(2) | Specify purposes as far as possible. A change must stay within what is reasonably related to the original purpose | Yes on JP launch | Consolidated text, latest amendment in force 2026-11-02 | [APPI (e-Gov)](https://laws.e-gov.go.jp/law/415AC0000000057) Art. 17 |
| APPI Art. 18(1) | No handling beyond the specified purposes without **prior consent** | Yes | as above | Art. 18 |
| APPI Art. 20(2) | Prior consent to acquire sensitive data (要配慮個人情報) | Yes, if the talk contains it | as above | Art. 20 |
| APPI Arts. 21(1),(3), 32(1) | Notify or publish the purposes and any change to them; make the purposes and request procedures for retained data available | Yes | as above | Arts. 21, 32 |
| APPI Art. 22 | **Endeavour** to delete personal data without delay once it is no longer needed (a best-efforts duty) | Yes | as above | Art. 22 |
| APPI Art. 35(5),(6) | Right to request stopping use or deletion once the business no longer needs the data | Yes | as above | Art. 35 |
| PPC caution on generative AI services (2023-06-02), (1)② | A business entering personal data into a generative AI service without consent **may breach the APPI** if the provider uses it for anything other than producing the response. **Confirm the provider does not use it for machine learning** | Yes: tiffin sends the talk to Claude or ChatGPT | 2023-06-02 | [PPC page](https://www.ppc.go.jp/news/careful_information/230602_AI_utilize_alert/); [PDF](https://www.ppc.go.jp/files/pdf/230602_alert_generative_AI_service.pdf) |
| AI Promotion Act (Act No. 53 of 2025) Arts. 7, 13, 16 | Businesses using AI must cooperate with state measures. The state issues guidelines and may advise. **No retention, labelling or logging duty** on businesses | Yes (general duty to cooperate) | 2025-06-04; Chs. 3–4 from 2025-09-01 | [e-Gov](https://laws.e-gov.go.jp/law/507AC0000000053) Arts. 7, 13, 16, Suppl. Art. 1 |

## What this means for tiffin

1. **Stop treating keeping as an obligation.** It is a choice, and it is lawful only for named purposes. Name two separately: (a) showing the same talk in every window and device, and (b) improving tiffin. Each needs its own basis (PIPA Arts. 3, 15, 18; GDPR Arts. 5(1)(b), 6; APPI Arts. 17–18).
2. **Set a retention period for `talk_lines`, disclose it, and enforce it in code.** No law fixes a number for chat content, but each one requires a period, or criteria, and deletion when it expires:
   - **KR:** PIPA 15(2)3, 21(1), 30(1)2.
   - **EU:** GDPR 5(1)(e), 13(2)(a), 25(2).
   - **US:** CCPA 1798.100(a)(3), if it applies.
   - **JP:** APPI 22.

   Deletion must be irrecoverable (PIPA Decree 16(1)1), so copies held in backups or restore points count as kept copies until they expire (inference).
3. **Rewrite the privacy policy.** At minimum, cover the PIPA Art. 30(1) and Decree 31(1) items for the talk:
   - purposes;
   - items (the text of both sides and the attachment count);
   - the retention period;
   - how data is destroyed;
   - outsourcing to the model providers and Cloudflare (Art. 26(2));
   - the overseas-transfer details under Art. 28-8(2): country, timing, method, recipient, purpose and retention, and how to refuse;
   - rights and how to use them;
   - the privacy officer;
   - safety measures.

   If tiffin reuses the talk under PIPA 15(3), publish the compatibility criteria (Decree 14-2(2)).
4. **Keep improvement use off until a basis is chosen and announced:**
   - **KR:** separate, itemised consent (Arts. 18(2)1, 22(1)), or pseudonymised processing for research and technology development (Arts. 2(8), 28-2, 28-4, listed in the policy under Art. 30(1)4의2).
   - **EU:** legitimate interest with a balancing test and an opt-out from the outset (EDPB 28/2024 ¶102(b)), or consent. Not contract (EDPB 2/2019 ¶49).
   - **US:** say so in the notice before collecting (CCPA 1798.100(a)(1), if it applies). Do not apply it retroactively to talk kept under the current four-line policy (FTC Act §5 deception; inference).
   - **JP:** a specified, published purpose (Arts. 17, 21). Consent if the purpose is unrelated to the original one (Arts. 17(2), 18(1)).

   No exemption for "evals" or "analysis" was found: they are uses of the data like any other.
5. **Sensitive content in the talk:** separate consent or a statutory exception before processing it for any purpose beyond answering (PIPA 23(1); GDPR 9(1); APPI 20(2)). Training on it is the riskiest use.
6. **Model providers:** confirm, and record, that API inputs are not used for the provider's training (PPC 2023 (1)②). List the providers as outsourcees or recipients (PIPA 26(2), 28-8).
7. **AI disclosure:**
   - **KR, now:** tell users before use that tiffin runs on generative AI, in the terms or on screen (AI Basic Act 31(1), Decree 23(1); fine up to KRW 30M). Mark pages as AI-generated, human-readable or machine-readable plus one notice (31(2), Decree 23(2)), unless AI use is obvious from the name, screen or output (Decree 23(4)1).
   - **EU, on launch:** Art. 50(1),(2),(5).
   - **US:** disclose that the agent is a bot in commerce talk (Bus. & Prof. Code 17941). Decide whether SB 243 applies. If it does, add the AI notice, the published self-harm protocol, the minors disclosure, and the 2027 report (which must not contain personal information).
8. **Delete my data** already removes `talk_lines`, which meets PIPA 36, GDPR 17 and CCPA 1798.105. Also tell processors to delete (CCPA 1798.105(c)(1)). Once checkout lands, order and complaint records must **survive** deletion (E-Commerce Act Art. 6(2); PIPA 21(1) proviso). Store them **apart** from the talk (PIPA 21(3); E-Commerce Decree 6(2)3).
9. **Logs that must be kept are access logs, not talk:** keep records of staff and admin access to the personal-data system (and downloads) for ≥1 year, or ≥2 years at 50,000+ people or with sensitive data, protected against tampering (PIPC Notice Art. 8).
10. **Preservation on demand:** be able to place a hold on one person's lines so that retention expiry skips them, for a US government preservation request (§2703(f), 90 days, renewable) or after a CyberTipline report (§2258A(h), 1 year). Neither creates a standing duty to keep anything.

## Not verified

- **PIPC generative-AI guide (2025-08-06), full text,** including its position on training on users' chat data. pipc.go.kr and kisa.or.kr return "Request Blocked" to automated requests. Only the government press release was read.
- **PIPC's AI-service inspections** (e.g. the 2024 pre-inspection of LLM services) and any later corrective orders.
- **MSIT notices on the AI Basic Act**, e.g. any grace period before fines. msit.go.kr was unreachable.
- **정보통신망법**: not checked for chat-specific duties.
- **Whether tiffin is a 전기통신사업자** (telecom business operator): this is my reading of the definitions, not a regulator's ruling.
- **FTC staff statements on AI and customer data** (Jan and Feb 2024 posts on keeping privacy commitments and on quietly changing terms to train AI). ftc.gov blocks automated requests, so nothing here relies on them.
- **NYT v. Microsoft/OpenAI preservation orders** (S.D.N.Y. 1:23-cv-11195; 2025): the dockets were unreachable (courtlistener blocked; not on govinfo). General litigation-hold rules (FRCP 37(e)) were not checked.
- **Other US states** (e.g. New York's companion-model law, Utah's AI disclosure law, Colorado's AI Act): not checked.
- **California AI Transparency Act**: the covered-provider scope after SB 1000 (2026) was read only in part.
- **Japan**: PPC guideline treatment of sensitive data that a person types in themselves; the Telecommunications Business Act (secrecy of communications): not checked.
- **Cloudflare D1** storage location and backup retention for `talk_lines`: not checked. This determines the overseas-transfer disclosure and what "irrecoverable deletion" covers.
