import { describe, expect, it } from 'vitest';
import { disposition } from '../seed/release';
import { DataTransformer } from '../transform';
import { identify } from '../seed/backfill';
import organizations from '../seed/organizations.json';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('Singapore releases', () => {
  const release = { fiscalYear: 2026, quarter: 2 };
  const prior = {
    visaClass: 'H_1B1_Singapore',
    caseStatus: 'Certified',
    decisionDate: new Date('2026-01-01'),
    release,
  };
  it('keeps a newer withdrawal when an older workbook is replayed', () => {
    const later = {
      caseStatus: 'Certified___Withdrawn',
      decisionDate: '2026-03-15',
    };
    expect(disposition(prior, later, release)).toBe('update');
    const withdrawn = {
      ...prior,
      ...later,
      decisionDate: new Date(later.decisionDate),
    };
    expect(disposition(withdrawn, prior, release)).toBe('historical');
    expect(disposition(prior, later, { ...release, quarter: 1 })).toBe(
      'historical',
    );
    expect(
      disposition(
        prior,
        { ...later, decisionDate: prior.decisionDate },
        release,
      ),
    ).toBe('review');
    expect(() =>
      disposition({ ...prior, visaClass: 'H_1B1_Chile' }, later, release),
    ).toThrow();
  });
  it('retains missing decisions, pay units, schedule and title while preserving original cents', async () => {
    const raw = {
      CASE_NUMBER: 'test',
      CASE_STATUS: 'Certified',
      VISA_CLASS: 'H-1B1 Singapore',
      SOC_CODE: '123',
      SOC_TITLE: 'Engineer',
      BEGIN_DATE: '2026-10-01',
      RECEIVED_DATE: '2026-08-31',
      EMPLOYER_NAME: 'Example',
      EMPLOYER_CITY: 'Seattle',
      EMPLOYER_POSTAL_CODE: '98101',
      NAICS_CODE: '123',
      WAGE_RATE_OF_PAY_FROM: '36.869999999999997',
      PW_UNIT_OF_PAY: 'Year',
      NEW_EMPLOYMENT: '0',
    };
    const [a, b] = await new DataTransformer().transformData([
      raw,
      {
        ...raw,
        FULL_TIME_POSITION: 'N',
        CHANGE_EMPLOYER: '2',
        WAGE_UNIT_OF_PAY: 'Hour',
      },
    ]);
    expect(a.lcaDisclosure).toMatchObject({
      decisionDate: null,
      jobTitle: null,
      fullTimePosition: null,
      newEmployment: 0,
      changeEmployer: null,
      wageRateOfPayUnit: null,
      prevailingWageRateOfPayUnit: 'Year',
    });
    expect(a.lcaDisclosure.offeredFrom?.toString()).toBe('36.87');
    expect(b.lcaDisclosure).toMatchObject({
      fullTimePosition: false,
      changeEmployer: 2,
      wageRateOfPayUnit: 'Hour',
    });
  });
  it('rejects malformed release labels', () => {
    expect(() => identify('LCA_Disclosure_Data_FY2025_Q5.xlsx')).toThrow();
  });
  it('points all seed logos at bundled local files', () => {
    const files = JSON.parse(readFileSync(resolve(__dirname,
      '../../../react-client/src/features/explorer/rasterLogos.json'), 'utf8'));
    for (const org of organizations)
      expect(
        existsSync(
          resolve(
            __dirname,
            '../../../react-client/public/brands',
            files[org.logoKey] ?? org.logoKey + '.svg',
          ),
        ),
      ).toBe(true);
  });
});
