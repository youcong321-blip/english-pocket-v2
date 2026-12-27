# Learning Content Integrity Audit

**Audited ref:** `main` at `7e7fabdd6874561f1ee0556aa494e4cbb60ede1a`  
**Audit date:** 2026-12-27  
**Method:** Parse the four JavaScript data arrays and check record counts, sequential IDs, normalized primary-text duplicates, required fields, nested dialogue/grammar fields, and common placeholder markers.

## Results

| Dataset | Actual records | Required | ID duplicates | Primary-text duplicates | Missing required fields | Placeholder matches |
|---|---:|---:|---:|---:|---:|---:|
| Vocabulary | 1,000 | 1,000 | 0 | 0 | 0 | 0 |
| Practical phrases | 500 | 500 | 0 | 0 | 0 | 0 |
| Dialogues | 50 | 50 | 0 | 0 | 0 | 0 |
| Grammar | 30 | 30 | 0 | 0 | 0 | 0 |

All four datasets have continuous IDs from 1 through the expected final ID. Primary-text duplicate detection normalizes Unicode, case, punctuation, and whitespace before comparison.

## Scope and limitations

- Dialogue checks include line role, speaker, English and Chinese text, key words, and key sentence.
- Grammar checks include title, rule, explanation, mistake note, and bilingual examples.
- Placeholder detection checks common markers such as `lorem ipsum`, `placeholder`, `待补充`, `示例内容`, `test data`, and `TODO`.
- Passing structural checks does **not** prove every translation, IPA transcription, example sentence, or grammar explanation is pedagogically perfect. Those require a separate human language-quality review.
- This report does not claim Android Chrome, PWA installation, device-level offline behavior, or physical-device persistence testing.

The same structural checks are maintained as an automated Node.js test in `tests/content-integrity.test.js`.
