/**
 * 100% synthetic, fictional sample conversion datasets (Section 6 & Section 9).
 * Uses .example reserved domains and fictional 555-01xx test numbers exclusively.
 * Not suitable for actual Google Ads uploads.
 */

export type SampleScenarioKind = 'clean' | 'issues';

export const CLEAN_SAMPLE_FILENAME = 'synthetic-clean-conversions.csv';
export const ISSUES_SAMPLE_FILENAME = 'synthetic-problem-conversions.csv';

/**
 * Sample A — Clean conversion dataset (5 rows).
 * Produces 0 blocking errors, 0 warnings, 5 ready records, and 0 duplicate candidates
 * in BOTH Offline Conversion Import and Enhanced Conversions for Leads workflows.
 */
export const CLEAN_SAMPLE_CSV = [
  'gclid,conversion_event_time,conversion_action,email,phone_number,conversion_value,currency_code,event_source,order_id',
  'CjwKCAiA9syntheticClickId0001Alpha,2026-10-14T14:22:10Z,Qualified DemoBooked,alex.rivera@acme-corp.example,+14155550101,450.00,USD,WEB,SYN-ORD-0001',
  'CjwKCAiA9syntheticClickId0002Bravo,2026-10-14T16:05:44Z,Qualified DemoBooked,samira.patel@northwind.example,+14155550102,1200.00,USD,WEB,SYN-ORD-0002',
  'CjwKCAiA9syntheticClickId0003Charl,2026-10-15T09:18:00Z,Enterprise TrialSignup,lukas.mueller@atelier-eu.example,+49305550103,890.50,EUR,WEB,SYN-ORD-0003',
  'CjwKCAiA9syntheticClickId0004Delta,2026-10-15T11:40:30Z,Qualified DemoBooked,claire.dubois@maison.example,+33155501040,320.00,EUR,PHONE,SYN-ORD-0004',
  'CjwKCAiA9syntheticClickId0005EchoX,2026-10-16T18:55:12Z,Enterprise TrialSignup,kenji.sato@tokyo-labs.example,+81355501055,1500.00,USD,IN_STORE,SYN-ORD-0005',
].join('\r\n');

/**
 * Sample B — Deliberately broken synthetic conversion dataset (7 rows) demonstrating:
 * 1. Structural header error: column "1st_touch_channel" starts with a digit instead of letter/underscore.
 * 2. Row #1: Valid baseline record (used to trigger exact duplicate candidate on Row #6).
 * 3. Row #2: Ambiguous numeric slash date ("03/04/2026 09:15:00") + missing '+' E.164 phone ("14155550112").
 * 4. Row #3: Missing timezone offset ("2026-10-18T11:20:00") + currency symbol in value ("$620.00") + invalid currency ("US$").
 * 5. Row #4: Corrupted scientific-notation GCLID ("1.8492E+21") + malformed email ("marco.rossi.invalid") + punctuation in phone ("+1 (415) 555-0114").
 * 6. Row #5: Invalid event_source ("NEWSLETTER") + inconsistent conversion_action casing ("qualified demobooked").
 * 7. Row #6: Duplicate conversion candidate repeating Row #1's click/user identifier, action, timestamp, and order_id.
 * 8. Row #7: Structural row-width mismatch (extra unquoted comma producing 11 columns instead of 10).
 */
export const ISSUES_SAMPLE_CSV = [
  'gclid,conversion_event_time,conversion_action,email,phone_number,conversion_value,currency_code,event_source,order_id,1st_touch_channel',
  'CjwKCAiA9syntheticBrokenRow0001Base,2026-10-14T14:22:10Z,Qualified DemoBooked,jordan.lee@fictional-b2b.example,+14155550111,500.00,USD,WEB,SYN-DUP-9001,paid_search',
  'CjwKCAiA9syntheticBrokenRow0002Date,03/04/2026 09:15:00,Qualified DemoBooked,taylor.kim@fictional-b2b.example,14155550112,300.00,USD,WEB,SYN-ERR-9002,paid_search',
  'CjwKCAiA9syntheticBrokenRow0003NoTz,2026-10-18T11:20:00,Qualified DemoBooked,priya.nair@fictional-b2b.example,+14155550113,$620.00,US$,WEB,SYN-ERR-9003,paid_search',
  '1.8492E+21,2026-10-18T15:45:00Z,Qualified DemoBooked,marco.rossi.invalid,+1 (415) 555-0114,750.00,EUR,WEB,SYN-ERR-9004,paid_search',
  'CjwKCAiA9syntheticBrokenRow0005Enum,2026-10-19T08:10:00Z,qualified demobooked,elena.vargas@fictional-b2b.example,+34915550115,210.00,EUR,NEWSLETTER,SYN-ERR-9005,paid_search',
  'CjwKCAiA9syntheticBrokenRow0001Base,2026-10-14T14:22:10Z,Qualified DemoBooked,jordan.lee@fictional-b2b.example,+14155550111,500.00,USD,WEB,SYN-DUP-9001,paid_search',
  'CjwKCAiA9syntheticBrokenRow0007Wide,2026-10-19T12:00:00Z,Qualified DemoBooked,noah.chen@fictional-b2b.example,+14155550117,410.00,USD,WEB,SYN-ERR-9007,unquoted,extra_column',
].join('\r\n');
