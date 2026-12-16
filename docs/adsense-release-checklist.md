# AdSense release checklist — 2026-12-17

## Code review
- ads.txt: existing publisher declaration; robots.txt allows crawling.
- play.html, privacy.html, terms.html: no direct AdSense loader or ad unit in inspected markup.
- index.html, guide.html, blog.html: direct AdSense loader; review Auto ads placement before enabling.
- teaching.html, research.html, tools.html: account metadata only, no direct loader.
- No CMP marker found in inspected static markup; this does not establish dashboard configuration.
- Do not add ad loaders to student practice, quiz, submission, score or account screens.
- Review scripts, runtime ad injection and separate app subdomains before claiming ad-free behavior.
- Preserve main branch top-page changes.

## Required dashboard checks before ads go live
1. In AdSense Sites verify the intended domain, ownership and site review status.
2. Privacy & messaging: configure and publish an appropriate Google-certified CMP for EEA/UK/Switzerland if serving ads there; review other applicable regions and child-directed content obligations.
3. Auto ads: exclude student practice, submission, login/results and policy pages; review preview to prevent misleading placements. Prefer editorial articles. Disable intrusive formats for classroom use.
4. Confirm data handling disclosures match actual services and consent behavior, and test consent choices in a clean browser.
5. Confirm public robots.txt, ads.txt, sitemap, canonical URLs and actual navigation after merge/deploy.
6. Run static and browser audits on integrated commit; verify real devices and English layout.
7. Submit for review only after above checks. No approval guarantee.

References:
- https://support.google.com/adsense/answer/7299563
- https://support.google.com/adsense/answer/48182
- https://support.google.com/adsense/answer/13554116
- https://support.google.com/publisherpolicies/answer/11112688
