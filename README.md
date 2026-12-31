# IOUEDS — synthetic evidence workbench v0.1.0

Local original implementation; candidate only, not published. The MIT notice
covers only this newly written candidate. It makes no statement about the
historical IOUEDS repository, licensing or artifacts; those were not accessed.

## Run

Open index.html directly in a modern browser from a local file. No server,
package installation, sign in or network service is needed. For SHA-256 the
browser must expose Web Crypto in a local-file secure context; if it does not,
the application refuses receipt creation/import. Use a browser that supports it.
Node.js 22+ is only needed for tests: run node --test test.cjs.

Load the invented lantern sample or enter invented claims and evidence. Use
uppercase bounded identifiers (letters, digits, underscore, hyphen) and the
same declared family for evidence from a related source. Review the debt list.
Edit or remove records deliberately. Removing a claim requires first removing
its evidence. Create an exact canonical receipt, manually download or copy it,
and paste/import it later. Import refuses malformed, noncanonical or changed
receipts and never silently replaces the current workset. Nothing is saved
automatically; leaving/reloading the page loses the temporary workset.

## Policy and limits

* Status: conflict if any declared source family supports and any challenges;
  challenged if a challenge is present with no support; qualified support
  if at least two declared supporting families and no challenge; limited support
  for one; unresolved otherwise. Inconclusive records remain visible and debt
  persists. A family may register more than one relationship without becoming
  multiple independent sources.
* These are synthetic bookkeeping labels, not confidence probabilities,
  real-world findings, truth certification or claims that sources are independent.
  Scope outside the synthetic fixture is refused structurally; no attempt is made
  to interpret free text or detect real-world statements. Do not enter actual,
  personal, confidential, private, medical, legal, financial or credential data.
* Versioned canonical ASCII-compatible JSON ordering (keys are sorted;
  strings retain their exact Unicode spelling); receipt verification recomputes
  policy outputs and SHA-256. Canonical import is strict, so prettified JSON,
  appended newline, duplicate keys or noncanonical spelling are refused.
  A party can independently alter a workset and recompute its digest: hash
  integrity is not authentication, identity, signature or proof of correctness.
* Limits: 36 claims, 108 evidence records, IDs at most 32 characters,
  notes and claim text at most 400 UTF-16 code units, workset at most 65,536
  UTF-8 bytes and receipt/import at most 196,608 bytes. No external libraries,
  network, account, auto-storage, provider, or release authority.
* Export is a manual browser download; the browser/OS may persist that file.
  The app does not provide encryption, multi-user custody, secure deletion,
  external evidence acquisition, or real-world decision support.

Independent review and human release decision remain separate. Test evidence
is not proof of production readiness or an authenticated result.
